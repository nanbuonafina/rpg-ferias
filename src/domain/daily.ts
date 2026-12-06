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
  /** prep = preparação de prova (antes das férias); prologue = Prólogo (com ou sem metas). */
  kind: 'prep' | 'prologue' | 'week' | 'unexplored';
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

/**
 * Período do plano inteiro: começa na primeira semana com metas, mesmo antes das férias (ex.: preparação
 * para a prova de 06 a 14/12). A grade diária continua valendo só dentro de `vacationRange`.
 */
export function planRange(plan: Plan | undefined, settings: Settings): { start: ISODate; end: ISODate } {
  const vac = vacationRange(plan, settings);
  const first = plan?.weeks[0]?.start;
  return { start: first && first < vac.start ? first : vac.start, end: vac.end };
}

export function weekFor(plan: Plan, date: ISODate): Week | undefined {
  return plan.weeks.find((w) => inRange(date, w.start, w.end));
}

/** Missões datadas (roteiro por dia) de uma data. */
export function datedQuestsFor(plan: Plan, date: ISODate): WeeklyQuest[] {
  return plan.weeklyQuests.filter((q) => q.date === date);
}

/** O que faz do dia um descanso: dia de prova (sempre) e Carnaval (se ativado). */
export function restReason(plan: Plan, settings: Settings, date: ISODate): string | undefined {
  const exam = plan.events.find((e) => e.kind === 'exam' && inRange(date, e.start, e.end));
  if (exam) return exam.title;
  if (settings.carnivalOff && plan.events.some((e) => e.kind === 'carnival' && inRange(date, e.start, e.end))) return 'Carnaval';
  return undefined;
}

export function isRestDay(plan: Plan, settings: Settings, date: ISODate): boolean {
  return restReason(plan, settings, date) !== undefined;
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

export const regionKey = (w: Week) => `region:${w.short.toLowerCase()}`;

/**
 * Regiões do mapa, em ordem de data: preparação de prova, Prólogo 1…N (ou um Prólogo único para o vão
 * entre o início das férias e a 1ª semana), Semanas, e Terras inexploradas depois da última.
 */
export function regions(plan: Plan, settings: Settings): Region[] {
  const vac = vacationRange(plan, settings);
  const out: Region[] = [];
  let cursor = vac.start;

  for (const w of plan.weeks) {
    // Vão de férias sem semana planejada antes desta: vira Prólogo (antes da 1ª Semana) ou Interlúdio.
    if (cursor < w.start) {
      const seenWeek = out.some((r) => r.kind === 'week');
      out.push({
        key: seenWeek ? `region:vao:${cursor}` : 'region:prologo',
        kind: 'prologue',
        title: seenWeek ? 'Interlúdio' : 'Prólogo',
        start: cursor,
        end: addDays(w.start, -1),
      });
    }
    const kind = w.kind === 'prep' ? 'prep' : w.kind === 'prologue' ? 'prologue' : 'week';
    out.push({ key: regionKey(w), kind, title: w.title, start: w.start, end: w.end, week: w });
    if (addDays(w.end, 1) > cursor) cursor = addDays(w.end, 1);
  }
  if (cursor <= vac.end && plan.weeks.length) {
    out.push({ key: 'region:inexplorado', kind: 'unexplored', title: 'Terras inexploradas', start: cursor, end: vac.end });
  }
  return out;
}
