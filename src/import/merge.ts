// Reimportação sem perder progresso nem duplicar missões. Ver IMPLEMENTATION_PLAN.md §2.4.
import { normalize } from '../domain/config';
import type { GenericQuest, Plan, Progress, WeeklyQuest } from '../domain/types';

type AnyQuest = WeeklyQuest | GenericQuest;

export interface ImportDiff {
  added: AnyQuest[];
  /** Texto mudou no Obsidian (mesma chave, hash diferente). O progresso continua ligado. */
  changed: { before: AnyQuest; after: AnyQuest }[];
  unchanged: AnyQuest[];
  /** Sumiu dos .md. Se tiver progresso, vira órfã (preservada); senão é descartada. */
  removed: { quest: AnyQuest; hasProgress: boolean }[];
}

const questsOf = (plan: Plan | undefined): AnyQuest[] => (plan ? [...plan.weeklyQuests, ...plan.genericQuests] : []);

export function hasProgress(p: Progress | undefined): boolean {
  if (!p) return false;
  return p.status !== 'not_started' || p.subtasks.some((s) => s.done || s.origin === 'user') || p.notes.length > 0 || !!p.nextStep;
}

export function diffPlans(previous: Plan | undefined, next: Plan, progress: Record<string, Progress>): ImportDiff {
  const before = new Map(questsOf(previous).map((q) => [q.key, q]));
  const after = new Map(questsOf(next).map((q) => [q.key, q]));
  const diff: ImportDiff = { added: [], changed: [], unchanged: [], removed: [] };

  for (const [key, q] of after) {
    const old = before.get(key);
    if (!old) diff.added.push(q);
    else if (old.hash !== q.hash) diff.changed.push({ before: old, after: q });
    else diff.unchanged.push(q);
  }
  for (const [key, q] of before) {
    if (!after.has(key)) diff.removed.push({ quest: q, hasProgress: hasProgress(progress[key]) });
  }
  // Órfãs antigas que reapareceram saem da lista de órfãs (ver mergePlan); as que continuam ausentes ficam.
  return diff;
}

/** Plano final: o novo, mais as órfãs (antigas e novas) que têm progresso e continuam fora dos .md. */
export function mergePlan(previous: Plan | undefined, next: Plan, progress: Record<string, Progress>): Plan {
  const present = new Set(questsOf(next).map((q) => q.key));
  const orphans = new Map<string, AnyQuest>();
  for (const o of previous?.orphans ?? []) if (!present.has(o.key) && hasProgress(progress[o.key])) orphans.set(o.key, o);
  for (const q of questsOf(previous)) if (!present.has(q.key) && hasProgress(progress[q.key])) orphans.set(q.key, q);
  return { ...next, orphans: [...orphans.values()] };
}

/**
 * Aplica as subtarefas aceitas na prévia ao progresso existente, sem duplicar
 * (compara pelo texto normalizado) e sem tocar nas que o usuário criou ou já concluiu.
 */
export function applySubtasks(
  accepted: Record<string, string[]>,
  progress: Record<string, Progress>,
  now: string,
): Progress[] {
  const updates: Progress[] = [];
  for (const [key, texts] of Object.entries(accepted)) {
    if (!texts.length) continue;
    const current: Progress = progress[key] ?? { key, status: 'not_started', subtasks: [], notes: [], updatedAt: now };
    const existing = new Set(current.subtasks.map((s) => normalize(s.text)));
    const additions = texts
      .filter((t) => !existing.has(normalize(t)))
      .map((text, i) => ({ id: `${now}-${i}-${Math.random().toString(36).slice(2, 7)}`, text, done: false, origin: 'suggested' as const }));
    if (!additions.length) continue;
    updates.push({ ...current, subtasks: [...current.subtasks, ...additions], updatedAt: now });
  }
  return updates;
}
