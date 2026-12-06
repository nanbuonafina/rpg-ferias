import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openDb } from '../src/db/idb';
import { Repo } from '../src/db/repo';
import type { Progress } from '../src/domain/types';

let counter = 0;
async function freshRepo(name = `test-${++counter}`) {
  return { repo: new Repo(await openDb(name)), name };
}

const progress = (key: string): Progress => ({
  key,
  status: 'done',
  subtasks: [{ id: 'a', text: 'LED', done: true, origin: 'suggested' }],
  notes: [{ at: '2027-01-04T21:00:00.000Z', text: 'funcionou', kind: 'note' }],
  completedAt: '2027-01-04T21:00:00.000Z',
  updatedAt: '2027-01-04T21:00:00.000Z',
});

describe('persistência (IndexedDB)', () => {
  it('começa com configurações padrão e nada gravado', async () => {
    const { repo } = await freshRepo();
    const state = await repo.loadAll();
    expect(state.settings.vacationStart).toBe('2026-12-15');
    expect(state.plan).toBeUndefined();
    expect(state.progress).toEqual({});
  });

  it('mantém os dados depois de fechar e reabrir o banco', async () => {
    const { repo, name } = await freshRepo();
    await repo.saveSettings({ ...(await repo.loadAll()).settings, characterName: 'Nan' });
    await repo.saveProgress(progress('wq:s1:esp32'));
    await repo.addEvent({ at: 'x', date: '2027-01-04', type: 'complete', key: 'wq:s1:esp32' });

    const reopened = new Repo(await openDb(name));
    const state = await reopened.loadAll();
    expect(state.settings.characterName).toBe('Nan');
    expect(state.progress['wq:s1:esp32']?.subtasks[0]?.done).toBe(true);
    expect(state.events).toHaveLength(1);
    expect(state.events[0]?.id).toBeTypeOf('number');
  });

  it('atualiza progresso pela chave, sem duplicar', async () => {
    const { repo } = await freshRepo();
    await repo.saveProgress(progress('k'));
    await repo.saveProgress({ ...progress('k'), status: 'in_progress' });
    const state = await repo.loadAll();
    expect(Object.keys(state.progress)).toEqual(['k']);
    expect(state.progress.k?.status).toBe('in_progress');
  });

  it('exporta e restaura backup completo', async () => {
    const { repo } = await freshRepo();
    await repo.saveProgress(progress('a'));
    await repo.saveExtra({ key: 'x:1', date: '2027-01-05', title: 'Arrumar a mesa', createdAt: 'now' });
    const backup = JSON.parse(JSON.stringify(await repo.exportBackup()));

    const { repo: other } = await freshRepo();
    await other.saveProgress(progress('lixo'));
    await other.restoreBackup(backup);
    const state = await other.loadAll();
    expect(Object.keys(state.progress)).toEqual(['a']);
    expect(state.extras.map((e) => e.title)).toEqual(['Arrumar a mesa']);
  });

  it('recusa arquivos que não são backup', async () => {
    const { repo } = await freshRepo();
    await expect(repo.restoreBackup({ foo: 1 })).rejects.toThrow(/não é um backup/);
    await expect(repo.restoreBackup(null)).rejects.toThrow(/inválido/);
  });
});
