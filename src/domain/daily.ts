// Missões diárias geradas (grade × metas semanais) e regiões do mapa. Ver IMPLEMENTATION_PLAN.md §2.3.
import { addDays, inRange, weekdayOf } from './calendar';
import type { ISODate, Plan, ScheduleSlot, Settings, Week, WeeklyQuest } from './types';

export interface DailyQuest {
  /** Chave da instância: 'd:<data>:<slotKey>'. */
  key: string;
  date: ISODate;
  slot: ScheduleSlot;
  /** Meta semanal da mesma trilha na semana da data (ausente no Prólogo). */
  weeklyQuest?: WeeklyQuest;
  /** Metas de outras trilhas citadas no detalhe ('deploy + página no site' → meta do Site). */
  related: WeeklyQuest[];
  optional: boolean;
  restDay: boolean;
}

export interface Region {
  key: string;
  kind: 'prologue' | 'week' | 'unexplored';
  title: string;
  start: ISODate;
  end: ISODate;
  week?: Week;
}

export function vacationRange(plan: Plan | undefined, settings: Settings): { start: ISODate; end: ISODate } {
  const lastWeekEnd = plan?.weeks.length ? plan.weeks[plan.weeks.length - 1]!.end : settings.vacationStart;
  const end = settings.vacationEnd && settings.vacationEnd >= settings.vacationStart ? settings.vacationEnd : lastWeekEnd;
  return { start: settings.vacationStart, end: end >= settings.vacationStart ? end : settings.vacationStart };
}

export function weekFor(plan: Plan, date: ISODate): Week | undefined {
  return plan.weeks.find((w) => inRange(date, w.start, w.end));
}

export function isRestDay(plan: Plan, settings: Settings, date: ISODate): boolean {
  if (!settings.carnivalOff) return false;
  return plan.events.some((e) => e.kind === 'carnival' && inRange(date, e.start, e.end));
}

const PERIOD_TIME: Record<string, string> = { Manhã: '09:00', Manha: '09:00', Tarde: '14:00', Noite: '22:00' };

function sortTime(slot: ScheduleSlot): string {
  if (slot.kind === 'free') return '99:99';
  if (slot.start) return slot.start;
  if (slot.period) return PERIOD_TIME[slot.period] ?? '23:00';
  return '23:30';
}

export function dailyQuestsFor(date: ISODate, plan: Plan, settings: Settings): DailyQuest[] {
  const { start, end } = vacationRange(plan, settings);
  if (!inRange(date, start, end)) return [];

  const weekday = weekdayOf(date);
  const week = weekFor(plan, date);
  const weekQuests = week ? plan.weeklyQuests.filter((q) => q.week === week.number) : [];
  const rest = isRestDay(plan, settings, date);

  return plan.slots
    .filter((s) => s.weekday === weekday)
    .sort((a, b) => sortTime(a).localeCompare(sortTime(b)) || a.block - b.block)
    .map((slot) => ({
      key: `d:${date}:${slot.key}`,
      date,
      slot,
      weeklyQuest: weekQuests.find((q) => q.trackKey === slot.trackKey),
      related: weekQuests.filter((q) => slot.mentions.includes(q.trackKey)),
      optional: slot.optional || rest,
      restDay: rest,
    }));
}

/** Todas as missões diárias de um intervalo (para progresso semanal e histórico). */
export function dailyQuestsBetween(from: ISODate, to: ISODate, plan: Plan, settings: Settings): DailyQuest[] {
  const out: DailyQuest[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(...dailyQuestsFor(d, plan, settings));
  return out;
}

/** Regiões do mapa: Prólogo (antes da 1ª semana), semanas, Terras inexploradas (depois da última). */
export function regions(plan: Plan, settings: Settings): Region[] {
  const { start, end } = vacationRange(plan, settings);
  const out: Region[] = [];
  const first = plan.weeks[0];
  const last = plan.weeks[plan.weeks.length - 1];

  if (first && start < first.start) {
    out.push({ key: 'region:prologo', kind: 'prologue', title: 'Prólogo', start, end: addDays(first.start, -1) });
  }
  for (const w of plan.weeks) {
    out.push({ key: `region:s${w.number}`, kind: 'week', title: w.title, start: w.start, end: w.end, week: w });
  }
  if (last && end > last.end) {
    out.push({ key: 'region:inexplorado', kind: 'unexplored', title: 'Terras inexploradas', start: addDays(last.end, 1), end });
  }
  return out;
}
