/**
 * The redirect stub of a browse address no artist uses
 * (`./[tuning]/index.html.ts` and its `[locale]` copy): the same HTML that
 * Astro writes for its own redirects (`Astro.redirect`) when it builds the site
 * to files, a meta refresh, noindex and a canonical link to the target. A file
 * whose name starts with `_` is not a route.
 */
export function browseStubHtml(from: string, to: string, site: URL | undefined): string {
  if (!site) throw new Error('browse stubs: `site` is not set in astro.config.mjs');
  const canonical = new URL(to, site).href;
  return `<!doctype html><title>Redirecting to: ${to}</title><meta http-equiv="refresh" content="0;url=${to}"><meta name="robots" content="noindex"><link rel="canonical" href="${canonical}"><body>\t<a href="${to}">Redirecting from <code>${from}</code> to <code>${to}</code></a></body>`;
}
