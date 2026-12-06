// Roteiro por dia (ex.: preparação para uma prova): "### Dia N — Ddd DD/MM · Tema" com Meta, Entrega e
// "Dia concluído quando". Cada dia vira uma missão datada; o gabarito vira material de consulta
// ligado aos dias, aberto só sob demanda. Ver PR "Prólogo e prova de AOC".
import { resolveYear } from '../../domain/calendar';
import { normalize } from '../../domain/config';
import { hashText } from '../../domain/hash';
import type { CampaignDef, ISODate, PlanEvent, PlanNote, PlanReference, SourceRef, Week, WeeklyQuest } from '../../domain/types';
import type { Block, ListItem } from '../blocks';
import { capitalize, slug, splitLabel, stripInline } from '../inline';
import { SPECIAL_BASE } from './weeks';

export interface DayPlanResult {
  found: boolean;
  week?: Week;
  campaign?: CampaignDef;
  quests: WeeklyQuest[];
  notes: PlanNote[];
  events: PlanEvent[];
  references: PlanReference[];
  warnings: string[];
}

const DAY_HEADING = /^dia\s+(\d+)\s*[—–-]\s*(.+)$/i;
const EXAM_HEADING = /^dia\s+da\s+prova\b/i;
const DATE = /\b(\d{1,2})\/(\d{1,2})\b/;
/** Provas citadas: 'AP2', 'AP Extra', '2VA'. */
const EXAM_TAG = /\bAP\s*Extra\b|\bAP\s*\d+\b|\b\d\s*VA\b/gi;

export const examTags = (text: string): string[] =>
  [...new Set([...stripInline(text).matchAll(EXAM_TAG)].map((m) => normalize(m[0]).replace(/\s+(?=\d)|(?<=\d)\s+/g, '')))];

/** Quantos títulos "Dia N — … DD/MM" o documento tem (2+ = roteiro por dia). */
export function isDayPlan(blocks: Block[]): boolean {
  return blocks.filter((b) => b.type === 'heading' && DAY_HEADING.test(stripInline(b.text)) && DATE.test(b.text)).length >= 2;
}

interface Section {
  heading: Extract<Block, { type: 'heading' }>;
  blocks: Block[];
  /** Linhas [início, fim) no arquivo, 0-based, sem o título. */
  from: number;
  to: number;
}

/** Divide em seções pelo título de um nível, guardando o intervalo de linhas de cada uma. */
function sections(blocks: Block[], level: number, endLine: number): Section[] {
  const out: Section[] = [];
  blocks.forEach((b, i) => {
    if (b.type !== 'heading' || b.level !== level) return;
    let j = i + 1;
    while (j < blocks.length) {
      const n = blocks[j]!;
      if (n.type === 'heading' && n.level <= level) break;
      j++;
    }
    const next = blocks[j];
    out.push({ heading: b, blocks: blocks.slice(i + 1, j), from: b.line, to: next ? next.line - 1 : endLine });
  });
  return out;
}

/** Texto original entre duas linhas, sem separadores '---' e linhas vazias nas pontas. */
function rawLines(lines: string[], from: number, to: number): string {
  return lines
    .slice(from, to)
    .join('\n')
    .replace(/(\n\s*---\s*)+\s*$/, '')
    .replace(/^\s*\n|\n\s*$/g, '')
    .trimEnd();
}

export function recognizeDayPlan(file: string, blocks: Block[], markdown: string, anchor: ISODate): DayPlanResult {
  const result: DayPlanResult = { found: false, quests: [], notes: [], events: [], references: [], warnings: [] };
  if (!isDayPlan(blocks)) return result;
  result.found = true;

  const lines = markdown.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
  const h1 = blocks.find((b): b is Extract<Block, { type: 'heading' }> => b.type === 'heading' && b.level === 1);
  const title = stripInline(h1?.text ?? file.replace(/\.md$/i, ''));
  // 'Cronograma de Estudo — Avaliação Final de AOC (14064 · UFRPE)' → nome 'Avaliação Final de AOC', sigla 'AOC'.
  const name = (title.split(/\s+[—–-]\s+/)[1] ?? title).replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  const short = /\b[\p{Lu}]{2,6}\b/u.exec(name)?.[0] ?? capitalize(slug(name).split('-')[0] ?? 'Prova');
  const campaignId = `prova-${slug(short)}`;
  const tag = slug(short);

  const topLevel = Math.min(...blocks.filter((b) => b.type === 'heading' && b.level > 1).map((b) => (b.type === 'heading' ? b.level : 9)));
  const top = sections(blocks, topLevel, lines.length);
  const firstTop = top[0]?.heading.line ?? lines.length + 1;

  // Apresentação: texto entre o H1 e a primeira seção (prova, período, método).
  const introFrom = h1 ? h1.line : 0;
  const intro = rawLines(lines, introFrom, firstTop - 1);
  const introPlain = blocks
    .filter((b) => b.type === 'paragraph' && b.line > introFrom && b.line < firstTop)
    .map((b) => (b.type === 'paragraph' ? stripInline(b.text) : ''))
    .join('\n');
  if (intro) {
    result.references.push(reference(file, campaignId, 'material', `${tag}:apresentacao`, 'Apresentação', title, intro, [], { file, line: introFrom + 1 }));
  }

  result.campaign = {
    id: campaignId,
    name,
    goal: introPlain.split('\n').map((l) => l.trim()).filter(Boolean).join(' · ') || title,
  };

  const days: { n: number; date: ISODate; theme: string; sec: Section }[] = [];
  let examDate: ISODate | undefined;
  let painel: { rows: { n: number; date?: string }[]; line: number } | undefined;

  for (const sec of top) {
    const secTitle = stripInline(sec.heading.text).replace(/^\d+\.\s*/, '');
    const isAnswers = /gabarito/i.test(secTitle);
    const subs = sections(sec.blocks, topLevel + 1, sec.to);
    const dayLike = subs.some((s) => DAY_HEADING.test(stripInline(s.heading.text)) || EXAM_HEADING.test(stripInline(s.heading.text)));

    if (isAnswers) {
      // Texto antes do primeiro subtítulo (instruções de uso do gabarito).
      const head = rawLines(lines, sec.from, (subs[0]?.heading.line ?? sec.to + 1) - 1);
      if (head) result.references.push(reference(file, campaignId, 'material', `${tag}:gabarito`, secTitle, secTitle, head, [], { file, line: sec.from + 1 }));
      for (const sub of subs) collectAnswers(file, campaignId, tag, secTitle, sub, lines, result);
      continue;
    }

    if (!dayLike) {
      const table = sec.blocks.find((b) => b.type === 'table' && normalize(stripInline(b.header[0] ?? '')) === 'dia');
      if (table && table.type === 'table') {
        painel = {
          line: table.line,
          rows: table.rows.filter((r) => /^\d+$/.test(stripInline(r.cells[0] ?? ''))).map((r) => ({ n: Number(stripInline(r.cells[0]!)), date: stripInline(r.cells[1] ?? '') })),
        };
      }
      const text = rawLines(lines, sec.from, sec.to);
      if (text) result.references.push(reference(file, campaignId, 'material', `${tag}:${slug(secTitle)}`, secTitle, title, text, [], { file, line: sec.heading.line }));
      continue;
    }

    for (const sub of subs) {
      const heading = stripInline(sub.heading.text);
      const dm = DAY_HEADING.exec(heading);
      const date = dateIn(heading, anchor);
      if (EXAM_HEADING.test(heading)) {
        if (!date) {
          result.warnings.push(`${file}:${sub.heading.line} — "${heading}" sem data reconhecível; dia da prova ignorado.`);
          continue;
        }
        examDate = date;
        result.events.push({ key: `event:${campaignId}`, kind: 'exam', title: `Prova de ${short}`, start: date, end: date, approximate: false, source: { file, line: sub.heading.line } });
        for (const b of sub.blocks) {
          if (b.type === 'list') {
            for (const item of b.items) {
              result.notes.push({ key: `note:${tag}:prova:${item.line}`, trackKey: 'prova', title: `Dia da prova de ${short}`, date, text: stripInline(item.text), source: { file, line: item.line } });
            }
          } else if (b.type === 'paragraph') {
            result.notes.push({ key: `note:${tag}:prova:${b.line}`, trackKey: 'prova', title: `Dia da prova de ${short}`, date, text: stripInline(b.text), source: { file, line: b.line } });
          }
        }
        continue;
      }
      if (!dm || !date) {
        if (dm) result.warnings.push(`${file}:${sub.heading.line} — "${heading}" sem data reconhecível; dia ignorado.`);
        continue;
      }
      const theme = (dm[2]!.split(/\s+·\s+/).slice(1).join(' · ') || dm[2]!).trim();
      days.push({ n: Number(dm[1]), date, theme, sec: sub });
    }
  }

  if (!days.length) return result;
  days.sort((a, b) => a.date.localeCompare(b.date) || a.n - b.n);

  const week: Week = {
    number: SPECIAL_BASE * 2,
    kind: 'prep',
    short,
    title: `Preparação ${short}`,
    start: days[0]!.date,
    end: days[days.length - 1]!.date,
    note: examDate ? `prova em ${examDate.slice(8, 10)}/${examDate.slice(5, 7)}` : undefined,
    source: { file, line: days[0]!.sec.heading.line },
  };
  result.week = week;

  for (const d of days) result.quests.push(buildDay(file, d, week, campaignId, tag, short, lines, result.references));

  // Painel de acompanhamento: serve para conferir que nenhum dia ficou de fora.
  if (painel) {
    if (painel.rows.length !== days.length) {
      result.warnings.push(`${file}:${painel.line} — o painel de acompanhamento tem ${painel.rows.length} dia(s), mas o cronograma tem ${days.length}.`);
    }
    for (const row of painel.rows) {
      const d = days.find((x) => x.n === row.n);
      const rowDate = row.date ? dateIn(row.date, anchor) : undefined;
      if (!d) result.warnings.push(`${file}:${painel.line} — o painel cita o Dia ${row.n}, que não existe no cronograma.`);
      else if (rowDate && rowDate !== d.date) result.warnings.push(`${file}:${painel.line} — no painel, o Dia ${row.n} está em ${row.date}, mas no cronograma em ${d.date.slice(8, 10)}/${d.date.slice(5, 7)}.`);
    }
  }

  return result;
}

const KNOWN_LIST_LABELS = /^(teoria|provas?|ineditas?)$/;

/**
 * Rótulo de um item do dia. 'Inéditas (verifique no simulador **MARS**):' tem negrito dentro do rótulo,
 * que o splitLabel geral não aceita: tenta de novo sem os asteriscos, só para os rótulos conhecidos.
 */
function listLabel(text: string): { label?: string; body: string } {
  const first = splitLabel(text);
  if (first.label) return first;
  const m = /^([^:]{1,80}?):\s*(.*)$/s.exec(text.replace(/\*\*/g, ''));
  return m && KNOWN_LIST_LABELS.test(normalize(m[1]!.replace(/\([^)]*\)/g, ' '))) ? { label: m[1]!.trim(), body: m[2]!.trim() } : first;
}

function dateIn(text: string, anchor: ISODate): ISODate | undefined {
  const m = DATE.exec(text);
  return m ? resolveYear(Number(m[1]), Number(m[2]), anchor) : undefined;
}

function reference(
  file: string,
  campaignId: string,
  kind: PlanReference['kind'],
  key: string,
  refTitle: string,
  group: string,
  text: string,
  tags: string[],
  source: SourceRef,
): PlanReference {
  return { key: `ref:${key}`, title: refTitle, group, kind, text, tags, campaignId, source: { ...source, file } };
}

/** Uma subseção do gabarito vira uma referência; "Inéditas" é dividida por "Dia N". */
function collectAnswers(file: string, campaignId: string, tag: string, group: string, sub: Section, lines: string[], result: DayPlanResult) {
  const subTitle = stripInline(sub.heading.text);
  if (/in[eé]dita/i.test(subTitle)) {
    const starts: { n: number; line: number }[] = [];
    for (let i = sub.from; i < sub.to; i++) {
      const m = /^[-*+]\s+\*{0,2}Dia\s+(\d+)\s*:/i.exec(lines[i] ?? '');
      if (m) starts.push({ n: Number(m[1]), line: i });
    }
    starts.forEach((s, i) => {
      const end = starts[i + 1]?.line ?? sub.to;
      result.references.push(
        reference(file, campaignId, 'answer', `${tag}:gabarito:ineditas:d${s.n}`, `${subTitle} · Dia ${s.n}`, group, rawLines(lines, s.line, end), [`dia ${s.n}`], { file, line: s.line + 1 }),
      );
    });
    if (starts.length) return;
  }
  const head = subTitle.split(/\s+[—–-]\s+/)[0] ?? subTitle;
  const tags = examTags(head);
  result.references.push(
    reference(file, campaignId, 'answer', `${tag}:gabarito:${slug(head).slice(0, 24)}`, subTitle, group, rawLines(lines, sub.from, sub.to), tags, { file, line: sub.heading.line }),
  );
}

function buildDay(
  file: string,
  d: { n: number; date: ISODate; theme: string; sec: Section },
  week: Week,
  campaignId: string,
  tag: string,
  short: string,
  lines: string[],
  references: PlanReference[],
): WeeklyQuest {
  const fields: { label: string; text: string }[] = [];
  const subtasks: string[] = [];
  let description = '';
  let deliverable: string | undefined;
  let criterion: string | undefined;
  /** Para onde vai um texto sem rótulo (continuação do campo anterior). */
  let last: { label: string; text: string } | undefined;

  const appendTo = (target: { text: string }, text: string) => {
    target.text = target.text ? `${target.text}\n${text}` : text;
  };

  for (const b of d.sec.blocks) {
    if (b.type === 'paragraph') {
      for (const line of b.text.split('\n')) {
        const { label, body } = splitLabel(line);
        const key = label ? normalize(label) : '';
        const text = stripInline(label ? body : line);
        if (key === 'meta') description = text.replace(/\.$/, '');
        else if (key === 'entrega') deliverable = text.replace(/\.$/, '');
        else if (key.startsWith('dia concluido')) criterion = text.replace(/\.$/, '');
        else if (label) fields.push((last = { label: stripInline(label), text }));
        else if (last) appendTo(last, text);
        else description = description ? `${description}\n${text}` : text;
      }
      continue;
    }
    if (b.type === 'code' && last) {
      appendTo(last, b.text);
      continue;
    }
    if (b.type !== 'list') continue;

    const topIndent = Math.min(...b.items.map((i) => i.indent));
    const groups: { item: ListItem; children: ListItem[] }[] = [];
    for (const item of b.items) {
      if (item.indent > topIndent && groups.length) groups[groups.length - 1]!.children.push(item);
      else groups.push({ item, children: [] });
    }

    for (const { item, children } of groups) {
      const { label, body } = listLabel(item.text);
      const key = label ? normalize(label.replace(/\([^)]*\)/g, ' ')) : '';
      const childText = children.map((c) => `${' '.repeat(Math.max(0, c.indent - topIndent))}- ${stripInline(c.text)}`).join('\n');

      if (key === 'teoria') {
        last = { label: 'Teoria', text: [stripInline(body), childText].filter(Boolean).join('\n') };
        fields.push(last);
      } else if (key === 'provas' || key === 'prova') {
        last = { label: stripInline(label!), text: stripInline(body).replace(/\.$/, '') };
        fields.push(last);
        // Cada prova em negrito vira uma subtarefa: '**AP2 Q1** (fatorial iterativo)' → 'AP2 Q1 (fatorial iterativo)'.
        for (const m of body.matchAll(/\*\*([^*]+)\*\*(\s*\([^)]*\))?/g)) subtasks.push(stripInline(`${m[1]}${m[2] ?? ''}`));
      } else if (key.startsWith('inedita')) {
        const intro = stripInline(body);
        if (children.length) {
          if (/\(/.test(label!)) fields.push((last = { label: 'Inéditas', text: stripInline(label!).replace(/^[^(]*\(|\)$/g, '') }));
          if (intro) fields.push((last = { label: stripInline(label!), text: intro }));
          children
            .filter((c) => c.indent === Math.min(...children.map((x) => x.indent)))
            .forEach((c, i) => subtasks.push(`Inédita ${i + 1}: ${stripInline(c.text)}`));
        } else {
          subtasks.push(`Inédita: ${intro}`);
        }
      } else {
        // Outros itens (simulados, correção, tarde, noite): cada um é um passo do dia.
        const text = stripInline(item.text).replace(/[:.]$/, '');
        subtasks.push(capitalize(text));
        if (children.length) fields.push((last = { label: text.split(/[,(:]/)[0]!.trim(), text: childText }));
      }
    }
  }

  const raw = rawLines(lines, d.sec.heading.line - 1, d.sec.to);
  const exams = examTags(raw);
  const answerKeys = references
    .filter((r) => r.kind === 'answer' && r.tags.some((t) => t === `dia ${d.n}` || exams.includes(t)))
    .map((r) => r.key);

  return {
    key: `wq:${tag}:d${d.n}`,
    week: week.number,
    trackKey: 'prova',
    trackLabel: short,
    campaignId,
    category: 'estudos',
    priority: 1,
    optional: false,
    title: `Dia ${d.n} · ${d.theme}`,
    raw,
    description: description || d.theme,
    deliverable,
    silver: undefined,
    date: d.date,
    criterion,
    fields,
    answerKeys,
    suggestedSubtasks: subtasks,
    dependsOn: [],
    source: { file, line: d.sec.heading.line },
    hash: hashText(raw),
  };
}
