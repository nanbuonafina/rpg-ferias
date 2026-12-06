// Modelo de dados. Ver IMPLEMENTATION_PLAN.md §2.
// Duas camadas: PLANO (derivado dos .md, substituído a cada importação) e ESTADO (do usuário, nunca apagado).

/** Data civil local no formato 'YYYY-MM-DD'. */
export type ISODate = string;
export type TrackKey = string;
export type CategoryId = 'estudos' | 'desenvolvimento' | 'projetos' | 'saude' | 'organizacao' | 'lazer' | 'outros';
export type Priority = 1 | 2 | 3;

/** De onde veio uma informação: arquivo e linha (1-based). */
export interface SourceRef {
  file: string;
  line: number;
}

// ───────────────────────────── Plano ─────────────────────────────

export type DocKind = 'overview' | 'schedule' | 'weeks' | 'generic' | 'dayplan';

export interface SourceDoc {
  path: string;
  name: string;
  hash: string;
  size: number;
  kinds: DocKind[];
}

/** week = Semana N; prologue = Prólogo N (antes da Semana 1); prep = preparação de prova (roteiro por dia). */
export type WeekKind = 'week' | 'prologue' | 'prep';

export interface Week {
  /** Ordem no mapa. Semanas normais mantêm o número do arquivo; as especiais ficam antes (0, -1, …). */
  number: number;
  kind: WeekKind;
  /** Rótulo curto: S1, P1, AOC. */
  short: string;
  title: string;
  start: ISODate;
  end: ISODate;
  note?: string;
  source: SourceRef;
}

export interface PlanEvent {
  key: string;
  kind: 'carnival' | 'exam' | 'other';
  title: string;
  start: ISODate;
  end: ISODate;
  approximate: boolean;
  source: SourceRef;
}

export interface WeeklyQuest {
  key: string;
  week: number;
  trackKey: TrackKey;
  trackLabel: string;
  campaignId: string;
  category: CategoryId;
  priority: Priority;
  optional: boolean;
  title: string;
  raw: string;
  description: string;
  deliverable?: string;
  silver?: string;
  /** Dia exato (roteiros por dia, ex.: preparação de prova). Sem data, o prazo é o fim da semana. */
  date?: ISODate;
  /** Critério de "dia concluído". */
  criterion?: string;
  /** Outros campos rotulados do texto original (Teoria, Provas…), na ordem do arquivo. */
  fields?: { label: string; text: string }[];
  /** Referências de conferência (gabarito) ligadas a esta missão: abertas só sob demanda. */
  answerKeys?: string[];
  project?: { name: string; version?: number };
  suggestedSubtasks: string[];
  dependsOn: string[];
  source: SourceRef;
  hash: string;
}

export type SlotKind = 'session' | 'free' | 'buffer' | 'habit';

export interface ScheduleSlot {
  key: string;
  /** 0 = domingo … 6 = sábado (igual a Date.getDay). */
  weekday: number;
  block: number;
  start?: string;
  end?: string;
  period?: string;
  durationMin?: number;
  trackKey: TrackKey;
  label: string;
  detail?: string;
  kind: SlotKind;
  mve: boolean;
  optional: boolean;
  mentions: TrackKey[];
  raw: string;
  source: SourceRef;
}

export interface PlanNote {
  key: string;
  trackKey: TrackKey;
  title?: string;
  /** Grupo de onde veio (ex.: 'P3 sem virar obrigação'). */
  group?: string;
  /** Semana à qual a observação pertence, quando veio do detalhamento semanal. */
  week?: number;
  /** Dia ao qual a observação pertence (ex.: dicas do dia da prova). */
  date?: ISODate;
  text: string;
  source: SourceRef;
}

export interface CampaignDef {
  id: string;
  name: string;
  /** Objetivo final, extraído do plano geral (plano de férias.md) ou das regras do cronograma. */
  goal: string;
  hidden?: boolean;
}

/** Material de apoio preservado na íntegra (Markdown original): gabaritos, tabelas, rotinas. */
export interface PlanReference {
  key: string;
  title: string;
  /** Seção de origem (ex.: 'Gabarito de conferência'). */
  group: string;
  kind: 'answer' | 'material';
  /** Markdown original, linha a linha. */
  text: string;
  /** Marcadores normalizados para ligar às missões ('ap2', '2va', 'dia 1'). */
  tags: string[];
  campaignId?: string;
  source: SourceRef;
}

export interface GenericQuest {
  key: string;
  title: string;
  headingPath: string[];
  checked: boolean;
  trackKey: TrackKey;
  campaignId: string;
  category: CategoryId;
  priority: Priority;
  raw: string;
  source: SourceRef;
  hash: string;
}

export interface Overview {
  file: string;
  paragraphs: string[];
  suggestedStart?: ISODate;
  links: string[];
}

export interface Plan {
  version: 1;
  importedAt: string;
  docs: SourceDoc[];
  weeks: Week[];
  events: PlanEvent[];
  weeklyQuests: WeeklyQuest[];
  slots: ScheduleSlot[];
  notes: PlanNote[];
  genericQuests: GenericQuest[];
  overview?: Overview;
  /** Campanhas criadas por documentos (ex.: uma prova), além das fixas por trilha. */
  campaigns: CampaignDef[];
  references: PlanReference[];
  /** Frequências declaradas no documento ('Inglês' → '7x'). Usadas só para validação. */
  declaredFrequencies: Record<string, string>;
  warnings: string[];
  /** Missões que sumiram dos .md mas têm progresso registrado. */
  orphans: (WeeklyQuest | GenericQuest)[];
}

// ───────────────────────────── Estado ─────────────────────────────

/** 'late' (atrasada) é sempre derivado, nunca gravado. */
export type QuestStatus = 'not_started' | 'in_progress' | 'done' | 'paused';
export type Medal = 'gold' | 'silver';

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
  origin: 'suggested' | 'user';
}

export interface ProgressNote {
  at: string;
  text: string;
  kind: 'note' | 'blocker';
}

export interface Progress {
  key: string;
  status: QuestStatus;
  /** true quando o usuário escolheu o status manualmente (não recalcular automaticamente). */
  statusManual?: boolean;
  medal?: Medal;
  subtasks: Subtask[];
  notes: ProgressNote[];
  nextStep?: string;
  completedAt?: string;
  updatedAt: string;
}

export type EventType =
  | 'complete'
  | 'uncomplete'
  | 'status'
  | 'subtask_done'
  | 'subtask_undone'
  | 'note'
  | 'next_step'
  | 'extra_created'
  | 'import';

export interface AppEvent {
  id?: number;
  at: string;
  date: ISODate;
  type: EventType;
  key: string;
  data?: unknown;
}

export interface ExtraQuest {
  key: string;
  date: ISODate;
  title: string;
  trackKey?: TrackKey;
  createdAt: string;
}

export interface XpRules {
  sessionBase: number;
  sessionMinutesPerXp: number;
  mveFactor: number;
  subtask: number;
  weeklyGold: number;
  silverFactor: number;
  priorityMultiplier: Record<Priority, number>;
  extra: number;
  campaignComplete: number;
  weekExplored: number;
  levelBase: number;
}

export interface CategoryDef {
  id: CategoryId;
  label: string;
}

export interface Settings {
  characterName: string;
  vacationStart: ISODate;
  /** Vazio = até o fim da última semana planejada. */
  vacationEnd?: ISODate;
  carnivalOff: boolean;
  theme: 'noite' | 'pergaminho';
  animations: boolean;
  sourceFolderName?: string;
  categories: CategoryDef[];
  xp: XpRules;
}
