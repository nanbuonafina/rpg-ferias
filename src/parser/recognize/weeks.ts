// Reconhece "### Semana N (DD–DD/MM)" e "### Prólogo N (DD–DD/MM)" e os bullets "**Trilha:** meta" abaixo.
import { resolveYear } from '../../domain/calendar';
import { campaignFor, classifyTrack } from '../../domain/config';
import { hashText } from '../../domain/hash';
import type { PlanEvent, PlanNote, Week, WeekKind, WeeklyQuest } from '../../domain/types';
import type { Block, ListItem } from '../blocks';
import {
  capitalize,
  slug,
  sentences,
  splitLabel,
  splitTopLevel,
  stripInline,
  truncateWords,
  wordCount,
} from '../inline';

export interface WeeksResult {
  weeks: Week[];
  quests: WeeklyQuest[];
  notes: PlanNote[];
  events: PlanEvent[];
  warnings: string[];
}

const WEEK_HEADING = /\bsemana\s*(\d+)\b/i;
const PROLOGUE_HEADING = /(?:^|[^\p{L}])pr[oó]logo\s*(\d+)\b/iu;

/** Número provisório das semanas especiais até a renumeração em parseDocuments (evita colidir com Semana N). */
export const SPECIAL_BASE = 10_000;

/** Reconhece um título de semana: Semana N ou Prólogo N. */
export function weekHeading(text: string): { kind: WeekKind; n: number } | undefined {
  const w = WEEK_HEADING.exec(text);
  if (w) return { kind: 'week', n: Number(w[1]) };
  const p = PROLOGUE_HEADING.exec(text);
  if (p) return { kind: 'prologue', n: Number(p[1]) };
  return undefined;
}

/** Prefixo estável das chaves: s1 (Semana 1), p1 (Prólogo 1). Não muda com a renumeração. */
const keyPrefix = (kind: WeekKind, n: number) => (kind === 'prologue' ? `p${n}` : `s${n}`);
const RANGE_FULL = /(\d{1,2})\/(\d{1,2})\s*[–—-]\s*(\d{1,2})\/(\d{1,2})/;
const RANGE_SHORT = /(\d{1,2})\s*[–—-]\s*(\d{1,2})\/(\d{1,2})/;

/** Converte um intervalo 'DD–DD/MM' ou 'DD/MM–DD/MM' em datas ISO, inferindo o ano. */
export function parseRange(text: string, anchor: string): { start: string; end: string; index: number; length: number } | undefined {
  let m = RANGE_FULL.exec(text);
  let d1: number, m1: number, d2: number, m2: number;
  if (m) {
    [d1, m1, d2, m2] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  } else {
    m = RANGE_SHORT.exec(text);
    if (!m) return undefined;
    [d1, d2, m2] = [Number(m[1]), Number(m[2]), Number(m[3])];
    m1 = d1 > d2 ? (m2 === 1 ? 12 : m2 - 1) : m2;
  }
  const start = resolveYear(d1, m1, anchor);
  const endRaw = start ? resolveYear(d2, m2, start) : undefined;
  if (!start || !endRaw) return undefined;
  return { start, end: endRaw, index: m.index, length: m[0].length };
}

export function recognizeWeeks(file: string, blocks: Block[], anchor: string): WeeksResult {
  const result: WeeksResult = { weeks: [], quests: [], notes: [], events: [], warnings: [] };

  for (let b = 0; b < blocks.length; b++) {
    const block = blocks[b]!;
    if (block.type !== 'heading') continue;
    const wh = weekHeading(block.text);
    if (!wh) continue;

    const prefix = keyPrefix(wh.kind, wh.n);
    const number = wh.kind === 'prologue' ? SPECIAL_BASE + wh.n : wh.n;
    const headingText = stripInline(block.text);
    const range = parseRange(headingText, anchor);
    if (!range) {
      result.warnings.push(`${file}:${block.line} — "${headingText}" não tem intervalo de datas reconhecível; semana ignorada.`);
      continue;
    }

    // Texto depois do intervalo, ex.: "): semana com folga para o Carnaval (~06–09/02)".
    const after = headingText.slice(range.index + range.length).replace(/^\)?\s*:?\s*/, '').trim();
    const week: Week = {
      number,
      kind: wh.kind,
      short: wh.kind === 'prologue' ? `P${wh.n}` : `S${wh.n}`,
      title: wh.kind === 'prologue' ? `Prólogo ${wh.n}` : `Semana ${wh.n}`,
      start: range.start,
      end: range.end,
      note: after || undefined,
      source: { file, line: block.line },
    };
    result.weeks.push(week);

    if (after && /carnaval/i.test(after)) {
      const evRange = parseRange(after, range.start);
      if (evRange) {
        result.events.push({
          key: 'event:carnaval',
          kind: 'carnival',
          title: 'Carnaval',
          start: evRange.start,
          end: evRange.end,
          approximate: /~/.test(after),
          source: { file, line: block.line },
        });
      }
    }

    // Itens de lista até o próximo título de nível igual ou superior.
    const items: ListItem[] = [];
    for (let j = b + 1; j < blocks.length; j++) {
      const next = blocks[j]!;
      if (next.type === 'heading' && next.level <= block.level) break;
      if (next.type === 'list') items.push(...next.items);
      if (next.type === 'paragraph') {
        result.notes.push({ key: `note:${prefix}:p${next.line}`, trackKey: 'geral', week: number, text: stripInline(next.text), source: { file, line: next.line } });
      }
    }
    collectQuests(file, week, prefix, items, result);
  }

  return result;
}

function collectQuests(file: string, week: Week, prefix: string, items: ListItem[], result: WeeksResult) {
  const used = new Map<string, number>();
  const topIndent = Math.min(...items.map((i) => i.indent));
  let current: WeeklyQuest | undefined;

  for (const item of items) {
    if (item.indent > topIndent && current) {
      // Sub-bullet explícito = subtarefa (não é inferência).
      current.suggestedSubtasks.push(stripInline(item.text));
      current.raw += `\n  - ${item.text}`;
      current.hash = hashText(current.raw);
      continue;
    }

    const { label, body } = splitLabel(item.text);
    const { def, known } = classifyTrack(label ?? '');
    if (label && !known) result.warnings.push(`${file}:${item.line} — trilha "${label}" não reconhecida; enviada para "Outros".`);

    // Carnaval e observações ('**Festas:** …') viram notas da semana, não missões.
    if (def.key === 'carnaval' || def.key === 'nota') {
      const id = def.key === 'carnaval' ? 'carnaval' : slug(label ?? 'nota');
      result.notes.push({ key: `note:${prefix}:${id}`, trackKey: def.key, title: label, week: week.number, text: stripInline(body), source: { file, line: item.line } });
      current = undefined;
      continue;
    }

    const count = (used.get(def.key) ?? 0) + 1;
    used.set(def.key, count);
    const key = `wq:${prefix}:${def.key}${count > 1 ? `-${count}` : ''}`;
    current = buildQuest(file, week, item, label ?? '', body, def.key, key);
    result.quests.push(current);
  }
}

function buildQuest(file: string, week: Week, item: ListItem, label: string, bodyMd: string, trackKey: string, key: string): WeeklyQuest {
  const { def } = classifyTrack(label);
  let text = bodyMd;

  let silver: string | undefined;
  const sm = /\*{0,2}\[\s*Prata\s*:\s*([^\]]+)\]\*{0,2}/i.exec(text);
  if (sm) {
    silver = stripInline(sm[1]!).replace(/\.$/, '');
    text = text.replace(sm[0], ' ');
  }

  let deliverable: string | undefined;
  const dm = /Entreg[aá]vel\s*:\s*(.+)$/is.exec(text);
  if (dm) {
    deliverable = stripInline(dm[1]!).trim().replace(/\.$/, '');
    text = text.slice(0, dm.index);
  }

  const description = stripInline(text).replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  const firstSentence = sentences(description)[0] ?? description;
  const project = detectProject(firstSentence);

  return {
    key,
    week: week.number,
    trackKey,
    trackLabel: label,
    campaignId: campaignFor(trackKey, description),
    category: def.category,
    priority: def.priority,
    optional: def.optional,
    title: makeTitle(firstSentence, project),
    raw: item.text,
    description,
    deliverable,
    silver,
    project,
    suggestedSubtasks: suggestSubtasks(description),
    dependsOn: [],
    source: { file, line: item.line },
    hash: hashText(item.text),
  };
}

/** Título curto: nome do projeto quando a frase começa por ele; senão a primeira frase truncada. */
function makeTitle(firstSentence: string, project: WeeklyQuest['project']): string {
  if (project) {
    const parts = splitTopLevel(firstSentence, ', ');
    const head = (parts[0] ?? firstSentence).split(/:\s/)[0]!;
    if (project.version === undefined && /^["“]/.test(head)) return project.name;
    // 'Radar v0, parte 1: coletar…' → 'Radar v0, parte 1' (distingue as etapas do mesmo projeto).
    const part = parts[1]?.split(/:\s/)[0];
    return part && /^parte\s+\d+$/i.test(part) ? `${head}, ${part}` : head;
  }
  const t = truncateWords(firstSentence, 64);
  return /^v\d/.test(t) ? t : capitalize(t);
}

/** 'Radar v1, …' → Radar v1; '"Lâmpada de promoção"' (frase inteira entre aspas) → Lâmpada de promoção. */
export function detectProject(firstSentence: string): WeeklyQuest['project'] {
  const versioned = /^([\p{Lu}][\p{L}\d]*(?:\s+[\p{L}\d]+){0,3}?)\s+v(\d+)\b/u.exec(firstSentence);
  if (versioned) return { name: versioned[1]!, version: Number(versioned[2]) };
  const quoted = /^["“]([^"”]+)["”]$/.exec(firstSentence.trim());
  if (quoted) return { name: quoted[1]! };
  return undefined;
}

/**
 * Sugere subtarefas apenas a partir de enumerações explícitas: uma frase com 3+ itens curtos
 * separados por vírgula e "e" (fora de parênteses). Decisão A7: só sugestões, confirmadas na prévia.
 */
export function suggestSubtasks(description: string): string[] {
  for (const sentence of sentences(description)) {
    const parts = splitTopLevel(sentence, ', ');
    if (parts.length < 2) continue;
    const last = parts.pop()!;
    const tail = splitTopLevel(last, ' e ');
    const items = [...parts, ...tail];
    if (items.length >= 3 && items.every((i) => wordCount(i) <= 10)) {
      return items.map((i) => capitalize(i.trim()));
    }
  }
  return [];
}
