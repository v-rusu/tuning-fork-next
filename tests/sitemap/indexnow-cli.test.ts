/**
 * `node scripts/indexnow.mjs` as the deploy workflow runs it, always with
 * --dry-run: these tests never send anything to IndexNow.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SCRIPT = fileURLToPath(new URL('../../scripts/indexnow.mjs', import.meta.url));
const URLSET = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';
const INDEX =
  '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  '<sitemap><loc>https://tuningfork.co/sitemap-0.xml</loc></sitemap></sitemapindex>';
const url = (path: string, lastmod?: string) =>
  `<url><loc>https://tuningfork.co${path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`;

/** Runs the script with --dry-run added; GITHUB_ACTIONS as given (the build job sets it to true). */
function run(args: string[], githubActions = '') {
  const result = spawnSync(process.execPath, [SCRIPT, ...args, '--dry-run'], {
    env: { ...process.env, GITHUB_ACTIONS: githubActions },
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** The urlList of every request a dry run prints. */
const urlLists = (stdout: string) =>
  [...stdout.matchAll(/not sent:\n[\s\S]*?\n\n(\{[\s\S]*?\n\})/g)].map((m) => JSON.parse(m[1]).urlList as string[]);

let dir: string;
let previous: string;
let next: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'indexnow-cli-'));
  for (const [name, urls] of [
    ['previous', [url('/'), url('/same-date/', '2026-12-03T00:00:00.000Z'), url('/changed/', '2026-12-01'), url('/dated-now/'), url('/gone/'), url('/bad/')]],
    ['new', [url('/'), url('/same-date/', '2026-12-03'), url('/changed/', '2026-12-04T00:00:00.000Z'), url('/dated-now/', '2026-12-04'), url('/added/'), url('/bad/', 'yesterday')]],
  ] as const) {
    mkdirSync(join(dir, name));
    writeFileSync(join(dir, name, 'sitemap-index.xml'), INDEX);
    writeFileSync(join(dir, name, 'sitemap-0.xml'), `${URLSET}${urls.join('')}</urlset>`);
  }
  previous = join(dir, 'previous', 'sitemap-index.xml');
  next = join(dir, 'new', 'sitemap-index.xml');
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('scripts/indexnow.mjs', () => {
  it('submits the new URLs and those with a new lastmod, says why for each, and counts both', () => {
    // Catches the script not using the comparison (only new URLs, as before), or miscounting the reasons.
    const { status, stdout } = run(['--previous', previous, '--new', next]);
    expect(status).toBe(0);
    expect(stdout).toContain('3 URLs to submit (1 new, 2 with a new lastmod):\n');
    expect(stdout).toContain('  https://tuningfork.co/changed/  lastmod 2026-12-04T00:00:00.000Z, previous 2026-12-01\n');
    expect(stdout).toContain('  https://tuningfork.co/dated-now/  lastmod 2026-12-04, previous none\n');
    expect(stdout).toContain('  https://tuningfork.co/added/  new address\n');
    expect(stdout).toContain('warning: 1 <lastmod> values are not W3C dates and were treated as absent');
    expect(urlLists(stdout)).toEqual([['https://tuningfork.co/changed/', 'https://tuningfork.co/dated-now/', 'https://tuningfork.co/added/']]);
    expect(stdout.trimEnd().split('\n').pop()).toBe('dry run: 3 URLs in 1 request(s), nothing sent: 1 new, 2 with a new lastmod');
  });

  it('submits nothing when the new sitemap equals the previous one', () => {
    const { status, stdout } = run(['--previous', next, '--new', next]);
    expect(status).toBe(0);
    expect(stdout).toContain('nothing to submit');
    expect(urlLists(stdout)).toEqual([]);
  });

  it('submits nothing, exit 0, with a warning, when the previous sitemap is missing', () => {
    // "Could not read" must never mean "everything changed".
    const { status, stdout } = run(['--previous', join(dir, 'missing', 'sitemap-index.xml'), '--new', next]);
    expect(status).toBe(0);
    expect(stdout).toMatch(/warning: previous sitemap unavailable \(.*file not found\); nothing submitted\./);
    expect(urlLists(stdout)).toEqual([]);
  });

  it('submits every URL with --all and reads no previous sitemap', () => {
    const { status, stdout } = run(['--all', '--previous', join(dir, 'missing', 'sitemap-index.xml'), '--new', next]);
    expect(status).toBe(0);
    expect(urlLists(stdout)).toEqual([['/', '/same-date/', '/changed/', '/dated-now/', '/added/', '/bad/'].map((p) => `https://tuningfork.co${p}`)]);
    expect(stdout).not.toContain('W3C');
    expect(stdout.trimEnd().split('\n').pop()).toBe('dry run: 6 URLs in 1 request(s), nothing sent: every URL of the new sitemap (--all)');
  });

  it('emits the warnings as GitHub annotations in GitHub Actions', () => {
    const { stdout } = run(['--previous', previous, '--new', next], 'true');
    expect(stdout).toMatch(/^::warning title=IndexNow::1 <lastmod> values are not W3C dates/m);
  });

  it('exits 2 on a usage error and 0 on --help, printing the usage', () => {
    const bad = run(['--previus', previous]);
    expect(bad.status).toBe(2);
    expect(bad.stderr).toContain('usage: node scripts/indexnow.mjs --previous <sitemap>');
    const help = run(['--help']);
    expect(help.status).toBe(0);
    expect(help.stdout).toContain('usage: node scripts/indexnow.mjs --previous <sitemap>');
  });

  it('exits 1 when the new sitemap is unreadable', () => {
    const { status, stdout } = run(['--previous', previous, '--new', join(dir, 'missing', 'sitemap-index.xml')]);
    expect(status).toBe(1);
    expect(stdout).toContain('warning: nothing submitted: new sitemap unreadable');
  });
});
