# agents.md: TuningFork

Notes for coding agents and developers. Everything here was checked against the code. If the code disagrees, trust the code and fix this file.

## What it is

- Static site in four languages: online tuner, tuning fork, chord charts and artist tuning pages. Astro 5, React 18 components hydrated as islands (`client:load`), Tailwind 3. Import alias `@/*` = `src/*` (`tsconfig.json`).
- `astro.config.mjs` sets `site: 'https://tuningfork.co'`, `output: 'static'` and `build.format: 'directory'`. Each page builds to `dist/<path>/index.html` and is served at `/<path>/`.
- Deploy: `.github/workflows/deploy.yml` runs `npm ci` and `npm run build` on Node 20 and publishes `dist/` to GitHub Pages on every push to `main`. There is no server.
- The `Dockerfile` is left over from an earlier, non-Astro version of the project and cannot build this site (nothing in it uses `dist/`). Do not rely on it.

## i18n

- Locales: `en` (default, no URL prefix), `es`, `de`, `fr` (prefixed: `/es/...`). Every locale uses the English slugs: `/es/tools/tuner/guitar/drop-d/`.
- UI strings live in `src/i18n/locales/{en,es,de,fr}.json`. Add a new key to all four files.
- Helpers in `src/i18n/utils.ts`: `getMessages(locale)`, `useTranslations(locale, namespace)` (a plain function, not a React hook; its `t(key, params)` returns the key itself when the key is missing), `getLocaleFromUrl`, `getPathnameWithoutLocale`, `getLocalizedPath`.
- React islands do not load strings themselves; the page passes `messages={getMessages(locale)}` (or part of it) as a prop.
- `src/lib/data/slugs.ts` and `genreSlugs` in `src/lib/data/genres.ts` contain translated slugs, but no page uses them. Do not build URLs from them.
- The locale list is repeated in `astro.config.mjs`, `src/i18n/utils.ts`, `ogLocales` in `src/lib/seo/alternates.ts`, `localeNames` in `src/components/layout/LocaleSwitcher.tsx`, and the `getStaticPaths` of every page under `src/pages/[locale]/`.

## Pages: two trees

- Page templates exist twice: `src/pages/<path>.astro` (English, `const locale = 'en' as const`) and `src/pages/[locale]/<path>.astro` (es/de/fr; `getStaticPaths` lists the three locales and `locale` comes from `Astro.params.locale`). A change to a page almost always needs both files.
- The copies have drifted in places (for example, the English `tools/tuner/[instrument]/[tuning].astro` builds its title from the `seo` strings, the `[locale]` copy does not). Diff the pair after editing.
- Only `src/pages/404.astro` (English, `noindex`) and `src/pages/robots.txt.ts` have a single copy.

## Links

- Build every internal `href` with `getLocalizedPath(path, locale)`, in `.astro` pages and React components alike. Pass the English path; it adds the locale prefix and a trailing `/`: `getLocalizedPath('/artists', 'es')` returns `/es/artists/`. GitHub Pages answers a path without the trailing `/` with a 301, so links must end in `/`.
- Do not hand-write internal `href`s. The only ones today are in `src/pages/404.astro`.

## Head metadata: `src/layouts/BaseLayout.astro`

Every page renders inside `BaseLayout`. Props: `title` and `locale` (required), `description`, `ogTitle`, `ogDescription`, `noindex`, and `canonicalPath` (overrides the canonical path, locale prefix included; no page uses it today).

`BaseLayout` emits on its own, so pages must not add them:
- `rel="canonical"`: absolute URL on `site`, always ending in `/`, taken from `Astro.url.pathname` unless `canonicalPath` is given;
- `rel="alternate" hreflang` for each locale plus `x-default` (the English URL), from `getAlternateLinks` in `src/lib/seo/alternates.ts`;
- Open Graph tags (`og:title`, `og:description`, `og:url`, `og:locale`, `og:locale:alternate`, `og:site_name`, `og:type`) and `twitter:card`.

`noindex` adds `<meta name="robots" content="noindex">` and omits canonical, hreflang and `og:url`. The build fails if `site` is not set, or if the page's own-locale hreflang URL differs from its canonical (for example, a `canonicalPath` whose locale prefix does not match `locale`).

## Legacy redirect stubs and the sitemap

- `src/pages/{tuner,chords,tuning-fork}/**` and their `[locale]` copies (16 templates) only call `Astro.redirect('/tools/...', 301)`. The static build writes each as a meta-refresh HTML page. Real pages live under `src/pages/tools/`; do not add content to the stubs.
- `isRedirectStub` in `astro.config.mjs` is the sitemap `filter`. It drops every URL whose first segment, after an optional locale prefix, is `tuner`, `chords` or `tuning-fork`. A new real page under one of those top-level names would be left out of the sitemap.
- `Astro.redirect('/404')` in `artists/[artist].astro`, `browse/genre/[genre].astro` and `browse/tuning/[tuning].astro` (both trees) is only a not-found guard.

## Data: `src/lib/data/`

- `instruments.ts`: instruments and their tunings. Each tuning lists its strings from string 1 (guitar: high `E4`) to the last string (guitar: low `E2`); `TuningTunerPageIsland` numbers them `index + 1`. Keep that order. `createString(note, octave)` looks the frequency up in `NOTE_FREQUENCIES` (C2 to A5) and throws on a note that is not in the table, which fails the build.
- `chords.ts` (guitar and ukulele chords), `frequencies.ts` (tuning-fork reference frequencies), `genres.ts`.
- `artists.ts` reads `artists_guitar_data.json` at the repo root; `artistSlugs.ts` makes artist slugs; `tuningMappings.ts` maps artists' tuning names to app tuning slugs.

## Verify a change

There is no test suite. Run:

```bash
npm ci
npm run build    # astro build, writes dist/
```

Then inspect `dist/`, for example:
- page and head: `grep -o '<link rel="canonical"[^>]*>' dist/es/tools/tuner/index.html`
- sitemap size: `grep -o '<loc>' dist/sitemap-0.xml | wc -l` (468 at the time of writing: 117 paths in 4 locales)
- no stub in the sitemap: `grep -oE 'tuningfork.co/((es|de|fr)/)?(tuner|chords|tuning-fork)/' dist/sitemap-0.xml` prints nothing
- stubs: `grep -rl 'http-equiv="refresh"' dist | wc -l` (288 at the time of writing)

`npm run dev` starts the dev server; `npm run preview` serves the built `dist/`.

## Known issues

- Bass tunings in `instruments.ts` have the low strings an octave too high (standard bass lists `A2` and `E2`; the real strings are A1 and E1), and `src/hooks/useTuner.ts` ignores pitches below 50 Hz. Fix both together; `NOTE_FREQUENCIES` will also need the lower notes.
- `BaseLayout` links `/favicon.svg`, which is not in `public/`.
