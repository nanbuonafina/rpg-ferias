// Estado global: carregado do IndexedDB na abertura, mantido em memória, gravado a cada ação.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import { toISO } from '../domain/calendar';
import { DEFAULT_SETTINGS } from '../domain/config';
import type { AppEvent, ExtraQuest, Medal, Plan, Progress, Settings } from '../domain/types';
import { openDb } from '../db/idb';
import { Repo, type PersistedState } from '../db/repo';
import { applySubtasks, mergePlan } from '../import/merge';

interface State extends PersistedState {
  status: 'loading' | 'ready' | 'error';
  error?: string;
}

type Action =
  | { type: 'loaded'; data: PersistedState }
  | { type: 'error'; error: string }
  | { type: 'plan'; plan: Plan }
  | { type: 'settings'; settings: Settings }
  | { type: 'progress'; items: Progress[] }
  | { type: 'events'; items: AppEvent[] }
  | { type: 'extras'; items: ExtraQuest[] };

const initial: State = { status: 'loading', settings: DEFAULT_SETTINGS, progress: {}, events: [], extras: [] };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'loaded':
      return { ...state, ...action.data, status: 'ready' };
    case 'error':
      return { ...state, status: 'error', error: action.error };
    case 'plan':
      return { ...state, plan: action.plan };
    case 'settings':
      return { ...state, settings: action.settings };
    case 'progress': {
      const progress = { ...state.progress };
      for (const p of action.items) progress[p.key] = p;
      return { ...state, progress };
    }
    case 'events':
      return { ...state, events: [...state.events, ...action.items] };
    case 'extras':
      return { ...state, extras: action.items };
  }
}

export interface ImportOptions {
  plan: Plan;
  acceptedSubtasks: Record<string, string[]>;
  settings?: Partial<Settings>;
}

interface Ctx {
  state: State;
  repo: Repo | undefined;
  importPlan(opts: ImportOptions): Promise<void>;
  saveSettings(patch: Partial<Settings>): Promise<void>;
  setDone(key: string, done: boolean): Promise<void>;
  /** Conclui uma missão semanal com medalha, ou desfaz a conclusão (medal = null). */
  completeQuest(key: string, medal: Medal | null): Promise<void>;
  toggleSubtask(questKey: string, subtaskId: string): Promise<void>;
}

const emptyProgress = (key: string, now: string): Progress => ({ key, status: 'not_started', subtasks: [], notes: [], updatedAt: now });

const AppContext = createContext<Ctx | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const repoRef = useRef<Repo | undefined>(undefined);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    let cancelled = false;
    openDb()
      .then(async (db) => {
        const repo = new Repo(db);
        const data = await repo.loadAll();
        if (cancelled) return;
        repoRef.current = repo;
        dispatch({ type: 'loaded', data });
      })
      .catch((e: unknown) => dispatch({ type: 'error', error: e instanceof Error ? e.message : String(e) }));
    return () => {
      cancelled = true;
    };
  }, []);

  const requireRepo = () => {
    if (!repoRef.current) throw new Error('Banco de dados ainda não está pronto.');
    return repoRef.current;
  };

  const logEvent = useCallback(async (event: Omit<AppEvent, 'at' | 'date'>) => {
    const now = new Date();
    const saved = await requireRepo().addEvent({ ...event, at: now.toISOString(), date: toISO(now) });
    dispatch({ type: 'events', items: [saved] });
  }, []);

  const importPlan = useCallback(async ({ plan, acceptedSubtasks, settings }: ImportOptions) => {
    const repo = requireRepo();
    const current = stateRef.current;
    const now = new Date().toISOString();
    const merged = mergePlan(current.plan, plan, current.progress);
    const subtaskUpdates = applySubtasks(acceptedSubtasks, current.progress, now);

    await repo.savePlan(merged);
    for (const p of subtaskUpdates) await repo.saveProgress(p);
    dispatch({ type: 'plan', plan: merged });
    dispatch({ type: 'progress', items: subtaskUpdates });

    if (settings && Object.keys(settings).length) {
      const next = { ...current.settings, ...settings };
      await repo.saveSettings(next);
      dispatch({ type: 'settings', settings: next });
    }
    await logEvent({ type: 'import', key: 'plan', data: { docs: plan.docs.length, quests: plan.weeklyQuests.length } });
  }, [logEvent]);

  const saveSettings = useCallback(async (patch: Partial<Settings>) => {
    const next = { ...stateRef.current.settings, ...patch };
    await requireRepo().saveSettings(next);
    dispatch({ type: 'settings', settings: next });
  }, []);

  const setDone = useCallback(async (key: string, done: boolean) => {
    const now = new Date().toISOString();
    const current = stateRef.current.progress[key];
    const next: Progress = {
      key,
      subtasks: [],
      notes: [],
      ...current,
      status: done ? 'done' : 'not_started',
      completedAt: done ? now : undefined,
      updatedAt: now,
    };
    await requireRepo().saveProgress(next);
    dispatch({ type: 'progress', items: [next] });
    await logEvent({ type: done ? 'complete' : 'uncomplete', key });
  }, [logEvent]);

  const saveProgress = useCallback(async (next: Progress) => {
    await requireRepo().saveProgress(next);
    dispatch({ type: 'progress', items: [next] });
  }, []);

  const completeQuest = useCallback(async (key: string, medal: Medal | null) => {
    const now = new Date().toISOString();
    const current = stateRef.current.progress[key] ?? emptyProgress(key, now);
    const next: Progress = medal
      ? { ...current, status: 'done', medal, completedAt: now, statusManual: false, updatedAt: now }
      : { ...current, status: 'in_progress', medal: undefined, completedAt: undefined, statusManual: false, updatedAt: now };
    await saveProgress(next);
    await logEvent({ type: medal ? 'complete' : 'uncomplete', key, data: medal ? { medal } : undefined });
  }, [saveProgress, logEvent]);

  const toggleSubtask = useCallback(async (questKey: string, subtaskId: string) => {
    const now = new Date().toISOString();
    const current = stateRef.current.progress[questKey];
    const sub = current?.subtasks.find((s) => s.id === subtaskId);
    if (!current || !sub) return;
    const done = !sub.done;
    await saveProgress({
      ...current,
      subtasks: current.subtasks.map((s) => (s.id === subtaskId ? { ...s, done } : s)),
      updatedAt: now,
    });
    await logEvent({ type: done ? 'subtask_done' : 'subtask_undone', key: questKey, data: { subtaskId, text: sub.text } });
  }, [saveProgress, logEvent]);

  const value = useMemo<Ctx>(
    () => ({ state, repo: repoRef.current, importPlan, saveSettings, setDone, completeQuest, toggleSubtask }),
    [state, importPlan, saveSettings, setDone, completeQuest, toggleSubtask],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): Ctx {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp fora do AppProvider');
  return ctx;
}
