# agents.md: TuningFork

Notes for coding agents and developers. Everything here was checked against the code. If the code disagrees, trust the code and fix this file.

## What it is

- Static site in four languages: online tuner, tuning fork, metronome, tone generator with test tones, chord charts, note frequency pages and artist tuning pages. Astro 5, React 18 components hydrated as islands (`client:load`), Tailwind 3. Import alias `@/*` = `src/*` (`tsconfig.json`).
- `astro.config.mjs` sets `site: 'https://tuningfork.co'`, `output: 'static'` and `build.format: 'directory'`. Each page builds to `dist/<path>/index.html` and is served at `/<path>/`.
- Deploy: `.github/workflows/deploy.yml` runs on every push to `main` (and by hand). The `build` job runs `npm ci`, `npm test` and `npm run build` on Node 20 (a failing test stops the deployment), `deploy` publishes `dist/` to GitHub Pages, then `indexnow` announces new pages (see IndexNow below). There is no server.
- Tailwind's `content` is `./src/**/*.{astro,html,js,jsx,ts,tsx}`: a word in those files that is a Tailwind class, even in a comment (`visible`, `hidden`), adds its rule to the CSS.

## i18n

- Locales: `en` (default, no URL prefix), `es`, `de`, `fr` (prefixed: `/es/...`). Every locale uses the English slugs: `/es/tools/tuner/guitar/drop-d/`.
- UI strings live in `src/i18n/locales/{en,es,de,fr}.json`, and a feature's own strings in namespace files, `src/i18n/locales/{en,es,de,fr}/<namespace>.json` (see Adding a feature). Add a new key to all four files.
- Helpers in `src/i18n/utils.ts`: `getMessages(locale)`, `getClientMessages(locale)`, `useTranslations(locale, namespace)` (a plain function, not a React hook; its `t(key, params)` returns the key itself when the key is missing), `getLocaleFromUrl`, `getPathnameWithoutLocale`, `getLocalizedPath`. `getMessages`, `getNamespace` and `useTranslations` also see the namespace files, each as the namespace its file name gives; the build fails, naming the file, if a namespace file is missing in one of the four locales, has the name of a namespace of the main locale file, or is in a directory that is not a locale.
- Islands import the path helpers from `src/i18n/utils.ts`, so it is part of the client bundles, but the locale data is not: the JSON imports and the namespace-file glob compile to side-effect-free code, and the files are merged and checked on the first call, so Rollup drops all of it from the islands, which call none of it. Keep it that way (no top-level code in that module that loops, calls a function or can throw), and after changing it check that `dist/_astro/*.js` contains no locale string: `grep -laF "Guitarists' tunings and strings" dist/_astro/*.js` prints nothing.
- React islands do not load strings themselves; they get them as a prop, which is serialised into the page HTML. `getClientMessages(locale)` gives every namespace of the main locale file except `seo`, `home`, `artists`, `browse` and `legal`, which only build-time code reads (`meta.ts`, the home page, the artist and browse pages, the privacy and terms pages). No page passes all of it: each tool page passes only the namespaces its island's components read (`messages={{ tuner, tunings }}`, ...), plus the page's own wording, already filled in at build time, as a `text` prop (and name maps such as `names`, `pitches`); the home page's two islands get `tuner`, `tunings`, `instruments` and `tuningFork` (see the home page below). The artist and browse pages have no islands besides `Header` and `Footer`. `BaseLayout` gives `Header` only `nav` and `Footer` only `footer`; both throw on a key missing there, so the build fails (`Header` reads the mobile menu's labels on every render, so they are checked although the menu starts closed). Never pass `seo` (or the whole of `getMessages(locale)`) to an island. `getClientMessages` never includes a namespace file: a feature's page passes its island exactly the strings the island shows.
- Namespaces of the tool pages (`/tools/**`):
  - `tuner`, `tuningFork`: labels of the tuner and tone-player components (buttons, selects, meter, status, microphone errors). The home page's islands get these two whole, so keep page wording out of them.
  - `tunings`, `instruments`: the names, as a label in that language writes it ("Medio tono abajo", "Halbton tiefer"). Drop D, Drop C, DADGAD, Double C and Sawmill keep their English names in every language, as do the open tunings in de and fr and Low G in de. They also feed titles, descriptions and JSON-LD through `meta.ts`, the home page, and the artist and browse pages through `src/lib/i18n/names.ts`, so after renaming one, read the built titles, descriptions and artist and browse pages. In es, de and fr the `seo` templates and the `browse` and `artists` strings that carry a name (`browse.tuningHeading`, `artists.tunerLink`, `artists.tunerHeading`) put it in label position, next to a colon, and `browse.tuningArtists` and `browse.openTuner` say "this tuning" because the `<h1>` above names it. A name written as a label reads wrong inside a phrase ("Afinación Medio tono abajo"), so keep new strings to those two patterns.
  - `tools`: the tools hub (`title` is also its `<title>` and `<h1>`; the card names `tuner`, `tuningFork`, `metronome`, `toneGenerator`, `chords` and `notes` also name its `ItemList`; `metronomeDesc` takes `{min}` and `{max}` from `MIN_BPM` and `MAX_BPM` in `src/lib/metronome/scale.ts`, and `toneGeneratorDesc` from `generatorParams` in `src/lib/seo/toneGenerator.ts`), `decimalSeparator`, `tunerPages` (headings and copy of the tuner pages; `tuningHeadings` has one whole sentence per tuning id, read by the page and by `tuningTunerHeading` in `structured-data.ts` for the `WebApplication` name) and `forkPages` (copy of the tuning-fork pages, the pitch names, `pitchInfo`, which `meta.ts` also reads for the tone pages' descriptions, and `pitchHistory`; the pitch texts take `{frequency}` and `{cents}`, the distance from 440 Hz, filled in from `pitchParams` in `frequencies.ts`, so no distance in cents is typed; the link sentences `otherFrequencies` on the hub, `notListed` on every pitch page and `a4Note` on the 440 Hz page, with `generatorLink` and `notesLink`).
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
- The home pages (`src/pages/index.astro`, `src/pages/[locale]/index.astro`) only set the title, description and JSON-LD; both render `src/components/home/HomePage.astro`: the tuning fork (`src/components/home/HomeTuningFork.tsx`) and the microphone tuner (`src/components/tuner/HomeTuner.tsx`) as islands, then links to the instrument tuners, tone pages, artists and chord libraries, a section on the metronome, and how the tuner works. The reference tones section ends with links to the tuning fork (`tones.text`, one `{link}`), the tone generator and the note pages (`tones.more`, `{generator}` and `{notes}`, cut by `withLinks`). The metronome section, between the chords and "how it works", is a heading and one sentence linking the metronome (`metronome.heading`, `metronome.text` with one `{link}`, `metronome.link`). Its wording is the `home` namespace, which `HomePage.astro` reads at build time; a missing key fails the build. `getClientMessages` leaves `home` out, so no other page carries the home copy and a wording change in `home` changes only the four home pages. The two islands get only the namespaces their components read (`tuner`, `tunings`, `instruments`, `tuningFork`), plus the fork's pitch label from `home`, so a renamed tuner label, tuning or instrument name changes the home pages too.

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
- A sentence with links is one template with a placeholder per link (`{link}`, or named ones such as `{generator}` and `{notes}`), cut around them where it is rendered; the build fails if a placeholder is missing or repeated. The link text names the destination as that page names itself ("tone generator", "note pages", the note's label), never "click here". Link only to a page the build makes: a link that depends on data checks it (the 440 Hz page fails the build if A4 is not in `PUBLISHED_NOTES`).
- A new tool or section is linked from four places. Their strings are in the main locale files, so the links are a change of their own, separate from the feature's (see Adding a feature):
  - the tools page: a card in `src/pages/tools/index.astro` and its `[locale]` copy (`tools.<name>`, `tools.<name>Desc`), an entry in `toolsHubJsonLd` in the cards' order, and `seo.toolsDescription` updated to name it. `tools.title` (also the `<title>` and `<h1>`) names kinds of thing (tuner, metronome, reference tones, chord charts) rather than each card, so it changes only for a tool of a new kind;
  - the mobile menu: `toolLinks` in `src/components/layout/Header.tsx`, in the tools page's order, label `nav.<name>`, written like the entries around it in each language. The desktop bar stays Home, Artists, Tools;
  - the footer: one `<li>` in the existing column it fits in `src/components/layout/Footer.tsx`, label `footer.<name>`; no new column;
  - the home page: a sentence in the section it belongs to (`home` namespace, `HomePage.astro`); a new section or a change to the two tools at the top needs the owner.
  `Header` and `Footer` are islands, which must not import `src/lib/seo/*`, so they write the English path out (`'/tools/tone-generator'`) instead of importing `TONE_GENERATOR_PATH`; build-time pages import it.
- Linked today: the tools page's cards, the mobile menu's `toolLinks` and the `ItemList` of `toolsHubJsonLd` have the same six entries in the same order: tuner, tuning fork, metronome, tone generator, chords, note frequencies. The footer's Quick Links column has the guitar, bass and ukulele tuners, the A440 tuning fork, the metronome and the tone generator; its Resources column the guitar and ukulele chords and the note frequencies. The home page links the tuning fork, the tone generator and the note pages at the end of its reference tones section, and the metronome in a section of its own.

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
- Also: home pages `WebSite`; `/tools/tuner/**`, `/tools/tuning-fork/**`, `/tools/metronome/` and `/tools/tone-generator/**` `WebApplication` (free, `MusicApplication`); artist pages `WebPage` about a `Person`, `memberOf` a `MusicGroup` when the data names a band; `/tools/`, `/artists/`, `/browse/**`, `/tools/chords/{instrument}/` and `/notes/` an `ItemList` of the pages they link to. `/tools/chords/`, chord pages, note pages, `/privacy/` and `/terms/` have breadcrumbs only (`legalPageJsonLd`: Home › Privacy Policy, Home › Terms of Use).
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

The metronome was added this way. The files below show the shape at its smallest, not the metronome's current files and strings, which are described under Metronome.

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
- `isRedirectStub` in `astro.config.mjs` is the sitemap `filter`. It drops every URL whose first segment, after an optional locale prefix, is `tuner`, `chords` or `tuning-fork`. A new real page under one of those top-level names would be left out of the sitemap.
- `Astro.redirect('/404')` in `artists/[artist].astro`, `browse/genre/[genre].astro` and `browse/tuning/[tuning].astro` (both trees) is only a not-found guard.

## Data: `src/lib/data/`

- `instruments.ts`: instruments and their tunings. Each tuning lists its strings from string 1 (guitar: high `E4`) to the last string (guitar: low `E2`); `TuningTunerPageIsland` numbers them `index + 1`. Keep that order. `createString(note, octave)` looks the frequency up in `NOTE_FREQUENCIES` (every semitone from B0 to A5, equal temperament, A4 = 440 Hz, to 0.01 Hz) and throws on a note that is not in the table, which fails the build. Notes are spelled with sharps (flat tunings too). Bass strings sit at their real pitch: 4-string standard is G2 D2 A1 E1, the 5-string's low B is B0 (30.87 Hz). `tests/data/instruments.test.ts` checks the table, the string order (re-entrant strings, such as the ukulele's high G and the banjo's 5th string, are listed there by name) and the bass tunings.
- `chords.ts` (guitar and ukulele chords), `frequencies.ts` (tuning-fork reference frequencies), `genres.ts`.
- `frequencies.ts`: the reference pitches, lowest first, each with a page at `/tools/tuning-fork/{slug}/` that names and describes it from `tools.forkPages.pitchNames`, `.pitchInfo` and `.pitchHistory` (a key missing in a locale fails the build), takes its title label from `seo.pitchLabels` (else `seo.pitchShort`) and lists its `sources`, the pages its text rests on: add a pitch only with a source for every statement about it. `featured` marks the few the compact controls offer (the hub's select and quick links, the home page's fork and pitch cards, the hub's meta description) and gives their order in the select and the description (the others sort them by frequency); `legacyRedirect` marks the pitches that had a page under `/tuning-fork/`, the only ones with a redirect stub. `centsFromStandard` uses `centsBetween` of `src/lib/tuner/notes.ts`. `tests/data/frequencies.test.ts` checks the marks, the sources and the strings of every pitch.
- `artists.ts` reads `artists_guitar_data.json` at the repo root; `artistSlugs.ts` makes artist slugs; `tuningMappings.ts` maps artists' tuning names to app tuning slugs.

## Tuner: `src/lib/tuner/`

- `src/hooks/useTuner.ts` owns the microphone (`getUserMedia` with echo cancellation, noise suppression and auto gain off), the `AnalyserNode` and the React state. Its return value and `TunerResult` are what the islands in `src/components/pages/` and `src/components/tuner/` use; keep them stable. Every 50 ms (`ANALYSIS_INTERVAL_MS`, on the animation frame, so 20 times a second on a 60 Hz screen) it reads the analyser's most recent `fftSize` samples and calls the pure code below.
- `pitch-detector.ts`: `detectPitch(samples, sampleRate)` returns `{ frequency, clarity }` or null (silence, noise, a window that a note only partly fills, or a pitch outside 28 to 1300 Hz). No browser API. McLeod's normalised square difference function: a coarse search over every lag on the window low-passed and decimated to 11-16 kHz, the period chosen on full-rate peak heights (the first key maximum within 0.9 of the highest: not the octave below, and not the octave above when the fundamental is weak, as through a phone microphone), then a precision step on a multiple of the period with the signal low-passed at six times the fundamental. The window is the last 165 ms; `analysisSize(sampleRate)` gives the analyser's `fftSize` (8192 at 44.1 and 48 kHz). The header comment of the file explains the choices.
- `pitch-tracker.ts`: what is shown between analyses. An octave jump is shown only when the next analysis confirms it; without a detection the last pitch stays 300 ms (`HOLD_MS`), then clears.
- `notes.ts`: `frequencyToNote` (sharps, scientific octave numbers, whole cents against A4 = 440 Hz; the display counts within 5 cents as in tune), `noteFrequency`, `centsBetween`.
- `tone-generator.ts` is not part of the tuner: it plays the reference tones (`src/hooks/useToneGenerator.ts`).
- The home page's `home.howItWorks` text states the range ("about 30 to 1300 Hz"). If `MIN_FREQUENCY` or `MAX_FREQUENCY` changes, change that sentence in the four locale files.

## Metronome: `src/lib/metronome/`

- `/tools/metronome/` and its `es`, `de`, `fr` copies are published like the other tool pages: in the sitemap, with a canonical URL, hreflang alternates and the JSON-LD of `metronomeJsonLd` in `src/lib/seo/metronome.ts` (Home › Tools › Metronome and a `WebApplication`, both named by `heading`). They are counted in the sitemap, JSON-LD and analytics counts under "Verify a change".
- Links to it, from strings in the main locale files (see "Links"): a card on `/tools/` after the tuning fork's card (`tools.metronome`, `tools.metronomeDesc`; the same position in the `ItemList` of `toolsHubJsonLd`), an entry of the mobile menu after the tuning fork (`toolLinks` in `Header.tsx`, `nav.metronome`; the desktop bar has no tool entries), an entry of the footer's Quick Links after the A440 tuning fork (`footer.metronome`), and a section of the home page between the chords and "how it works" (`home.metronome`: a heading and one sentence split around `{link}`).
- Files: `src/pages/tools/metronome/index.astro` and the `[locale]` copy render `src/components/metronome/MetronomePage.astro` (the `<h1>`, the island, the text on how to use it). The island is `Metronome.tsx` with the drawing in `Pendulum.tsx`; the hook is `src/hooks/useMetronome.ts`; the pure code is `src/lib/metronome/` (`timeline.ts`, `scheduler.ts`, `bar.ts`, `tap.ts`, `scale.ts`, `pendulum.ts`, `sounds.ts`, `audio-session.ts`), tested in `tests/metronome/`. Strings: `src/i18n/locales/<locale>/metronome.json`; `island.*` becomes the island's `text` prop (`MetronomeText`), `howTo.*` and `heading` are read by `MetronomePage.astro`, `title` and `description` by `metronomeMeta` in `src/lib/seo/metronome.ts`. The Italian tempo names are data in `scale.ts`, the same in every language.
- Timing: beat n's time is computed from the anchor of its tempo segment, `time + (n - beat) * 60 / bpm`, never by adding durations. A change (tempo, beats per bar, bell, sound) takes effect 50 ms ahead (`CHANGE_DELAY` in the hook) with the phase kept: the clicks already scheduled after that point are cancelled (`stop()` before their start time, so they never sound) and handed out again, so a change cannot double or drop a click. Clicks are `AudioBufferSourceNode.start(when)` on the `AudioContext` clock, scheduled 0.2 s ahead (2.5 s while the page is hidden) by a 25 ms timer in a worker made from a Blob (a main-thread `setInterval` if workers are unavailable); a beat that would start in the past is skipped, not played late. The pendulum is drawn on every animation frame from the audio clock as heard (`getOutputTimestamp()`) and the same `BeatScheduler`, with the click at the end of each swing (`pendulum.ts` says why, and where a mechanical metronome ticks); the animation stops while the page is hidden. Audio starts only from the Start press.
- The click, beep and bell are synthesised in `sounds.ts` (no audio files). The screen is kept on with the Screen Wake Lock while running. Nothing is stored and nothing is sent: no analytics events.
- Silent switch: Safari on iOS mutes Web Audio when the iPhone is set to silent, unless the page declares a playback audio session. The metronome is one of the players of the page's shared audio session (`src/lib/audio/audio-session.ts`, see "Audio session" under Tone generator): while it runs with a sound the hook holds a playback claim, which sets `navigator.audioSession.type` to `'playback'` where the API exists, and gives it back on stop, with the sound set to off, and on unmount (`metronomeSessionClaim` in `src/lib/metronome/audio-session.ts`). The cost: other audio on the phone is interrupted while the metronome clicks. Browsers without the API are left alone. Not tested on a real iPhone; the tests use fake navigators, and a Chromium check injected a fake `navigator.audioSession` before the page loaded. The page makes no claim about iPhones.
- `howTo.*` states numbers from the code: 30 to 250 BPM (`MIN_BPM`, `MAX_BPM` in `scale.ts`), 1 to 12 beats (`bar.ts`), the scale 40 to 208 and the names' ranges (`scale.ts`, which cites its sources), the 2.5 s tap pause (`TAP_RESET_MS` in `tap.ts`). Change those strings in the four files with the code. The tools page's card is not one of them: `tools.metronomeDesc` gets the range as `{min}` and `{max}`, filled in from `MIN_BPM` and `MAX_BPM`.
- Testing in a browser: Playwright's Chromium starts with background timer throttling off and emulates focus on every page, so a page behind another tab is never hidden there; and Chrome does not throttle a tab that plays sound. A hidden-tab check needs a Chromium driven without those defaults, with the volume at 0, and a `setInterval` in the page to show that its timers really slowed to once a second.

## Tone generator and test tones: `/tools/tone-generator/`

- Pages: `/tools/tone-generator/` (the generator) and `/tools/tone-generator/{n}-hz/` (one test tone each). The templates in both trees (`src/pages/tools/tone-generator/{index,[tone]}.astro` and the `[locale]` copies) only pick the locale and the tone and render `FreeToneGeneratorPage.astro` or `FreeToneTestTonePage.astro` from `src/components/tone-generator/`. The tools page, the mobile menu, the footer, the home page, the tuning-fork pages and the note pages link to the generator (see "Links"); the test tones are linked from the generator and from each other. 440 Hz and the other tuning pitches stay under `/tools/tuning-fork/`.
- Strings: the `toneGenerator` namespace. `FreeToneCopy.ts` fills the page wording at build time; `src/lib/seo/toneGenerator.ts` builds the titles, descriptions and JSON-LD (Home › Tools › Tone generator › 1000 Hz, and a `WebApplication`). Numbers and notes that follow from the frequency are placeholders filled by code, never typed: `{hz}`, `{cents}`, `{ratio}`, `{justCents}`, `{temperedCents}`, `{a4}` with `{a4Name}` (the reference A as the language names it: `A4`, `La4`, `La3`, `a′`), the nearest note as `{note}` (a label: `La4 (A4)`), `{noteInText}` (in a sentence: `la4 (A4)`), `{noteName}` and `{noteNameInText}` (the name alone, only as a later template where the brackets break the length rules), and on the generator `{min}`, `{max}`, `{small}`, `{large}`. Sourced numbers in prose are typed in each language's notation: four digits ungrouped (`4000`), five grouped (`15,000`, `15.000` in es and de, `15 000` in fr).
- Pure logic in `src/lib/tones/`, tested in `tests/tones/`: `pitch.ts` (nearest equal-tempered note with A4 = 440 Hz, as a MIDI number and scientific octave; a quarter-tone goes to the lower note, +50 cents; the pitch classes, A4 and the MIDI-to-frequency formula are imported from `src/lib/notes/pitch.ts`), `wavelength.ts` (`SPEED_OF_SOUND_20C` of `src/lib/notes/pitch.ts`, 343 m/s at 20 °C), `notePages.ts` (whether a nearest note links to its note page), `format.ts` (numbers with explicit separators per language instead of `Intl.NumberFormat`, so the build and the browser write the same text) and `range.ts` (20 to 20,000 Hz, the logarithmic slider, the step buttons, the parser of a typed frequency).
- The island `FreeToneGenerator.tsx` is the generator when it gets `text.controls` and a player fixed on `initialFrequency` without them. It reuses `WaveformSelector` and `VolumeSlider` (so it gets `messages.tuningFork`) and takes the play button's labels from `tuningFork.playTone` and `stopTone`. Sound is `FreeToneEngine.ts`: the AudioContext is created on the first click on play; volume and frequency change through `setTargetAtTime`, so starts and stops fade over a few milliseconds and a new frequency glides there without a click; a new waveform cross-fades to a new oscillator. The gain never exceeds `MAX_GAIN` (1, the ceiling of `ToneGenerator`) and starts at 25 %.
- Audio session, for every player and the tuner: `src/lib/audio/audio-session.ts` decides the page's `navigator.audioSession.type`, so that an iPhone set to silent plays the tones: `'playback'` while at least one player sounds and the microphone is not in use, `'auto'` otherwise. The microphone wins, because the W3C draft ends a microphone track when the type is neither `play-and-record` nor `auto`: the page is never on playback while the tuner listens. Its users are `ToneGenerator` (the tuning fork, the pitch pages, the note pages), `FreeToneEngine` (the tone generator and the test tones), the metronome and `useTuner`. A new player calls `pageAudioSession.playback()` when a tone starts, inside the visitor's gesture and before its AudioContext resumes, and calls the function it gets back on every path that ends the tone (stop, the end of a timed tone, dispose, unmount, a start that fails). A new microphone user calls `pageAudioSession.microphone()` before `getUserMedia` and calls the function it gets back on stop, on every error and on unmount. Claims are counted, each one gives back once, the type is written only when it changes, and browsers without the API are left alone. Tests: `tests/audio/`. Not tested on a real iPhone.
- Notes are written as the note pages write them, by `writtenNote` in `src/lib/notes/naming.ts` with the pitch-class names of `seo.noteNames` (`pitchClassNames` in `src/lib/seo/toneGenerator.ts`; the island gets them as `text.controls.pitchClassNames`): en `A4`; es `La4 (A4)`; fr `La3 (A4)`, Franco-Belgian, and below scientific octave 2, where French has no agreed number, `Si (B1)`; de `a′ (A4)`, Helmholtz. In a sentence es and fr write the name in lower case (`{noteInText}`). The label of the nearest note names the reference A the same way: "Nearest note (A4 = 440 Hz)", "Nota más cercana (La4 = 440 Hz)", "Note la plus proche (La3 = 440 Hz)", "Nächstliegende Note (a′ = 440 Hz)". `naming.ts` covers scientific octaves 0 to 10 (the generator's 20 to 20,000 Hz is D#0 to D#10) and throws outside them.
- A nearest note with a note page (`isPublished`) links to it: in the generator's list of test tones and on a test-tone page (none of the nine is published today), and in the generator's readout, which opens on A4. `nearestNotePage` (`src/lib/tones/notePages.ts`) decides from a map of scientific name to path, `notePagePaths(locale)`, which the island gets as its `notePages` prop. The generator page links `/notes/` and `/tools/tuning-fork/` in one sentence, `generator.related`, split around its `{notes}` and `{fork}` placeholders, whose link texts are `generator.relatedNotes` and `generator.relatedFork`.
- These pages are not hearing tests. Every statement on them comes from a document in `toneSources` (`src/lib/data/testTones.ts`) and is cited by its number in the page's Sources list; where hearing is mentioned, write what the source says and nothing more. List the primary source (a standard, a regulation, a journal article, a university, broadcaster or manufacturer page), not an encyclopedia: a Wikipedia sentence is usable only through the source it cites, read and listed directly, and an uncited one not at all. Keep the source's hedges ("about", "often"), and write each statement in our own words and sentence structure rather than following the source's sentence: some sources are under licences such as CC BY-NC-SA.
- The Sources heading of es, de and fr says the documents are in English (`generator.sourcesHeading`, `page.sourcesHeading`). When a listed document has a `lang`, `FreeToneCopy.ts` uses `sources.headingNoted` instead ("in English unless noted") and the item names the language from `sources.language.<lang>` ("auf Französisch"); a `lang` without that string fails the build.
- The island and the page components use only Tailwind classes that the site already uses, so the stylesheet of every other page stays byte for byte the same. After a change, compare `dist/_astro/*.css` with a build of `main`: a word such as `static` or `visible`, even in a comment, adds a rule.

To add a test tone:

1. Add it to `testTones` in `src/lib/data/testTones.ts`, keeping the list in ascending order (the pages link to their neighbours): `id` (`hz2000`), `frequency`, `slug` (`2000-hz`), `facts` (a key and the source ids of each statement), and if it applies a `caution` (`low`, `high` or `sensitive`) and a `justRatioToA4`. A new document goes in `toneSources` with its URL, title and publisher, and `lang` if it is not in English; add only what you have read in it.
2. Add `tones.<id>` to the four `toneGenerator.json` files: `title` and `description` (template lists under the length rules), `heading`, `intro` and `facts.<key>`, written in each language rather than translated from English.
3. Build. The page joins the sitemap and the generator's list of test tones. Check that its title, description and `<h1>` differ from the other pages in each language, and that it carries at least one statement no other tone page has.

## Note pages: `/notes/`

- `/notes/` and `/notes/{note}/` in both trees (`src/pages/notes/`, `src/pages/[locale]/notes/`). The templates only set `locale`, find the note and render `src/components/notes/NotesIndexPage.astro` or `NotePage.astro`, server-rendered from `src/components/notes/notePage.ts` (build time only). The one island is `NotePlayer.tsx`, the play button: it uses `useToneGenerator` unchanged (triangle wave; the audio context is created on the tap) and gets the frequency and its two labels as props. The tools page, the mobile menu, the footer, the home page and the tuning-fork hub link to `/notes/` (see "Links"), the 440 Hz pitch page to A4, and the tone generator to `/notes/` in a sentence and, from its readout, to the page of the note it shows when that note is published (see Tone generator).
- Logic, pure and tested in `tests/notes/`: `src/lib/notes/pitch.ts` (a note is its MIDI number, C0 = 12 to C8 = 108; frequency `midiFrequency`, `a4 * 2 ** ((midi - 69) / 12)`, piano key, wavelength at `SPEED_OF_SOUND_20C`, 343 m/s, octave neighbours, enharmonic spellings; independent of `NOTE_FREQUENCIES`; the tone pages import its pitch classes, A4, `midiFrequency`, `midiOctave` and the speed of sound), `slugs.ts`, `naming.ts`, `fretboard.ts` (string and fret, frets 0 to 15, on guitar, bass, 5-string bass, ukulele and mandolin; the banjo and the violin are left out of positions, with the reason in `NO_FRET_POSITIONS`, but their open strings are listed), `published.ts`, `facts.ts`.
- Slugs are lower case: `e2`, `c4`, and `c-sharp-4` for a sharp. Flats have no slug, as the site spells notes with sharps.
- **Publish a note**: add its name (`C#4`) to `PUBLISHED_NOTES` in `src/lib/notes/published.ts` and build. The page in four languages, the index entry, the links from its octave neighbours and the sitemap follow. If `index.title` names the notes ("guitar strings, middle C and A4"), update it in the four files.
- **Facts**: a statement that is not arithmetic goes in `FACTS` in `facts.ts`, with the sources per language that were read for it, and its wording in `facts.<id>` of each language that has a source (a test checks both match). A language without a source does not show the fact; the page lists its sources. `NAMING_SOURCES` and `SPEED_OF_SOUND_SOURCES` are cited on every page. The speed of sound has one source in every language, the HyperPhysics page the test-tone pages cite ("Sound Speed in Gases", in English: the item carries `hreflang` and `lang`).
- **Names**: the rule is pure code in `src/lib/notes/naming.ts` (`localNoteName`, `nameInText`, `writtenNote`), shared with the tone pages; `src/lib/seo/notes.ts` (`spellingLabel`, `noteNaming`) calls it with the pitch-class names. en scientific (`A4`); es scientific index (`La4`), with the Franco-Belgian (`La3`) beside it; fr Franco-Belgian (`la3`); de Helmholtz (`a′`, spoken `eingestrichenes a`); es, fr and de also show `A4`. Pitch-class names come from `seo.noteNames` (read only), and `notes.extraNoteNames` for Fb, Cb, E# and B#. Below scientific octave 2 the Franco-Belgian number is null (the sources disagree on an octave 0), so a French name there has no number and stands next to the scientific one (`Si (B1)`). `tests/notes/naming.test.ts` checks every name against `tests/notes/fixtures/note-names.json`, the names the pages showed before the rule moved there; regenerate it only for a deliberate change of a name. `nicknames.<note>` (sourced: middle C, do central, Kammerton a′) switch the title and heading templates to their `…Nickname` variants; `note.titleFor.<note>` and `note.descriptionFor.<note>` override a template that reads wrong for one note (A4).
- `notes.json` keys differ between languages on purpose: `facts`, `nicknames`, `names`, `naming` and `extraNoteNames`.
- Numbers are formatted at build time with `Intl.NumberFormat(locale)`: to 0.01 Hz, whole numbers without decimals, decimal comma in es, de and fr.
- Page rules (`src/lib/notes/display.ts`, tested): enharmonic spellings are listed only for a note written with a sharp (none is published yet), not for E as F flat. The speed of sound follows the wavelength in its own row. A4's page has no reference-pitch table (it would repeat each pitch); it links to the tuning-fork page of every pitch in `referenceFrequencies` (`src/lib/data/frequencies.ts`), 440 Hz first, so a pitch added there appears on its own.
- The pages use only Tailwind classes that other pages already use, so the shared CSS stays the same.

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
- no stub in the sitemap: `grep -oE 'tuningfork.co/((es|de|fr)/)?(tuner|chords|tuning-fork)/' dist/sitemap-0.xml` prints nothing
- JSON-LD of one page: `grep -o '<script type="application/ld+json">.*</script>' dist/es/tools/tuner/guitar/drop-d/index.html`

The site-wide counts, as the build gave them on 2026-12-03. A change that adds or removes pages updates them here, and only here:
- sitemap: `grep -o '<loc>' dist/sitemap-0.xml | wc -l` gives 588, 147 paths in 4 locales. The 147: the home page; `/tools/`; the tuner hub, 7 instrument tuners and 25 tuning tuners; the tuning fork hub and 13 pitch pages; the metronome; the chords hub, 2 instrument pages and 30 chord pages; the tone generator and 9 test tones; `/notes/` and 8 note pages; `/artists/` and 30 artist pages; 9 browse-by-tuning and 3 browse-by-genre pages; `/privacy/` and `/terms/`.
- JSON-LD: `grep -rla 'application/ld+json' dist | wc -l` gives 588, one per sitemap page (`-a`: see Known issues).
- analytics: `grep -rlaF 'https://cloud.umami.is/script.js' dist | wc -l` gives 589: the 588 sitemap pages and `404.html`.
- redirect stubs: `grep -rl 'http-equiv="refresh"' dist | wc -l` gives 288.
- pages built: Astro's last lines say `877 page(s) built`: the 589 pages above and the 288 stubs.

`npm run dev` starts the dev server; `npm run preview` serves the built `dist/`.

## IndexNow

- `scripts/indexnow.mjs` (Node 20, no dependencies) sends new URLs to `https://api.indexnow.org/indexnow`, which shares them with the participating search engines. It submits the URLs that are in the new sitemap (default `dist/sitemap-index.xml`) and not in `--previous`; if the previous sitemap is missing or unreadable it submits nothing. `--all` submits every URL; `--dry-run` prints the requests and sends nothing.
- The key is `KEY` in the script. `public/ec7a320a68479f63fb541e148662af80.txt` holds it, without a trailing newline, and is served at the site root, where search engines check it. Change both together: the script exits 1 without submitting if they differ.
- `deploy.yml`: the `build` job downloads the live sitemap before building and uploads it with the new one as the `indexnow-sitemaps` artifact. The `indexnow` job runs only after `deploy` succeeds, with `continue-on-error: true` and a 5-minute timeout, so it can neither block nor undo a deployment. Run the workflow by hand with the `indexnow_all` input to submit every URL.

## Known issues

- The build writes a stray NUL byte, just before a non-ASCII letter, into `de/tools/tuning-fork/`, `de/tools/chords/guitar/d-7/` and `fr/tools/chords/guitar/c-maj7/`; the source files contain none and the cause is unknown. `grep` treats those pages as binary and skips them unless given `-a`.
