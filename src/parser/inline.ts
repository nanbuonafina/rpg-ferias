// Utilitários de texto em linha: remover marcação, durações, divisão respeitando parênteses/aspas.

/** Remove marcação inline (negrito, itálico, código, wikilinks, links), mantendo o texto. */
export function stripInline(md: string): string {
  return md
    .replace(/[  ]/g, ' ') // espaços não separáveis (o Obsidian insere alguns)
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[\s(“"'])([*_])(?!\s)(.+?)(?<!\s)\2(?=$|[\s).,;:!?”"'])/g, '$1$3')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function wikilinks(md: string): string[] {
  return [...md.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)].map((m) => m[1]!.trim());
}

/** '30' → 30, '2h30' → 150, '1h' → 60, '20 min' → 20. */
export function parseDuration(token: string): number | undefined {
  const t = token.trim().toLowerCase();
  let m = /^(\d+)\s*(?:min)?$/.exec(t);
  if (m) return Number(m[1]);
  m = /^(\d+)h(\d{1,2})?$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2] ?? 0);
  return undefined;
}

export function minutesBetween(start: string, end: string): number | undefined {
  const a = /^(\d{1,2})[:h](\d{2})$/.exec(start);
  const b = /^(\d{1,2})[:h](\d{2})$/.exec(end);
  if (!a || !b) return undefined;
  const diff = Number(b[1]) * 60 + Number(b[2]) - (Number(a[1]) * 60 + Number(a[2]));
  return diff > 0 ? diff : undefined;
}

export function normalizeTime(t: string): string {
  const m = /^(\d{1,2})[:h](\d{2})$/.exec(t);
  return m ? `${m[1]!.padStart(2, '0')}:${m[2]}` : t;
}

/**
 * Divide `text` em `separator` apenas no nível superior (fora de parênteses, colchetes e aspas).
 * `separator` é uma string literal.
 */
export function splitTopLevel(text: string, separator: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let inQuote = false;
  let current = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '"' || ch === '“' || ch === '”') inQuote = ch === '“' ? true : ch === '”' ? false : !inQuote;
    else if (!inQuote && (ch === '(' || ch === '[')) depth++;
    else if (!inQuote && (ch === ')' || ch === ']')) depth = Math.max(0, depth - 1);
    if (depth === 0 && !inQuote && text.startsWith(separator, i)) {
      out.push(current);
      current = '';
      i += separator.length - 1;
      continue;
    }
    current += ch;
  }
  out.push(current);
  return out.map((s) => s.trim()).filter((s) => s.length > 0);
}

/** Divide em frases ('. ' no nível superior), mantendo o ponto final fora. */
export function sentences(text: string): string[] {
  return splitTopLevel(text.trim().replace(/\.$/, ''), '. ').map((s) => s.replace(/\.$/, '').trim());
}

/** Conta palavras ignorando o conteúdo entre parênteses. */
export function wordCount(text: string): number {
  return text.replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(Boolean).length;
}

export function truncateWords(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\s]+$/, '') + '…';
}

export function capitalize(text: string): string {
  return text ? text[0]!.toLocaleUpperCase('pt-BR') + text.slice(1) : text;
}

export function slug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

/** Separa '**Rótulo:** texto', '**Rótulo**: texto' ou 'Rótulo: texto' (rótulo curto). */
export function splitLabel(md: string): { label?: string; body: string } {
  let m = /^\*\*([^*]+?):\*\*\s*(.*)$/s.exec(md);
  if (m) return { label: m[1]!.trim(), body: m[2]!.trim() };
  m = /^\*\*([^*]+?)\*\*\s*:\s*(.*)$/s.exec(md);
  if (m) return { label: m[1]!.trim(), body: m[2]!.trim() };
  m = /^([^:*_`[\]]{1,32}):\s+(.*)$/s.exec(md);
  if (m && !/\d{1,2}$/.test(m[1]!)) return { label: m[1]!.trim(), body: m[2]!.trim() };
  return { body: md.trim() };
}
