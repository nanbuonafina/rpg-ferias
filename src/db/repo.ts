// Operações de alto nível do estado persistido.
import { DEFAULT_SETTINGS, normalizePlan } from '../domain/config';
import type { AppEvent, ExtraQuest, Plan, Progress, Settings } from '../domain/types';
import { del, get, getAll, put, replaceAll } from './idb';

export interface PersistedState {
  settings: Settings;
  plan?: Plan;
  progress: Record<string, Progress>;
  events: AppEvent[];
  extras: ExtraQuest[];
}

export const BACKUP_FORMAT = 'rpg-ferias-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  settings: Settings;
  plan?: Plan;
  progress: Progress[];
  events: AppEvent[];
  extras: ExtraQuest[];
}

export class Repo {
  constructor(private db: IDBDatabase) {}

  async loadAll(): Promise<PersistedState> {
    const [settings, plan, progressList, events, extras] = await Promise.all([
      get<Settings>(this.db, 'kv', 'settings'),
      get<Plan>(this.db, 'kv', 'plan'),
      getAll<Progress>(this.db, 'progress'),
      getAll<AppEvent>(this.db, 'events'),
      getAll<ExtraQuest>(this.db, 'extras'),
    ]);
    const progress: Record<string, Progress> = {};
    for (const p of progressList) progress[p.key] = p;
    return { settings: mergeSettings(settings), plan: plan ? normalizePlan(plan) : undefined, progress, events, extras };
  }

  saveSettings(settings: Settings) {
    return put(this.db, 'kv', settings, 'settings');
  }

  savePlan(plan: Plan) {
    return put(this.db, 'kv', plan, 'plan');
  }

  saveProgress(progress: Progress) {
    return put(this.db, 'progress', progress);
  }

  async addEvent(event: AppEvent): Promise<AppEvent> {
    const { id: _ignored, ...rest } = event;
    const id = (await put(this.db, 'events', rest)) as number;
    return { ...rest, id };
  }

  saveExtra(extra: ExtraQuest) {
    return put(this.db, 'extras', extra);
  }

  deleteExtra(key: string) {
    return del(this.db, 'extras', key);
  }

  saveDirHandle(handle: unknown) {
    return put(this.db, 'kv', handle, 'dirHandle');
  }

  loadDirHandle<T>() {
    return get<T>(this.db, 'kv', 'dirHandle');
  }

  async exportBackup(): Promise<Backup> {
    const state = await this.loadAll();
    return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      plan: state.plan,
      progress: Object.values(state.progress),
      events: state.events,
      extras: state.extras,
    };
  }

  /** Substitui todo o estado pelo backup. O handle da pasta é preservado (não vai no backup). */
  async restoreBackup(backup: unknown): Promise<void> {
    const b = validateBackup(backup);
    const dirHandle = await this.loadDirHandle<unknown>();
    const kv: Record<string, unknown> = { settings: mergeSettings(b.settings) };
    if (b.plan) kv.plan = normalizePlan(b.plan);
    if (dirHandle) kv.dirHandle = dirHandle;
    await replaceAll(this.db, { kv, progress: b.progress, events: b.events, extras: b.extras });
  }
}

export function validateBackup(value: unknown): Backup {
  if (!value || typeof value !== 'object') throw new Error('Arquivo de backup inválido.');
  const b = value as Partial<Backup>;
  if (b.format !== BACKUP_FORMAT) throw new Error('Este arquivo não é um backup do Diário de Aventuras.');
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) {
    throw new Error(`Versão de backup não suportada: ${String(b.version)}.`);
  }
  if (!Array.isArray(b.progress) || !Array.isArray(b.events) || !Array.isArray(b.extras) || !b.settings) {
    throw new Error('Backup incompleto: faltam progresso, eventos, extras ou configurações.');
  }
  return b as Backup;
}

/** Completa configurações antigas com campos novos, sem perder o que o usuário já definiu. */
export function mergeSettings(saved?: Partial<Settings>): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    xp: {
      ...DEFAULT_SETTINGS.xp,
      ...saved?.xp,
      priorityMultiplier: { ...DEFAULT_SETTINGS.xp.priorityMultiplier, ...saved?.xp?.priorityMultiplier },
    },
    categories: saved?.categories?.length ? saved.categories : DEFAULT_SETTINGS.categories,
  };
}
