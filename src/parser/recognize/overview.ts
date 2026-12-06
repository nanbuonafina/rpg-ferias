// Plano geral (texto corrido) e checkboxes genéricos de documentos não estruturados.
import { MONTHS, resolveYear } from '../../domain/calendar';
import { campaignFor, classifyTrack, normalize } from '../../domain/config';
import { hashText } from '../../domain/hash';
import type { GenericQuest, Overview } from '../../domain/types';
import type { Block } from '../blocks';
import { slug, stripInline, wikilinks } from '../inline';

const MONTHS_NORM = MONTHS.map((m) => normalize(m));

export function recognizeOverview(file: string, blocks: Block[], markdown: string, today: string): Overview {
  const paragraphs = blocks.filter((b) => b.type === 'paragraph').map((b) => stripInline(b.text));
  let suggestedStart: string | undefined;
  const text = normalize(stripInline(markdown));
  const m = /(?:dia\s+)?(\d{1,2})\s+de\s+([a-z]+)/.exec(text);
  if (m) {
    const month = MONTHS_NORM.indexOf(m[2]!) + 1;
    if (month > 0) suggestedStart = resolveYear(Number(m[1]), month, today);
  }
  return { file, paragraphs, suggestedStart, links: wikilinks(markdown) };
}

export function recognizeGeneric(file: string, blocks: Block[], skipLines: Set<number>): GenericQuest[] {
  const out: GenericQuest[] = [];
  const path: { level: number; text: string }[] = [];
  const seen = new Map<string, number>();

  for (const block of blocks) {
    if (block.type === 'heading') {
      while (path.length && path[path.length - 1]!.level >= block.level) path.pop();
      path.push({ level: block.level, text: stripInline(block.text) });
      continue;
    }
    if (block.type !== 'list') continue;
    for (const item of block.items) {
      if (item.checked === undefined || skipLines.has(item.line)) continue;
      const headingPath = path.map((p) => p.text);
      const title = stripInline(item.text);
      const context = headingPath.join(' ');
      const { def } = classifyTrack(headingPath[headingPath.length - 1] ?? '');
      const base = `gq:${slug(file)}:${slug(title)}`;
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      out.push({
        key: n > 1 ? `${base}-${n}` : base,
        title,
        headingPath,
        checked: item.checked,
        trackKey: def.key,
        campaignId: campaignFor(def.key, `${context} ${title}`),
        category: def.category,
        priority: def.priority,
        raw: item.text,
        source: { file, line: item.line },
        hash: hashText(item.text),
      });
    }
  }
  return out;
}
