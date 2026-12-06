// Observações e regras fora das semanas (P3, Tailandês, regra geral), frequências declaradas e hábitos.
import { classifyTrack, normalize } from '../../domain/config';
import type { PlanNote, ScheduleSlot } from '../../domain/types';
import type { Block } from '../blocks';
import { parseDuration, splitLabel, stripInline } from '../inline';

export interface NotesResult {
  notes: PlanNote[];
  habits: ScheduleSlot[];
  frequencies: Record<string, string>;
  frequenciesLine?: number;
}

const FREQ = /frequ[eê]ncias?\s+resultantes?\s*:?\s*(.+)$/is;

/** `skipLines`: linhas já consumidas por outro reconhecedor (ex.: bullets das semanas). */
export function recognizeNotes(file: string, blocks: Block[], skipLines: Set<number>): NotesResult {
  const result: NotesResult = { notes: [], habits: [], frequencies: {} };
  let group: string | undefined;
  let headingTrack: string | undefined;

  for (const block of blocks) {
    if (block.type === 'heading') {
      group = undefined;
      const { def, known } = classifyTrack(stripInline(block.text));
      headingTrack = known ? def.key : undefined;
      continue;
    }
    if (skipLines.has(block.line)) continue;

    if (block.type === 'paragraph') {
      const plain = stripInline(block.text);
      const freq = FREQ.exec(plain);
      if (freq) {
        for (const part of freq[1]!.split(/\s*[·•]\s*/)) {
          const m = /^(.+?)\s+(\d+(?:\s*[–-]\s*\d+)?)\s*x\b/i.exec(part.trim());
          if (m) result.frequencies[m[1]!.trim()] = `${m[2]!.replace(/\s/g, '')}x`;
        }
        result.frequenciesLine = block.line;
        continue;
      }
      // Parágrafo curto terminado em ':' introduz a lista seguinte (ex.: "P3 sem virar obrigação:").
      if (/:$/.test(plain) && plain.length <= 60 && !plain.includes('\n')) {
        group = plain.replace(/:$/, '').trim();
        continue;
      }
      const { label, body } = splitLabel(block.text);
      const labelTrack = label ? classifyTrack(label) : undefined;
      result.notes.push({
        key: `note:${file}:${block.line}`,
        trackKey: labelTrack?.known ? labelTrack.def.key : headingTrack ?? 'geral',
        title: labelTrack?.known ? stripInline(label!) : undefined,
        text: labelTrack?.known ? stripInline(body) : plain,
        source: { file, line: block.line },
      });
      continue;
    }

    if (block.type === 'list') {
      for (const item of block.items) {
        if (skipLines.has(item.line) || item.checked !== undefined) continue;
        const { label, body } = splitLabel(item.text);
        const cls = label ? classifyTrack(label) : undefined;
        const note: PlanNote = {
          key: `note:${file}:${item.line}`,
          trackKey: cls?.known ? cls.def.key : headingTrack ?? 'geral',
          title: label ? stripInline(label) : undefined,
          group,
          text: stripInline(label && cls?.known ? body : item.text),
          source: { file, line: item.line },
        };
        result.notes.push(note);
        const habit = habitFrom(note);
        if (habit) result.habits.push(...habit);
      }
    }
  }
  return result;
}

/** "Livro: 20 min antes de dormir, em qualquer dia, como lazer" → hábito diário opcional. */
function habitFrom(note: PlanNote): ScheduleSlot[] | undefined {
  const text = normalize(note.text);
  if (!/qualquer dia|todos os dias|todo dia|diariamente/.test(text)) return undefined;
  const dm = /(\d+)\s*min/.exec(text);
  const durationMin = dm ? parseDuration(dm[1]!) : undefined;
  const detail = /antes de dormir/.test(text) ? 'antes de dormir' : undefined;
  return [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    key: `slot:${weekday}:${note.trackKey}:habit`,
    weekday,
    block: 0,
    durationMin,
    period: detail ? 'Noite' : undefined,
    trackKey: note.trackKey,
    label: note.title ?? note.trackKey,
    detail,
    kind: 'habit' as const,
    mve: false,
    optional: true,
    mentions: [],
    raw: note.text,
    source: note.source,
  }));
}
