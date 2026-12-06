import { describe, expect, it } from 'vitest';
import { tokenize } from '../src/parser/blocks';
import { parseDuration, splitTopLevel, stripInline } from '../src/parser/inline';
import { parseActivity } from '../src/parser/recognize/schedule';
import { detectProject, suggestSubtasks } from '../src/parser/recognize/weeks';
import { parseDocuments } from '../src/parser';
import { OPTS, realPlan } from './helpers';

const plan = realPlan();
const quest = (key: string) => {
  const q = plan.weeklyQuests.find((x) => x.key === key);
  if (!q) throw new Error(`missão ${key} não encontrada`);
  return q;
};

describe('tokenizer', () => {
  it('reconhece títulos, listas, tabelas e parágrafos com a linha de origem', () => {
    const blocks = tokenize('## T\r\n\r\npar 1\npar 2\n\n- [ ] a\n  - b\n\n|x|y|\n|---|---|\n|1|2 \\| 3|\n');
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'list', 'table']);
    const list = blocks[2]!;
    expect(list.type === 'list' && list.items.map((i) => [i.text, i.indent, i.checked])).toEqual([
      ['a', 0, false],
      ['b', 2, undefined],
    ]);
    const table = blocks[3]!;
    expect(table.type === 'table' && table.rows[0]!.cells).toEqual(['1', '2 | 3']);
    expect(table.line).toBe(9);
  });
});

describe('utilitários de texto', () => {
  it('remove marcação inline', () => {
    expect(stripInline('**Tarde:** _evals_ do `log.md` [[grade semanal]]')).toBe('Tarde: evals do log.md grade semanal');
    expect(stripInline('precision@5 e snake_case_name')).toBe('precision@5 e snake_case_name');
  });
  it('lê durações', () => {
    expect([parseDuration('30'), parseDuration('2h30'), parseDuration('1h'), parseDuration('20 min')]).toEqual([30, 150, 60, 20]);
  });
  it('divide respeitando parênteses', () => {
    expect(splitTopLevel('a (b, c), d', ', ')).toEqual(['a (b, c)', 'd']);
  });
  it('detecta projetos', () => {
    expect(detectProject('Radar v1, ranqueamento')).toEqual({ name: 'Radar', version: 1 });
    expect(detectProject('Ask my Papers v0, RAG')).toEqual({ name: 'Ask my Papers', version: 0 });
    expect(detectProject('"Lâmpada de promoção"')).toEqual({ name: 'Lâmpada de promoção' });
    expect(detectProject('ambiente pronto, LED')).toBeUndefined();
  });
  it('só sugere subtarefas de enumerações com 3+ itens curtos', () => {
    expect(suggestSubtasks('Wi-Fi + requisição HTTP a uma API pública (hora ou clima), resposta no serial')).toEqual([]);
    expect(suggestSubtasks('_evals_ do Radar. Rotular 50 papers (relevante/não), medir precision@5 e comparar 2 prompts ou modelos')).toEqual([
      'Rotular 50 papers (relevante/não)',
      'Medir precision@5',
      'Comparar 2 prompts ou modelos',
    ]);
  });
});

describe('atividades da grade', () => {
  const ctx = { file: 'g.md', line: 1, weekday: 0, block: 1 };
  it.each([
    ['20:00 Inglês 30 (speaking journal)', { start: '20:00', trackKey: 'ingles', durationMin: 30, detail: 'speaking journal' }],
    ['10:15–12:45 IA 2h30 (pausa no meio)', { start: '10:15', end: '12:45', trackKey: 'ia', durationMin: 150 }],
    ['19:00 Inglês MVE 10', { trackKey: 'ingles', mve: true, durationMin: 10 }],
    ['**Tarde:** P3 rotativo 1h30 (lazer ativo)', { period: 'Tarde', trackKey: 'p3', durationMin: 90, optional: true }],
    ['Tarde: **P3 rotativo 1h30** (lazer ativo)', { period: 'Tarde', trackKey: 'p3', durationMin: 90 }],
    ['17:10 _Buffer_ 30 (repõe o que faltou ou folga)', { trackKey: 'buffer', kind: 'buffer', optional: true }],
    ['**Noite livre**', { trackKey: 'livre', kind: 'free' }],
    ['11:50 IA 45 (deploy + página no site)', { trackKey: 'ia', mentions: ['site'] }],
    ['19:30 revisão semanal 20', { trackKey: 'revisao', durationMin: 20, optional: false }],
  ])('%s', (text, expected) => {
    expect(parseActivity(text, ctx)?.slot).toMatchObject(expected);
  });
  it('ignora células vazias', () => {
    expect(parseActivity('—', ctx)).toBeUndefined();
  });
});

describe('importação dos arquivos reais', () => {
  it('classifica os 3 documentos', () => {
    const kinds = Object.fromEntries(plan.docs.map((d) => [d.name, d.kinds]));
    expect(kinds).toEqual({
      'cronograma semanal.md': ['schedule'],
      'detalhamento das semanas.md': ['weeks'],
      'plano de férias.md': ['overview'],
    });
  });

  it('identifica as 6 semanas com datas em 2027', () => {
    expect(plan.weeks.map((w) => [w.number, w.start, w.end])).toEqual([
      [1, '2027-01-04', '2027-01-10'],
      [2, '2027-01-11', '2027-01-17'],
      [3, '2027-01-18', '2027-01-24'],
      [4, '2027-01-25', '2027-01-31'],
      [5, '2027-02-01', '2027-02-07'],
      [6, '2027-02-08', '2027-02-14'],
    ]);
    expect(plan.weeks[4]!.note).toBe('semana com folga para o Carnaval (~06–09/02)');
  });

  it('extrai o Carnaval como evento aproximado', () => {
    expect(plan.events).toEqual([expect.objectContaining({ kind: 'carnival', start: '2027-02-06', end: '2027-02-09', approximate: true })]);
  });

  it('cria uma missão por bullet, sem perder nenhum', () => {
    // 4+4+4+4+4+4 bullets de trilha + 1 bullet de Carnaval (vira observação)
    expect(plan.weeklyQuests).toHaveLength(24);
    expect(plan.notes.some((n) => n.trackKey === 'carnaval' && n.week === 5)).toBe(true);
    const perWeek = [1, 2, 3, 4, 5, 6].map((w) => plan.weeklyQuests.filter((q) => q.week === w).map((q) => q.trackKey));
    expect(perWeek).toEqual([
      ['ia', 'esp32', 'tailandes', 'site'],
      ['ia', 'esp32', 'tailandes', 'site'],
      ['ia', 'esp32', 'tailandes', 'p3'],
      ['ia', 'esp32', 'tailandes', 'p3'],
      ['ia', 'esp32', 'tailandes', 'p3'],
      ['ia', 'esp32', 'tailandes', 'ingles'],
    ]);
  });

  it('guarda texto original, origem e campos extraídos', () => {
    const q = quest('wq:s1:esp32');
    expect(q.source).toEqual({ file: 'detalhamento das semanas.md', line: 4 });
    expect(q.raw).toContain('Entregável: vídeo de 15 s + commit.');
    expect(q.deliverable).toBe('vídeo de 15 s + commit');
    expect(q.description).toBe('ambiente pronto, LED, botão, monitor serial e PWM (LED que "respira")');
    expect(q.suggestedSubtasks).toEqual(['Ambiente pronto', 'LED', 'Botão', 'Monitor serial', 'PWM (LED que "respira")']);

    const ia2 = quest('wq:s2:ia');
    expect(ia2.silver).toBe('25 papers, 1 comparação');
    expect(ia2.deliverable).toBe('tabela de resultados no README');
    expect(ia2.priority).toBe(1);
  });

  it('gera títulos curtos sem alterar o texto', () => {
    expect(quest('wq:s1:ia').title).toBe('Radar v1');
    expect(quest('wq:s4:esp32').title).toBe('Lâmpada de promoção');
    expect(quest('wq:s1:site').title.startsWith('v0 no ar')).toBe(true);
    expect(quest('wq:s2:ia').title).toBe('Evals do Radar');
  });

  it('identifica projetos e cadeias', () => {
    expect(quest('wq:s1:ia').project).toEqual({ name: 'Radar', version: 1 });
    expect(quest('wq:s2:ia').project).toEqual({ name: 'Radar' });
    expect(quest('wq:s3:ia').project).toEqual({ name: 'Preço Certo', version: 0 });
    expect(quest('wq:s4:esp32').project).toEqual({ name: 'Lâmpada de promoção' });
    expect(quest('wq:s5:esp32').project).toEqual({ name: 'Lâmpada de promoção' });
    expect(quest('wq:s6:ia').project).toEqual({ name: 'Ask my Papers', version: 1 });
  });

  it('sugere as dependências implícitas', () => {
    expect(quest('wq:s2:ia').dependsOn).toEqual(['wq:s1:ia']);
    expect(quest('wq:s4:ia').dependsOn).toEqual(['wq:s3:ia']);
    expect(quest('wq:s4:esp32').dependsOn).toEqual(['wq:s4:ia']); // lâmpada consulta o /status
    expect(quest('wq:s5:ia').dependsOn).toEqual(['wq:s2:ia']); // RAG sobre os papers do Radar
    expect(quest('wq:s5:esp32').dependsOn).toEqual(['wq:s4:esp32']);
  });

  it('classifica P3 de pós-graduação na campanha de Pós', () => {
    expect(quest('wq:s4:p3').campaignId).toBe('pos');
    expect(quest('wq:s5:p3').campaignId).toBe('pos');
    expect(quest('wq:s3:p3').campaignId).toBe('oficios');
  });

  it('lê a grade e confere com as frequências declaradas', () => {
    const sessions = plan.slots.filter((s) => s.kind === 'session');
    const days = (track: string) => new Set(sessions.filter((s) => s.trackKey === track).map((s) => s.weekday)).size;
    expect([days('ingles'), days('ia'), days('esp32'), days('tailandes')]).toEqual([7, 7, 3, 4]);
    expect(plan.declaredFrequencies).toMatchObject({ Inglês: '7x', IA: '7x', ESP32: '3x', Tailandês: '4x', site: '1x', P3: '1–2x' });
    expect(plan.warnings.filter((w) => w.includes('frequência'))).toEqual([]);
  });

  it('monta o dia de sábado inteiro', () => {
    const sat = plan.slots.filter((s) => s.weekday === 6 && s.kind !== 'habit');
    expect(sat.map((s) => [s.label, s.start, s.durationMin, s.kind])).toEqual([
      ['Inglês', '09:30', 30, 'session'],
      ['IA', '10:15', 150, 'session'],
      ['ESP32', '15:00', 90, 'session'],
      ['Tailandês', '16:45', 20, 'session'],
      ['Buffer', '17:10', 30, 'buffer'],
      ['Noite livre', undefined, undefined, 'free'],
    ]);
  });

  it('transforma o hábito do livro em missão diária opcional', () => {
    const habits = plan.slots.filter((s) => s.kind === 'habit');
    expect(habits).toHaveLength(7);
    expect(habits[0]).toMatchObject({ trackKey: 'livro', durationMin: 20, optional: true });
  });

  it('preserva as regras como observações', () => {
    const texts = plan.notes.map((n) => n.text);
    expect(texts.some((t) => t.startsWith('Dias úteis: 18h00–20h00'))).toBe(true);
    expect(plan.notes.find((n) => n.trackKey === 'tailandes')?.text).toContain('comece pelo alfabeto');
    expect(plan.notes.find((n) => n.title === 'Pós-graduação')).toMatchObject({ trackKey: 'pos', group: 'P3 sem virar obrigação' });
  });

  it('lê o plano geral e sugere a data de início', () => {
    expect(plan.overview?.paragraphs).toHaveLength(4);
    expect(plan.overview?.suggestedStart).toBe('2026-12-15');
  });

  it('avisa sobre o link [[grade semanal]] sem arquivo correspondente (A3)', () => {
    expect(plan.warnings).toContain('plano de férias.md — o link [[grade semanal]] não corresponde a nenhum arquivo importado.');
  });

  it('tem chaves únicas', () => {
    for (const list of [plan.weeklyQuests, plan.slots, plan.notes]) {
      const keys = list.map((x) => x.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe('estruturas diferentes', () => {
  it('importa checkboxes de um documento qualquer', () => {
    const p = parseDocuments([{ path: 'estudos/ideias.md', text: '# Saúde\n- [ ] Caminhar 30 min\n- [x] Marcar dentista\n' }], OPTS);
    expect(p.genericQuests.map((g) => [g.title, g.checked, g.headingPath])).toEqual([
      ['Caminhar 30 min', false, ['Saúde']],
      ['Marcar dentista', true, ['Saúde']],
    ]);
  });

  it('aceita semanas com intervalo atravessando o mês e sub-bullets como subtarefas', () => {
    const md = '## Semana 0 (28/12–03/01)\n- **IA:** revisar Python\n  - listas\n  - dicionários\n- **Violino:** afinar\n';
    const p = parseDocuments([{ path: 'x.md', text: md }], OPTS);
    expect(p.weeks[0]).toMatchObject({ start: '2026-12-28', end: '2027-01-03' });
    expect(p.weeklyQuests[0]!.suggestedSubtasks).toEqual(['listas', 'dicionários']);
    expect(p.weeklyQuests[1]).toMatchObject({ trackKey: 'outros', campaignId: 'outros' });
    expect(p.warnings.some((w) => w.includes('Violino'))).toBe(true);
  });

  it('ignora arquivos que não são .md', () => {
    const p = parseDocuments([{ path: 'imagem.png', text: '...' }], OPTS);
    expect(p.docs).toHaveLength(0);
  });
});
