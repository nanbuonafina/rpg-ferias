import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, eachDay, resolveYear, weekdayOf } from '../src/domain/calendar';
import { classifyTrack, mentionedTracks, campaignFor } from '../src/domain/config';

describe('calendário', () => {
  it('confirma as datas do plano', () => {
    expect(weekdayOf('2026-12-15')).toBe(2); // terça, início das férias
    expect(weekdayOf('2027-01-04')).toBe(1); // segunda, Semana 1
    expect(weekdayOf('2027-02-14')).toBe(0); // domingo, fim da Semana 6
  });

  it('soma dias atravessando a virada do ano', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-15', '2027-01-04')).toBe(20);
    expect(eachDay('2027-01-04', '2027-01-10')).toHaveLength(7);
  });

  it('resolve o ano de datas sem ano a partir do início das férias', () => {
    expect(resolveYear(4, 1, '2026-12-15')).toBe('2027-01-04');
    expect(resolveYear(20, 12, '2026-12-15')).toBe('2026-12-20');
    expect(resolveYear(1, 12, '2026-12-15')).toBe('2026-12-01');
  });
});

describe('classificação de trilhas', () => {
  it.each([
    ['IA', 'ia'],
    ['Tailandês', 'tailandes'],
    ['P3 (domingo)', 'p3'],
    ['P3 rotativo', 'p3'],
    ['_Buffer_', 'buffer'],
    ['revisão semanal', 'revisao'],
    ['Noite livre', 'livre'],
    ['Cerâmica fria / crochê / desenho', 'p3'],
    ['Pós-graduação', 'pos'],
  ])('%s → %s', (label, key) => {
    expect(classifyTrack(label).def.key).toBe(key);
  });

  it('marca rótulos desconhecidos', () => {
    expect(classifyTrack('Violino').known).toBe(false);
  });

  it('acha trilhas citadas em detalhes', () => {
    expect(mentionedTracks('deploy + página no site', 'ia')).toEqual(['site']);
    expect(mentionedTracks('speaking journal', 'ingles')).toEqual([]);
  });

  it('manda a P3 de pós-graduação para a campanha de Pós', () => {
    expect(campaignFor('p3', 'sprint de pós, parte 1')).toBe('pos');
    expect(campaignFor('p3', 'começar a primeira peça de crochê')).toBe('oficios');
  });
});
