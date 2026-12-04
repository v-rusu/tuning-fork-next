#!/usr/bin/env node
// Announce new and changed pages to IndexNow (https://www.indexnow.org/documentation).
// IndexNow shares each submission with every participating search engine
// (Bing and the others listed on indexnow.org), so new and rewritten pages
// are found without waiting for the next sitemap crawl.
//
//   node scripts/indexnow.mjs --previous <sitemap> [--new <sitemap>] [--all] [--dry-run]
//
//   --previous <sitemap>  sitemap of the deployment that was live before this one,
//                         compared with the new one by <loc> and <lastmod>
//   --new <sitemap>       sitemap just built (default: dist/sitemap-index.xml)
//   --all                 submit every URL of the new sitemap; --previous is not read
//   --dry-run             print the requests it would send, and send nothing
//
// A <sitemap> is either a sitemap index, whose chunks (<loc>https://tuningfork.co/sitemap-0.xml</loc>)
// are read by file name from the directory that holds the index, or a single
// <urlset> file.
//
// Without --all it submits a URL of the new sitemap when the previous sitemap
// does not have it (a new address), or when it has a <lastmod> in the new
// sitemap and the previous sitemap has a different <lastmod> for it, or none
// (a page rewritten at the same address: today the four URLs of a sourced
// artist whose `checked` date changed). A URL without <lastmod> in the new
// sitemap is submitted only when it is new. Each <lastmod> is the one of the
// same <url> element as its <loc>; in a sitemap index, the <lastmod> of a
// <sitemap> entry is ignored. Dates are compared as points in time, so
// 2026-12-03 and 2026-12-03T00:00:00.000Z are the same date; a <lastmod> that
// is not a W3C Datetime is reported and treated as absent, on either side.
// The log gives the reason for each URL, and the final count says how many
// are new and how many have a new <lastmod>.
//
// If the previous sitemap is missing or unreadable it submits nothing:
// "could not read" never means "everything changed".
// Only http(s) URLs on the host tuningfork.co are submitted; any other <loc>
// is reported and skipped. More than 10,000 URLs are sent in several requests.
//
// The reading and the comparison are in scripts/indexnow-lib.mjs, which this
// script imports (tests/sitemap/ tests it); importing this file runs it.
//
// Exit status: 0 when every request got HTTP 200 or 202, when there is nothing
// to submit, when the previous sitemap is unavailable, and after a dry run;
// 1 when a request failed or the new sitemap or the key file is unusable;
// 2 on a usage error.
//
// Node 20 or later, no dependencies. In GitHub Actions (GITHUB_ACTIONS=true)
// warnings and the final count are also emitted as annotations.

import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { changedUrls, readSitemap, siteUrl, SitemapError } from './indexnow-lib.mjs';

const HOST = 'tuningfork.co';
// The key: 8 to 128 characters of a-z, A-Z, 0-9 and '-'. It is public by
// design. public/<KEY>.txt holds it and is served at the site root, where
// search engines fetch it to check that the submission comes from the site.
const KEY = 'ec7a320a68479f63fb541e148662af80';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
// The shared endpoint; it forwards to all participating search engines.
const ENDPOINT = 'https://api.indexnow.org/indexnow';
// "You can submit up to 10,000 URLs per post" (indexnow.org/documentation).
const MAX_URLS_PER_REQUEST = 10_000;
const REQUEST_TIMEOUT_MS = 30_000;

// Response codes, from the "Response format" table of the documentation.
const RESPONSES = {
  200: 'URL submitted successfully',
  202: 'URL received, IndexNow key validation pending',
  400: 'invalid format',
  403: 'key not valid: key file not found, or the key is not in the file',
  422: 'URLs which do not belong to the host, or a key that does not match the protocol schema',
  429: 'too many requests, potential spam',
};

const USAGE =
  'usage: node scripts/indexnow.mjs --previous <sitemap> [--new <sitemap>] [--all] [--dry-run]';

const inGitHubActions = process.env.GITHUB_ACTIONS === 'true';

/** Print a warning or notice; in GitHub Actions also as an annotation. */
function annotate(level, message) {
  if (inGitHubActions) {
    // Workflow command data escaping, as in @actions/core (escapeData).
    const data = message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
    console.log(`::${level} title=IndexNow::${data}`);
  } else {
    console.log(`${level}: ${message}`);
  }
}

function buildRequest(urlList) {
  const body = JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList }, null, 2);
  return {
    method: 'POST',
    url: ENDPOINT,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body,
  };
}

function printRequest(req) {
  console.log(`${req.method} ${req.url}`);
  console.log(`Host: ${new URL(req.url).host}`);
  for (const [name, value] of Object.entries(req.headers)) console.log(`${name}: ${value}`);
  console.log(`Content-Length: ${Buffer.byteLength(req.body)}`);
  console.log("(plus the default headers of Node's fetch, such as User-Agent and Accept)");
  console.log('');
  console.log(req.body);
}

/** Problems with the key or its file, or null. */
function checkKey() {
  if (!/^[A-Za-z0-9-]{8,128}$/.test(KEY)) {
    return 'the key must be 8 to 128 characters of a-z, A-Z, 0-9 and "-"';
  }
  const keyFile = `public/${KEY}.txt`;
  let content;
  try {
    content = readFileSync(new URL(`../${keyFile}`, import.meta.url), 'utf8');
  } catch (err) {
    return `cannot read the key file ${keyFile}: ${err.message}`;
  }
  if (content !== KEY) return `${keyFile} must contain the key and nothing else, not even a newline`;
  return null;
}

async function main() {
  let opts;
  try {
    opts = parseArgs({
      options: {
        previous: { type: 'string' },
        new: { type: 'string', default: 'dist/sitemap-index.xml' },
        all: { type: 'boolean', default: false },
        'dry-run': { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    }).values;
  } catch (err) {
    console.error(`${err.message}\n${USAGE}`);
    return 2;
  }
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }
  const dryRun = opts['dry-run'];

  const keyProblem = checkKey();
  if (keyProblem) {
    annotate('warning', `nothing submitted: ${keyProblem}`);
    return 1;
  }

  let newSitemap;
  try {
    newSitemap = readSitemap(opts.new);
  } catch (err) {
    if (!(err instanceof SitemapError)) throw err;
    annotate('warning', `nothing submitted: new sitemap unreadable: ${err.message}`);
    return 1;
  }
  const newEntries = [];
  const skipped = [];
  for (const { loc, lastmod } of newSitemap) {
    const url = siteUrl(loc, HOST);
    if (url) newEntries.push({ url, lastmod });
    else skipped.push(loc);
  }
  const newUrls = new Set(newEntries.map((entry) => entry.url));
  console.log(`new sitemap ${opts.new}: ${newUrls.size} URLs on ${HOST}`);
  if (skipped.length > 0) {
    for (const loc of skipped) console.log(`  skipped, not a URL on ${HOST}: ${loc}`);
    annotate('warning', `skipped ${skipped.length} sitemap entries that are not URLs on ${HOST}: ${skipped.slice(0, 5).join(' ')}`);
  }

  let urls;
  let summary;
  if (opts.all) {
    urls = [...newUrls];
    summary = 'every URL of the new sitemap (--all)';
    console.log(`--all: every URL of the new sitemap, previous sitemap not read`);
    if (urls.length === 0) {
      console.log('nothing to submit');
      return 0;
    }
    console.log(`${urls.length} URLs to submit:`);
    for (const url of urls) console.log(`  ${url}`);
  } else {
    let previousSitemap;
    try {
      if (!opts.previous) throw new SitemapError('no --previous file given');
      previousSitemap = readSitemap(opts.previous);
    } catch (err) {
      if (!(err instanceof SitemapError)) throw err;
      annotate(
        'warning',
        `previous sitemap unavailable (${err.message}); nothing submitted. ` +
          'To submit every URL, pass --all (workflow input indexnow_all).',
      );
      return 0;
    }
    const previousEntries = previousSitemap.map(({ loc, lastmod }) => ({ url: siteUrl(loc, HOST) ?? loc, lastmod }));
    console.log(`previous sitemap ${opts.previous}: ${new Set(previousEntries.map((entry) => entry.url)).size} URLs`);

    const { submit, warnings } = changedUrls(newEntries, previousEntries);
    if (warnings.length > 0) {
      for (const warning of warnings) console.log(`  ${warning}`);
      annotate('warning', `${warnings.length} <lastmod> values are not W3C dates and were treated as absent: ${warnings.slice(0, 5).join('; ')}`);
    }
    if (submit.length === 0) {
      console.log('nothing to submit (no new URL, no new <lastmod>)');
      return 0;
    }
    const added = submit.filter((entry) => entry.reason === 'new').length;
    summary = `${added} new, ${submit.length - added} with a new lastmod`;
    console.log(`${submit.length} URLs to submit (${summary}):`);
    for (const entry of submit) {
      const why =
        entry.reason === 'new'
          ? 'new address'
          : `lastmod ${entry.lastmod}, previous ${entry.previousLastmod === undefined ? 'none' : entry.previousLastmod}`;
      console.log(`  ${entry.url}  ${why}`);
    }
    urls = submit.map((entry) => entry.url);
  }

  const batches = [];
  for (let i = 0; i < urls.length; i += MAX_URLS_PER_REQUEST) {
    batches.push(urls.slice(i, i + MAX_URLS_PER_REQUEST));
  }

  let submitted = 0;
  for (const [i, batch] of batches.entries()) {
    const req = buildRequest(batch);
    const label = `request ${i + 1} of ${batches.length}, ${batch.length} URLs`;
    if (dryRun) {
      console.log(`\ndry run, ${label}, not sent:`);
      printRequest(req);
      continue;
    }

    let res;
    let body;
    try {
      res = await fetch(req.url, {
        method: req.method,
        headers: req.headers,
        body: req.body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      body = await res.text();
    } catch (err) {
      const reason = err.cause?.message ?? err.message;
      annotate('warning', `${label}: no response from ${ENDPOINT} (${reason}). Submitted ${submitted} of ${urls.length} URLs.`);
      return 1;
    }
    const status = `HTTP ${[res.status, res.statusText].filter(Boolean).join(' ')}`;
    const meaning = RESPONSES[res.status] ?? 'unexpected status';
    console.log(`${label}: ${status} - ${meaning}`);
    console.log(body === '' ? 'response body: (empty)' : `response body:\n${body}`);
    if (res.status !== 200 && res.status !== 202) {
      const retryAfter = res.headers.get('retry-after');
      annotate(
        'warning',
        `${label}: ${status} - ${meaning}` +
          (retryAfter ? `, Retry-After: ${retryAfter}` : '') +
          `. Submitted ${submitted} of ${urls.length} URLs. Response body: ${body.slice(0, 500) || '(empty)'}`,
      );
      return 1;
    }
    submitted += batch.length;
  }

  if (dryRun) {
    console.log(`\ndry run: ${urls.length} URLs in ${batches.length} request(s), nothing sent: ${summary}`);
  } else {
    annotate('notice', `submitted ${submitted} URLs in ${batches.length} request(s): ${summary}`);
  }
  return 0;
}

process.exitCode = await main();
