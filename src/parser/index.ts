// Ponto de entrada do parser: arquivos .md → Plan (rascunho para a prévia de importação).
import { classifyTrack, normalize } from '../domain/config';
import { hashText } from '../domain/hash';
import type { DocKind, ISODate, Plan, ScheduleSlot, SourceDoc, WeeklyQuest } from '../domain/types';
import { tokenize, type Block } from './blocks';
import { recognizeDayPlan } from './recognize/dayplan';
import { recognizeNotes } from './recognize/notes';
import { recognizeGeneric, recognizeOverview } from './recognize/overview';
import { recognizeSchedule } from './recognize/schedule';
import { recognizeWeeks, weekHeading } from './recognize/weeks';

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
    campaigns: [],
    references: [],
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

    // Roteiro por dia (preparação de prova): documento à parte, com seu próprio modelo.
    const dayplan = recognizeDayPlan(name, blocks, file.text, opts.anchor);
    plan.warnings.push(...dayplan.warnings);
    if (dayplan.found) {
      kinds.push('dayplan');
      if (dayplan.week) plan.weeks.push(dayplan.week);
      if (dayplan.campaign && dayplan.quests.length) plan.campaigns.push(dayplan.campaign);
      plan.weeklyQuests.push(...dayplan.quests);
      plan.notes.push(...dayplan.notes);
      plan.events.push(...dayplan.events);
      plan.references.push(...dayplan.references);
      plan.docs.push(doc);
      continue;
    }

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

  // Plano geral: o documento de texto corrido que mais aponta para os outros (links [[…]]), de preferência
  // na raiz da pasta. Antes era o primeiro em ordem alfabética, e "dev/git passo a passo.md" tomava o lugar.
  // Os demais viram observações de documento ('doc'), que não aparecem como regras do dia.
  const docNames = new Set(plan.docs.map((d) => normalize(d.name.replace(/\.md$/i, ''))));
  const ranked = overviewCandidates
    .map((c) => {
      const ov = recognizeOverview(c.doc.name, c.blocks, c.file.text, opts.today);
      const links = ov.links.filter((l) => docNames.has(normalize(l))).length;
      const root = /[\\/]/.test(c.file.path) ? 0 : 5;
      return { ...c, ov, score: links * 10 + root };
    })
    .sort((a, b) => b.score - a.score || b.file.text.length - a.file.text.length);
  ranked.forEach(({ doc, ov }, index) => {
    doc.kinds.push('overview');
    if (index === 0) {
      plan.overview = ov;
    } else {
      ov.paragraphs.forEach((text, i) => {
        plan.notes.push({ key: `note:${doc.name}:ov${i}`, trackKey: 'doc', title: doc.name, text, source: { file: doc.name, line: 1 } });
      });
    }
  });

  dedupeWeeks(plan);
  renumberSpecialWeeks(plan);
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
      if (weekHeading(b.text)) level = b.level;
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
      plan.warnings.push(`${w.source.file}:${w.source.line} — ${w.title} aparece mais de uma vez; mantida a primeira.`);
      return false;
    }
    seen.add(w.number);
    return true;
  });
  for (let i = 1; i < plan.weeks.length; i++) {
    const prev = plan.weeks[i - 1]!;
    const cur = plan.weeks[i]!;
    if (cur.start <= prev.end) plan.warnings.push(`${cur.title} começa antes do fim de ${prev.title}.`);
  }
}

/**
 * Semanas especiais (preparação de prova, Prólogo N) recebem números antes da primeira Semana, em ordem de
 * data: com Semanas 1…6, ficam AOC = -3, P1 = -2, P2 = -1, P3 = 0. As chaves das missões não mudam (wq:p1:…).
 */
function renumberSpecialWeeks(plan: Plan) {
  const regular = plan.weeks.filter((w) => w.kind === 'week');
  const special = plan.weeks.filter((w) => w.kind !== 'week').sort((a, b) => a.start.localeCompare(b.start));
  if (!special.length) return;
  const first = regular.length ? Math.min(...regular.map((w) => w.number)) : 1;
  const map = new Map<number, number>();
  special.forEach((w, i) => map.set(w.number, first - special.length + i));
  for (const w of special) w.number = map.get(w.number)!;
  for (const q of plan.weeklyQuests) q.week = map.get(q.week) ?? q.week;
  for (const n of plan.notes) if (n.week !== undefined) n.week = map.get(n.week) ?? n.week;
  plan.weeks.sort((a, b) => a.start.localeCompare(b.start) || a.number - b.number);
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
    // Roteiros por dia repetem instruções (`beq`, `lw`) de propósito: não é dependência.
    if (!mine.size || q.date) continue;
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
