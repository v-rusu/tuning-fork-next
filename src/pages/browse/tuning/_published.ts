/**
 * Every `/browse/tuning/{tuning}/` page the site has published, by tuning slug.
 *
 * A browse page is built for each site tuning some artist uses
 * (`getAllUsedTunings`). When an artist file changes and no artist uses a
 * tuning of this list any more, its page becomes a redirect stub to
 * `/artists/` in every language (`./[tuning]/index.html.ts`), so the old URL
 * keeps working; stubs are endpoints, not pages, which keeps them out of the
 * sitemap. A test (`tests/artists/browse.test.ts`) fails when a used tuning is
 * missing here: add its slug when an artist file brings a new browse page.
 * Never remove a slug.
 */
export const PUBLISHED_BROWSE_TUNINGS = [
  // Published before the artist model.
  'standard',
  'half-step-down',
  'full-step-down',
  'drop-d',
  'drop-c',
  'dadgad',
  'open-d',
  'open-e',
  'open-g',
  // Added with the artist model: tunings the old mapping folded into others.
  'drop-c-sharp',
  'c-sharp-standard',
  'drop-b',
] as const;

/** The published browse tunings that no artist uses now: these build as redirect stubs. */
export function browseStubSlugs(usedSlugs: readonly string[]): string[] {
  return PUBLISHED_BROWSE_TUNINGS.filter((slug) => !usedSlugs.includes(slug));
}

/**
 * The redirect stub of an emptied browse page, the same HTML as Astro's own
 * redirects (`Astro.redirect` in a static build): a meta refresh, noindex and a
 * canonical link to the target.
 */
export function browseStubHtml(from: string, to: string, site: URL | undefined): string {
  if (!site) throw new Error('browse stubs: `site` is not set in astro.config.mjs');
  const canonical = new URL(to, site).href;
  return `<!doctype html><title>Redirecting to: ${to}</title><meta http-equiv="refresh" content="0;url=${to}"><meta name="robots" content="noindex"><link rel="canonical" href="${canonical}"><body>\t<a href="${to}">Redirecting from <code>${from}</code> to <code>${to}</code></a></body>`;
}
