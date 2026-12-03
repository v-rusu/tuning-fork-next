# agents.md: TuningFork

Notes for coding agents and developers. Everything here was checked against the code. If the code disagrees, trust the code and fix this file.

## What it is

- Static site in four languages: online tuner, tuning fork, chord charts and artist tuning pages. Astro 5, React 18 components hydrated as islands (`client:load`), Tailwind 3. Import alias `@/*` = `src/*` (`tsconfig.json`).
- `astro.config.mjs` sets `site: 'https://tuningfork.co'`, `output: 'static'` and `build.format: 'directory'`. Each page builds to `dist/<path>/index.html` and is served at `/<path>/`.
- Deploy: `.github/workflows/deploy.yml` runs on every push to `main` (and by hand). The `build` job runs `npm ci`, `npm test` and `npm run build` on Node 20 (a failing test stops the deployment), `deploy` publishes `dist/` to GitHub Pages, then `indexnow` announces new pages (see IndexNow below). There is no server.
- Tailwind's `content` is `./src/**/*.{astro,html,js,jsx,ts,tsx}`: a word in those files that is a Tailwind class, even in a comment (`visible`, `hidden`), adds its rule to the CSS.

## i18n

- Locales: `en` (default, no URL prefix), `es`, `de`, `fr` (prefixed: `/es/...`). Every locale uses the English slugs: `/es/tools/tuner/guitar/drop-d/`.
- UI strings live in `src/i18n/locales/{en,es,de,fr}.json`, and a feature's own strings in namespace files, `src/i18n/locales/{en,es,de,fr}/<namespace>.json` (see Adding a feature). Add a new key to all four files.
- Helpers in `src/i18n/utils.ts`: `getMessages(locale)`, `getClientMessages(locale)`, `useTranslations(locale, namespace)` (a plain function, not a React hook; its `t(key, params)` returns the key itself when the key is missing), `getLocaleFromUrl`, `getPathnameWithoutLocale`, `getLocalizedPath`. `getMessages`, `getNamespace` and `useTranslations` also see the namespace files, each as the namespace its file name gives; the build fails, naming the file, if a namespace file is missing in one of the four locales, has the name of a namespace of the main locale file, or is in a directory that is not a locale.
- Islands import the path helpers from `src/i18n/utils.ts`, so it is part of the client bundles, but the locale data is not: the JSON imports and the namespace-file glob compile to side-effect-free code, and the files are merged and checked on the first call, so Rollup drops all of it from the islands, which call none of it. Keep it that way (no top-level code in that module that loops, calls a function or can throw), and after changing it check that `dist/_astro/*.js` contains no locale string: `grep -laF "Guitarists' tunings and strings" dist/_astro/*.js` prints nothing.
- React islands do not load strings themselves; they get them as a prop, which is serialised into the page HTML. `getClientMessages(locale)` gives every namespace of the main locale file except `seo`, `home`, `artists`, `browse` and `legal`, which only build-time code reads (`meta.ts`, the home page, the artist and browse pages, the privacy and terms pages). No page passes all of it: each tool page passes only the namespaces its island's components read (`messages={{ tuner, tunings }}`, ...), plus the page's own wording, already filled in at build time, as a `text` prop (and name maps such as `names`, `pitches`); the home page's two islands get `tuner`, `tunings`, `instruments` and `tuningFork` (see the home page below). The artist and browse pages have no islands besides `Header` and `Footer`. `BaseLayout` gives `Header` only `nav` and `Footer` only `footer`. Never pass `seo` (or the whole of `getMessages(locale)`) to an island. `getClientMessages` never includes a namespace file: a feature's page passes its island exactly the strings the island shows.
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
- The artist data is the model of "Data: artists" below. `src/components/artists/artistText.ts` is the one place it becomes text: the first tuning's name (`firstTuningName`: a site tuning's name in the page's language; else the old label of a legacy artist, the label of a sourced one's described tuning), a tuning's notes (`notesText`), gauges (`formatGauge`: `0.01` is `.010`), bands, dates and source languages (`Intl`). Cards, the legacy quick facts, the home page's artist cards (`HomePage.astro`) and "similar artists" all show the first of the artist's `tunings` from there.
- A tuning's notes line is written in letters, with the octave where it is known ("D2 G2 C3 F3 A3 D4", "G D G B D"), as the tuner pages write their strings, in every language. Never a local note name with a scientific octave number: the site's French note pages call the 440 Hz A "La3", so "La3" for A3 would name the A an octave higher. Running text in the artist files may use local note names without octave numbers ("Ré Sol Do Fa La Ré").
- "Main tuning" is a claim. A legacy page keeps it ("Main tuning" in the quick facts, "Main tuning: ..." over the sidebar box, the description), because the old data called that tuning primary. A sourced page never labels a tuning the main one: no source has to say which tuning an artist used most for the page to be true. Where a source does say a tuning was the usual one, the tuning's note or the summary says so in words, with its citation.
- `ArtistPage.astro` has two layouts, by the artist's `status`:
  - `sourced` (`SourcedArtistMain.astro`): the summary; "Tunings and songs" (`tuningsWithSongs` in `artists.ts`), each of the artist's `tunings` in the file's order with its name, its notes from low to high, its note, a tuner link for a site tuning only (a described tuning shows its notes and no link), and under it the songs in that tuning (title, the song's note); a tuning without songs shows none. Then the strings (brand, set, gauges, or "thinnest to thickest" when the source gives only those two); the setup notes; a numbered Sources list (title, publisher, and the language when it is not English). Every statement ends with the numbers of its sources (`Cite.astro`, links to `#source-N`), in the order of the file's `sources`. "Last checked" is the artist's `checked` date. All text is in the page's language.
  - `legacy` (`LegacyArtistMain.astro`): the page as it was before the model, from the old English texts kept in the file (`legacy`, `asWritten`) and bare source links; "Last updated" is the month of `checked`. Songs are grouped under the old label and link to the tuner only when the label is exactly a site tuning.
  - The sidebar box (the first tuning, its notes, the tuner button) is shown when the first of `tunings` is a site tuning. A legacy page heads it "Main tuning: ..." and lists the artist's other site tunings there as tuner links; a sourced page heads it with the tuning's name alone and its citations.
- `artistMeta` builds the title from the name and the first band. The description of a legacy artist is its old "main tuning" (the old label as written) and the old gauge text (`seo.artistDescription`). That of a sourced artist is the list of its tunings, names in the page's language, and the outer gauges of its first strings entry (`seo.artistTuningsLead`, `seo.artistTuningsMore`, `seo.artistSourcedDescription`; `src/components/artists/sourcedDescription.ts`): "Kurt Cobain's tunings: Full Step Down, Standard, Half Step Down, and Drop C#. Strings: .010-.052. ...", the singular for one tuning. A long list is cut: the candidates are every tuning named with each template, preferred first, then the first n-1 tunings and "1 more", and so on down to one tuning and "n-1 more"; the first candidate of 70 to 160 characters is used, so a shorter sentence around the list wins over naming fewer tunings. `tests/artists/descriptions.test.ts` checks the rule at the length limits in the four languages. The templates that promise a tuner set up to match are used only when the first tuning is a site tuning. `artistJsonLd` names every band (`memberOf`, a list when there are several).
- The footer asks for corrections with a `mailto:` link to `CORRECTIONS_EMAIL` in `copy.ts` (the address of the privacy and terms pages).
- Every guitar tuning of the site has a browse address `/browse/tuning/{tuning}/` in each language. It is a page when some artist lists the tuning in `tunings` (songs do not count), listing exactly those artists (`getArtistsByTuning`) in list order. Otherwise it is a redirect stub to `/artists/` (`/es/artists/`, ...), built by `src/pages/browse/tuning/[tuning]/index.html.ts` and its `[locale]` copy (`getUnusedGuitarTunings`) with the same HTML Astro writes for `Astro.redirect` (`_stub.ts`). So a browse page that loses its last artist never becomes a 404, and there is no list to keep. The stubs are endpoints, not pages: `@astrojs/sitemap` lists only page routes (`route.type === 'page'` in Astro's build), so they stay out of the sitemap without a `filter` in `astro.config.mjs`, and no page links to them. Described and unresolved tunings have no browse address.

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

- Every page except `404.astro`, `/privacy/` and `/terms/` gets its `title` and `description` from one function per page type, called by both trees: in `meta.ts` (`homeMeta`, `toolsHubMeta`, `tuningTunerMeta`, `artistMeta`, ...) for the existing pages, in `src/lib/seo/<feature>.ts` for a feature's pages (see Adding a feature). `404.astro` hard-codes its title; the privacy and terms pages use `legal.<page>.title` plus ` | TuningFork` and `legal.<page>.description`.
- The wording is in the `seo` namespace of the locale files. A missing template or label, a `{placeholder}` without a value, or no template within the length rules (title at most 70 characters, ` | TuningFork` added only if the result stays within 60; description 70 to 160) throws, so the build fails instead of publishing a raw key. Translated names (instruments, tunings, notes, genres, pitch labels) fall back to the English data.
- The rules and the helpers that apply them are in `src/lib/seo/meta-core.ts`: `optional` and `required` (read a string), `templates` (the template list of a key), `fill`, `pickTitle`, `pickDescription`, and `titleFrom` and `descriptionFrom`, which take the namespace as well as the key (`titleFrom(locale, 'seo', 'homeTitle')`). `meta.ts` still exports `fill`, `optional`, `required` and `PageMeta` for the modules that import them from there; the name helpers (`tuningName`, `instrumentParams`, `chordName`, `artistHeading`) are in `meta.ts`.

## Structured data: `src/lib/seo/structured-data.ts`

- Pages pass `jsonLd={...JsonLd(Astro.site, locale, ...)}` to `BaseLayout`, one builder per page type, called by both trees: in `structured-data.ts` (`homeJsonLd`, `tuningTunerJsonLd`, `artistJsonLd`, ...) for the existing pages, in `src/lib/seo/<feature>.ts` for a feature's pages. Unless the page is `noindex`, `BaseLayout` emits one `<script type="application/ld+json">` with `{"@context":"https://schema.org","@graph":[...]}`; `serializeJsonLd` writes every `<` as `\u003c` so no value can close the script. The 404 page and the stubs have none.
- Every page except the home pages has a `BreadcrumbList` that follows the URL hierarchy (Home › Tools › Tuner › Guitar › Drop D). `/browse/` and `/browse/{tuning,genre}/` have no page, so the browse pages hang under `/artists/`.
- Also: home pages `WebSite`; `/tools/tuner/**` and `/tools/tuning-fork/**` `WebApplication` (free, `MusicApplication`); artist pages `WebPage` about a `Person`, `memberOf` a `MusicGroup` when the data names a band; `/tools/`, `/artists/`, `/browse/**` and `/tools/chords/{instrument}/` an `ItemList` of the pages they link to. `/tools/chords/`, chord pages, `/privacy/` and `/terms/` have breadcrumbs only (`legalPageJsonLd`: Home › Privacy Policy, Home › Terms of Use).
- URLs are absolute on `site` and end in `/`, built like the canonical. Names are in the page's language, from the locale files and the name helpers exported by `meta.ts`; a missing label or template fails the build, translated names fall back to the English data as in `meta.ts`. Mark up only what the page shows: no ratings, reviews or FAQ.
- The building blocks are in `src/lib/seo/structured-data-core.ts`: `pageUrl`, `breadcrumbList`, `itemList`, `webApplication`, `navLabel`, `homeTrail` (Home), `toolsTrail` (Home › Tools), `serializeJsonLd` and the types `PageRef` and `JsonLdNode`. `structured-data.ts` still exports `serializeJsonLd` and `JsonLdNode` for `BaseLayout`.

## Adding a feature

A feature (a tool, a set of pages, new data with its pages) adds files of its own, so that features built in parallel do not conflict on merge. Pick one camelCase name for it, not a namespace of the main locale files (below: `metronome`), and use it for both its strings and its SEO module.

- **Strings**: `src/i18n/locales/{en,es,de,fr}/metronome.json`, four files with the same keys. Each file is the namespace `metronome` of its locale; `required`, `optional`, `titleFrom`, `getNamespace` and `useTranslations` read it like any other namespace, nested keys by dot path (`island.start`). The build fails, naming the file, if one of the four is missing or if the name is already a namespace of the main locale files. The first namespace file creates its locale's directory; put nothing else there.
- **Titles and descriptions**: `src/lib/seo/metronome.ts`, one function per page type returning `PageMeta`, built with `titleFrom` and `descriptionFrom` from `src/lib/seo/meta-core.ts` on templates in the feature's namespace, not in `seo`. The rules of "Titles and descriptions" apply: a key holds one template or a list, preferred first; a missing key or `{placeholder}` value, or no template within the length rules, fails the build. The name helpers of `meta.ts` (`tuningName`, `instrumentParams`, `chordName`) may be imported.
- **JSON-LD**: the builders go in the same file, made of the building blocks of `src/lib/seo/structured-data-core.ts`. The breadcrumb trail follows the URL from `homeTrail` or `toolsTrail`, each level named as the page shows it.
- **Pages**: both trees (see "Pages: two trees"); they pass the title, the description and the JSON-LD to `BaseLayout`.
- **Islands** get their strings as explicit props, filled in at build time by the page: a `text` object with exactly the strings the island shows (plus, if it reuses existing components, the namespaces those read, from `getClientMessages(locale)`, which never includes a namespace file). An island must not import `meta-core.ts`, `structured-data-core.ts`, `meta.ts`, `structured-data.ts` or `src/lib/seo/<feature>.ts`, nor call `getMessages`, `getNamespace` or `useTranslations`: they read every locale file, which would then ship in the island's JavaScript. From `src/i18n/utils.ts` an island imports only `getLocalizedPath`, `getPathnameWithoutLocale`, `locales` and the `Locale` type.
- **Tests**: a feature with logic worth testing puts it, as pure code (no browser API, no Astro), in `src/lib/metronome/` and its tests in `tests/metronome/*.test.ts`, run by `npm test`, as `tests/tuner/` tests `src/lib/tuner/`. Vitest runs without a config, so the `@/` alias does not resolve there: tests import with relative paths (`../../src/lib/metronome/...`), and so does the code they reach, except `import type`, which is erased.
- **Do not edit** the main locale files (`src/i18n/locales/{en,es,de,fr}.json`), `meta.ts` or `structured-data.ts`. A string that an existing component shows (a header or footer link to the feature) belongs to that component's namespace in the main files: that is a separate change, made only if the task asks for it.

`src/i18n/locales/en/metronome.json` (and the same keys in `es`, `de`, `fr`):

```json
{
  "title": ["Online metronome: a steady click for practice", "Online metronome"],
  "description": ["A metronome that clicks a steady beat in your browser, from 40 to 240 beats per minute, with nothing to install."],
  "heading": "Metronome",
  "island": { "start": "Start", "stop": "Stop" }
}
```

`src/lib/seo/metronome.ts`:

```ts
import type { Locale } from '@/i18n/utils';
import { descriptionFrom, required, titleFrom, type PageMeta } from '@/lib/seo/meta-core';
import { breadcrumbList, toolsTrail, webApplication, type JsonLdNode, type PageRef } from '@/lib/seo/structured-data-core';

/** `/tools/metronome/` */
export function metronomeMeta(locale: Locale): PageMeta {
  return {
    title: titleFrom(locale, 'metronome', 'title'),
    description: descriptionFrom(locale, 'metronome', 'description'),
  };
}

/** `/tools/metronome/`: Home › Tools › Metronome, and the tool itself. */
export function metronomeJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  const page: PageRef = { name: required(locale, 'metronome', 'heading'), path: '/tools/metronome' };
  return [breadcrumbList(site, locale, [...toolsTrail(locale), page]), webApplication(site, locale, page)];
}
```

`src/pages/tools/metronome/index.astro` (the `[locale]` copy adds `getStaticPaths` and takes `locale` from `Astro.params`, as the other pages do):

```astro
---
import BaseLayout from '@/layouts/BaseLayout.astro';
import { required } from '@/lib/seo/meta-core';
import { metronomeJsonLd, metronomeMeta } from '@/lib/seo/metronome';
import { Metronome, type MetronomeText } from '@/components/metronome/Metronome';

const locale = 'en' as const;
const { title, description } = metronomeMeta(locale);
const text: MetronomeText = {
  start: required(locale, 'metronome', 'island.start'),
  stop: required(locale, 'metronome', 'island.stop'),
};
---
<BaseLayout title={title} description={description} locale={locale} jsonLd={metronomeJsonLd(Astro.site, locale)}>
  <h1>{required(locale, 'metronome', 'heading')}</h1>
  <Metronome client:load locale={locale} text={text} />
</BaseLayout>
```

Then build, read the built pages' `<title>`, description and JSON-LD in at least two languages, and check that no client chunk carries the feature's strings: `grep -laF '<a string from metronome.json>' dist/_astro/*.js` prints nothing.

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
- The stubs exist only for the old site's addresses. The tuning stubs (`tuner/[instrument]/[tuning].astro`, both trees) build the 25 tuning addresses listed in `src/pages/tuner/_legacyTunings.ts` (a file whose name starts with `_` is not a route), not every tuning in `instruments.ts`: a new tuning gets its page under `/tools/tuner/` and no stub, so do not add it to that list. `tests/data/tuning-pages.test.ts` checks the list and that each entry is still a tuning. The other stubs still take their paths from the data (instruments, chords, reference pitches), so a new instrument, chord or pitch would get a stub it should not have.
- `isRedirectStub` in `astro.config.mjs` is the sitemap `filter`. It drops every URL whose first segment, after an optional locale prefix, is `tuner`, `chords` or `tuning-fork`. A new real page under one of those top-level names would be left out of the sitemap.
- `Astro.redirect('/404')` in `artists/[artist].astro`, `browse/genre/[genre].astro` and `browse/tuning/[tuning].astro` (both trees) is only a not-found guard.

## Data: `src/lib/data/`

- `instruments.ts`: instruments and their tunings. Each tuning lists its strings from string 1 (guitar: high `E4`) to the last string (guitar: low `E2`); `TuningTunerPageIsland` numbers them `index + 1`. Keep that order. `createString(note, octave)` looks the frequency up in `NOTE_FREQUENCIES` (every semitone from B0 to A5, equal temperament, A4 = 440 Hz, to 0.01 Hz) and throws on a note that is not in the table, which fails the build. Notes are spelled with sharps (flat tunings too). Bass strings sit at their real pitch: 4-string standard is G2 D2 A1 E1, the 5-string's low B is B0 (30.87 Hz). `tests/data/instruments.test.ts` checks the table, the string order (re-entrant strings, such as the ukulele's high G and the banjo's 5th string, are listed there by name) and the bass tunings.
- Four guitar tunings are defined by their relation to another one: `dropCSharp` (Drop D a half step lower), `cSharpStandard` (standard three half steps lower), `dropB` (C# standard with string 6 a whole step lower) and `doubleDropD` (Drop D with string 1 a whole step lower). `tests/data/instruments.test.ts` derives each from its base tuning by semitone steps on the note table. A tuning's slug is its page URL in every language, so keep slugs (and ids, which the locale files key on) stable.
- A new tuning needs, in all four locale files, `tunings.<id>`, `tuningDescriptions.<instrument>.<id>` and `tools.tunerPages.tuningHeadings.<id>`, plus a `tuningSlugs` entry in `slugs.ts`. The build fails without the description or the heading, but not without the name (`tuningName` and the islands fall back to the English `name`) or the slug (nothing reads `tuningSlugs`): `tests/data/tuning-pages.test.ts` checks all four, so `npm test` fails instead. A new tuning gets its tuner page in each language and no legacy stub (see "Legacy redirect stubs and the sitemap").
- `chords.ts` (guitar and ukulele chords), `frequencies.ts` (tuning-fork reference frequencies), `genres.ts`.
- Artists: `src/data/artists/<slug>.json`, one file per artist, below.

### Data: artists

- One JSON file per artist in `src/data/artists/`, named by the slug of its `name` (`getArtistSlug` in `artistSlugs.ts`; "Stone Gossard & Mike McCready" is `stone-gossard-mike-mccready`). The slug is the page URL: never rename a file. `artists.ts` loads every file with `import.meta.glob` (in the build and under Vitest) and gives them to `loadArtistFiles` in `artistValidation.ts`, which checks every rule below and throws one error listing every problem as `<file>: <field>: <what is wrong>`, so the build fails naming the file and the field. The types are in `artistModel.ts`. There is no fallback: an unknown tuning id is an error, never "the closest tuning".
- `status` is `sourced` or `legacy`. The 30 artists of the old single data file were converted to `legacy` files (their English bio, gear notes, string text, old tuning labels and bare source URLs kept as they were, every tuning label decided by hand); `kurt-cobain` and `thurston-moore` are `sourced`, the pattern for the others. A `legacy` artist is exempt from the source and language rules only.
- The list order (`/artists/`, browse pages, home cards, ties in "similar artists") is `LEGACY_ORDER` in `artistOrder.ts` (the 30 old artists in their old order), then every other artist by name. A new artist needs no entry there.
- The fields:
  - `name`; `bands` (a list, empty if none; the first is in the title); `genre` (an id of `genres.ts`); `checked` (`YYYY-MM-DD`, the date the facts were last checked: the page's "Last checked"); `status`.
  - `sources`: `{ id, url, title, publisher, read, language }`. `id` is any short name unique in the file (`gw-slts`); `read` is the date it was read (`YYYY-MM-DD`); `language` is a BCP 47 code, only for a source not in English (`"de"`). The order is the numbering of the Sources list. Legacy files have `id` and `url` only.
  - `tunings`: `{ tuning, note, sources }`. The first is the one cards, the sidebar tuner box and "similar artists" show; it is not labelled. Put first the tuning the sources say the artist used most, if they say so (and say it in the tuning's note, with the citation); otherwise use the order that reads best. On a sourced artist every tuning a song is in must be listed here. `tuning` is either the id of a guitar tuning of the site (`"dropD"`, `"fullStepDown"`, see `instruments.ts`) or a described tuning `{ "label": "CGDGCD", "notes": ["C2", "G2", "D3", "G3", "C4", "D4"] }`: its notes from the lowest string up, five, six or seven of them, each a letter, `#` or `b`, and the octave where it is known. A described tuning has no tuner link and no browse page. Legacy files also have `{ "unresolved": "Various extended range" }` for an old label that is not one tuning (shown as written, no notes, no link), and `asWritten`, the old label the legacy page shows.
  - `songs`: `{ title, tuning, note, sources }`, `tuning` in the same forms.
  - `strings`: `{ brand, set, gauges, range, note, sources }`. `gauges` are numbers in inches from the thinnest string (`0.01`, not `10`), each at least the one before, the whole set; when the source gives only the thinnest and the thickest, `gauges` holds those two and `range` is `true`.
  - `note` (on a tuning, song or strings entry) is `{ "en", "es", "de", "fr" }`: short ("Live, from 1991", "Capo 2"). Where sources disagree, the note says whose statement is whose, and the entry cites them all.
  - Notes in running text (summary, setup, notes) may use the local names without octave numbers ("Re Sol Do Fa La Re", "D G C F A D"); never a local name with an octave number (see "Artist and browse pages").
  - `text` (sourced only): `summary`, two or three sentences that answer the search first (what tuning, what strings), and `setup`, a list of short paragraphs; each is `{ "en", "es", "de", "fr", "sources": [...] }`.
  - `legacy` (legacy only): `{ bio, gearNotes, stringBrand, stringGauge }`, the old English texts.
- The build fails on: a field the model does not have; a missing `name`, a file name that is not its slug, two files with one slug; `bands` not a list; an unknown genre; a `checked` or `read` that is not a date; an unknown `status`; a source without an `id` or with a duplicate one, without an http(s) `url`, or (sourced) without `title`, `publisher` or `read`; a `language` that is not a code or is `en`; no tunings; a tuning id the site does not have; a song or tuning whose `tuning` is neither a site tuning nor a described one; a described tuning without label or notes, with fewer than five or more than seven notes, or with a note that is not a note; an unresolved label in a sourced file; a source id that is not defined in the file; gauges that are not numbers, are not in inches, do not ascend, a `range` that is not two gauges, two gauges without `range`; and for a sourced artist: any tuning, song, strings entry, summary or paragraph without a source, a source that nothing cites, a song whose tuning is not among the artist's `tunings`, a text or note missing one of the four languages, no `text`, an `asWritten` or a `legacy` block. A legacy file needs `asWritten` on every tuning and song (one label meaning one tuning), its `legacy` block, and no `text`. `tests/artists/fixtures.ts` has one broken file per rule with its exact message.
- To add an artist:
  1. Research first, from sources you open: interviews, guitar magazines' gear features and lessons (Guitar World, Guitar Player, Premier Guitar, Total Guitar, MusicRadar), makers' artist pages, the artist's or band's official site, books with a page reference, a named guitar tech. Not tab sites, forums, aggregators that cite nothing, or an uncited encyclopedia sentence (Wikipedia only through the source it cites, opened and listed). A song whose tuning no source states is left out; where sources disagree, say so in the note and cite both, or leave it out.
  2. Write `research/artists/<slug>.md` (repo root, not shipped, public): a claims table with the fact, the source id, the URL and the one sentence that supports it, then what was left out and why.
  3. Write `src/data/artists/<slug>.json` with `status: "sourced"`, every statement citing its source ids, every text and note in en, es, de and fr, each written natively with the terms guitarists use. Write as a musician explaining it to another: the fact, plain words, sentence case; no sales or filler words, no rhetorical questions or exclamation marks, no verdicts on the artist's importance; past tense for the dead, and tunings, gear and published biography only. Use a site tuning id where the tuning is exactly one; otherwise describe it by its notes.
  4. `npx vitest run tests/artists`, then `npm run build`: the build names any problem. Check the page in the four languages. Nothing outside the artist's own files needs an edit: a site tuning no artist had before gets its browse page, and one no artist lists any more becomes a redirect stub, by themselves.
  5. Redoing a legacy artist is the same: replace the file's contents, keep its name.

## Tuner: `src/lib/tuner/`

- `src/hooks/useTuner.ts` owns the microphone (`getUserMedia` with echo cancellation, noise suppression and auto gain off), the `AnalyserNode` and the React state. Its return value and `TunerResult` are what the islands in `src/components/pages/` and `src/components/tuner/` use; keep them stable. Every 50 ms (`ANALYSIS_INTERVAL_MS`, on the animation frame, so 20 times a second on a 60 Hz screen) it reads the analyser's most recent `fftSize` samples and calls the pure code below.
- `pitch-detector.ts`: `detectPitch(samples, sampleRate)` returns `{ frequency, clarity }` or null (silence, noise, a window that a note only partly fills, or a pitch outside 28 to 1300 Hz). No browser API. McLeod's normalised square difference function: a coarse search over every lag on the window low-passed and decimated to 11-16 kHz, the period chosen on full-rate peak heights (the first key maximum within 0.9 of the highest: not the octave below, and not the octave above when the fundamental is weak, as through a phone microphone), then a precision step on a multiple of the period with the signal low-passed at six times the fundamental. The window is the last 165 ms; `analysisSize(sampleRate)` gives the analyser's `fftSize` (8192 at 44.1 and 48 kHz). The header comment of the file explains the choices.
- `pitch-tracker.ts`: what is shown between analyses. An octave jump is shown only when the next analysis confirms it; without a detection the last pitch stays 300 ms (`HOLD_MS`), then clears.
- `notes.ts`: `frequencyToNote` (sharps, scientific octave numbers, whole cents against A4 = 440 Hz; the display counts within 5 cents as in tune), `noteFrequency`, `centsBetween`.
- `tone-generator.ts` is not part of the tuner: it plays the reference tones (`src/hooks/useToneGenerator.ts`).
- The home page's `home.howItWorks` text states the range ("about 30 to 1300 Hz"). If `MIN_FREQUENCY` or `MAX_FREQUENCY` changes, change that sentence in the four locale files.

## Metronome: `src/lib/metronome/` (hidden page)

- `/tools/metronome/` and its `es`, `de`, `fr` copies are built but not published: both templates pass `noindex` to `BaseLayout`, `isUnpublished` in the sitemap `filter` of `astro.config.mjs` leaves the four URLs out of the sitemap, and no page, menu or string links to them. They carry the analytics script like every `BaseLayout` page, so while they are hidden the analytics count under "Verify a change" is 481 (the sitemap pages, `404.html` and these four). Publishing is a later change: drop `noindex`, drop `isUnpublished`, add a JSON-LD builder to `src/lib/seo/metronome.ts`, and link the page (the header and tools hub strings are in the main locale files: a separate change).
- Files: `src/pages/tools/metronome/index.astro` and the `[locale]` copy render `src/components/metronome/MetronomePage.astro` (the `<h1>`, the island, the text on how to use it). The island is `Metronome.tsx` with the drawing in `Pendulum.tsx`; the hook is `src/hooks/useMetronome.ts`; the pure code is `src/lib/metronome/` (`timeline.ts`, `scheduler.ts`, `bar.ts`, `tap.ts`, `scale.ts`, `pendulum.ts`, `sounds.ts`), tested in `tests/metronome/`. Strings: `src/i18n/locales/<locale>/metronome.json`; `island.*` becomes the island's `text` prop (`MetronomeText`), `howTo.*` and `heading` are read by `MetronomePage.astro`, `title` and `description` by `metronomeMeta` in `src/lib/seo/metronome.ts`. The Italian tempo names are data in `scale.ts`, the same in every language.
- Timing: beat n's time is computed from the anchor of its tempo segment, `time + (n - beat) * 60 / bpm`, never by adding durations. A change (tempo, beats per bar, bell, sound) takes effect 50 ms ahead (`CHANGE_DELAY` in the hook) with the phase kept: the clicks already scheduled after that point are cancelled (`stop()` before their start time, so they never sound) and handed out again, so a change cannot double or drop a click. Clicks are `AudioBufferSourceNode.start(when)` on the `AudioContext` clock, scheduled 0.2 s ahead (2.5 s while the page is hidden) by a 25 ms timer in a worker made from a Blob (a main-thread `setInterval` if workers are unavailable); a beat that would start in the past is skipped, not played late. The pendulum is drawn on every animation frame from the audio clock as heard (`getOutputTimestamp()`) and the same `BeatScheduler`, with the click at the end of each swing (`pendulum.ts` says why, and where a mechanical metronome ticks); the animation stops while the page is hidden. Audio starts only from the Start press.
- The click, beep and bell are synthesised in `sounds.ts` (no audio files). The screen is kept on with the Screen Wake Lock while running. Nothing is stored and nothing is sent: no analytics events.
- `howTo.*` states numbers from the code: 30 to 250 BPM (`MIN_BPM`, `MAX_BPM` in `scale.ts`), 1 to 12 beats (`bar.ts`), the scale 40 to 208 and the names' ranges (`scale.ts`, which cites its sources), the 2.5 s tap pause (`TAP_RESET_MS` in `tap.ts`). Change those strings in the four files with the code.
- Testing in a browser: Playwright's Chromium starts with background timer throttling off and emulates focus on every page, so a page behind another tab is never hidden there; and Chrome does not throttle a tab that plays sound. A hidden-tab check needs a Chromium driven without those defaults, with the volume at 0, and a `setInterval` in the page to show that its timers really slowed to once a second.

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
