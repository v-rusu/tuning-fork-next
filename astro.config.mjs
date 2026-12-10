import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';
import { lastmodSerializer, readArtistDates } from './scripts/sitemap-lastmod.mjs';
import { controlBytesCheck } from './scripts/control-bytes.mjs';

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

// Sitemap <lastmod>: the four URLs of a sourced artist get the `checked` date
// of src/data/artists/<slug>.json, the date the page shows; every other URL
// gets none (scripts/sitemap-lastmod.mjs). The value depends on `checked`
// alone, never on the build time or a file date. Read here with node:fs: the
// config cannot import src/lib/data/artists.ts, which uses import.meta.glob.
const artistDates = readArtistDates(new URL('./src/data/artists/', import.meta.url));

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
      filter: (page) => !isRedirectStub(page),
      serialize: lastmodSerializer(artistDates, { defaultLocale, locales }),
    }),
    // Last, after every file is written: fails the build if a built .html
    // file holds a control byte other than tab, line feed and carriage return,
    // such as the NUL bytes react-dom 18's stream writer can put before an
    // accented letter (scripts/control-bytes.mjs; agents.md, "Build: control
    // bytes in the HTML"). It changes no file.
    controlBytesCheck(),
  ],
  i18n: {
    defaultLocale,
    locales,
    routing: {
      prefixDefaultLocale: false,
    },
  },
});
