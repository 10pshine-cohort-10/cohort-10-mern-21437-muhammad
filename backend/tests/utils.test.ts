import { expect } from 'chai';
import { sanitizeNoteHtml, toPlainText } from '../src/utils/sanitize';
import { splitStatements } from '../src/db/migrate';
import asyncHandler from '../src/utils/asyncHandler';

describe('sanitizeNoteHtml', () => {
  it('keeps the formatting the editor produces', () => {
    const html = '<h2>Title</h2><p><strong>bold</strong> <em>it</em> <u>u</u></p><ul><li>one</li></ul><blockquote>q</blockquote>';
    expect(sanitizeNoteHtml(html)).to.equal(html);
  });

  it('drops scripts, event handlers, iframes and javascript: links', () => {
    const out = sanitizeNoteHtml('<img src=x onerror=alert(1)><iframe src="//evil"></iframe><a href="javascript:alert(1)">x</a><script>1</script>');
    expect(out).to.not.match(/img|iframe|script|onerror|javascript:/i);
  });
});

describe('toPlainText', () => {
  it('removes markup and collapses whitespace', () => {
    expect(toPlainText('<p>Hello   <strong>there</strong></p>\n<p>friend &amp; co</p>')).to.equal('Hello there friend & co');
  });
});

describe('splitStatements', () => {
  it('ignores comment lines and blank statements', () => {
    const sql = '-- a comment; with a semicolon\nCREATE TABLE a (id INT);\n\nCREATE TABLE b (id INT);\n';
    expect(splitStatements(sql)).to.deep.equal(['CREATE TABLE a (id INT)', 'CREATE TABLE b (id INT)']);
  });
});

describe('asyncHandler', () => {
  it('forwards a rejected promise to next()', async () => {
    const boom = new Error('boom');
    let received: unknown;
    asyncHandler(async () => {
      throw boom;
    })({} as never, {} as never, ((err: unknown) => (received = err)) as never);
    await new Promise((resolve) => setImmediate(resolve));
    expect(received).to.equal(boom);
  });
});
