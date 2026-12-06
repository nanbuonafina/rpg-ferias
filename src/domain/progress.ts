// Progresso e status derivados do estado atual. Ver IMPLEMENTATION_PLAN.md §5.
// Nada aqui é gravado: tudo é recalculado a partir do plano + progresso, então regras novas valem na hora.
import { daysBetween, inRange } from './calendar';
import { campaignsOf } from './config';
import { dailyQuestsBetween, vacationRange, type DailyQuest } from './daily';
import type { CategoryId, GenericQuest, ISODate, Plan, Progress, Settings, WeeklyQuest } from './types';

export type DerivedStatus = 'not_started' | 'in_progress' | 'done' | 'paused' | 'late';

export interface QuestView {
  quest: WeeklyQuest;
  status: DerivedStatus;
  /** 0..1 */
  fraction: number;
  deadline: ISODate;
  progress?: Progress;
  sessionsDone: number;
}

export interface Ctx {
  plan: Plan;
  progress: Record<string, Progress>;
  settings: Settings;
  today: ISODate;
}

export const isDone = (p: Progress | undefined) => p?.status === 'done';

/** Sessões diárias concluídas ligadas a cada meta semanal (chave → quantidade). */
export function sessionsByQuest(ctx: Ctx): Map<string, number> {
  const out = new Map<string, number>();
  const { start, end } = vacationRange(ctx.plan, ctx.settings);
  for (const d of dailyQuestsBetween(start, end, ctx.plan, ctx.settings)) {
    if (!isDone(ctx.progress[d.key])) continue;
    for (const q of [d.weeklyQuest, ...d.related]) if (q) out.set(q.key, (out.get(q.key) ?? 0) + 1);
  }
  return out;
}

export function questView(quest: WeeklyQuest, ctx: Ctx, sessions: Map<string, number>): QuestView {
  const p = ctx.progress[quest.key];
  const week = ctx.plan.weeks.find((w) => w.number === quest.week);
  // Missão datada (dia de um roteiro) vence no próprio dia; as demais, no fim da semana.
  const deadline = quest.date ?? week?.end ?? ctx.today;
  const subtasks = p?.subtasks ?? [];
  const subDone = subtasks.filter((s) => s.done).length;
  const sessionsDone = sessions.get(quest.key) ?? 0;

  let status: DerivedStatus;
  if (p?.status === 'done') status = 'done';
  else if (p?.status === 'paused') status = 'paused';
  else if (!quest.optional && deadline < ctx.today) status = 'late';
  else if (p?.status === 'in_progress' || subDone > 0 || sessionsDone > 0) status = 'in_progress';
  else status = 'not_started';

  const fraction = status === 'done' ? 1 : subtasks.length ? (subDone / subtasks.length) * 0.9 : 0;
  return { quest, status, fraction, deadline, progress: p, sessionsDone };
}

export function allQuestViews(ctx: Ctx): QuestView[] {
  const sessions = sessionsByQuest(ctx);
  return ctx.plan.weeklyQuests.map((q) => questView(q, ctx, sessions));
}

export function genericDone(q: GenericQuest, progress: Record<string, Progress>): boolean {
  const p = progress[q.key];
  return p ? p.status === 'done' : q.checked;
}

export interface Summary {
  total: number;
  done: number;
  pending: number;
  late: number;
  inProgress: number;
  /** Média das frações (0..1). */
  fraction: number;
}

/** Resumo de um conjunto de missões. Missões opcionais (bônus) só entram se `includeOptional`. */
export function summarize(views: QuestView[], includeOptional = false): Summary {
  const list = includeOptional ? views : views.filter((v) => !v.quest.optional);
  const done = list.filter((v) => v.status === 'done').length;
  return {
    total: list.length,
    done,
    pending: list.length - done,
    late: list.filter((v) => v.status === 'late').length,
    inProgress: list.filter((v) => v.status === 'in_progress').length,
    fraction: list.length ? list.reduce((s, v) => s + v.fraction, 0) / list.length : 0,
  };
}

/** Campanhas com todas as missões opcionais (Pós, Ofícios) contam as opcionais para não ficarem vazias. */
export function campaignSummary(views: QuestView[], campaignId: string): Summary {
  const list = views.filter((v) => v.quest.campaignId === campaignId);
  const allOptional = list.length > 0 && list.every((v) => v.quest.optional);
  return summarize(list, allOptional);
}

export function weekSummary(views: QuestView[], week: number): Summary {
  return summarize(views.filter((v) => v.quest.week === week));
}

export function categorySummary(views: QuestView[], category: CategoryId): Summary {
  return summarize(views.filter((v) => v.quest.category === category), true);
}

export interface DayProgress {
  quests: DailyQuest[];
  required: number;
  requiredDone: number;
  bonusDone: number;
  fraction: number;
}

export function dayProgress(quests: DailyQuest[], progress: Record<string, Progress>): DayProgress {
  const actionable = quests.filter((q) => q.slot.kind !== 'free');
  const required = actionable.filter((q) => !q.optional);
  const requiredDone = required.filter((q) => isDone(progress[q.key])).length;
  const bonusDone = actionable.filter((q) => q.optional && isDone(progress[q.key])).length;
  return { quests, required: required.length, requiredDone, bonusDone, fraction: required.length ? requiredDone / required.length : 0 };
}

export type PaceLabel = 'antes' | 'adiantado' | 'no ritmo' | 'um pouco atrás' | 'concluído';

/**
 * Ritmo: progresso real × fração do período com metas (1ª semana → última semana) já decorrida.
 * Rótulos amigáveis, nunca punitivos.
 */
export function pace(ctx: Ctx, overall: number): { label: PaceLabel; expected: number } {
  const first = ctx.plan.weeks[0];
  const last = ctx.plan.weeks[ctx.plan.weeks.length - 1];
  if (!first || !last) return { label: 'no ritmo', expected: 0 };
  if (overall >= 1) return { label: 'concluído', expected: 1 };
  if (ctx.today < first.start) return { label: 'antes', expected: 0 };
  const total = daysBetween(first.start, last.end) + 1;
  const elapsed = Math.min(total, daysBetween(first.start, ctx.today));
  const expected = elapsed / total;
  const diff = overall - expected;
  return { label: diff >= 0.05 ? 'adiantado' : diff >= -0.1 ? 'no ritmo' : 'um pouco atrás', expected };
}

export function currentWeekNumber(plan: Plan, date: ISODate): number | undefined {
  return plan.weeks.find((w) => inRange(date, w.start, w.end))?.number;
}

export const visibleCampaigns = (plan: Plan) =>
  campaignsOf(plan).filter((c) => !c.hidden && (c.id !== 'outros' || plan.weeklyQuests.some((q) => q.campaignId === 'outros')));

export const STATUS_LABEL: Record<DerivedStatus, string> = {
  not_started: 'Não iniciada',
  in_progress: 'Em andamento',
  done: 'Concluída',
  paused: 'Pausada',
  late: 'Atrasada',
};
