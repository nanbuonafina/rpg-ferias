import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/domain/config';
import { dailyQuestsFor, regions, vacationRange } from '../src/domain/daily';
import type { Progress, Settings } from '../src/domain/types';
import { applySubtasks, diffPlans, mergePlan } from '../src/import/merge';
import { parseDocuments } from '../src/parser';
import { loadFixtures, OPTS, realPlan } from './helpers';

const plan = realPlan();
const settings: Settings = { ...DEFAULT_SETTINGS };
const NOW = '2027-01-04T22:00:00.000Z';
const done = (key: string): Progress => ({ key, status: 'done', subtasks: [], notes: [], updatedAt: NOW });

describe('missões diárias', () => {
  it('a grade vale desde o início das férias (15/12), sem meta semanal no Prólogo', () => {
    expect(dailyQuestsFor('2026-12-14', plan, settings)).toEqual([]);
    const first = dailyQuestsFor('2026-12-15', plan, settings); // terça
    expect(first.filter((d) => d.slot.kind === 'session').map((d) => d.slot.label)).toEqual(['Inglês', 'IA']);
    expect(first.every((d) => d.weeklyQuest === undefined)).toBe(true);
  });

  it('liga as sessões à meta da trilha na semana', () => {
    const mon = dailyQuestsFor('2027-01-04', plan, settings);
    const ia = mon.find((d) => d.slot.trackKey === 'ia')!;
    expect(ia.key).toBe('d:2027-01-04:slot:1:ia:0');
    expect(ia.weeklyQuest?.key).toBe('wq:s1:ia');
    expect(mon.map((d) => d.slot.start ?? d.slot.period)).toEqual(['20:00', '20:35', '21:40', 'Noite']);
  });

  it('domingo: IA cita o site e P3 liga ao sprint de pós na semana 4', () => {
    const sun = dailyQuestsFor('2027-01-31', plan, settings);
    expect(sun.find((d) => d.slot.trackKey === 'ia')!.related.map((q) => q.key)).toEqual([]); // semana 4 não tem meta de Site
    expect(sun.find((d) => d.slot.trackKey === 'p3')!.weeklyQuest?.key).toBe('wq:s4:p3');
    const sun1 = dailyQuestsFor('2027-01-10', plan, settings);
    expect(sun1.find((d) => d.slot.trackKey === 'ia')!.related.map((q) => q.key)).toEqual(['wq:s1:site']);
  });

  it('Carnaval só vira descanso quando ligado nas configurações (A8)', () => {
    expect(dailyQuestsFor('2027-02-08', plan, settings).some((d) => d.restDay)).toBe(false);
    const off = dailyQuestsFor('2027-02-08', plan, { ...settings, carnivalOff: true });
    expect(off.every((d) => d.restDay && d.optional)).toBe(true);
  });

  it('fim das férias padrão = fim da última semana; configurável', () => {
    expect(vacationRange(plan, settings)).toEqual({ start: '2026-12-15', end: '2027-02-14' });
    expect(dailyQuestsFor('2027-02-15', plan, settings)).toEqual([]);
    expect(dailyQuestsFor('2027-02-15', plan, { ...settings, vacationEnd: '2027-03-05' }).length).toBeGreaterThan(0);
  });

  it('monta as regiões do mapa', () => {
    const r = regions(plan, { ...settings, vacationEnd: '2027-03-05' });
    expect(r.map((x) => [x.title, x.start, x.end])).toEqual([
      ['Prólogo', '2026-12-15', '2027-01-03'],
      ['Semana 1', '2027-01-04', '2027-01-10'],
      ['Semana 2', '2027-01-11', '2027-01-17'],
      ['Semana 3', '2027-01-18', '2027-01-24'],
      ['Semana 4', '2027-01-25', '2027-01-31'],
      ['Semana 5', '2027-02-01', '2027-02-07'],
      ['Semana 6', '2027-02-08', '2027-02-14'],
      ['Terras inexploradas', '2027-02-15', '2027-03-05'],
    ]);
  });
});

describe('reimportação', () => {
  const files = loadFixtures();
  const weeksFile = files.find((f) => f.path.startsWith('detalhamento'))!;
  const withText = (text: string) => parseDocuments(files.map((f) => (f === weeksFile ? { ...f, text } : f)), OPTS);

  it('reimportar o mesmo conteúdo não muda nada nem duplica', () => {
    const again = realPlan();
    const diff = diffPlans(plan, again, {});
    expect(diff.added).toHaveLength(0);
    expect(diff.changed).toHaveLength(0);
    expect(diff.removed).toHaveLength(0);
    expect(diff.unchanged).toHaveLength(24);
  });

  it('editar o texto no Obsidian mantém a chave (e o progresso)', () => {
    const edited = withText(weeksFile.text.replace('Radar v1, ranqueamento', 'Radar v1 (revisado), ranqueamento'));
    const diff = diffPlans(plan, edited, {});
    expect(diff.changed.map((c) => c.after.key)).toEqual(['wq:s1:ia']);
    expect(diff.added).toHaveLength(0);
  });

  it('missão removida com progresso vira órfã; sem progresso é descartada', () => {
    const removed = withText(weeksFile.text.replace(/^- \*\*Site:\*\* página do Paper Radar.\n/m, '').replace(/^- \*\*Site:\*\* v0 no ar.*\n/m, ''));
    const progress = { 'wq:s2:site': done('wq:s2:site') };
    const diff = diffPlans(plan, removed, progress);
    expect(diff.removed.map((r) => [r.quest.key, r.hasProgress])).toEqual([
      ['wq:s1:site', false],
      ['wq:s2:site', true],
    ]);
    const merged = mergePlan(plan, removed, progress);
    expect(merged.orphans.map((o) => o.key)).toEqual(['wq:s2:site']);

    // Reimportar de novo sem a missão: continua órfã. Se ela voltar ao .md, deixa de ser órfã.
    expect(mergePlan(merged, removed, progress).orphans.map((o) => o.key)).toEqual(['wq:s2:site']);
    expect(mergePlan(merged, realPlan(), progress).orphans).toEqual([]);
  });

  it('subtarefas aceitas são adicionadas uma única vez', () => {
    const first = applySubtasks({ 'wq:s1:esp32': ['LED', 'Botão'] }, {}, NOW);
    expect(first[0]!.subtasks.map((s) => s.text)).toEqual(['LED', 'Botão']);
    const progress = { 'wq:s1:esp32': { ...first[0]!, subtasks: first[0]!.subtasks.map((s) => ({ ...s, done: true })) } };
    const second = applySubtasks({ 'wq:s1:esp32': ['led', 'Botão', 'PWM'] }, progress, NOW);
    expect(second[0]!.subtasks.map((s) => [s.text, s.done])).toEqual([
      ['LED', true],
      ['Botão', true],
      ['PWM', false],
    ]);
  });
});
