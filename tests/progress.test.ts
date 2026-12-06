import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/domain/config';
import {
  allQuestViews,
  campaignSummary,
  dayProgress,
  pace,
  summarize,
  type Ctx,
} from '../src/domain/progress';
import { dailyQuestsFor } from '../src/domain/daily';
import type { Progress } from '../src/domain/types';
import { achievements, attributes, computeXp, levelFor, questXp, sessionXp, streaks } from '../src/domain/xp';
import { realPlan } from './helpers';

const plan = realPlan();
const T = '2027-01-01T00:00:00.000Z';
const p = (key: string, extra: Partial<Progress> = {}): Progress => ({ key, status: 'done', subtasks: [], notes: [], updatedAt: T, ...extra });
const ctx = (progress: Record<string, Progress> = {}, today = '2027-01-06'): Ctx => ({ plan, progress, settings: DEFAULT_SETTINGS, today });
const rules = DEFAULT_SETTINGS.xp;
const slot = (key: string) => plan.slots.find((s) => s.key === key)!;
const quest = (key: string) => plan.weeklyQuests.find((q) => q.key === key)!;

describe('XP', () => {
  it('sessões: 5 + 1 a cada 6 min; MVE vale metade', () => {
    expect(sessionXp(slot('slot:1:ia:0'), rules)).toBe(15); // IA 60
    expect(sessionXp(slot('slot:1:tailandes:0'), rules)).toBe(7); // Tailandês 15
    expect(sessionXp(slot('slot:5:ia:0'), rules)).toBe(4); // IA MVE 20 → (5+3)/2
    expect(sessionXp(slot('slot:6:livre:0'), rules)).toBe(0);
  });

  it('missões: Ouro × prioridade; Prata = 60%', () => {
    expect(questXp(quest('wq:s1:ia'), 'gold', rules)).toBe(150);
    expect(questXp(quest('wq:s1:ia'), 'silver', rules)).toBe(90);
    expect(questXp(quest('wq:s1:esp32'), undefined, rules)).toBe(120);
    expect(questXp(quest('wq:s3:p3'), 'gold', rules)).toBe(100);
  });

  it('níveis: subir de n para n+1 custa 100 × n', () => {
    expect(levelFor(0, 100)).toMatchObject({ level: 1, current: 0, needed: 100 });
    expect(levelFor(99, 100).level).toBe(1);
    expect(levelFor(100, 100)).toMatchObject({ level: 2, current: 0, needed: 200 });
    expect(levelFor(350, 100)).toMatchObject({ level: 3, current: 50, needed: 300 });
  });

  it('soma sessões, subtarefas, missões e semana explorada; desmarcar só corrige', () => {
    const progress = {
      'd:2027-01-04:slot:1:ia:0': p('d:2027-01-04:slot:1:ia:0'),
      'wq:s1:esp32': p('wq:s1:esp32', {
        status: 'in_progress',
        subtasks: [
          { id: 'a', text: 'LED', done: true, origin: 'suggested' },
          { id: 'b', text: 'Botão', done: false, origin: 'suggested' },
        ],
      }),
    };
    const c = ctx(progress);
    const r = computeXp(c, allQuestViews(c));
    expect(r.total).toBe(15 + 5);
    expect(r.byTrack).toEqual({ ia: 15, esp32: 5 });

    const all = Object.fromEntries(plan.weeklyQuests.filter((q) => q.week === 1).map((q) => [q.key, p(q.key)]));
    const c2 = ctx(all);
    const r2 = computeXp(c2, allQuestViews(c2));
    expect(r2.exploredWeeks).toEqual([1]);
    expect(r2.total).toBe(150 + 120 + 120 + 120 + 50);

    const c3 = ctx({});
    expect(computeXp(c3, allQuestViews(c3)).total).toBe(0);
  });

  it('atraso nunca tira XP', () => {
    const progress = { 'wq:s1:ia': p('wq:s1:ia') };
    const before = computeXp(ctx(progress, '2027-01-06'), allQuestViews(ctx(progress, '2027-01-06'))).total;
    const later = ctx(progress, '2027-03-01');
    expect(computeXp(later, allQuestViews(later)).total).toBe(before);
  });
});

describe('status e progresso', () => {
  it('atrasada só depois do fim da semana e nunca para missões bônus', () => {
    const views = allQuestViews(ctx({}, '2027-01-11'));
    const status = (k: string) => views.find((v) => v.quest.key === k)!.status;
    expect(status('wq:s1:ia')).toBe('late');
    expect(status('wq:s2:ia')).toBe('not_started');
    const later = allQuestViews(ctx({}, '2027-01-25'));
    expect(later.find((v) => v.quest.key === 'wq:s3:p3')!.status).toBe('not_started'); // P3 é bônus
  });

  it('em andamento automático por sessão ligada ou subtarefa', () => {
    const views = allQuestViews(ctx({ 'd:2027-01-04:slot:1:ia:0': p('d:2027-01-04:slot:1:ia:0') }));
    const ia = views.find((v) => v.quest.key === 'wq:s1:ia')!;
    expect(ia.status).toBe('in_progress');
    expect(ia.sessionsDone).toBe(1);
  });

  it('fração: concluída = 1; senão subtarefas × 0,9', () => {
    const views = allQuestViews(
      ctx({
        'wq:s1:esp32': p('wq:s1:esp32', {
          status: 'in_progress',
          subtasks: [
            { id: 'a', text: 'x', done: true, origin: 'user' },
            { id: 'b', text: 'y', done: false, origin: 'user' },
          ],
        }),
      }),
    );
    expect(views.find((v) => v.quest.key === 'wq:s1:esp32')!.fraction).toBeCloseTo(0.45);
  });

  it('resumos ignoram bônus, exceto em campanhas só de bônus', () => {
    const views = allQuestViews(ctx());
    expect(summarize(views).total).toBe(21); // 24 − 3 P3
    expect(campaignSummary(views, 'pos').total).toBe(2);
    expect(campaignSummary(views, 'ia-ml').total).toBe(6);
  });

  it('progresso do dia conta só as sessões principais', () => {
    const quests = dailyQuestsFor('2027-01-09', plan, DEFAULT_SETTINGS); // sábado
    const d = dayProgress(quests, { [quests[0]!.key]: p(quests[0]!.key) });
    expect(d.required).toBe(4);
    expect(d.requiredDone).toBe(1);
  });

  it('ritmo é amigável', () => {
    expect(pace(ctx({}, '2026-12-20'), 0).label).toBe('antes');
    expect(pace(ctx({}, '2027-01-04'), 0).label).toBe('no ritmo');
    expect(pace(ctx({}, '2027-02-01'), 0.1).label).toBe('um pouco atrás');
  });
});

describe('sequências e conquistas', () => {
  it('sequência atual e melhor, sem penalidade', () => {
    const days = new Set(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05', '2027-01-06']);
    expect(streaks(days, '2027-01-06')).toEqual({ current: 2, best: 3 });
    expect(streaks(days, '2027-01-07')).toEqual({ current: 2, best: 3 }); // hoje ainda não conta como quebra
    expect(streaks(days, '2027-01-09')).toEqual({ current: 0, best: 3 });
  });

  it('desbloqueia conquistas pelo estado', () => {
    const progress = { 'd:2027-01-04:slot:1:ia:0': p('d:2027-01-04:slot:1:ia:0'), 'wq:s1:ia': p('wq:s1:ia', { medal: 'gold' }) };
    const c = ctx(progress);
    const views = allQuestViews(c);
    const list = achievements(c, views, computeXp(c, views));
    const unlocked = list.filter((a) => a.unlocked).map((a) => a.id);
    expect(unlocked).toEqual(['primeiro-passo', 'missao-cumprida', 'ouro-puro']);
    expect(list.some((a) => a.id === 'campanha-ia-ml')).toBe(true);
  });

  it('atributos agrupam XP por trilha', () => {
    const c = ctx({ 'd:2027-01-04:slot:1:ingles:0': p('d:2027-01-04:slot:1:ingles:0'), 'd:2027-01-04:slot:1:tailandes:0': p('d:2027-01-04:slot:1:tailandes:0') });
    const attrs = attributes(computeXp(c, allQuestViews(c)));
    expect(attrs.find((a) => a.id === 'linguas')!.xp).toBe(10 + 7);
  });
});
