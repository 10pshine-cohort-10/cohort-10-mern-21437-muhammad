import { countWords, greeting, htmlToText, isEmptyHtml, mergeTags, notesPerDay, parseTags, relativeTime, tagHue } from './text';

describe('mergeTags', () => {
  it('adds typed tags to the chips without repeats', () => {
    expect(mergeTags(['work'], 'Work, ideas')).toEqual(['work', 'ideas']);
  });
});

describe('tagHue', () => {
  it('gives the same tag the same hue, inside 0-359', () => {
    expect(tagHue('work')).toBe(tagHue('work'));
    expect(tagHue('work')).not.toBe(tagHue('food'));
    expect(tagHue('a very long tag name with ünïcode')).toBeGreaterThanOrEqual(0);
    expect(tagHue('a very long tag name with ünïcode')).toBeLessThan(360);
  });
});

describe('countWords', () => {
  it('counts words and treats blank text as zero', () => {
    expect(countWords('  one two\nthree ')).toBe(3);
    expect(countWords('   ')).toBe(0);
  });
});

describe('relativeTime', () => {
  const now = new Date('2026-12-21T12:00:00Z');
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000).toISOString();

  it.each([
    [10, 'just now'],
    [5 * 60, '5 min ago'],
    [3 * 3600, '3 h ago'],
    [26 * 3600, 'yesterday'],
    [3 * 86400, '3 days ago'],
  ])('%i seconds ago -> %s', (seconds, text) => {
    expect(relativeTime(ago(seconds), now)).toBe(text);
  });

  it('falls back to a date after a week', () => {
    expect(relativeTime(ago(30 * 86400), now)).toMatch(/2026/);
  });
});

describe('htmlToText', () => {
  it('returns the text without markup', () => {
    expect(htmlToText('<h2>Hi</h2><p>there   <em>you</em></p>')).toBe('Hi there you');
  });

  it('does not execute or keep script content as markup', () => {
    expect(htmlToText('<p>ok</p><img src=x onerror="window.hacked=1">')).toBe('ok');
    expect((window as unknown as { hacked?: number }).hacked).toBeUndefined();
  });
});

describe('isEmptyHtml', () => {
  it('treats the empty editor document as empty', () => {
    expect(isEmptyHtml('<p></p>')).toBe(true);
    expect(isEmptyHtml('<p>x</p>')).toBe(false);
  });
});

describe('parseTags', () => {
  it('trims, lowercases, drops blanks and duplicates', () => {
    expect(parseTags(' Work, ideas ,, WORK ,reading')).toEqual(['work', 'ideas', 'reading']);
  });

  it('returns an empty list for an empty string', () => {
    expect(parseTags('')).toEqual([]);
  });
});

describe('greeting and notesPerDay', () => {
  it('greets by time of day', () => {
    expect(greeting(new Date(2026, 0, 1, 3))).toBe('Up late');
    expect(greeting(new Date(2026, 0, 1, 9))).toBe('Good morning');
    expect(greeting(new Date(2026, 0, 1, 14))).toBe('Good afternoon');
    expect(greeting(new Date(2026, 0, 1, 20))).toBe('Good evening');
  });

  it('buckets notes into the last N days and ignores older ones', () => {
    const now = new Date(2026, 5, 10, 15);
    const at = (day: number) => new Date(2026, 5, day, 9).toISOString();
    const days = notesPerDay([{ createdAt: at(10) }, { createdAt: at(10) }, { createdAt: at(8) }, { createdAt: at(1) }], 3, now);

    expect(days.map((d) => d.count)).toEqual([1, 0, 2]);
    expect(days[2].date.getDate()).toBe(10);
  });
});
