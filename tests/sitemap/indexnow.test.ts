/**
 * The reading and the comparison of `scripts/indexnow.mjs`, in
 * `scripts/indexnow-lib.mjs`: which URLs of the new sitemap are submitted to
 * IndexNow, and the <loc> and <lastmod> each sitemap gives.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { changedUrls, parseLastmod, parseSitemapXml, readSitemap, SitemapError, siteUrl } from '../../scripts/indexnow-lib.mjs';

const SITE = 'https://tuningfork.co';
const u = (path: string) => `${SITE}${path}`;
type Entry = { url: string; lastmod?: string };
const entries = (list: Entry[]) => list.map(({ url, lastmod }) => ({ url, lastmod }));
const compare = (next: Entry[], previous: Entry[]) => changedUrls(entries(next), entries(previous));

/** The <urlset> header @astrojs/sitemap 3.7 writes, copied from dist/sitemap-0.xml. */
const URLSET =
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">';

describe('changedUrls', () => {
  it('submits a URL that is not in the previous sitemap, with or without a date, as new', () => {
    // Catches (b) taking over (a): a new URL is new, whatever its date says.
    const { submit } = compare(
      [{ url: u('/a/') }, { url: u('/b/'), lastmod: '2026-12-03' }, { url: u('/kept/') }],
      [{ url: u('/kept/') }],
    );
    expect(submit).toEqual([
      { url: u('/a/'), reason: 'new' },
      { url: u('/b/'), reason: 'new' },
    ]);
  });

  it('does not submit a URL that is in both sitemaps without a date', () => {
    // Catches submitting everything, or every URL without a date.
    expect(compare([{ url: u('/a/') }], [{ url: u('/a/') }]).submit).toEqual([]);
  });

  it('does not submit a URL whose date is the same', () => {
    expect(compare([{ url: u('/a/'), lastmod: '2026-12-03' }], [{ url: u('/a/'), lastmod: '2026-12-03' }]).submit).toEqual([]);
  });

  it('does not submit a URL whose date is the same point in time written another way', () => {
    // Catches comparing the strings: a change of format alone announces nothing.
    const same: [string, string][] = [
      ['2026-12-03', '2026-12-03T00:00:00.000Z'],
      ['2026-12-03T00:00:00.000Z', '2026-12-03'],
      ['2026-12-03T00:00Z', '2026-12-03T01:00:00+01:00'],
      ['2026-12-02T19:00:00-05:00', '2026-12-03'],
    ];
    for (const [next, previous] of same) {
      expect(compare([{ url: u('/a/'), lastmod: next }], [{ url: u('/a/'), lastmod: previous }]).submit, `${next} vs ${previous}`).toEqual([]);
    }
  });

  it('submits a URL whose date changed, with both values as written', () => {
    const { submit } = compare(
      [{ url: u('/a/'), lastmod: '2026-12-10T00:00:00.000Z' }],
      [{ url: u('/a/'), lastmod: '2026-12-03T00:00:00.000Z' }],
    );
    expect(submit).toEqual([{ url: u('/a/'), reason: 'lastmod', lastmod: '2026-12-10T00:00:00.000Z', previousLastmod: '2026-12-03T00:00:00.000Z' }]);
  });

  it('submits a URL whose date moved back: different, not only later', () => {
    // Catches "newer than" instead of "different": a corrected `checked` can be earlier.
    const { submit } = compare([{ url: u('/a/'), lastmod: '2026-11-30' }], [{ url: u('/a/'), lastmod: '2026-12-03' }]);
    expect(submit.map((entry) => entry.url)).toEqual([u('/a/')]);
  });

  it('submits a URL whose date is only in the new sitemap: the first deploy with dates', () => {
    const { submit } = compare([{ url: u('/a/'), lastmod: '2026-12-04T00:00:00.000Z' }], [{ url: u('/a/') }]);
    expect(submit).toEqual([{ url: u('/a/'), reason: 'lastmod', lastmod: '2026-12-04T00:00:00.000Z', previousLastmod: undefined }]);
  });

  it('does not submit a URL whose date was removed in the new sitemap', () => {
    // Catches "the dates differ" read symmetrically: without a date in the new sitemap, only (a) applies.
    expect(compare([{ url: u('/a/') }], [{ url: u('/a/'), lastmod: '2026-12-03' }]).submit).toEqual([]);
  });

  it('treats a new date that does not parse as absent, and warns', () => {
    // Catches comparing the raw strings (which would submit it) and failing silently.
    const { submit, warnings } = compare(
      [{ url: u('/a/'), lastmod: 'December 3, 2026' }, { url: u('/new/'), lastmod: 'soon' }],
      [{ url: u('/a/'), lastmod: '2026-12-01' }],
    );
    expect(submit).toEqual([{ url: u('/new/'), reason: 'new' }]);
    expect(warnings).toEqual([
      `new sitemap: <lastmod>December 3, 2026</lastmod> of ${u('/a/')} is not a W3C date; treated as absent`,
      `new sitemap: <lastmod>soon</lastmod> of ${u('/new/')} is not a W3C date; treated as absent`,
    ]);
  });

  it('treats a previous date that does not parse as absent: a valid new date is then announced', () => {
    const { submit, warnings } = compare([{ url: u('/a/'), lastmod: '2026-12-03' }], [{ url: u('/a/'), lastmod: '2026-12-03 00:00' }]);
    expect(submit).toEqual([{ url: u('/a/'), reason: 'lastmod', lastmod: '2026-12-03', previousLastmod: undefined }]);
    expect(warnings).toEqual([`previous sitemap: <lastmod>2026-12-03 00:00</lastmod> of ${u('/a/')} is not a W3C date; treated as absent`]);
  });

  it('submits nothing when neither date parses', () => {
    const { submit, warnings } = compare([{ url: u('/a/'), lastmod: 'x' }], [{ url: u('/a/'), lastmod: 'y' }]);
    expect(submit).toEqual([]);
    expect(warnings).toHaveLength(2);
  });

  it('keeps the order of the new sitemap, mixes the two reasons, and never submits a URL that is gone', () => {
    const { submit } = compare(
      [{ url: u('/x/'), lastmod: '2026-12-04' }, { url: u('/same/') }, { url: u('/added/') }, { url: u('/y/'), lastmod: '2026-12-04' }],
      [{ url: u('/gone/'), lastmod: '2026-12-01' }, { url: u('/y/'), lastmod: '2026-12-01' }, { url: u('/same/') }, { url: u('/x/') }],
    );
    expect(submit.map((entry) => [entry.url, entry.reason])).toEqual([
      [u('/x/'), 'lastmod'],
      [u('/added/'), 'new'],
      [u('/y/'), 'lastmod'],
    ]);
  });

  it('counts a URL listed twice once, with its first entry', () => {
    const { submit } = compare(
      [{ url: u('/a/'), lastmod: '2026-12-03' }, { url: u('/a/'), lastmod: '2026-12-09' }],
      [{ url: u('/a/'), lastmod: '2026-12-03' }, { url: u('/a/'), lastmod: '2026-01-01' }],
    );
    expect(submit).toEqual([]);
  });
});

describe('parseLastmod', () => {
  it('reads every W3C Datetime form, a date alone as UTC midnight', () => {
    expect(parseLastmod('2026-12-03')).toBe(Date.UTC(2026, 11, 3));
    expect(parseLastmod('2026-12')).toBe(Date.UTC(2026, 11, 1));
    expect(parseLastmod('2026')).toBe(Date.UTC(2026, 0, 1));
    expect(parseLastmod('2026-12-03T10:20Z')).toBe(Date.UTC(2026, 11, 3, 10, 20));
    expect(parseLastmod('2026-12-03T10:20:30+01:00')).toBe(Date.UTC(2026, 11, 3, 9, 20, 30));
    expect(parseLastmod('2026-12-03T10:20:30.5-09:30')).toBe(Date.UTC(2026, 11, 3, 19, 50, 30, 500));
    expect(parseLastmod('2026-12-03T00:00:00.000Z')).toBe(Date.UTC(2026, 11, 3));
    expect(parseLastmod('0099-01-01')).toBe(Date.parse('0099-01-01T00:00:00Z'));
  });

  it('knows the calendar', () => {
    expect(parseLastmod('2024-02-29')).toBe(Date.UTC(2024, 1, 29));
    expect(parseLastmod('2000-02-29')).toBe(Date.UTC(2000, 1, 29));
    for (const value of ['2026-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-12-00']) {
      expect(parseLastmod(value), value).toBeNull();
    }
  });

  it('rejects what is not a W3C Datetime, including a time without a time zone', () => {
    // Date.parse would read most of these, some as local time, which depends on the machine.
    for (const value of [
      '2026-12-03T10:00:00',
      '2026-12-03T10:00',
      '2026-12-03 10:00:00Z',
      '2026-12-03T24:00:00Z',
      '2026-12-03T10:60Z',
      '2026-12-03T10:00:61Z',
      '2026-12-03T10:00+25:00',
      '20261203',
      '03/12/2026',
      'Dec 3, 2026',
      'Thu, 03 Dec 2026 00:00:00 GMT',
      '+002026-12-03',
      '',
      ' 2026-12-03',
      undefined,
    ]) {
      expect(parseLastmod(value), String(value)).toBeNull();
    }
  });

  it('gives the same instants in any time zone of the machine', () => {
    // Catches an implementation built on local-time Date methods: CI runs in UTC, where they agree.
    const lib = fileURLToPath(new URL('../../scripts/indexnow-lib.mjs', import.meta.url));
    const code = `import { parseLastmod } from ${JSON.stringify(lib)};
      console.log(JSON.stringify(['2026-12-03', '2026-12', '2026-12-03T10:20:30+01:00'].map(parseLastmod)));`;
    const expected = JSON.stringify([Date.UTC(2026, 11, 3), Date.UTC(2026, 11, 1), Date.UTC(2026, 11, 3, 9, 20, 30)]);
    for (const TZ of ['Pacific/Kiritimati', 'America/Anchorage']) {
      const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, TZ }, encoding: 'utf8' });
      expect(run.stderr).toBe('');
      expect(run.stdout.trim(), TZ).toBe(expected);
    }
  });
});

describe('parseSitemapXml', () => {
  it('reads the file @astrojs/sitemap writes: each <loc> with the <lastmod> of its own <url>', () => {
    // Catches pairing the n-th <loc> with the n-th <lastmod> of the file, or with the next one after it.
    const xml =
      URLSET +
      '<url><loc>https://tuningfork.co/</loc></url>' +
      '<url><loc>https://tuningfork.co/artists/kurt-cobain/</loc><lastmod>2026-12-03T00:00:00.000Z</lastmod></url>' +
      '<url><loc>https://tuningfork.co/artists/randy-rhoads/</loc></url>' +
      '<url><loc>https://tuningfork.co/artists/thurston-moore/</loc><lastmod>2026-12-04T00:00:00.000Z</lastmod></url>' +
      '</urlset>';
    expect(parseSitemapXml(xml, 'sitemap-0.xml')).toEqual({
      root: 'urlset',
      entries: [
        { loc: 'https://tuningfork.co/', lastmod: undefined },
        { loc: 'https://tuningfork.co/artists/kurt-cobain/', lastmod: '2026-12-03T00:00:00.000Z' },
        { loc: 'https://tuningfork.co/artists/randy-rhoads/', lastmod: undefined },
        { loc: 'https://tuningfork.co/artists/thurston-moore/', lastmod: '2026-12-04T00:00:00.000Z' },
      ],
    });
  });

  it('decodes entities and CDATA, trims whitespace, and reads a <lastmod> written before its <loc>', () => {
    const xml = `${URLSET}
      <url>
        <loc>https://tuningfork.co/search/?q=a&amp;b=&#x31;&#50;</loc>
        <lastmod>
          2026-12-03
        </lastmod>
      </url>
      <url><lastmod>2026-12-05</lastmod><loc><![CDATA[https://tuningfork.co/x/?a=1&b=2]]></loc></url>
      <!-- <url><loc>https://tuningfork.co/commented-out/</loc></url> -->
    </urlset>`;
    expect(parseSitemapXml(xml, 'f').entries).toEqual([
      { loc: 'https://tuningfork.co/search/?q=a&b=12', lastmod: '2026-12-03' },
      { loc: 'https://tuningfork.co/x/?a=1&b=2', lastmod: '2026-12-05' },
    ]);
  });

  it('reads only the <loc> of a <sitemap> entry in an index', () => {
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      '<sitemap><loc>https://tuningfork.co/sitemap-0.xml</loc><lastmod>2026-12-04T08:00:00.000Z</lastmod></sitemap></sitemapindex>';
    expect(parseSitemapXml(xml, 'f')).toEqual({ root: 'sitemapindex', entries: [{ loc: 'https://tuningfork.co/sitemap-0.xml', lastmod: undefined }] });
  });

  it('rejects a file that is not a sitemap, is cut short or has no <loc>', () => {
    // The script then reports the sitemap unreadable instead of reading part of it.
    expect(() => parseSitemapXml('<html><body></body></html>', 'f')).toThrow(SitemapError);
    expect(() => parseSitemapXml(`${URLSET}<url><loc>https://tuningfork.co/</loc></url>`, 'f')).toThrow(/incomplete/);
    expect(() => parseSitemapXml(`${URLSET}</urlset>`, 'f')).toThrow(/no <loc>/);
    expect(() => parseSitemapXml(`${URLSET}<url><loc>&#x110000;</loc></url></urlset>`, 'f')).toThrow(SitemapError);
  });
});

describe('readSitemap', () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it("reads an index's chunk from the index's directory and ignores the chunk's <lastmod>", () => {
    // Catches giving the chunk's date to its pages, which would announce every page whenever the index changes.
    dir = mkdtempSync(join(tmpdir(), 'indexnow-'));
    writeFileSync(
      join(dir, 'sitemap-index.xml'),
      '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        '<sitemap><loc>https://tuningfork.co/sitemap-0.xml</loc><lastmod>2026-12-04T08:00:00.000Z</lastmod></sitemap></sitemapindex>',
    );
    writeFileSync(
      join(dir, 'sitemap-0.xml'),
      `${URLSET}<url><loc>https://tuningfork.co/</loc></url><url><loc>https://tuningfork.co/artists/kurt-cobain/</loc><lastmod>2026-12-03T00:00:00.000Z</lastmod></url></urlset>`,
    );
    expect(readSitemap(join(dir, 'sitemap-index.xml'))).toEqual([
      { loc: 'https://tuningfork.co/', lastmod: undefined },
      { loc: 'https://tuningfork.co/artists/kurt-cobain/', lastmod: '2026-12-03T00:00:00.000Z' },
    ]);
  });

  it('fails with a SitemapError when the file or a chunk is missing', () => {
    dir = mkdtempSync(join(tmpdir(), 'indexnow-'));
    expect(() => readSitemap(join(dir, 'sitemap-index.xml'))).toThrow(/file not found/);
    writeFileSync(
      join(dir, 'sitemap-index.xml'),
      '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>https://tuningfork.co/sitemap-0.xml</loc></sitemap></sitemapindex>',
    );
    expect(() => readSitemap(join(dir, 'sitemap-index.xml'))).toThrow(SitemapError);
  });
});

describe('siteUrl', () => {
  it('keeps http(s) URLs on the host, normalised, and nothing else', () => {
    expect(siteUrl('https://TuningFork.co/artists/', 'tuningfork.co')).toBe('https://tuningfork.co/artists/');
    expect(siteUrl('http://tuningfork.co/', 'tuningfork.co')).toBe('http://tuningfork.co/');
    for (const loc of ['https://example.com/', 'https://www.tuningfork.co/', 'ftp://tuningfork.co/', '/artists/', 'not a url']) {
      expect(siteUrl(loc, 'tuningfork.co'), loc).toBeNull();
    }
  });
});
