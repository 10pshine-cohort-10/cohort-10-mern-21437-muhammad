import { expect } from 'chai';
import JSZip from 'jszip';
import { htmlToBlocks } from '../src/files/blocks';
import { guardFormula, parseCsv, stringifyCsv, unguardFormula } from '../src/files/csv';
import { blocksToPlainText, toCsv, toMarkdown, toPdf, toPdfSafe, toWordHtml } from '../src/files/exporters';
import { importCsv, importDocx, importFile, importWordHtml, normalizeTags } from '../src/files/importers';
import type { Note } from '../src/types/domain';

function note(overrides: Partial<Note> = {}): Note {
  return {
    id: 1,
    title: 'Trip plan',
    content: '<h2>Flights</h2><p>Book <strong>early</strong> and <em>cheap</em>.</p><ul><li>Lahore</li><li>Dubai</li></ul>',
    isPinned: true,
    tags: ['travel', 'money'],
    createdAt: '2026-02-01T09:00:00.000Z',
    updatedAt: '2026-02-03T09:00:00.000Z',
    ...overrides,
  };
}

async function failure(promiseOrFn: Promise<unknown> | (() => unknown)): Promise<{ statusCode?: number; details?: { message: string }[] }> {
  try {
    await (typeof promiseOrFn === 'function' ? promiseOrFn() : promiseOrFn);
  } catch (err) {
    return err as { statusCode?: number; details?: { message: string }[] };
  }
  throw new Error('expected a failure');
}

describe('csv helpers', () => {
  it('quotes cells that need it and round-trips them', () => {
    const rows = [['a', 'has, comma', 'has "quotes"', 'two\nlines']];
    const text = stringifyCsv(rows);
    expect(text).to.equal('a,"has, comma","has ""quotes""","two\nlines"\r\n');
    expect(parseCsv(text)).to.deep.equal(rows);
  });

  it('reads semicolon and tab separated files, a BOM, and CRLF', () => {
    expect(parseCsv('\uFEFFtitle;tags\r\nHi;a\r\n')).to.deep.equal([['title', 'tags'], ['Hi', 'a']]);
    expect(parseCsv('title\ttags\nHi\ta')).to.deep.equal([['title', 'tags'], ['Hi', 'a']]);
  });

  it('skips blank lines', () => {
    expect(parseCsv('a,b\n\n1,2\n\n')).to.deep.equal([['a', 'b'], ['1', '2']]);
  });

  it('neutralises spreadsheet formulas and undoes it on the way back', () => {
    for (const evil of ['=HYPERLINK("http://evil")', '+1+1', '-2', '@SUM(A1)']) {
      expect(guardFormula(evil)).to.equal(`'${evil}`);
      expect(unguardFormula(guardFormula(evil))).to.equal(evil);
    }
    expect(guardFormula('plain')).to.equal('plain');
    expect(unguardFormula("it's fine")).to.equal("it's fine");
  });
});

describe('htmlToBlocks', () => {
  it('splits headings, paragraphs and lists, keeping inline styles', () => {
    const blocks = htmlToBlocks(note().content);
    expect(blocks.map((b) => b.kind)).to.deep.equal(['heading', 'paragraph', 'listItem', 'listItem']);
    expect(blocks[0].level).to.equal(2);
    expect(blocks[1].runs.find((r) => r.text === 'early')?.bold).to.equal(true);
    expect(blocks[1].runs.find((r) => r.text === 'cheap')?.italic).to.equal(true);
    expect(blocks[3]).to.include({ index: 2, ordered: false });
  });

  it('numbers ordered lists and notices quotes and links', () => {
    const blocks = htmlToBlocks('<ol><li><p>one</p></li><li><p>two</p></li></ol><blockquote><p>wise <a href="https://x.test">words</a></p></blockquote>');
    expect(blocks[1]).to.include({ kind: 'listItem', ordered: true, index: 2 });
    expect(blocks[2].quote).to.equal(true);
    expect(blocks[2].runs.at(-1)?.href).to.equal('https://x.test');
  });

  it('handles an empty document', () => {
    expect(htmlToBlocks('')).to.deep.equal([]);
    expect(htmlToBlocks('<p></p>')).to.deep.equal([]);
  });
});

describe('exporters', () => {
  it('csv: header, plain text content, joined tags, and formula protection', () => {
    const csv = toCsv([note(), note({ id: 2, title: '=cmd|calc', content: '<p>x</p>', tags: [], isPinned: false })]);
    const rows = parseCsv(csv);
    expect(csv.startsWith('\uFEFF')).to.equal(true);
    expect(rows[0]).to.deep.equal(['title', 'content', 'tags', 'pinned', 'created_at', 'updated_at']);
    expect(rows[1][1]).to.equal('Flights\nBook early and cheap.\n- Lahore\n- Dubai');
    expect(rows[1].slice(2, 4)).to.deep.equal(['travel; money', 'true']);
    expect(rows[2][0]).to.equal("'=cmd|calc");
  });

  it('markdown: headings, emphasis, lists and metadata', () => {
    const md = toMarkdown([note()]);
    expect(md).to.contain('# Trip plan');
    expect(md).to.contain('*Pinned · Tags: travel, money*');
    expect(md).to.contain('## Flights');
    expect(md).to.contain('Book **early** and *cheap*.');
    expect(md).to.contain('- Lahore\n- Dubai');
  });

  it('markdown: escapes characters that would change the meaning', () => {
    expect(toMarkdown([note({ title: 'a_b *c*', content: '<p>1 * 2</p>' })])).to.contain('# a\\_b \\*c\\*').and.contain('1 \\* 2');
  });

  it('word: wraps each note with a marker and escapes the title', () => {
    const html = toWordHtml([note({ title: '<b>Bold?</b> & more' }), note({ id: 2, title: 'Second' })]);
    expect(html).to.contain('<!--note {"tags":["travel","money"],"pinned":true}-->');
    expect(html).to.contain('<h1>&lt;b&gt;Bold?&lt;/b&gt; &amp; more</h1>');
    expect(html).to.contain('page-break-before');
    expect(html).to.contain('xmlns:w="urn:schemas-microsoft-com:office:word"');
  });

  it('pdf: produces a real multi page document', async () => {
    const pdf = await toPdf([note(), note({ id: 2, title: 'Second note' })], { compress: false });
    const text = pdf.toString('latin1');
    expect(text.startsWith('%PDF-')).to.equal(true);
    expect(text.trimEnd().endsWith('%%EOF')).to.equal(true);
    expect((text.match(/\/Type \/Page\b/g) ?? []).length).to.be.at.least(2);
  });

  it('pdf: still renders an empty export', async () => {
    expect((await toPdf([])).subarray(0, 5).toString()).to.equal('%PDF-');
  });

  it('pdf: replaces characters the built-in fonts cannot draw', () => {
    expect(toPdfSafe('Café “quoted” – ok')).to.equal('Café “quoted” – ok');
    expect(toPdfSafe('نوٹ 😀')).to.equal('??? ?');
  });

  it('plain text keeps list markers', () => {
    expect(blocksToPlainText('<ol><li><p>a</p></li><li><p>b</p></li></ol>')).to.equal('1. a\n2. b');
  });
});

describe('importCsv', () => {
  it('reads our own export back', () => {
    const [first] = importCsv(toCsv([note()]));
    expect(first.title).to.equal('Trip plan');
    expect(first.tags).to.deep.equal(['travel', 'money']);
    expect(first.isPinned).to.equal(true);
    // one line per block in the cell, so a single newline becomes a line break inside one paragraph
    expect(first.content).to.equal('<p>Flights<br>Book early and cheap.<br>- Lahore<br>- Dubai</p>');
  });

  it('understands common column names, any order, and escapes markup', () => {
    const notes = importCsv('Tags;Body;Name;Starred\nwork|ideas;"<script>x</script>\n\nsecond para";Plan;yes\n');
    expect(notes[0].title).to.equal('Plan');
    expect(notes[0].tags).to.deep.equal(['work', 'ideas']);
    expect(notes[0].isPinned).to.equal(true);
    expect(notes[0].content).to.not.contain('<script>');
    expect(notes[0].content).to.contain('&lt;script&gt;');
  });

  it('uses the first line of the body as title when there is no title', () => {
    const notes = importCsv('content\n"Shopping list\nmilk, eggs"');
    expect(notes[0].title).to.equal('Shopping list');
  });

  it('skips empty rows and refuses files without usable columns', async () => {
    expect(importCsv('title,content\nOne,a\n,\nTwo,b')).to.have.length(2);
    expect((await failure(() => importCsv('foo,bar\n1,2'))).statusCode).to.equal(422);
    expect((await failure(() => importCsv('title'))).statusCode).to.equal(422);
  });
});

describe('normalizeTags', () => {
  it('cleans, lowercases, dedupes and caps the list', () => {
    expect(normalizeTags([' Work!', 'work', '#ideas', '--', '']) ).to.deep.equal(['work', 'ideas']);
    expect(normalizeTags(Array.from({ length: 20 }, (_, i) => `tag${i}`))).to.have.length(10);
  });
});

describe('importWordHtml', () => {
  it('restores notes, tags and pinned flags from our own export', () => {
    const exported = toWordHtml([note(), note({ id: 2, title: 'Second', content: '<p>two</p>', tags: [], isPinned: false })]);
    const notes = importWordHtml(exported);

    expect(notes).to.have.length(2);
    expect(notes[0]).to.deep.include({ title: 'Trip plan', isPinned: true });
    expect(notes[0].tags).to.deep.equal(['travel', 'money']);
    expect(notes[0].content).to.contain('<strong>early</strong>').and.to.not.contain('Tags:');
    expect(notes[1]).to.deep.include({ title: 'Second', content: '<p>two</p>', isPinned: false });
  });

  it('turns an ordinary Word or web page into one sanitised note', () => {
    const html = `<html><head><title>Meeting notes</title><style>p{color:red}</style></head>
      <body><p class="MsoNormal" onclick="x()">Agenda <o:p></o:p></p><script>alert(1)</script></body></html>`;
    const [only] = importWordHtml(html, 'ignored.doc');
    expect(only.title).to.equal('Meeting notes');
    expect(only.content).to.contain('Agenda').and.to.not.match(/script|onclick|color:red/);
  });

  it('falls back to a heading, then to the file name', () => {
    expect(importWordHtml('<body><h1>From heading</h1><p>text</p></body>')[0].title).to.equal('From heading');
    expect(importWordHtml('<body><h3>x</h3></body>', 'my_file-name.doc')[0].title).to.equal('x');
  });

  it('refuses a document without any text', async () => {
    expect((await failure(() => importWordHtml('<html><body></body></html>'))).statusCode).to.equal(422);
  });
});

async function buildDocx(paragraphsXml: string): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphsXml}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('importDocx', () => {
  it('imports a .docx with its heading as the title and keeps bold text', async () => {
    const docx = await buildDocx(
      '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Project plan</w:t></w:r></w:p>' +
        '<w:p><w:r><w:t xml:space="preserve">Ship it </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>soon</w:t></w:r></w:p>',
    );
    const [only] = await importDocx(docx, 'plan.docx');
    expect(only.title).to.equal('Project plan');
    expect(only.content).to.contain('Ship it').and.to.contain('<strong>soon</strong>');
  });

  it('uses the file name when the document has no heading', async () => {
    const docx = await buildDocx('<w:p><w:r><w:t>Just text</w:t></w:r></w:p>');
    expect((await importDocx(docx, 'weekly_report.docx'))[0].title).to.equal('weekly report');
  });
});

describe('importFile', () => {
  it('rejects empty files and mismatched content with a clear message', async () => {
    expect((await failure(importFile('csv', Buffer.alloc(0), 'a.csv'))).statusCode).to.equal(422);
    expect((await failure(importFile('docx', Buffer.from('not a zip'), 'a.docx'))).details?.[0].message).to.contain('not a valid .docx');
  });

  it('explains that old binary .doc files are not supported', async () => {
    const ole = Buffer.concat([Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), Buffer.alloc(64)]);
    const err = await failure(importFile('doc', ole, 'old.doc'));
    expect(err.details?.[0].message).to.contain('old binary Word file');
  });

  it('sends a .doc that is really a .docx to the docx reader', async () => {
    const docx = await buildDocx('<w:p><w:r><w:t>Hello</w:t></w:r></w:p>');
    expect((await importFile('doc', docx, 'renamed.doc'))[0].title).to.equal('renamed');
  });
});
