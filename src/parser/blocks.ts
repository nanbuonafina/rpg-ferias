// Tokenizer de Markdown baseado em linhas. Reconhece só o que os planejamentos usam:
// títulos, listas (com checkbox e aninhamento), tabelas GFM, blocos de código e parágrafos. Cada bloco guarda a linha de origem.

export interface ListItem {
  text: string;
  indent: number;
  line: number;
  checked?: boolean;
}

export interface TableRow {
  cells: string[];
  line: number;
}

export type Block =
  | { type: 'heading'; level: number; text: string; line: number }
  | { type: 'list'; items: ListItem[]; line: number }
  | { type: 'table'; header: string[]; rows: TableRow[]; line: number }
  | { type: 'paragraph'; text: string; line: number }
  | { type: 'code'; lang: string; text: string; line: number };

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const LIST_ITEM = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
const CHECKBOX = /^\[( |x|X)\]\s+(.*)$/;
const HR = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const FENCE =/^\s{0,3}(`{3,}|~{3,})\s*([\w-]*)/;
const TABLE_SEP = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

export function splitTableRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  const s = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && s[i + 1] === '|') {
      current += '|';
      i++;
    } else if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function tokenize(markdown: string): Block[] {
  const lines = markdown.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i] ?? '';
    const lineNo = i + 1;

    // Linha vazia ou separador horizontal ('---'): não carregam conteúdo.
    if (raw.trim() === '' || HR.test(raw)) {
      i++;
      continue;
    }

    // Bloco de código: o conteúdo é literal (um '#' lá dentro não é título).
    const fence = FENCE.exec(raw);
    if (fence) {
      const marker = fence[1]!;
      const body: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith(marker)) body.push(lines[i++]!);
      i++; // fecha (ou fim do arquivo)
      blocks.push({ type: 'code', lang: fence[2] ?? '', text: body.join('\n'), line: lineNo });
      continue;
    }

    const heading = HEADING.exec(raw);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1]!.length, text: heading[2]!, line: lineNo });
      i++;
      continue;
    }

    if (raw.trim().startsWith('|') && TABLE_SEP.test(lines[i + 1] ?? '')) {
      const header = splitTableRow(raw);
      const rows: TableRow[] = [];
      i += 2;
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) {
        rows.push({ cells: splitTableRow(lines[i]!), line: i + 1 });
        i++;
      }
      blocks.push({ type: 'table', header, rows, line: lineNo });
      continue;
    }

    if (LIST_ITEM.test(raw)) {
      const items: ListItem[] = [];
      while (i < lines.length) {
        const l = lines[i] ?? '';
        const m = LIST_ITEM.exec(l);
        if (m) {
          let text = m[2]!;
          let checked: boolean | undefined;
          const cb = CHECKBOX.exec(text);
          if (cb) {
            checked = cb[1] !== ' ';
            text = cb[2]!;
          }
          items.push({ text, indent: m[1]!.replace(/\t/g, '    ').length, line: i + 1, checked });
          i++;
        } else if (l.trim() !== '' && /^\s{2,}/.test(l) && items.length) {
          // Linha de continuação de um item.
          items[items.length - 1]!.text += ' ' + l.trim();
          i++;
        } else {
          break;
        }
      }
      blocks.push({ type: 'list', items, line: lineNo });
      continue;
    }

    // Parágrafo: linhas consecutivas até linha vazia ou outro tipo de bloco.
    const start = i;
    const parts: string[] = [];
    while (i < lines.length) {
      const l = lines[i] ?? '';
      if (l.trim() === '' || HEADING.test(l) || LIST_ITEM.test(l) || FENCE.test(l) || HR.test(l)) break;
      if (l.trim().startsWith('|') && TABLE_SEP.test(lines[i + 1] ?? '')) break;
      parts.push(l.trim());
      i++;
    }
    blocks.push({ type: 'paragraph', text: parts.join('\n'), line: start + 1 });
  }

  return blocks;
}
