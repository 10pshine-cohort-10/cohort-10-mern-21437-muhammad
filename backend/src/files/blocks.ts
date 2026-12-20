import { Parser } from 'htmlparser2';

export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  href?: string;
}

export type BlockKind = 'heading' | 'paragraph' | 'listItem' | 'code' | 'rule';

export interface Block {
  kind: BlockKind;
  /** 1-3 for headings */
  level?: number;
  quote: boolean;
  /** list nesting depth, 1 for a top level list */
  depth: number;
  ordered: boolean;
  /** 1-based position inside an ordered list */
  index: number;
  runs: Run[];
}

interface ListState {
  ordered: boolean;
  count: number;
}

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const BLOCK_TAGS = new Set(['p', 'li', 'pre', ...HEADINGS]);

/**
 * Flattens the (already sanitised) note HTML into simple blocks of styled text.
 * The PDF and Markdown exports both work from this, so they agree on structure.
 */
export function htmlToBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  const lists: ListState[] = [];
  let quoteDepth = 0;
  let inPre = false;
  let current: Block | null = null;
  let pendingItem: { ordered: boolean; index: number; depth: number } | null = null;
  let headingLevel = 0;

  const format = { bold: 0, italic: 0, underline: 0, strike: 0, code: 0 };
  const links: string[] = [];

  const startBlock = (kind: BlockKind, level?: number): void => {
    flush();
    const item = kind === 'paragraph' || kind === 'code' ? pendingItem : null;
    if (item) pendingItem = null;
    current = {
      kind: item ? 'listItem' : kind,
      level,
      quote: quoteDepth > 0,
      depth: item?.depth ?? 0,
      ordered: item?.ordered ?? false,
      index: item?.index ?? 0,
      runs: [],
    };
  };

  const flush = (): void => {
    if (!current) return;
    // drop trailing whitespace so blocks don't end in a dangling space
    const last = current.runs[current.runs.length - 1];
    if (last) last.text = last.text.replace(/\s+$/, '');
    if (current.runs.some((run) => run.text.length > 0) || current.kind === 'rule') blocks.push(current);
    current = null;
  };

  const parser = new Parser(
    {
      // attributes are reported after the name and before onopentag, so open the link here
      onopentagname(name) {
        if (name === 'a') links.push('');
      },

      onopentag(name) {
        if (name === 'ul' || name === 'ol') {
          lists.push({ ordered: name === 'ol', count: 0 });
        } else if (name === 'li') {
          flush();
          const list = lists[lists.length - 1] ?? { ordered: false, count: 0 };
          list.count += 1;
          pendingItem = { ordered: list.ordered, index: list.count, depth: Math.max(lists.length, 1) };
        } else if (name === 'blockquote') {
          flush();
          quoteDepth += 1;
        } else if (name === 'pre') {
          inPre = true;
          startBlock('code');
        } else if (HEADINGS.has(name)) {
          headingLevel = Math.min(Number(name[1]), 3);
          startBlock('heading', headingLevel);
        } else if (name === 'p') {
          startBlock('paragraph');
        } else if (name === 'hr') {
          flush();
          blocks.push({ kind: 'rule', quote: false, depth: 0, ordered: false, index: 0, runs: [] });
        } else if (name === 'br') {
          if (!current) startBlock('paragraph');
          current?.runs.push({ text: '\n' });
        } else if (name === 'strong' || name === 'b') format.bold += 1;
        else if (name === 'em' || name === 'i') format.italic += 1;
        else if (name === 'u') format.underline += 1;
        else if (name === 's' || name === 'strike') format.strike += 1;
        else if (name === 'code') format.code += 1;
      },

      onattribute(name, value) {
        if (name === 'href' && links.length > 0) links[links.length - 1] = value;
      },

      ontext(text) {
        const value = inPre ? text : text.replace(/\s+/g, ' ');
        if (!inPre && value.trim() === '' && !current) return;
        if (!current) startBlock('paragraph');
        // never start a block with a space, it comes from indentation in the markup
        const text2 = current && current.runs.length === 0 ? value.replace(/^\s+/, '') : value;
        if (!text2) return;
        current?.runs.push({
          text: text2,
          bold: format.bold > 0 || headingLevel > 0 ? true : undefined,
          italic: format.italic > 0 || undefined,
          underline: format.underline > 0 || undefined,
          strike: format.strike > 0 || undefined,
          code: format.code > 0 || inPre || undefined,
          href: links[links.length - 1] || undefined,
        });
      },

      onclosetag(name) {
        if (BLOCK_TAGS.has(name)) {
          if (name === 'pre') inPre = false;
          if (HEADINGS.has(name)) headingLevel = 0;
          flush();
        } else if (name === 'ul' || name === 'ol') {
          lists.pop();
          flush();
        } else if (name === 'blockquote') {
          flush();
          quoteDepth = Math.max(0, quoteDepth - 1);
        } else if (name === 'strong' || name === 'b') format.bold = Math.max(0, format.bold - 1);
        else if (name === 'em' || name === 'i') format.italic = Math.max(0, format.italic - 1);
        else if (name === 'u') format.underline = Math.max(0, format.underline - 1);
        else if (name === 's' || name === 'strike') format.strike = Math.max(0, format.strike - 1);
        else if (name === 'code') format.code = Math.max(0, format.code - 1);
        else if (name === 'a') links.pop();
      },
    },
    { decodeEntities: true },
  );

  parser.write(html);
  parser.end();
  flush();
  return blocks;
}

export function blockText(block: Block): string {
  return block.runs.map((run) => run.text).join('');
}
