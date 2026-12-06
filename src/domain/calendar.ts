// Aritmética de datas por dia civil local, nunca por milissegundos (imune a horário de verão).
import type { ISODate } from './types';

export function toISO(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromISO(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 12); // meio-dia evita bordas de fuso
}

export function today(): ISODate {
  return toISO(new Date());
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = fromISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/** 0 = domingo … 6 = sábado. */
export function weekdayOf(iso: ISODate): number {
  return fromISO(iso).getDay();
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000);
}

export function inRange(iso: ISODate, start: ISODate, end: ISODate): boolean {
  return iso >= start && iso <= end;
}

export function eachDay(start: ISODate, end: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

export function makeISO(year: number, month: number, day: number): ISODate | undefined {
  const d = new Date(year, month - 1, day, 12);
  if (d.getMonth() !== month - 1 || d.getDate() !== day) return undefined;
  return toISO(d);
}

/**
 * Ano de um dia/mês sem ano escrito: o primeiro ano em que a data cai a partir de `anchor`
 * (com folga de 31 dias para trás, para datas logo antes do início das férias).
 */
export function resolveYear(day: number, month: number, anchor: ISODate): ISODate | undefined {
  const anchorYear = Number(anchor.slice(0, 4));
  const floor = addDays(anchor, -31);
  for (const y of [anchorYear, anchorYear + 1]) {
    const iso = makeISO(y, month, day);
    if (iso && iso >= floor) return iso;
  }
  return makeISO(anchorYear, month, day);
}

export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WEEKDAY_LONG = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function formatShort(iso: ISODate): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

export function formatLong(iso: ISODate): string {
  const d = fromISO(iso);
  return `${WEEKDAY_LONG[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}
