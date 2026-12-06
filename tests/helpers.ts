import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseDocuments, type InputFile } from '../src/parser';

export const FIXTURES = join(import.meta.dirname, 'fixtures');

export function loadFixtures(): InputFile[] {
  return readdirSync(FIXTURES)
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ path: f, text: readFileSync(join(FIXTURES, f), 'utf8') }));
}

export const OPTS = { today: '2026-12-06', anchor: '2026-12-15' };

export function realPlan() {
  return parseDocuments(loadFixtures(), OPTS);
}
