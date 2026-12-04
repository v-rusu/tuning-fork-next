// The parts of scripts/indexnow.mjs that read sitemaps and decide what to
// submit, in a module of their own so that tests (tests/sitemap/) can import
// them without running the script. Node 20 or later, no dependencies: the
// indexnow job of .github/workflows/deploy.yml installs nothing.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** A sitemap that cannot be used: missing, cut short, not a sitemap. */
export class SitemapError extends Error {}

/**
 * @typedef {{ loc: string, lastmod: string | undefined }} SitemapEntry
 * One <url> of a <urlset>: its <loc> and its own <lastmod>, as written
 * (entities decoded, whitespace trimmed); lastmod is undefined without one.
 */

/**
 * Every <url> of a sitemap index (and its chunks) or of a single <urlset>.
 * The chunks an index lists (<loc>https://tuningfork.co/sitemap-0.xml</loc>)
 * are read by file name from the directory that holds the index.
 * @param {string} file
 * @returns {SitemapEntry[]}
 */
export function readSitemap(file) {
  const doc = readXml(file);
  if (doc.root === 'urlset') return doc.entries;
  const entries = [];
  for (const { loc } of doc.entries) {
    const chunkFile = join(dirname(file), chunkFileName(loc, file));
    const chunk = readXml(chunkFile);
    if (chunk.root !== 'urlset') {
      throw new SitemapError(`${chunkFile}: expected <urlset>, found <${chunk.root}>`);
    }
    entries.push(...chunk.entries);
  }
  return entries;
}

function readXml(file) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (err) {
    throw new SitemapError(`${file}: ${err.code === 'ENOENT' ? 'file not found' : err.message}`);
  }
  return parseSitemapXml(text, file);
}

/**
 * Root element and entries of the text of a sitemap file. In a <urlset> an
 * entry is a <url> element with its <loc> and the <lastmod> of the same
 * element. In a <sitemapindex> it is a <sitemap> element with its <loc> only:
 * the <lastmod> of a chunk is not the date of any page, so it is ignored.
 * @param {string} text
 * @param {string} name the file name, for error messages
 * @returns {{ root: 'urlset' | 'sitemapindex', entries: SitemapEntry[] }}
 */
export function parseSitemapXml(text, name) {
  const xml = text
    .replace(/^﻿/, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  const root = /^<(urlset|sitemapindex)[\s>]/.exec(xml)?.[1];
  if (!root) throw new SitemapError(`${name}: not a sitemap (no <urlset> or <sitemapindex> root)`);
  // A download cut short leaves a file without its closing tag.
  if (!xml.endsWith(`</${root}>`)) throw new SitemapError(`${name}: incomplete, no closing </${root}>`);
  const element = root === 'urlset' ? 'url' : 'sitemap';
  const entries = [];
  try {
    for (const [, body] of xml.matchAll(new RegExp(`<${element}(?:\\s[^>]*)?>([\\s\\S]*?)</${element}>`, 'g'))) {
      const loc = childText(body, 'loc');
      if (loc === undefined) continue;
      entries.push({ loc, lastmod: root === 'urlset' ? childText(body, 'lastmod') : undefined });
    }
  } catch (err) {
    throw new SitemapError(`${name}: ${err.message}`);
  }
  // The sitemaps.org schema requires at least one <url> or <sitemap>.
  if (entries.length === 0) throw new SitemapError(`${name}: no <loc> in <${root}>`);
  return { root, entries };
}

/** The text of the first <tag> child in an element's body, decoded and trimmed, or undefined. */
function childText(body, tag) {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(body);
  return match ? decodeXmlText(match[1]).trim() : undefined;
}

function decodeXmlText(text) {
  const cdata = /^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/.exec(text);
  if (cdata) return cdata[1];
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return text.replace(/&(?:#x([0-9a-fA-F]+)|#([0-9]+)|(amp|lt|gt|quot|apos));/g, (_, hex, dec, name) =>
    name ? named[name] : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec)),
  );
}

/** File name of a sitemap chunk listed in an index: a .xml file at the site root. */
function chunkFileName(loc, indexFile) {
  let name = null;
  try {
    name = new URL(loc).pathname.slice(1);
  } catch {
    // not a URL; rejected below
  }
  if (!name || !/^[\w-]+\.xml$/.test(name)) {
    throw new SitemapError(`${indexFile}: cannot map index entry "${loc}" to a file`);
  }
  return name;
}

/**
 * The normalised URL if it may be submitted (http or https on `host`), else null.
 * @param {string} loc
 * @param {string} host
 */
export function siteUrl(loc, host) {
  let url;
  try {
    url = new URL(loc);
  } catch {
    return null;
  }
  const scheme = url.protocol === 'https:' || url.protocol === 'http:';
  return scheme && url.host === host ? url.href : null;
}

// W3C Datetime (https://www.w3.org/TR/NOTE-datetime), the format sitemaps.org
// requires for <lastmod>: YYYY, YYYY-MM, YYYY-MM-DD, or a date with hh:mm,
// hh:mm:ss or hh:mm:ss.s and a time zone (Z or +hh:mm / -hh:mm).
const W3C_DATETIME =
  /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:\d{2}))?)?)?$/;

/**
 * The point in time of a <lastmod>, in milliseconds since 1970 UTC, or null
 * when it is not a W3C Datetime. A date without a time is its first instant in
 * UTC, so "2026-12-03" and "2026-12-03T00:00:00.000Z" are the same time. A
 * time without a time zone is not accepted: read as local time, it would
 * depend on the machine.
 * @param {string | undefined} value
 * @returns {number | null}
 */
export function parseLastmod(value) {
  if (typeof value !== 'string') return null;
  const match = W3C_DATETIME.exec(value);
  if (!match) return null;
  const [, y, mo = '01', d = '01', h = '00', mi = '00', s = '00', fraction = '', zone = 'Z'] = match;
  const [year, month, day, hour, minute, second] = [y, mo, d, h, mi, s].map(Number);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (!daysInMonth || day < 1 || day > daysInMonth || hour > 23 || minute > 59 || second > 59) return null;
  let offsetMinutes = 0;
  if (zone !== 'Z') {
    const [zoneHours, zoneMinutes] = [Number(zone.slice(1, 3)), Number(zone.slice(4, 6))];
    if (zoneHours > 23 || zoneMinutes > 59) return null;
    offsetMinutes = (zone[0] === '-' ? -1 : 1) * (zoneHours * 60 + zoneMinutes);
  }
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, Number(fraction.padEnd(3, '0').slice(0, 3)));
  return date.getTime() - offsetMinutes * 60_000;
}

/**
 * @typedef {{ url: string, reason: 'new' }
 *   | { url: string, reason: 'lastmod', lastmod: string, previousLastmod: string | undefined }} Submission
 */

/**
 * The URLs of the new sitemap to submit, in its order, and why. A URL is
 * submitted when
 *   (a) the previous sitemap does not have it (reason 'new'), or
 *   (b) it has a <lastmod> in the new sitemap and the previous sitemap has a
 *       different <lastmod> for it, or none (reason 'lastmod').
 * A URL without <lastmod> in the new sitemap is submitted only under (a).
 * Dates are compared as points in time (`parseLastmod`), so a change of format
 * alone announces nothing. A <lastmod> that does not parse is treated as
 * absent, on either side, and reported in `warnings`.
 *
 * Both lists hold { url, lastmod } with the URL normalised by the caller; a
 * URL listed twice counts once, with its first entry.
 * @param {{ url: string, lastmod: string | undefined }[]} newEntries
 * @param {{ url: string, lastmod: string | undefined }[]} previousEntries
 * @returns {{ submit: Submission[], warnings: string[] }}
 */
export function changedUrls(newEntries, previousEntries) {
  const warnings = [];
  const byUrl = (entries, which) => {
    const dates = new Map();
    for (const { url, lastmod } of entries) {
      if (dates.has(url)) continue;
      const time = lastmod === undefined ? null : parseLastmod(lastmod);
      if (lastmod !== undefined && time === null) {
        warnings.push(`${which} sitemap: <lastmod>${lastmod}</lastmod> of ${url} is not a W3C date; treated as absent`);
      }
      dates.set(url, time === null ? { time: null, lastmod: undefined } : { time, lastmod });
    }
    return dates;
  };
  const current = byUrl(newEntries, 'new');
  const previous = byUrl(previousEntries, 'previous');
  const submit = [];
  for (const [url, { time, lastmod }] of current) {
    const before = previous.get(url);
    if (before === undefined) {
      submit.push({ url, reason: 'new' });
    } else if (time !== null && before.time !== time) {
      submit.push({ url, reason: 'lastmod', lastmod, previousLastmod: before.lastmod });
    }
  }
  return { submit, warnings };
}
