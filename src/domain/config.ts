// Classificação de trilhas → campanha, categoria e prioridade.
// Decisões A10 (campanhas por trilha), A11 (categorias) e A13 (prioridades) do DISCOVERY.md.
import type { CampaignDef, CategoryDef, CategoryId, Plan, Priority, Settings, TrackKey, Week, XpRules } from './types';

export type { CampaignDef } from './types';

export interface TrackDef {
  key: TrackKey;
  label: string;
  /** Formas normalizadas (sem acento, minúsculas) que identificam a trilha. */
  aliases: string[];
  campaignId: string;
  category: CategoryId;
  priority: Priority;
  /** Opcional = bônus: nunca conta como pendente nem atrasada. */
  optional: boolean;
}

export const TRACKS: TrackDef[] = [
  { key: 'ia', label: 'IA', aliases: ['ia', 'ia/ml', 'ml'], campaignId: 'ia-ml', category: 'desenvolvimento', priority: 1, optional: false },
  { key: 'esp32', label: 'ESP32', aliases: ['esp32', 'eletronica'], campaignId: 'eletronica', category: 'projetos', priority: 2, optional: false },
  { key: 'tailandes', label: 'Tailandês', aliases: ['tailandes'], campaignId: 'tailandes', category: 'estudos', priority: 2, optional: false },
  { key: 'ingles', label: 'Inglês', aliases: ['ingles'], campaignId: 'ingles', category: 'estudos', priority: 2, optional: false },
  { key: 'site', label: 'Site', aliases: ['site'], campaignId: 'site', category: 'desenvolvimento', priority: 2, optional: false },
  { key: 'pos', label: 'Pós-graduação', aliases: ['pos-graduacao', 'pos graduacao', 'pos'], campaignId: 'pos', category: 'organizacao', priority: 3, optional: true },
  {
    key: 'p3',
    label: 'P3',
    aliases: ['p3', 'p3 rotativo', 'ceramica fria / croche / desenho', 'ceramica fria', 'ceramica', 'croche', 'desenho'],
    campaignId: 'oficios',
    category: 'lazer',
    priority: 3,
    optional: true,
  },
  { key: 'livro', label: 'Livro', aliases: ['livro', 'leitura'], campaignId: 'oficios', category: 'lazer', priority: 3, optional: true },
  { key: 'guitarra', label: 'Guitarra', aliases: ['guitarra'], campaignId: 'oficios', category: 'lazer', priority: 3, optional: true },
  { key: 'revisao', label: 'Revisão semanal', aliases: ['revisao semanal', 'revisao'], campaignId: 'rotina', category: 'organizacao', priority: 2, optional: false },
  { key: 'buffer', label: 'Buffer', aliases: ['buffer'], campaignId: 'rotina', category: 'organizacao', priority: 3, optional: true },
  { key: 'carnaval', label: 'Carnaval', aliases: ['carnaval'], campaignId: 'rotina', category: 'lazer', priority: 3, optional: true },
  // Roteiros de prova: a campanha é criada pelo próprio documento (ex.: 'prova-aoc').
  { key: 'prova', label: 'Prova', aliases: ['prova', 'avaliacao'], campaignId: 'outros', category: 'estudos', priority: 1, optional: false },
  // Observações dentro de uma semana ('**Festas:** …'): viram notas, como o Carnaval, não missões.
  { key: 'nota', label: 'Observação', aliases: ['festas', 'feriado', 'feriados', 'observacao', 'obs', 'nota'], campaignId: 'rotina', category: 'lazer', priority: 3, optional: true },
  { key: 'livre', label: 'Noite livre', aliases: ['noite livre', 'livre'], campaignId: 'rotina', category: 'lazer', priority: 3, optional: true },
];

export const CAMPAIGNS: CampaignDef[] = [
  { id: 'ia-ml', name: 'IA & Machine Learning', goal: 'Seguir na área de IA/ML fazendo projetos práticos, como base para a pós-graduação.' },
  { id: 'eletronica', name: 'Eletrônica com ESP32', goal: 'Desenvolver coisas que precisam ser feitas manualmente, reduzindo o uso de IA no dia a dia.' },
  { id: 'tailandes', name: 'Tailandês', goal: 'Começar pelo alfabeto (não só pela romanização), com frases faladas em voz alta e gravadas.' },
  { id: 'ingles', name: 'Inglês', goal: 'Prática diária; apresentação gravada de 5 min de um projeto, como numa entrevista.' },
  { id: 'site', name: 'Site & Portfólio', goal: 'Site pessoal em inglês, no ar, com páginas dos projetos.' },
  { id: 'pos', name: 'Pós-graduação & Mestrado', goal: 'Escolher uma especialização e planejar o caminho até um mestrado após CC na UFRPE.' },
  { id: 'oficios', name: 'Ofícios Manuais', goal: 'Desenho, guitarra, cerâmica fria/crochê e leitura, como lazer e sem virar obrigação.' },
  { id: 'rotina', name: 'Rotina', goal: 'Revisões, buffer e descanso.', hidden: true },
  { id: 'outros', name: 'Outros', goal: 'Missões de documentos ou trilhas não reconhecidas.' },
];

export const DEFAULT_CATEGORIES: CategoryDef[] = [
  { id: 'estudos', label: 'Estudos' },
  { id: 'desenvolvimento', label: 'Desenvolvimento' },
  { id: 'projetos', label: 'Projetos pessoais' },
  { id: 'saude', label: 'Saúde' },
  { id: 'organizacao', label: 'Organização' },
  { id: 'lazer', label: 'Lazer' },
  { id: 'outros', label: 'Outros' },
];

export const DEFAULT_XP: XpRules = {
  sessionBase: 5,
  sessionMinutesPerXp: 6,
  mveFactor: 0.5,
  subtask: 5,
  weeklyGold: 100,
  silverFactor: 0.6,
  priorityMultiplier: { 1: 1.5, 2: 1.2, 3: 1 },
  extra: 10,
  campaignComplete: 200,
  weekExplored: 50,
  levelBase: 100,
};

export const DEFAULT_SETTINGS: Settings = {
  characterName: 'Viajante',
  vacationStart: '2026-12-15',
  carnivalOff: false,
  theme: 'noite',
  animations: true,
  categories: DEFAULT_CATEGORIES,
  xp: DEFAULT_XP,
};

/** Minúsculas, sem acentos, espaços colapsados, sem pontuação nas pontas. */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[\s  ]+/g, ' ')
    .replace(/^[\s:.\-–—]+|[\s:.\-–—]+$/g, '')
    .trim();
}

const UNKNOWN: TrackDef = {
  key: 'outros',
  label: 'Outros',
  aliases: [],
  campaignId: 'outros',
  category: 'outros',
  priority: 2,
  optional: false,
};

/** Identifica a trilha a partir de um rótulo livre ('P3 (domingo)', 'Tailandês', '_Buffer_'). */
export function classifyTrack(label: string): { def: TrackDef; known: boolean } {
  const base = normalize(label.replace(/\([^)]*\)/g, ' ').replace(/[*_`]/g, ''));
  for (const def of TRACKS) if (def.aliases.includes(base)) return { def, known: true };
  // Rótulo começa com um alias como palavra inteira ('P3 rotativo', 'IA MVE').
  for (const def of TRACKS) {
    for (const alias of def.aliases) {
      if (base.startsWith(alias + ' ') || base.startsWith(alias + '/')) return { def, known: true };
    }
  }
  return { def: UNKNOWN, known: false };
}

export function trackDef(key: TrackKey): TrackDef {
  return TRACKS.find((t) => t.key === key) ?? UNKNOWN;
}

/** Trilhas citadas num texto livre (ex.: detalhe 'deploy + página no site' → ['site']). */
export function mentionedTracks(text: string, exclude: TrackKey): TrackKey[] {
  const norm = ` ${normalize(text)} `;
  const out: TrackKey[] = [];
  for (const def of TRACKS) {
    if (def.key === exclude || def.key === 'livre' || def.key === 'prova' || def.key === 'nota') continue;
    if (def.aliases.some((a) => a.length >= 3 && new RegExp(`[^a-z0-9]${escapeRe(a)}[^a-z0-9]`).test(norm))) {
      out.push(def.key);
    }
  }
  return out;
}

/** Uma missão P3 que fala de pós-graduação pertence à campanha de Pós. */
export function campaignFor(trackKey: TrackKey, text: string): string {
  const def = trackDef(trackKey);
  if (trackKey === 'p3' && /\bp[oó]s\b|p[oó]s-gradua/i.test(text)) return 'pos';
  return def.campaignId;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** Campanhas fixas + as criadas pelos documentos importados (estas primeiro: são as mais próximas). */
export function campaignsOf(plan: Plan | undefined): CampaignDef[] {
  return [...(plan?.campaigns ?? []), ...CAMPAIGNS];
}

export function campaignName(plan: Plan | undefined, id: string): string {
  return campaignsOf(plan).find((c) => c.id === id)?.name ?? id;
}

/** Rótulo curto de uma semana (S1, P1, AOC). */
export function weekShort(plan: Plan, number: number): string {
  return plan.weeks.find((w) => w.number === number)?.short ?? `S${number}`;
}

/**
 * Completa planos gravados por versões anteriores (sem campanhas dinâmicas, referências e tipo de semana).
 * Idempotente: um plano atual volta igual.
 */
export function normalizePlan(plan: Plan): Plan {
  const weeks: Week[] = plan.weeks.map((w) => ({ ...w, kind: w.kind ?? 'week', short: w.short ?? `S${w.number}` }));
  return { ...plan, weeks, campaigns: plan.campaigns ?? [], references: plan.references ?? [] };
}
