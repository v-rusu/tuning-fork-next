# agents.md: TuningFork

Notes for coding agents and developers. Everything here was checked against the code. If the code disagrees, trust the code and fix this file.

## What it is

- Static site in four languages: online tuner, tuning fork, chord charts and artist tuning pages. Astro 5, React 18 components hydrated as islands (`client:load`), Tailwind 3. Import alias `@/*` = `src/*` (`tsconfig.json`).
- `astro.config.mjs` sets `site: 'https://tuningfork.co'`, `output: 'static'` and `build.format: 'directory'`. Each page builds to `dist/<path>/index.html` and is served at `/<path>/`.
- Deploy: `.github/workflows/deploy.yml` runs on every push to `main` (and by hand). The `build` job runs `npm ci`, `npm test` and `npm run build` on Node 20 (a failing test stops the deployment), `deploy` publishes `dist/` to GitHub Pages, then `indexnow` announces new pages (see IndexNow below). There is no server.
- Tailwind's `content` is `./src/**/*.{astro,html,js,jsx,ts,tsx}`: a word in those files that is a Tailwind class, even in a comment (`visible`, `hidden`), adds its rule to the CSS.

## i18n

- Locales: `en` (default, no URL prefix), `es`, `de`, `fr` (prefixed: `/es/...`). Every locale uses the English slugs: `/es/tools/tuner/guitar/drop-d/`.
- UI strings live in `src/i18n/locales/{en,es,de,fr}.json`. Add a new key to all four files.
- Helpers in `src/i18n/utils.ts`: `getMessages(locale)`, `getClientMessages(locale)`, `useTranslations(locale, namespace)` (a plain function, not a React hook; its `t(key, params)` returns the key itself when the key is missing), `getLocaleFromUrl`, `getPathnameWithoutLocale`, `getLocalizedPath`.
- React islands do not load strings themselves; they get them as a prop, which is serialised into the page HTML. `getClientMessages(locale)` gives every namespace except `seo`, `home`, `artists`, `browse` and `legal`, which only build-time code reads (`meta.ts`, the home page, the artist and browse pages, the privacy and terms pages). No page passes all of it: each tool page passes only the namespaces its island's components read (`messages={{ tuner, tunings }}`, ...), plus the page's own wording, already filled in at build time, as a `text` prop (and name maps such as `names`, `pitches`); the home page's two islands get `tuner`, `tunings`, `instruments` and `tuningFork` (see the home page below). The artist and browse pages have no islands besides `Header` and `Footer`. `BaseLayout` gives `Header` only `nav` and `Footer` only `footer`. Never pass `seo` (or the whole of `getMessages(locale)`) to an island.
- Namespaces of the tool pages (`/tools/**`):
  - `tuner`, `tuningFork`: labels of the tuner and tone-player components (buttons, selects, meter, status, microphone errors). The home page's islands get these two whole, so keep page wording out of them.
  - `tunings`, `instruments`: the names, as a label in that language writes it ("Medio tono abajo", "Halbton tiefer"). Drop D, Drop C, DADGAD, Double C and Sawmill keep their English names in every language, as do the open tunings in de and fr and Low G in de. They also feed titles, descriptions and JSON-LD through `meta.ts`, the home page, and the artist and browse pages through `src/lib/i18n/names.ts`, so after renaming one, read the built titles, descriptions and artist and browse pages. In es, de and fr the `seo` templates and the `browse` and `artists` strings that carry a name (`browse.tuningHeading`, `artists.tunerLink`, `artists.tunerHeading`) put it in label position, next to a colon, and `browse.tuningArtists` and `browse.openTuner` say "this tuning" because the `<h1>` above names it. A name written as a label reads wrong inside a phrase ("Afinación Medio tono abajo"), so keep new strings to those two patterns.
  - `tools`: the tools hub (`title` is also its `<title>`; `tuner`, `tuningFork`, `chords` also name its `ItemList`), `decimalSeparator`, `tunerPages` (headings and copy of the tuner pages; `tuningHeadings` has one whole sentence per tuning id, read by the page and by `tuningTunerHeading` in `structured-data.ts` for the `WebApplication` name) and `forkPages` (copy of the tuning-fork pages, the pitch names, and `pitchInfo`, which `meta.ts` also reads for the tone pages' descriptions).
  - `chords`: `search`, `detail`, `qualities`, `diagramLabel` are island labels; `page` is the wording of the chord pages, read at build time (`page.library` is also the chords hub's `<title>`). Chord names and note names come from `seo.chordNames` and `seo.noteNames` through `chordName` in `meta.ts`, at build time.
  - `tuningDescriptions`: a short description per instrument and tuning, shown under the tuning page's `<h1>` and, for guitar tunings, under the `<h1>` of `/browse/tuning/{tuning}/` (`guitarTuningDescription` in `src/lib/i18n/names.ts`).
  - `common`: read by no component today.
- Note letters on the tuner itself (string buttons, detected note, the tuning page's note card) stay letters with sharps in every language; chord pages, descriptions and titles use the language's note names.
- `src/lib/data/slugs.ts` and `genreSlugs` in `src/lib/data/genres.ts` contain translated slugs, but no page uses them. Do not build URLs from them.
- The locale list is repeated in `astro.config.mjs`, `src/i18n/utils.ts`, `ogLocales` in `src/lib/seo/alternates.ts`, `localeNames` in `src/components/layout/LocaleSwitcher.tsx`, and the `getStaticPaths` of every page under `src/pages/[locale]/`.

## Pages: two trees

- Page templates exist twice: `src/pages/<path>.astro` (English, `const locale = 'en' as const`) and `src/pages/[locale]/<path>.astro` (es/de/fr; `getStaticPaths` lists the three locales and `locale` comes from `Astro.params.locale`). A change to a page almost always needs both files.
- Apart from `getStaticPaths` and `locale`, the copies differ today only in unused imports and one HTML comment. Keep it that way: diff the pair after editing.
- Only `src/pages/404.astro` (English, `noindex`) and `src/pages/robots.txt.ts` have a single copy.
- The home pages (`src/pages/index.astro`, `src/pages/[locale]/index.astro`) only set the title, description and JSON-LD; both render `src/components/home/HomePage.astro`: the tuning fork (`src/components/home/HomeTuningFork.tsx`) and the microphone tuner (`src/components/tuner/HomeTuner.tsx`) as islands, then links to the instrument tuners, tone pages, artists and chord libraries. Its wording is the `home` namespace, which `HomePage.astro` reads at build time; a missing key fails the build. `getClientMessages` leaves `home` out, so no other page carries the home copy and a wording change in `home` changes only the four home pages. The two islands get only the namespaces their components read (`tuner`, `tunings`, `instruments`, `tuningFork`), plus the fork's pitch label from `home`, so a renamed tuner label, tuning or instrument name changes the home pages too.

## Legal pages

- Privacy policy and terms of use, linked from the footer: `src/pages/privacy/index.astro` + `src/pages/[locale]/privacy/index.astro` (`/privacy/`, `/es/privacy/`, ...) and `src/pages/terms/index.astro` + `src/pages/[locale]/terms/index.astro` (`/terms/`, ...).
- The text is Markdown in `src/legal/{en,es,de,fr}/{privacy,terms}.md`. Each template loads its locale's file with `import.meta.glob` and fails the build if it is missing. The `<h1>`, title, description and breadcrumb name are `legal.privacy.*` and `legal.terms.*` in the locale files.
- Change the four languages together and update the date on the last line of each changed file. Each text says that the English version applies where a translation differs.
- The privacy policy describes the analytics (below). Code and policy must match.

## Artist and browse pages

- `src/pages/artists/**`, `src/pages/browse/**` and their `[locale]` copies only set `locale`, find the artist, genre or tuning (else `Astro.redirect('/404')`) and render one component of `src/components/artists/`: `ArtistsIndexPage`, `ArtistPage`, `BrowseTuningPage` or `BrowseGenrePage`. Each renders `BaseLayout` with the title and description from `meta.ts` and the JSON-LD from `structured-data.ts`; the listings use `ArtistCard`. The pairs differ only in `getStaticPaths` and how they get `locale`.
- Chrome (headings, labels, link texts, sentences) is the `artists` and `browse` namespaces, read at build time through `src/components/artists/copy.ts`: a missing key or placeholder value fails the build. A text with a count has one template per plural form (`one`, `other`), picked with `Intl.PluralRules`. A sentence with a link (the corrections line) is one template with a placeholder, split around it. No possessives or verb tenses about the artist: some are dead, and "Stone Gossard & Mike McCready" is one entry.
- Genre names (`seo.genreNames`), app tuning names (`tunings`) and tuning descriptions (`tuningDescriptions.guitar`) come from `src/lib/i18n/names.ts`, so the `<h1>`, the body, the title and the breadcrumb use the same name. The `<h1>` of `/artists/` is `artists.title`; those of the browse pages are `browse.tuningHeading` and `browse.genreHeading`. Only the artist page's `<h1>` comes from `meta.ts` (`artistHeading`).
- Artist data is English: bios, gear notes, string brand and gauge, the artists' own tuning labels, song titles, band names and source links. It is rendered only through `src/components/artists/artistText.ts`, where a translation would go. "Last updated" is the month of `metadata.generated_date` in `artists_guitar_data.json`.
- The artist page footer asks for corrections with a `mailto:vtsoftware@vladr.com` link (the address of the privacy and terms pages). An artist's other app tunings are links to the tuner, next to the button for the main one.

## Links

- Build every internal `href` with `getLocalizedPath(path, locale)`, in `.astro` pages and React components alike. Pass the English path; it adds the locale prefix and a trailing `/`: `getLocalizedPath('/artists', 'es')` returns `/es/artists/`. GitHub Pages answers a path without the trailing `/` with a 301, so links must end in `/`.
- Do not hand-write internal `href`s. The only ones today are in `src/pages/404.astro`.

## Head metadata: `src/layouts/BaseLayout.astro`

Every page renders inside `BaseLayout`. Props: `title` and `locale` (required), `description`, `ogTitle`, `ogDescription`, `noindex`, `jsonLd` (see Structured data), and `canonicalPath` (overrides the canonical path, locale prefix included; no page uses it today).

`BaseLayout` emits on its own, so pages must not add them:
- `rel="canonical"`: absolute URL on `site`, always ending in `/`, taken from `Astro.url.pathname` unless `canonicalPath` is given;
- `rel="alternate" hreflang` for each locale plus `x-default` (the English URL), from `getAlternateLinks` in `src/lib/seo/alternates.ts`;
- Open Graph tags (`og:title`, `og:description`, `og:url`, `og:locale`, `og:locale:alternate`, `og:site_name`, `og:type`) and `twitter:card`;
- icon links to the files in `public/`: `favicon.ico` (16, 32 and 48 px), `favicon.svg` (a copy of `icons/icon.svg`, the source artwork), `apple-touch-icon.png` (180 px), and `manifest.json`, which lists `icons/icon-192.png`, `icons/icon-512.png` and `icons/icon-maskable.png`;
- the two analytics scripts, last in `<head>` (see Analytics), on every page including `noindex` ones.

`noindex` adds `<meta name="robots" content="noindex">` and omits canonical, hreflang, `og:url` and the JSON-LD script. The build fails if `site` is not set, or if the page's own-locale hreflang URL differs from its canonical (for example, a `canonicalPath` whose locale prefix does not match `locale`).

## Titles and descriptions: `src/lib/seo/meta.ts`

- Every page except `404.astro` gets its `title` and `description` from one function of `meta.ts` per page type (`homeMeta`, `toolsHubMeta`, `tuningTunerMeta`, `artistMeta`, ...), called by both trees. `404.astro` hard-codes its title.
- The wording is in the `seo` namespace of the locale files. A missing template or label, a `{placeholder}` without a value, or no template within the length rules (title at most 70 characters, ` | TuningFork` added only if the result stays within 60; description 70 to 160) throws, so the build fails instead of publishing a raw key. Translated names (instruments, tunings, notes, genres, pitch labels) fall back to the English data.

## Structured data: `src/lib/seo/structured-data.ts`

- Pages pass `jsonLd={...JsonLd(Astro.site, locale, ...)}` to `BaseLayout`, one builder per page type (`homeJsonLd`, `tuningTunerJsonLd`, `artistJsonLd`, ...), called by both trees. Unless the page is `noindex`, `BaseLayout` emits one `<script type="application/ld+json">` with `{"@context":"https://schema.org","@graph":[...]}`; `serializeJsonLd` writes every `<` as `\u003c` so no value can close the script. The 404 page and the stubs have none.
- Every page except the home pages has a `BreadcrumbList` that follows the URL hierarchy (Home › Tools › Tuner › Guitar › Drop D). `/browse/` and `/browse/{tuning,genre}/` have no page, so the browse pages hang under `/artists/`.
- Also: home pages `WebSite`; `/tools/tuner/**` and `/tools/tuning-fork/**` `WebApplication` (free, `MusicApplication`); artist pages `WebPage` about a `Person`, `memberOf` a `MusicGroup` when the data names a band; `/tools/`, `/artists/`, `/browse/**` and `/tools/chords/{instrument}/` an `ItemList` of the pages they link to. `/tools/chords/`, chord pages, `/privacy/` and `/terms/` have breadcrumbs only (`legalPageJsonLd`: Home › Privacy Policy, Home › Terms of Use).
- URLs are absolute on `site` and end in `/`, built like the canonical. Names are in the page's language, from the locale files and the name helpers exported by `meta.ts`; a missing label or template fails the build, translated names fall back to the English data as in `meta.ts`. Mark up only what the page shows: no ratings, reviews or FAQ.

## Analytics: Umami Cloud

- **Rule: analytics may record only what the privacy policy says.** Adding an event, event data, a `data-umami-*` attribute, a call to `umami.track()` or `umami.identify()`, or a tracker option that sends more (`data-performance`, `data-errors`, `data-distinct-id`, `data-tag`, ...) means updating `src/legal/*/privacy.md` in all four languages first. Never set cookies or write to browser storage: the policy says the site does neither.
- What is recorded: a page view on every page that uses `BaseLayout` (the sitemap pages and `404.html`; the redirect stubs have no tracker), and one `outbound-link-click` event, with the link's address as `url`, when a visitor clicks an `http(s)` link to another host (artist source links, links in the legal texts). Internal links and `mailto:` links record nothing. With Do Not Track on, the script loads but sends nothing. No tuner events, no microphone data, no identifiers of our own.
- Where: the last two tags of `<head>` in `src/layouts/BaseLayout.astro`, both `is:inline` so that Astro emits them as written:
  - the tracking code from the Umami dashboard (`https://cloud.umami.is/script.js`, `data-website-id`), plus `data-domains="tuningfork.co"`, so only the live site records (`npm run dev`, `npm run preview` and copies on other hosts send nothing), and `data-do-not-track="true"`;
  - a click listener (window, capture phase) that gives a clicked outbound link the `data-umami-event` and `data-umami-event-url` attributes of Umami's "Track outbound links" guide just before Umami's own click listener on `document` reads them. Islands render no external links today; the listener covers them anyway, because it acts at click time.
- Apart from Umami (`cloud.umami.is` serves the script, which sends its data to `https://gateway.umami.is/api/send`), the built pages request nothing from other hosts. Keep it that way unless the privacy policy is updated first.
- Visitors can also opt out with `localStorage.setItem('umami.disabled', 1)`, as the policy explains; the tracker reads that key, and no code of ours writes it.

## Legacy redirect stubs and the sitemap

- `src/pages/{tuner,chords,tuning-fork}/**` and their `[locale]` copies (16 templates) only call `Astro.redirect('/tools/...', 301)`. The static build writes each as a meta-refresh HTML page. Real pages live under `src/pages/tools/`; do not add content to the stubs.
- `isRedirectStub` in `astro.config.mjs` is the sitemap `filter`. It drops every URL whose first segment, after an optional locale prefix, is `tuner`, `chords` or `tuning-fork`. A new real page under one of those top-level names would be left out of the sitemap.
- `Astro.redirect('/404')` in `artists/[artist].astro`, `browse/genre/[genre].astro` and `browse/tuning/[tuning].astro` (both trees) is only a not-found guard.

## Data: `src/lib/data/`

- `instruments.ts`: instruments and their tunings. Each tuning lists its strings from string 1 (guitar: high `E4`) to the last string (guitar: low `E2`); `TuningTunerPageIsland` numbers them `index + 1`. Keep that order. `createString(note, octave)` looks the frequency up in `NOTE_FREQUENCIES` (every semitone from B0 to A5, equal temperament, A4 = 440 Hz, to 0.01 Hz) and throws on a note that is not in the table, which fails the build. Notes are spelled with sharps (flat tunings too). Bass strings sit at their real pitch: 4-string standard is G2 D2 A1 E1, the 5-string's low B is B0 (30.87 Hz). `tests/data/instruments.test.ts` checks the table, the string order (re-entrant strings, such as the ukulele's high G and the banjo's 5th string, are listed there by name) and the bass tunings.
- `chords.ts` (guitar and ukulele chords), `frequencies.ts` (tuning-fork reference frequencies), `genres.ts`.
- `artists.ts` reads `artists_guitar_data.json` at the repo root; `artistSlugs.ts` makes artist slugs; `tuningMappings.ts` maps artists' tuning names to app tuning slugs.

## Tuner: `src/lib/tuner/`

- `src/hooks/useTuner.ts` owns the microphone (`getUserMedia` with echo cancellation, noise suppression and auto gain off), the `AnalyserNode` and the React state. Its return value and `TunerResult` are what the islands in `src/components/pages/` and `src/components/tuner/` use; keep them stable. Every 50 ms (`ANALYSIS_INTERVAL_MS`, on the animation frame, so 20 times a second on a 60 Hz screen) it reads the analyser's most recent `fftSize` samples and calls the pure code below.
- `pitch-detector.ts`: `detectPitch(samples, sampleRate)` returns `{ frequency, clarity }` or null (silence, noise, a window that a note only partly fills, or a pitch outside 28 to 1300 Hz). No browser API. McLeod's normalised square difference function: a coarse search over every lag on the window low-passed and decimated to 11-16 kHz, the period chosen on full-rate peak heights (the first key maximum within 0.9 of the highest: not the octave below, and not the octave above when the fundamental is weak, as through a phone microphone), then a precision step on a multiple of the period with the signal low-passed at six times the fundamental. The window is the last 165 ms; `analysisSize(sampleRate)` gives the analyser's `fftSize` (8192 at 44.1 and 48 kHz). The header comment of the file explains the choices.
- `pitch-tracker.ts`: what is shown between analyses. An octave jump is shown only when the next analysis confirms it; without a detection the last pitch stays 300 ms (`HOLD_MS`), then clears.
- `notes.ts`: `frequencyToNote` (sharps, scientific octave numbers, whole cents against A4 = 440 Hz; the display counts within 5 cents as in tune), `noteFrequency`, `centsBetween`.
- `tone-generator.ts` is not part of the tuner: it plays the reference tones (`src/hooks/useToneGenerator.ts`).
- The home page's `home.howItWorks` text states the range ("about 30 to 1300 Hz"). If `MIN_FREQUENCY` or `MAX_FREQUENCY` changes, change that sentence in the four locale files.

## Verify a change

```bash
npm ci
npm test         # vitest run: tests/, about 15 s, Node 20 or later, no browser
npm run build    # astro build, writes dist/
```

- Tests live in `tests/` (outside `src/`, so Tailwind and Astro never read them). `npx vitest run tests/tuner/notes.test.ts` runs one file; `npx vitest` watches.
- `tests/tuner/pitch-detector.test.ts` synthesises a tone for every string of every tuning in `instruments.ts` (pure sine, harmonic-rich, harmonic-rich with the fundamental 30 dB down, and with white noise at 20 dB SNR; in tune and detuned by -30, -10, +10 and +30 cents) at 44.1 and 48 kHz and expects the note, the octave and the offset within 1.5 cents; also 16 kHz, the range limits, silence and noise. `plucked-string.test.ts` analyses decaying plucks with stretched overtones every 50 ms and expects the right note and octave every time. `note-on-off.test.ts` replays silence, a tone and silence through the detector and the tracker as the hook does and checks every reading shown. `regression.test.ts` runs the old detector, kept unchanged in `tests/tuner/reference/old-detector.ts`, next to the new one and fails if the old one is right where the new one is not. The signals come from `tests/tuner/signals.ts` (seeded, so a failure reproduces).
- A new tuning in `instruments.ts` is tested automatically; a re-entrant string must be added to `RE_ENTRANT` in `tests/data/instruments.test.ts`.

After the build, inspect `dist/`, for example:
- page and head: `grep -o '<link rel="canonical"[^>]*>' dist/es/tools/tuner/index.html`
- sitemap size: `grep -o '<loc>' dist/sitemap-0.xml | wc -l` (476 at the time of writing: 119 paths in 4 locales)
- no stub in the sitemap: `grep -oE 'tuningfork.co/((es|de|fr)/)?(tuner|chords|tuning-fork)/' dist/sitemap-0.xml` prints nothing
- stubs: `grep -rl 'http-equiv="refresh"' dist | wc -l` (288 at the time of writing)
- JSON-LD: `grep -o '<script type="application/ld+json">.*</script>' dist/es/tools/tuner/guitar/drop-d/index.html`; `grep -rla 'application/ld+json' dist | wc -l` gives 476, one per sitemap page (`-a`: see Known issues)
- analytics: `grep -rlaF 'https://cloud.umami.is/script.js' dist | wc -l` gives 477, the sitemap pages plus `404.html`

`npm run dev` starts the dev server; `npm run preview` serves the built `dist/`.

## IndexNow

- `scripts/indexnow.mjs` (Node 20, no dependencies) sends new URLs to `https://api.indexnow.org/indexnow`, which shares them with the participating search engines. It submits the URLs that are in the new sitemap (default `dist/sitemap-index.xml`) and not in `--previous`; if the previous sitemap is missing or unreadable it submits nothing. `--all` submits every URL; `--dry-run` prints the requests and sends nothing.
- The key is `KEY` in the script. `public/ec7a320a68479f63fb541e148662af80.txt` holds it, without a trailing newline, and is served at the site root, where search engines check it. Change both together: the script exits 1 without submitting if they differ.
- `deploy.yml`: the `build` job downloads the live sitemap before building and uploads it with the new one as the `indexnow-sitemaps` artifact. The `indexnow` job runs only after `deploy` succeeds, with `continue-on-error: true` and a 5-minute timeout, so it can neither block nor undo a deployment. Run the workflow by hand with the `indexnow_all` input to submit every URL.

## Known issues

- The build writes a stray NUL byte, just before a non-ASCII letter, into `de/tools/tuning-fork/`, `de/tools/chords/guitar/d-7/` and `fr/tools/chords/guitar/c-maj7/`; the source files contain none and the cause is unknown. `grep` treats those pages as binary and skips them unless given `-a`.
