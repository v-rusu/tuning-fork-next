import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

const defaultLocale = 'en';
const locales = ['en', 'es', 'de', 'fr'];

// Legacy routes under src/pages/{tuner,chords,tuning-fork}/** and their
// src/pages/[locale]/... copies only call Astro.redirect('/tools/...') and
// build to meta-refresh stubs, so they must not be listed in the sitemap.
// Match the first path segment after an optional locale prefix exactly:
// /tools/tuning-fork/ and /es/tools/tuner/ are real pages and are kept.
const redirectStubSections = new Set(['tuner', 'chords', 'tuning-fork']);

/** @param {string} page absolute page URL, as passed to the sitemap `filter` */
function isRedirectStub(page) {
  const segments = new URL(page).pathname.split('/').filter(Boolean);
  if (segments.length > 0 && segments[0] !== defaultLocale && locales.includes(segments[0])) {
    segments.shift();
  }
  return redirectStubSections.has(segments[0]);
}

// Pages built but not published yet (noindex, linked from nowhere): the
// metronome, /tools/metronome/ in every locale, until a later change makes it public.
/** @param {string} page absolute page URL, as passed to the sitemap `filter` */
function isUnpublished(page) {
  const segments = new URL(page).pathname.split('/').filter(Boolean);
  if (segments.length > 0 && segments[0] !== defaultLocale && locales.includes(segments[0])) {
    segments.shift();
  }
  return segments.join('/') === 'tools/metronome';
}

export default defineConfig({
  site: 'https://tuningfork.co',
  output: 'static',
  // GitHub Pages serves dist/x/index.html at /x/. 'directory' (Astro's
  // default, pinned here) makes the sitemap <loc>s and Astro.url.pathname
  // end in '/', which BaseLayout's canonical URL relies on.
  build: {
    format: 'directory',
  },
  integrations: [
    react(),
    tailwind(),
    sitemap({
      filter: (page) => !isRedirectStub(page) && !isUnpublished(page),
    }),
  ],
  i18n: {
    defaultLocale,
    locales,
    routing: {
      prefixDefaultLocale: false,
    },
  },
});
