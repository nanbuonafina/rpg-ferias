// Roteiro da prova de AOC (missões datadas + gabarito), Prólogo N, renumeração e correções do parser.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalizePlan } from '../src/domain/config';
import { dailyQuestsFor, isRestDay, planRange, regions, restReason } from '../src/domain/daily';
import { allQuestViews } from '../src/domain/progress';
import type { Plan } from '../src/domain/types';
import { tokenize } from '../src/parser/blocks';
import { parseDocuments } from '../src/parser';
import { fullPlan, loadAllFixtures, OPTS } from './helpers';

const settings = DEFAULT_SETTINGS;

describe('roteiro da prova de AOC', () => {
  const plan = fullPlan();
  const days = plan.weeklyQuests.filter((q) => q.trackKey === 'prova');

  it('classifica o documento como roteiro por dia, sem virar grade', () => {
    const doc = plan.docs.find((d) => d.name === 'cronograma-AOC-avaliacao-final.md')!;
    expect(doc.kinds).toEqual(['dayplan']);
    // O painel de acompanhamento tem coluna "Dia", mas não é a grade semanal.
    expect(plan.slots.every((s) => s.source.file !== doc.name)).toBe(true);
  });

  it('cria os 9 dias como missões datadas de 06 a 14/12', () => {
    expect(days.map((q) => q.key)).toEqual(Array.from({ length: 9 }, (_, i) => `wq:aoc:d${i + 1}`));
    expect(days.map((q) => q.date)).toEqual(Array.from({ length: 9 }, (_, i) => `2026-12-${String(6 + i).padStart(2, '0')}`));
    expect(days.every((q) => q.campaignId === 'prova-aoc' && q.priority === 1 && !q.optional)).toBe(true);
  });

  it('guarda meta, entrega e critério de cada dia', () => {
    const d1 = days[0]!;
    expect(d1.title).toBe('Dia 1 · MIPS I: formatos e decodificação');
    expect(d1.description).toMatch(/^decodificar e codificar qualquer instrução R\/I\/J/);
    expect(d1.deliverable).toMatch(/^folha com a AP2 Q4 resolvida em tabela/);
    expect(d1.criterion).toBe('você acertar a AP2 Q4 inteira em ≤ 25 min');
    expect(d1.fields?.map((f) => f.label)).toEqual(['Teoria', 'Provas']);
    // Dia 9 não tem critério no arquivo: fica sem, não é inventado.
    expect(days[8]!.criterion).toBeUndefined();
  });

  it('transforma provas e inéditas em subtarefas sugeridas', () => {
    expect(days[0]!.suggestedSubtasks).toEqual([
      'AP2 Q4 (a–d)',
      'AP Extra Q4 (a, b)',
      'Inédita 1: Decodifique 0x02328020.',
      'Inédita 2: Codifique em hexa: lw $t2, 12($s3) e beq $t0, $t1, -3.',
    ]);
    // 'Inéditas (verifique rodando no simulador **MARS**)' tem negrito dentro do rótulo.
    expect(days[1]!.suggestedSubtasks.filter((s) => s.startsWith('Inédita'))).toHaveLength(3);
    expect(days[4]!.suggestedSubtasks.at(-1)).toMatch(/^Simulado 1 \(90 min, cronometrado\): AP2 Q4/);
    expect(days[8]!.suggestedSubtasks).toEqual([
      'Simulado 2 (2h, cronometrado, sem consulta), montado com uma questão por tema',
      'Correção imediata pelo gabarito (seção 5)',
      'Tarde: refazer só os itens do caderno de erros que ainda estão abertos',
      'Noite (leve, 30 min): reler o cartão de fórmulas. Dormir cedo',
    ]);
  });

  it('liga o gabarito aos dias, sem copiá-lo para o texto da missão', () => {
    expect(days[0]!.answerKeys).toEqual(['ref:aoc:gabarito:ap2', 'ref:aoc:gabarito:ap-extra', 'ref:aoc:gabarito:ineditas:d1']);
    expect(days[5]!.answerKeys).toEqual(['ref:aoc:gabarito:ap4', 'ref:aoc:gabarito:2va', 'ref:aoc:gabarito:ineditas:d6']);
    const ap2 = plan.references.find((r) => r.key === 'ref:aoc:gabarito:ap2')!;
    expect(ap2.kind).toBe('answer');
    expect(ap2.text).toContain('Loop: beq  $t0, $zero, Fim'); // código preservado na íntegra
    // O gabarito não vira observação nem regra do dia.
    expect(plan.notes.some((n) => /0x8E6A000C|addi \$v0/.test(n.text))).toBe(false);
    expect(days.some((q) => q.description.includes('0x8E6A000C') || q.fields?.some((f) => f.text.includes('0x8E6A000C')))).toBe(false);
  });

  it('preserva as demais seções como material de apoio', () => {
    const titles = plan.references.filter((r) => r.kind === 'material').map((r) => r.title);
    expect(titles).toEqual(['Apresentação', 'O que as provas anteriores mostram', 'Rotina diária (~3h, adaptável)', 'Painel de acompanhamento', 'Gabarito de conferência']);
  });

  it('cria a campanha e o período de preparação', () => {
    expect(plan.campaigns).toEqual([expect.objectContaining({ id: 'prova-aoc', name: 'Avaliação Final de AOC' })]);
    expect(plan.campaigns[0]!.goal).toMatch(/^Prova: terça, 15\/12\/2026 · Período de preparo/);
    const prep = plan.weeks.find((w) => w.kind === 'prep')!;
    expect(prep).toMatchObject({ short: 'AOC', title: 'Preparação AOC', start: '2026-12-06', end: '2026-12-14' });
  });

  it('confere o painel de acompanhamento (sem avisos quando bate)', () => {
    expect(plan.warnings.filter((w) => w.includes('painel'))).toEqual([]);
    const broken = loadAllFixtures().map((f) => (f.path.startsWith('cronograma-AOC') ? { ...f, text: f.text.replace('| 9 | 14/12 |', '| 9 | 15/12 |') } : f));
    const p2 = parseDocuments(broken, OPTS);
    expect(p2.warnings.some((w) => w.includes('no painel, o Dia 9 está em 15/12'))).toBe(true);
  });

  it('faz do dia da prova um descanso, com as dicas do dia', () => {
    expect(plan.events.find((e) => e.kind === 'exam')).toMatchObject({ title: 'Prova de AOC', start: '2026-12-15', end: '2026-12-15' });
    expect(isRestDay(plan, settings, '2026-12-15')).toBe(true);
    expect(restReason(plan, settings, '2026-12-15')).toBe('Prova de AOC');
    expect(isRestDay(plan, settings, '2026-12-16')).toBe(false);
    const quests = dailyQuestsFor('2026-12-15', plan, settings);
    expect(quests.length).toBeGreaterThan(0);
    expect(quests.every((q) => q.optional && q.restDay)).toBe(true);
    expect(plan.notes.filter((n) => n.date === '2026-12-15')).toHaveLength(4);
  });

  it('o prazo de um dia é o próprio dia; a grade continua começando em 15/12', () => {
    const views = allQuestViews({ plan, progress: {}, settings, today: '2026-12-08' });
    const status = (k: string) => views.find((v) => v.quest.key === k)!;
    expect(status('wq:aoc:d1')).toMatchObject({ deadline: '2026-12-06', status: 'late' });
    expect(status('wq:aoc:d3').status).toBe('not_started');
    expect(dailyQuestsFor('2026-12-06', plan, settings)).toEqual([]);
    expect(planRange(plan, settings).start).toBe('2026-12-06');
  });
});

describe('Prólogo N', () => {
  const plan = fullPlan();

  it('lê as três semanas do prólogo e renumera antes da Semana 1', () => {
    const special = plan.weeks.filter((w) => w.kind !== 'week').map((w) => [w.number, w.short, w.start, w.end]);
    expect(special).toEqual([
      [-3, 'AOC', '2026-12-06', '2026-12-14'],
      [-2, 'P1', '2026-12-15', '2026-12-20'],
      [-1, 'P2', '2026-12-21', '2026-12-27'],
      [0, 'P3', '2026-12-28', '2027-01-03'],
    ]);
    expect(plan.weeks.filter((w) => w.kind === 'week').map((w) => w.number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(plan.warnings.filter((w) => /começa antes|aparece mais de uma vez/.test(w))).toEqual([]);
  });

  it('usa chaves estáveis por prólogo e liga o Radar v0 ao Radar v1', () => {
    const p1 = plan.weeklyQuests.filter((q) => q.key.startsWith('wq:p1:')).map((q) => q.key);
    expect(p1).toEqual(['wq:p1:ia', 'wq:p1:ingles', 'wq:p1:esp32', 'wq:p1:tailandes', 'wq:p1:p3']);
    const q = (k: string) => plan.weeklyQuests.find((x) => x.key === k)!;
    expect(q('wq:p1:ia')).toMatchObject({ week: -2, title: 'Radar v0, parte 1', silver: 'coleta manual de uma categoria salva em JSON' });
    expect(q('wq:p1:ia').deliverable).toBe('script rodando + 20 papers salvos + commit');
    expect(q('wq:p2:ia').dependsOn).toContain('wq:p1:ia');
    expect(q('wq:s1:ia').dependsOn).toContain('wq:p3:ia');
  });

  it('transforma "Festas" em observação da semana, não em missão', () => {
    expect(plan.weeklyQuests.some((q) => q.trackLabel === 'Festas')).toBe(false);
    expect(plan.notes.find((n) => n.key === 'note:p2:festas')).toMatchObject({ trackKey: 'nota', week: -1, text: '24/12 e 25/12 podem ser feitos no modo MVE.' });
  });

  it('liga as metas do prólogo às sessões da grade', () => {
    const ia = dailyQuestsFor('2026-12-16', plan, settings).find((d) => d.slot.trackKey === 'ia');
    expect(ia?.weeklyQuest?.key).toBe('wq:p1:ia');
  });

  it('monta o mapa em ordem: preparação, prólogos, semanas', () => {
    const r = regions(plan, settings);
    expect(r.map((x) => [x.key, x.kind])).toEqual([
      ['region:aoc', 'prep'],
      ['region:p1', 'prologue'],
      ['region:p2', 'prologue'],
      ['region:p3', 'prologue'],
      ['region:s1', 'week'],
      ['region:s2', 'week'],
      ['region:s3', 'week'],
      ['region:s4', 'week'],
      ['region:s5', 'week'],
      ['region:s6', 'week'],
    ]);
  });
});

describe('correções do parser', () => {
  it('escolhe como plano geral o documento que aponta para os outros, não o primeiro em ordem alfabética', () => {
    const files = [
      ...loadAllFixtures(),
      { path: 'dev/anotacoes.md', text: 'Comandos que eu sempre esqueço.\n\nUm texto qualquer sem links.' },
      { path: 'a primeira nota.md', text: 'Texto corrido que viria antes em ordem alfabética.' },
    ];
    const plan = parseDocuments(files, OPTS);
    expect(plan.overview?.file).toBe('plano de férias.md');
    const other = plan.notes.filter((n) => n.source.file === 'anotacoes.md' || n.source.file === 'a primeira nota.md');
    expect(other.length).toBeGreaterThan(0);
    expect(other.every((n) => n.trackKey === 'doc')).toBe(true);
  });

  it('trata blocos de código como literais e ignora separadores', () => {
    const blocks = tokenize('## Título\n\n```bash\n# não é título\ngit push\n```\n\n---\n\nTexto.');
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'code', 'paragraph']);
    expect(blocks[1]).toMatchObject({ lang: 'bash', text: '# não é título\ngit push' });
  });

  it('mantém o plano antigo funcionando (sem prólogo nem roteiro)', () => {
    const base = parseDocuments(loadAllFixtures().filter((f) => !/AOC|prólogo/.test(f.path)), OPTS);
    expect(base.weeks.every((w) => w.kind === 'week')).toBe(true);
    expect(regions(base, settings)[0]).toMatchObject({ key: 'region:prologo', kind: 'prologue', start: '2026-12-15', end: '2027-01-03' });
  });
});

describe('planos gravados por versões anteriores', () => {
  it('são completados ao carregar, sem perder nada', () => {
    const current = fullPlan();
    const old = JSON.parse(JSON.stringify(current)) as Record<string, unknown> & { weeks: Record<string, unknown>[] };
    delete old.campaigns;
    delete old.references;
    for (const w of old.weeks) {
      delete w.kind;
      delete w.short;
    }
    const fixed = normalizePlan(old as unknown as Plan);
    expect(fixed.campaigns).toEqual([]);
    expect(fixed.references).toEqual([]);
    expect(fixed.weeks.find((w) => w.number === 1)).toMatchObject({ kind: 'week', short: 'S1' });
    expect(normalizePlan(current)).toEqual(current);
  });
});
