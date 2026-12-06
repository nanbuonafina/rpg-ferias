// XP, níveis, atributos e conquistas. Calculados a partir do estado atual (IMPLEMENTATION_PLAN.md §5):
// desmarcar só corrige o valor, atraso nunca tira XP e mudar as regras recalcula tudo.
import { addDays } from './calendar';
import { dailyQuestsBetween, vacationRange } from './daily';
import { campaignSummary, isDone, visibleCampaigns, weekSummary, type Ctx, type QuestView } from './progress';
import type { ScheduleSlot, TrackKey, WeeklyQuest, XpRules } from './types';

export function sessionXp(slot: ScheduleSlot, rules: XpRules): number {
  if (slot.kind === 'free') return 0;
  const base = rules.sessionBase + Math.floor((slot.durationMin ?? 0) / Math.max(1, rules.sessionMinutesPerXp));
  return Math.round(slot.mve ? base * rules.mveFactor : base);
}

export function questXp(quest: WeeklyQuest, medal: 'gold' | 'silver' | undefined, rules: XpRules): number {
  const gold = rules.weeklyGold * (rules.priorityMultiplier[quest.priority] ?? 1);
  return Math.round(medal === 'silver' ? gold * rules.silverFactor : gold);
}

export interface XpEntry {
  source: 'session' | 'subtask' | 'quest' | 'week' | 'campaign' | 'extra';
  key: string;
  trackKey?: TrackKey;
  xp: number;
}

export interface XpReport {
  total: number;
  entries: XpEntry[];
  byTrack: Record<string, number>;
  exploredWeeks: number[];
  completedCampaigns: string[];
}

export function computeXp(ctx: Ctx, views: QuestView[], extrasDone: string[] = []): XpReport {
  const rules = ctx.settings.xp;
  const entries: XpEntry[] = [];
  const { start, end } = vacationRange(ctx.plan, ctx.settings);

  for (const d of dailyQuestsBetween(start, end, ctx.plan, ctx.settings)) {
    if (isDone(ctx.progress[d.key])) entries.push({ source: 'session', key: d.key, trackKey: d.slot.trackKey, xp: sessionXp(d.slot, rules) });
  }
  for (const v of views) {
    const subDone = v.progress?.subtasks.filter((s) => s.done).length ?? 0;
    if (subDone) entries.push({ source: 'subtask', key: v.quest.key, trackKey: v.quest.trackKey, xp: subDone * rules.subtask });
    if (v.status === 'done') entries.push({ source: 'quest', key: v.quest.key, trackKey: v.quest.trackKey, xp: questXp(v.quest, v.progress?.medal, rules) });
  }
  const exploredWeeks = ctx.plan.weeks.map((w) => w.number).filter((n) => {
    const s = weekSummary(views, n);
    return s.total > 0 && s.done === s.total;
  });
  for (const n of exploredWeeks) entries.push({ source: 'week', key: `week:${n}`, xp: rules.weekExplored });

  const completedCampaigns = visibleCampaigns(ctx.plan)
    .map((c) => c.id)
    .filter((id) => {
      const s = campaignSummary(views, id);
      return s.total > 0 && s.done === s.total;
    });
  for (const id of completedCampaigns) entries.push({ source: 'campaign', key: id, xp: rules.campaignComplete });
  for (const key of extrasDone) entries.push({ source: 'extra', key, xp: rules.extra });

  const byTrack: Record<string, number> = {};
  for (const e of entries) if (e.trackKey) byTrack[e.trackKey] = (byTrack[e.trackKey] ?? 0) + e.xp;
  return { total: entries.reduce((s, e) => s + e.xp, 0), entries, byTrack, exploredWeeks, completedCampaigns };
}

export interface LevelInfo {
  level: number;
  /** XP acumulado no nível atual. */
  current: number;
  /** XP necessário para passar do nível atual ao próximo. */
  needed: number;
  fraction: number;
}

/** Subir do nível n para n+1 custa base × n. Total para chegar ao nível n: base × n(n−1)/2. */
export function levelFor(total: number, base: number): LevelInfo {
  const b = Math.max(1, base);
  let level = 1;
  while (total >= (b * level * (level + 1)) / 2) level++;
  const floor = (b * (level - 1) * level) / 2;
  const needed = b * level;
  return { level, current: total - floor, needed, fraction: (total - floor) / needed };
}

export interface Attribute {
  id: string;
  name: string;
  description: string;
  tracks: TrackKey[];
  xp: number;
  level: LevelInfo;
}

export const ATTRIBUTES: Omit<Attribute, 'xp' | 'level'>[] = [
  { id: 'intelecto', name: 'Intelecto', description: 'IA & Machine Learning', tracks: ['ia'] },
  { id: 'engenho', name: 'Engenho', description: 'Eletrônica com ESP32', tracks: ['esp32'] },
  { id: 'linguas', name: 'Línguas', description: 'Inglês e Tailandês', tracks: ['ingles', 'tailandes'] },
  { id: 'criacao', name: 'Criação', description: 'Site & portfólio', tracks: ['site'] },
  { id: 'oficio', name: 'Ofício', description: 'Crochê, cerâmica, desenho, guitarra, leitura', tracks: ['p3', 'livro', 'guitarra'] },
  { id: 'sabedoria', name: 'Sabedoria', description: 'Pós-graduação, provas, revisões e organização', tracks: ['pos', 'prova', 'revisao', 'buffer'] },
];

export function attributes(report: XpReport): Attribute[] {
  return ATTRIBUTES.map((a) => {
    const xp = a.tracks.reduce((s, t) => s + (report.byTrack[t] ?? 0), 0);
    return { ...a, xp, level: levelFor(xp, 50) };
  });
}

/** Dias (ISO) com pelo menos uma missão diária concluída. */
export function activeDays(ctx: Ctx): Set<string> {
  const days = new Set<string>();
  for (const [key, p] of Object.entries(ctx.progress)) {
    const m = /^d:(\d{4}-\d{2}-\d{2}):/.exec(key);
    if (m && p.status === 'done') days.add(m[1]!);
  }
  return days;
}

/** Sequências sem penalidade: a atual (até hoje ou ontem) e a melhor de todas. */
export function streaks(days: Set<string>, today: string): { current: number; best: number } {
  const sorted = [...days].sort();
  let best = 0;
  let run = 0;
  let prev: string | undefined;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  let current = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlocked: boolean;
}

export function achievements(ctx: Ctx, views: QuestView[], report: XpReport): Achievement[] {
  const days = activeDays(ctx);
  const { best } = streaks(days, ctx.today);
  const sessions = report.entries.filter((e) => e.source === 'session');
  const thai = sessions.filter((e) => e.trackKey === 'tailandes').length;
  const done = views.filter((v) => v.status === 'done');
  const weeks = ctx.plan.weeks.length;

  const list: Achievement[] = [
    { id: 'primeiro-passo', name: 'Primeiro passo', description: 'Concluir a primeira sessão diária.', icon: 'boot', unlocked: sessions.length > 0 },
    { id: 'missao-cumprida', name: 'Missão cumprida', description: 'Concluir a primeira missão semanal.', icon: 'scroll', unlocked: done.length > 0 },
    { id: 'ouro-puro', name: 'Ouro puro', description: 'Concluir uma missão com medalha de Ouro.', icon: 'medal', unlocked: done.some((v) => v.progress?.medal !== 'silver') },
    { id: 'sequencia-7', name: 'Chama acesa', description: '7 dias seguidos com pelo menos uma sessão.', icon: 'flame', unlocked: best >= 7 },
    { id: 'sequencia-21', name: 'Fogueira eterna', description: '21 dias seguidos com pelo menos uma sessão.', icon: 'flame', unlocked: best >= 21 },
    { id: 'poliglota', name: 'Poliglota', description: '10 sessões de Tailandês.', icon: 'globe', unlocked: thai >= 10 },
    { id: 'regiao', name: 'Região explorada', description: 'Concluir todas as metas de uma semana.', icon: 'map', unlocked: report.exploredWeeks.length > 0 },
    { id: 'cartografa', name: 'Mapa completo', description: 'Explorar todas as semanas.', icon: 'compass', unlocked: weeks > 0 && report.exploredWeeks.length === weeks },
  ];
  for (const c of visibleCampaigns(ctx.plan)) {
    if (!views.some((v) => v.quest.campaignId === c.id)) continue;
    list.push({
      id: `campanha-${c.id}`,
      name: `Campanha: ${c.name}`,
      description: `Concluir todas as missões de ${c.name}.`,
      icon: 'trophy',
      unlocked: report.completedCampaigns.includes(c.id),
    });
  }
  return list;
}
