import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDocuments, type InputFile } from '../src/parser';

export const FIXTURES = join(import.meta.dirname, 'fixtures');

export function loadFixtures(): InputFile[] {
  return readdirSync(FIXTURES)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ path: f, text: readFileSync(join(FIXTURES, f), 'utf8') }));
}

/** Fixtures + extras (roteiro da prova de AOC e Prólogo), como na pasta real. */
export function loadAllFixtures(): InputFile[] {
  const extra = join(FIXTURES, 'extra');
  return [
    ...loadFixtures(),
    ...readdirSync(extra)
      .filter((f) => f.endsWith('.md'))
      .map((f) => ({ path: f, text: readFileSync(join(extra, f), 'utf8') })),
  ];
}

export function fullPlan() {
  return parseDocuments(loadAllFixtures(), OPTS);
}

export const OPTS ={ today: '2026-12-06', anchor: '2026-12-15' };

export function realPlan() {
  return parseDocuments(loadFixtures(), OPTS);
}
