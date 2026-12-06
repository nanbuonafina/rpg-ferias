// Reconhece a grade semanal: tabela com coluna "Dia" e linhas Seg..Dom.
import { classifyTrack, mentionedTracks, normalize, trackDef } from '../../domain/config';
import type { ScheduleSlot } from '../../domain/types';
import type { Block } from '../blocks';
import { minutesBetween, normalizeTime, parseDuration, stripInline } from '../inline';

const WEEKDAYS: Record<string, number> = {
  dom: 0, domingo: 0,
  seg: 1, segunda: 1, 'segunda-feira': 1,
  ter: 2, terca: 2, 'terca-feira': 2,
  qua: 3, quarta: 3, 'quarta-feira': 3,
  qui: 4, quinta: 4, 'quinta-feira': 4,
  sex: 5, sexta: 5, 'sexta-feira': 5,
  sab: 6, sabado: 6,
};

export function weekdayFromLabel(label: string): number | undefined {
  return WEEKDAYS[normalize(stripInline(label))];
}

export interface ScheduleResult {
  slots: ScheduleSlot[];
  warnings: string[];
  found: boolean;
}

export function recognizeSchedule(file: string, blocks: Block[]): ScheduleResult {
  const result: ScheduleResult = { slots: [], warnings: [], found: false };
  const counters = new Map<string, number>();

  for (const block of blocks) {
    if (block.type !== 'table') continue;
    const header = block.header.map((h) => normalize(stripInline(h)));
    const dayRows = block.rows.filter((r) => weekdayFromLabel(r.cells[0] ?? '') !== undefined);
    // A grade tem linhas Seg..Dom. Uma tabela com coluna "Dia" numerada (ex.: painel de acompanhamento) não é grade.
    if (dayRows.length < 5) continue;
    result.found = true;

    const blockCols = header.map((h, i) => ({ h, i })).filter(({ h, i }) => i > 0 && h !== 'total');

    for (const row of dayRows) {
      const weekday = weekdayFromLabel(row.cells[0]!)!;
      blockCols.forEach(({ i }, blockIndex) => {
        const cell = row.cells[i] ?? '';
        for (const part of cell.split(/\s+[·•]\s+/)) {
          const slot = parseActivity(part, { file, line: row.line, weekday, block: blockIndex + 1 });
          if (!slot) continue;
          if (slot.warning) result.warnings.push(slot.warning);
          const counterKey = `${weekday}:${slot.slot.trackKey}`;
          const n = counters.get(counterKey) ?? 0;
          counters.set(counterKey, n + 1);
          result.slots.push({ ...slot.slot, key: `slot:${weekday}:${slot.slot.trackKey}:${n}` });
        }
      });
    }
  }

  return result;
}

interface ActivityCtx {
  file: string;
  line: number;
  weekday: number;
  block: number;
}

/** Interpreta uma atividade: "20:00 Inglês 30 (speaking journal)", "Tarde: P3 rotativo 1h30 (lazer ativo)". */
export function parseActivity(rawPart: string, ctx: ActivityCtx): { slot: Omit<ScheduleSlot, 'key'> & { key: string }; warning?: string } | undefined {
  let text = stripInline(rawPart).trim();
  if (!text || /^[—–-]+$/.test(text)) return undefined;

  let start: string | undefined;
  let end: string | undefined;
  let period: string | undefined;

  const time = /^(\d{1,2}[:h]\d{2})(?:\s*[–—-]\s*(\d{1,2}[:h]\d{2}))?\s+(.*)$/.exec(text);
  if (time) {
    start = normalizeTime(time[1]!);
    end = time[2] ? normalizeTime(time[2]) : undefined;
    text = time[3]!;
  }
  const per = /^(manhã|manha|tarde|noite)\s*:\s*(.*)$/i.exec(text);
  if (per) {
    period = per[1]!.charAt(0).toUpperCase() + per[1]!.slice(1).toLowerCase();
    text = per[2]!;
  }

  let detail: string | undefined;
  const det = /\(([^()]*)\)\s*$/.exec(text);
  if (det) {
    detail = det[1]!.trim();
    text = text.slice(0, det.index).trim();
  }

  const tokens = text.split(/\s+/).filter(Boolean);
  let durationMin: number | undefined;
  if (tokens.length > 1 && tokens[tokens.length - 1]!.toLowerCase() === 'min') {
    durationMin = parseDuration(tokens[tokens.length - 2]!);
    if (durationMin !== undefined) tokens.splice(-2, 2);
  } else if (tokens.length > 1) {
    durationMin = parseDuration(tokens[tokens.length - 1]!);
    if (durationMin !== undefined) tokens.pop();
  }
  if (durationMin === undefined && start && end) durationMin = minutesBetween(start, end);

  const mveIndex = tokens.findIndex((t) => t.toUpperCase() === 'MVE');
  const mve = mveIndex >= 0;
  if (mve) tokens.splice(mveIndex, 1);

  const label = tokens.join(' ');
  const { def, known } = classifyTrack(label);
  const kind = def.key === 'livre' ? 'free' : def.key === 'buffer' ? 'buffer' : 'session';

  return {
    slot: {
      key: '',
      weekday: ctx.weekday,
      block: ctx.block,
      start,
      end,
      period,
      durationMin,
      trackKey: def.key,
      label: known ? labelFor(def.key, label) : label,
      detail,
      kind,
      mve,
      optional: def.optional || kind !== 'session',
      mentions: detail ? mentionedTracks(detail, def.key) : [],
      raw: rawPart.trim(),
      source: { file: ctx.file, line: ctx.line },
    },
    warning: known ? undefined : `${ctx.file}:${ctx.line} — atividade "${label}" com trilha não reconhecida.`,
  };
}

function labelFor(key: string, original: string): string {
  const def = trackDef(key);
  // Mantém rótulos mais descritivos do documento ('P3 rotativo', 'revisão semanal').
  return original.length > def.label.length ? original : def.label;
}
