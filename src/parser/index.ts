// Ponto de entrada do parser: arquivos .md → Plan (rascunho para a prévia de importação).
import { classifyTrack, normalize } from '../domain/config';
import { hashText } from '../domain/hash';
import type { DocKind, ISODate, Plan, ScheduleSlot, SourceDoc, WeeklyQuest } from '../domain/types';
import { tokenize, type Block } from './blocks';
import { recognizeNotes } from './recognize/notes';
import { recognizeGeneric, recognizeOverview } from './recognize/overview';
import { recognizeSchedule } from './recognize/schedule';
import { recognizeWeeks } from './recognize/weeks';

export interface InputFile {
  path: string;
  text: string;
}

export interface ParseOptions {
  /** Data de hoje (para inferir o ano de datas por extenso no plano geral). */
  today: ISODate;
  /** Âncora para o ano das semanas: início das férias. */
  anchor: ISODate;
}

export function parseDocuments(files: InputFile[], opts: ParseOptions): Plan {
  const plan: Plan = {
    version: 1,
    importedAt: new Date().toISOString(),
    docs: [],
    weeks: [],
    events: [],
    weeklyQuests: [],
    slots: [],
    notes: [],
    genericQuests: [],
    declaredFrequencies: {},
    warnings: [],
    orphans: [],
  };

  const mdFiles = files.filter((f) => /\.md$/i.test(f.path)).sort((a, b) => a.path.localeCompare(b.path, 'pt-BR'));
  const overviewCandidates: { file: InputFile; blocks: Block[]; doc: SourceDoc }[] = [];
  let frequenciesFile: string | undefined;

  for (const file of mdFiles) {
    const name = baseName(file.path);
    const blocks = tokenize(file.text);
    const kinds: DocKind[] = [];
    const doc: SourceDoc = { path: file.path, name, hash: hashText(file.text), size: file.text.length, kinds };

    const weeks = recognizeWeeks(name, blocks, opts.anchor);
    if (weeks.weeks.length) {
      kinds.push('weeks');
      plan.weeks.push(...weeks.weeks);
      plan.weeklyQuests.push(...weeks.quests);
      plan.notes.push(...weeks.notes);
      plan.events.push(...weeks.events);
    }
    plan.warnings.push(...weeks.warnings);

    const schedule = recognizeSchedule(name, blocks);
    if (schedule.found) {
      kinds.push('schedule');
      plan.slots.push(...schedule.slots);
      plan.warnings.push(...schedule.warnings);
    }

    const weekLines = linesInsideWeekSections(blocks);
    const generic = recognizeGeneric(name, blocks, weekLines);
    if (generic.length) {
      kinds.push('generic');
      plan.genericQuests.push(...generic);
    }

    const structured = kinds.length > 0;
    if (structured) {
      const notes = recognizeNotes(name, blocks, weekLines);
      plan.notes.push(...notes.notes);
      plan.slots.push(...notes.habits);
      if (Object.keys(notes.frequencies).length) {
        Object.assign(plan.declaredFrequencies, notes.frequencies);
        frequenciesFile = name;
      }
    } else if (blocks.some((b) => b.type === 'paragraph')) {
      overviewCandidates.push({ file, blocks, doc });
    } else {
      plan.warnings.push(`${name} — nenhuma estrutura reconhecida (sem semanas, grade, checkboxes ou texto).`);
    }
    plan.docs.push(doc);
  }

  // O primeiro documento de texto corrido vira o plano geral; os demais viram observações.
  overviewCandidates.forEach(({ file, blocks, doc }, index) => {
    doc.kinds.push('overview');
    const ov = recognizeOverview(doc.name, blocks, file.text, opts.today);
    if (index === 0) {
      plan.overview = ov;
    } else {
      ov.paragraphs.forEach((text, i) => {
        plan.notes.push({ key: `note:${doc.name}:ov${i}`, trackKey: 'geral', title: doc.name, text, source: { file: doc.name, line: 1 } });
      });
    }
  });

  dedupeWeeks(plan);
  linkProjects(plan.weeklyQuests);
  inferDependencies(plan.weeklyQuests);
  validateFrequencies(plan.slots, plan.declaredFrequencies, frequenciesFile, plan.warnings);
  validateLinks(plan);
  dedupeKeys(plan.notes);
  dedupeKeys(plan.slots);
  dedupeKeys(plan.weeklyQuests);
  return plan;
}

export function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

/** Linhas de blocos dentro de seções "Semana N" (já tratadas pelo reconhecedor de semanas). */
function linesInsideWeekSections(blocks: Block[]): Set<number> {
  const lines = new Set<number>();
  let level: number | undefined;
  for (const b of blocks) {
    if (b.type === 'heading') {
      if (/\bsemana\s*\d+/i.test(b.text)) level = b.level;
      else if (level !== undefined && b.level <= level) level = undefined;
      continue;
    }
    if (level === undefined) continue;
    lines.add(b.line);
    if (b.type === 'list') b.items.forEach((i) => lines.add(i.line));
  }
  return lines;
}

function dedupeWeeks(plan: Plan) {
  plan.weeks.sort((a, b) => a.start.localeCompare(b.start) || a.number - b.number);
  const seen = new Set<number>();
  plan.weeks = plan.weeks.filter((w) => {
    if (seen.has(w.number)) {
      plan.warnings.push(`${w.source.file}:${w.source.line} — Semana ${w.number} aparece mais de uma vez; mantida a primeira.`);
      return false;
    }
    seen.add(w.number);
    return true;
  });
  for (let i = 1; i < plan.weeks.length; i++) {
    const prev = plan.weeks[i - 1]!;
    const cur = plan.weeks[i]!;
    if (cur.start <= prev.end) plan.warnings.push(`Semana ${cur.number} começa antes do fim da Semana ${prev.number}.`);
  }
}

/** Missões sem projeto que citam um projeto conhecido da mesma trilha passam a fazer parte dele. */
function linkProjects(quests: WeeklyQuest[]) {
  const projects = new Map<string, { name: string; track: string }>();
  for (const q of quests) if (q.project) projects.set(normalize(q.project.name), { name: q.project.name, track: q.trackKey });

  for (const q of quests) {
    if (q.project) continue;
    const text = ` ${normalize(q.description)} `;
    for (const [norm, p] of projects) {
      if (p.track !== q.trackKey) continue;
      const head = norm.split(' ')[0]!;
      if (text.includes(` ${norm} `) || (head.length >= 5 && new RegExp(`[^a-z0-9]${head}[^a-z0-9]`).test(text))) {
        q.project = { name: p.name };
        break;
      }
    }
  }
}

/** Dependências implícitas, apresentadas como SUGERIDAS (DISCOVERY §2.3). */
function inferDependencies(quests: WeeklyQuest[]) {
  const byProject = new Map<string, WeeklyQuest[]>();
  for (const q of quests) {
    if (!q.project) continue;
    const k = normalize(q.project.name);
    byProject.set(k, [...(byProject.get(k) ?? []), q]);
  }

  const add = (q: WeeklyQuest, dep: WeeklyQuest | undefined) => {
    if (dep && dep.key !== q.key && !q.dependsOn.includes(dep.key)) q.dependsOn.push(dep.key);
  };
  const latestBefore = (list: WeeklyQuest[], week: number) =>
    list.filter((x) => x.week < week).sort((a, b) => b.week - a.week)[0];

  for (const q of quests) {
    // a) cadeia do mesmo projeto
    if (q.project) add(q, latestBefore(byProject.get(normalize(q.project.name)) ?? [], q.week));
    // b) cita outro projeto que já existia antes desta semana
    const text = ` ${normalize(q.description)} `;
    for (const [norm, list] of byProject) {
      if (q.project && normalize(q.project.name) === norm) continue;
      if (text.includes(` ${norm} `) || text.includes(` ${norm},`)) add(q, latestBefore(list, q.week));
    }
  }

  // c) mesmo trecho de código (ex.: `/status`) na mesma semana: o bullet de baixo depende do de cima.
  const codes = (q: WeeklyQuest) => new Set([...q.raw.matchAll(/`([^`]+)`/g)].map((m) => m[1]!));
  for (const q of quests) {
    const mine = codes(q);
    if (!mine.size) continue;
    for (const other of quests) {
      if (other.week !== q.week || other.source.line >= q.source.line || other.source.file !== q.source.file) continue;
      if ([...codes(other)].some((c) => mine.has(c))) add(q, other);
    }
  }
}

function validateFrequencies(slots: ScheduleSlot[], declared: Record<string, string>, file: string | undefined, warnings: string[]) {
  for (const [name, value] of Object.entries(declared)) {
    const { def, known } = classifyTrack(name);
    if (!known) continue;
    const days = new Set(slots.filter((s) => s.kind !== 'habit' && (s.trackKey === def.key || s.mentions.includes(def.key))).map((s) => s.weekday));
    const m = /^(\d+)(?:[–-](\d+))?x$/.exec(value);
    if (!m) continue;
    const min = Number(m[1]);
    const max = Number(m[2] ?? m[1]);
    if (days.size < min || days.size > max) {
      warnings.push(`${file ?? 'grade'} — frequência declarada de ${name} é ${value}, mas a grade tem ${days.size} dia(s).`);
    }
  }
}

function validateLinks(plan: Plan) {
  if (!plan.overview) return;
  const names = new Set(plan.docs.map((d) => normalize(d.name.replace(/\.md$/i, ''))));
  for (const link of plan.overview.links) {
    if (!names.has(normalize(link))) {
      plan.warnings.push(`${plan.overview.file} — o link [[${link}]] não corresponde a nenhum arquivo importado.`);
    }
  }
}

function dedupeKeys<T extends { key: string }>(items: T[]) {
  const seen = new Map<string, number>();
  for (const item of items) {
    const n = (seen.get(item.key) ?? 0) + 1;
    seen.set(item.key, n);
    if (n > 1) item.key = `${item.key}~${n}`;
  }
}
