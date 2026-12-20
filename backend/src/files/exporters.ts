import PDFDocument from 'pdfkit';
import type { Note } from '../types/domain';
import { blockText, htmlToBlocks } from './blocks';
import type { Block, Run } from './blocks';
import { guardFormula, stringifyCsv } from './csv';

export type ExportFormat = 'json' | 'csv' | 'md' | 'doc' | 'pdf';

export interface ExportedFile {
  contentType: string;
  extension: string;
  body: Buffer;
}

export const NOTE_MARKER = 'note';

function bullet(block: Block): string {
  return block.ordered ? `${block.index}. ` : '- ';
}

/** Plain text with one line per block, used for the CSV content column. */
export function blocksToPlainText(html: string): string {
  return htmlToBlocks(html)
    .map((block) => {
      if (block.kind === 'rule') return '---';
      const text = blockText(block);
      return block.kind === 'listItem' ? `${'  '.repeat(Math.max(block.depth - 1, 0))}${bullet(block)}${text}` : text;
    })
    .join('\n');
}

// ---------- CSV ----------

export const CSV_HEADER = ['title', 'content', 'tags', 'pinned', 'created_at', 'updated_at'];

export function toCsv(notes: Note[]): string {
  const rows = notes.map((note) => [
    guardFormula(note.title),
    guardFormula(blocksToPlainText(note.content)),
    guardFormula(note.tags.join('; ')),
    note.isPinned ? 'true' : 'false',
    note.createdAt,
    note.updatedAt,
  ]);
  // the BOM makes Excel read the file as UTF-8
  return `\uFEFF${stringifyCsv([CSV_HEADER, ...rows])}`;
}

// ---------- Markdown ----------

function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_[\]])/g, '\\$1');
}

function markdownRun(run: Run): string {
  if (run.text === '\n') return '  \n';
  if (run.code) return `\`${run.text.replace(/`/g, "'")}\``;

  const text = escapeMarkdown(run.text);
  const edge = /^(\s*)(.*?)(\s*)$/s.exec(text);
  const [lead, core, trail] = edge ? [edge[1], edge[2], edge[3]] : ['', text, ''];
  if (!core) return text;

  let out = core;
  if (run.strike) out = `~~${out}~~`;
  if (run.italic) out = `*${out}*`;
  if (run.bold) out = `**${out}**`;
  if (run.href) out = `[${out}](${run.href})`;
  return `${lead}${out}${trail}`;
}

function markdownBlock(block: Block): string {
  if (block.kind === 'rule') return '---';

  const quote = block.quote ? '> ' : '';
  if (block.kind === 'code') {
    return `${quote}\`\`\`\n${blockText(block)}\n\`\`\``;
  }

  // headings are already bold in the editor, don't wrap them in ** as well
  const runs = block.kind === 'heading' ? block.runs.map((run) => ({ ...run, bold: undefined })) : block.runs;
  const text = runs.map(markdownRun).join('');

  if (block.kind === 'heading') return `${quote}${'#'.repeat((block.level ?? 1) + 1)} ${text}`;
  if (block.kind === 'listItem') return `${quote}${'  '.repeat(Math.max(block.depth - 1, 0))}${bullet(block)}${text}`;
  return `${quote}${text}`;
}

export function toMarkdown(notes: Note[]): string {
  return notes
    .map((note) => {
      const blocks = htmlToBlocks(note.content);
      const parts = [`# ${escapeMarkdown(note.title)}`];
      const meta = [note.isPinned ? 'Pinned' : '', note.tags.length ? `Tags: ${note.tags.join(', ')}` : ''].filter(Boolean);
      if (meta.length) parts.push(`*${meta.join(' · ')}*`);

      // consecutive list items stay together, everything else gets a blank line
      let body = '';
      blocks.forEach((block, i) => {
        const line = markdownBlock(block);
        const prev = blocks[i - 1];
        body += i === 0 ? line : prev?.kind === 'listItem' && block.kind === 'listItem' ? `\n${line}` : `\n\n${line}`;
      });
      if (body) parts.push(body);
      return parts.join('\n\n');
    })
    .join('\n\n---\n\n')
    .concat('\n');
}

// ---------- Word (.doc) ----------

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Word opens HTML saved as .doc. Each note is wrapped in comment markers that carry
 * its tags and pinned flag, so importing the file again restores them.
 */
export function toWordHtml(notes: Note[], title = 'Notes'): string {
  const body = notes
    .map((note, i) => {
      const meta = JSON.stringify({ tags: note.tags, pinned: note.isPinned }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
      const pageBreak = i > 0 ? ' style="page-break-before:always"' : '';
      const tags = note.tags.length ? `<p class="note-tags">Tags: ${escapeHtml(note.tags.join(', '))}</p>` : '';
      return `<!--${NOTE_MARKER} ${meta}-->\n<h1${pageBreak}>${escapeHtml(note.title)}</h1>\n${tags}\n${note.content}\n<!--/${NOTE_MARKER}-->`;
    })
    .join('\n');

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; line-height: 1.5; }
h1 { font-size: 20pt; margin-bottom: 4pt; }
h2 { font-size: 15pt; } h3 { font-size: 12.5pt; }
.note-tags { color: #666666; font-size: 9pt; }
blockquote { margin-left: 18pt; color: #555555; border-left: 3pt solid #cccccc; padding-left: 8pt; }
pre, code { font-family: Consolas, 'Courier New', monospace; }
</style>
</head>
<body>
${body}
</body>
</html>
`;
}

// ---------- PDF ----------

// the built-in PDF fonts use WinAnsi, so anything outside it would print as garbage
const WIN_ANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

export function toPdfSafe(text: string): string {
  let out = '';
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    const ok = code === 9 || code === 10 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255) || WIN_ANSI_EXTRA.has(char);
    out += ok ? char : '?';
  }
  return out;
}

function pdfFont(run: Run, heading: boolean): string {
  if (run.code) return 'Courier';
  const bold = run.bold || heading;
  if (bold && run.italic) return 'Helvetica-BoldOblique';
  if (bold) return 'Helvetica-Bold';
  if (run.italic) return 'Helvetica-Oblique';
  return 'Helvetica';
}

const HEADING_SIZE: Record<number, number> = { 1: 18, 2: 15, 3: 12.5 };
const MARGIN = 56;

function renderBlock(doc: PDFKit.PDFDocument, block: Block): void {
  const quoteIndent = block.quote ? 14 : 0;
  const listIndent = block.kind === 'listItem' ? 16 * Math.max(block.depth, 1) : 0;
  const left = MARGIN + quoteIndent + listIndent;
  const width = doc.page.width - MARGIN - left;

  if (block.kind === 'rule') {
    doc.moveDown(0.3);
    doc.moveTo(MARGIN, doc.y).lineTo(doc.page.width - MARGIN, doc.y).strokeColor('#bbbbbb').lineWidth(0.5).stroke();
    doc.moveDown(0.6);
    return;
  }

  const heading = block.kind === 'heading';
  const size = heading ? (HEADING_SIZE[block.level ?? 3] ?? 12.5) : block.kind === 'code' ? 9.5 : 11;
  if (heading) doc.moveDown(0.4);

  if (block.quote) {
    const top = doc.y;
    doc.save().rect(MARGIN + 2, top, 2, 14).fill('#cccccc').restore();
  }

  const runs: Run[] = block.kind === 'listItem' ? [{ text: bullet(block).replace('- ', '•  ') }, ...block.runs] : block.runs;
  const segments = runs.filter((run) => run.text.length > 0);

  segments.forEach((run, i) => {
    const continued = i < segments.length - 1;
    const options: PDFKit.Mixins.TextOptions = {
      width,
      continued,
      lineGap: 2.5,
      underline: run.underline || Boolean(run.href),
      strike: run.strike,
      link: run.href,
    };
    doc
      .font(pdfFont(run, heading))
      .fontSize(size)
      .fillColor(run.href ? '#1a56c4' : block.quote ? '#555555' : '#1f2328');
    const text = toPdfSafe(run.text);
    if (i === 0) doc.text(text, left, doc.y, options);
    else doc.text(text, options);
  });

  doc.moveDown(block.kind === 'listItem' ? 0.25 : 0.6);
}

export function toPdf(notes: Note[], options: { compress?: boolean } = {}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
      compress: options.compress ?? true,
      info: { Title: notes.length === 1 ? toPdfSafe(notes[0].title) : 'Notes', Producer: 'DraftlyNote' },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    notes.forEach((note, i) => {
      if (i > 0) doc.addPage();
      doc.font('Helvetica-Bold').fontSize(20).fillColor('#1f2328').text(toPdfSafe(note.title), MARGIN, doc.y, { width: doc.page.width - MARGIN * 2 });

      const meta = [
        note.isPinned ? 'Pinned' : '',
        note.tags.length ? `Tags: ${note.tags.join(', ')}` : '',
        `Updated ${note.updatedAt.slice(0, 10)}`,
      ].filter(Boolean);
      doc.moveDown(0.2).font('Helvetica').fontSize(9).fillColor('#777777').text(toPdfSafe(meta.join('   |   ')), MARGIN, doc.y);
      doc.moveDown(0.5);
      doc.moveTo(MARGIN, doc.y).lineTo(doc.page.width - MARGIN, doc.y).strokeColor('#dddddd').lineWidth(0.7).stroke();
      doc.moveDown(0.8);

      htmlToBlocks(note.content).forEach((block) => renderBlock(doc, block));
    });

    if (notes.length === 0) doc.font('Helvetica').fontSize(11).text('No notes.');
    doc.end();
  });
}

// ---------- dispatcher ----------

export async function renderExport(format: ExportFormat, notes: Note[]): Promise<ExportedFile> {
  switch (format) {
    case 'csv':
      return { contentType: 'text/csv; charset=utf-8', extension: 'csv', body: Buffer.from(toCsv(notes), 'utf8') };
    case 'md':
      return { contentType: 'text/markdown; charset=utf-8', extension: 'md', body: Buffer.from(toMarkdown(notes), 'utf8') };
    case 'doc':
      return { contentType: 'application/msword', extension: 'doc', body: Buffer.from(toWordHtml(notes, notes.length === 1 ? notes[0].title : 'Notes'), 'utf8') };
    case 'pdf':
      return { contentType: 'application/pdf', extension: 'pdf', body: await toPdf(notes) };
    case 'json': {
      const payload = {
        version: 1,
        exportedAt: new Date().toISOString(),
        notes: notes.map(({ title, content, isPinned, tags }) => ({ title, content, isPinned, tags })),
      };
      return { contentType: 'application/json; charset=utf-8', extension: 'json', body: Buffer.from(JSON.stringify(payload, null, 2), 'utf8') };
    }
  }
}
