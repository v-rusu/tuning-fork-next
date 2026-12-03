/**
 * schema.org structured data (JSON-LD), one builder per page type. Both page
 * trees (`src/pages/...` and `src/pages/[locale]/...`) call these and pass the
 * result to BaseLayout's `jsonLd` prop, which emits it as one `@graph`.
 *
 * URLs are absolute on `site` and end in '/', built the way BaseLayout builds
 * the canonical URL, so a page's own URL equals its canonical. Names are in
 * the page's language and come from the locale files (nav labels, headings,
 * instrument and tuning names) or from the name helpers in `meta.ts`, which
 * also build the page titles. A missing label or template fails the build;
 * translated names (instruments, tunings, chords, genres) fall back to the
 * English data, as in `meta.ts`.
 *
 * Breadcrumbs follow the URL hierarchy: Home › Tools › Tuner › Guitar › Drop D.
 * `/browse/` and `/browse/{tuning,genre}/` have no page of their own, so the
 * browse pages hang under `/artists/` (Home › Artists › Drop D), as the
 * "All Artists / Drop D" trail shown on those pages does.
 *
 * Mark up only what the page shows: no ratings, reviews, FAQ or company details.
 */
import { getLocalizedPath, type Locale } from '@/i18n/utils';
import { artistHeading, chordName, fill, instrumentParams, optional, required, tuningName } from '@/lib/seo/meta';
import { getChordsByInstrument, type Chord, type InstrumentChords } from '@/lib/data/chords';
import type { Instrument, Tuning } from '@/lib/data/instruments';
import type { ReferenceFrequency } from '@/lib/data/frequencies';
import type { Artist } from '@/lib/data/artists';
import type { Genre } from '@/lib/data/genres';

/** One schema.org object; BaseLayout adds the `@context`. */
export type JsonLdNode = { '@type': string } & Record<string, unknown>;

/** The same name as BaseLayout's `og:site_name`. */
const SITE_NAME = 'TuningFork';

/**
 * The body of the page's `<script type="application/ld+json">`: one `@graph`.
 * Every '<' is written as `<`, which JSON reads as the same character, so
 * no value can close the script element (`</script>`) or open a comment.
 */
export function serializeJsonLd(nodes: JsonLdNode[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
}

/** A page by its English path (`/tools/tuner`) and its name in the page's language. */
interface PageRef {
  name: string;
  path: string;
}

/** The absolute URL of an English page path in `locale`: on `site`, ending in '/', like BaseLayout's canonical URL. */
function pageUrl(site: URL | undefined, locale: Locale, path: string): string {
  if (!site) throw new Error('structured data: `site` must be set in astro.config.mjs to build absolute URLs.');
  const url = new URL(getLocalizedPath(path, locale), site);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

function breadcrumbList(site: URL | undefined, locale: Locale, trail: PageRef[]): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((page, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: page.name,
      item: pageUrl(site, locale, page.path),
    })),
  };
}

/** The pages a listing page links to, in the order it shows them. */
function itemList(site: URL | undefined, locale: Locale, pages: PageRef[]): JsonLdNode {
  return {
    '@type': 'ItemList',
    itemListElement: pages.map((page, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: page.name,
      url: pageUrl(site, locale, page.path),
    })),
  };
}

/** A free tool that runs in the browser. */
function webApplication(site: URL | undefined, locale: Locale, page: PageRef): JsonLdNode {
  return {
    '@type': 'WebApplication',
    name: page.name,
    url: pageUrl(site, locale, page.path),
    applicationCategory: 'MusicApplication',
    operatingSystem: 'Any',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
    inLanguage: locale,
  };
}

// Names, as the pages show them.

/** The header's label for a section (`nav.home`, `nav.tools`, ...). */
const navLabel = (locale: Locale, key: string) => required(locale, 'nav', key);

/** `{instrument}` as the islands and `meta.ts` name it. */
const instrumentName = (locale: Locale, id: string, fallback: string) =>
  String(instrumentParams(locale, id, fallback).instrument);

const capitalize = (locale: Locale, text: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/**
 * The `<h1>` of `/tools/tuner/{instrument}/` ("Guitar tuner"), from
 * `tools.tunerPages.instrumentHeading`. The page template calls it too, so the
 * heading and the `WebApplication` name are the same string.
 */
export const instrumentTunerHeading = (locale: Locale, instrument: Instrument) =>
  capitalize(
    locale,
    fill(required(locale, 'tools', 'tunerPages.instrumentHeading'), instrumentParams(locale, instrument.id, instrument.name)),
  );

/**
 * The `<h1>` of `/tools/tuner/{instrument}/{tuning}/` ("Drop D guitar tuner"):
 * one whole sentence per tuning in `tools.tunerPages.tuningHeadings`, with the
 * instrument as a placeholder. The page template calls it too.
 */
export const tuningTunerHeading = (locale: Locale, instrument: Instrument, tuning: Tuning) =>
  capitalize(
    locale,
    fill(
      required(locale, 'tools', `tunerPages.tuningHeadings.${tuning.id}`),
      instrumentParams(locale, instrument.id, instrument.name),
    ),
  );

/** A tone page's label in the trail it shows ("440 Hz"). */
const frequencyLabel = (frequency: ReferenceFrequency) => `${frequency.frequency} Hz`;

/** As in the `browseGenreMeta` title: `seo.genreNames`, or the English data name. */
const genreName = (locale: Locale, genre: Genre) => optional(locale, 'seo', `genreNames.${genre.id}`) ?? genre.name;

// Breadcrumb trails, from the home page down to the page itself.

const homeTrail = (locale: Locale): PageRef[] => [{ name: navLabel(locale, 'home'), path: '/' }];

const toolsTrail = (locale: Locale): PageRef[] => [
  ...homeTrail(locale),
  { name: navLabel(locale, 'tools'), path: '/tools' },
];

const tunerTrail = (locale: Locale): PageRef[] => [
  ...toolsTrail(locale),
  { name: navLabel(locale, 'tuner'), path: '/tools/tuner' },
];

const instrumentTunerTrail = (locale: Locale, instrument: Instrument): PageRef[] => [
  ...tunerTrail(locale),
  { name: instrumentName(locale, instrument.id, instrument.name), path: `/tools/tuner/${instrument.slug}` },
];

const tuningForkTrail = (locale: Locale): PageRef[] => [
  ...toolsTrail(locale),
  { name: navLabel(locale, 'tuningFork'), path: '/tools/tuning-fork' },
];

const chordsTrail = (locale: Locale): PageRef[] => [
  ...toolsTrail(locale),
  { name: navLabel(locale, 'chords'), path: '/tools/chords' },
];

const instrumentChordsTrail = (locale: Locale, instrument: InstrumentChords): PageRef[] => [
  ...chordsTrail(locale),
  { name: instrumentName(locale, instrument, instrument), path: `/tools/chords/${instrument}` },
];

const artistsTrail = (locale: Locale): PageRef[] => [
  ...homeTrail(locale),
  { name: navLabel(locale, 'artists'), path: '/artists' },
];

const last = (trail: PageRef[]) => trail[trail.length - 1];

const artistPages = (artists: Artist[]): PageRef[] =>
  artists.map((artist) => ({ name: artist.name, path: `/artists/${artist.slug}` }));

const chordPath = (instrument: InstrumentChords, chord: Chord) => `/tools/chords/${instrument}/${chord.slug}`;

// Page types

/** `/` */
export function homeJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  return [{ '@type': 'WebSite', name: SITE_NAME, url: pageUrl(site, locale, '/'), inLanguage: locale }];
}

/** `/tools/`: lists the three tools it links to, under their headings on the page. */
export function toolsHubJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  return [
    breadcrumbList(site, locale, toolsTrail(locale)),
    itemList(site, locale, [
      { name: required(locale, 'tools', 'tuner'), path: '/tools/tuner' },
      { name: required(locale, 'tools', 'tuningFork'), path: '/tools/tuning-fork' },
      { name: required(locale, 'tools', 'chords'), path: '/tools/chords' },
    ]),
  ];
}

/** `/tools/tuner/` */
export function tunerHubJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  const trail = tunerTrail(locale);
  return [breadcrumbList(site, locale, trail), webApplication(site, locale, last(trail))];
}

/** `/tools/tuner/{instrument}/` */
export function instrumentTunerJsonLd(site: URL | undefined, locale: Locale, instrument: Instrument): JsonLdNode[] {
  const trail = instrumentTunerTrail(locale, instrument);
  const page = last(trail);
  return [
    breadcrumbList(site, locale, trail),
    webApplication(site, locale, { name: instrumentTunerHeading(locale, instrument), path: page.path }),
  ];
}

/** `/tools/tuner/{instrument}/{tuning}/` */
export function tuningTunerJsonLd(
  site: URL | undefined,
  locale: Locale,
  instrument: Instrument,
  tuning: Tuning,
): JsonLdNode[] {
  const parent = instrumentTunerTrail(locale, instrument);
  const page = { name: tuningName(locale, tuning), path: `${last(parent).path}/${tuning.slug}` };
  return [
    breadcrumbList(site, locale, [...parent, page]),
    webApplication(site, locale, {
      name: tuningTunerHeading(locale, instrument, tuning),
      path: page.path,
    }),
  ];
}

/** `/tools/tuning-fork/` */
export function tuningForkHubJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  const trail = tuningForkTrail(locale);
  return [breadcrumbList(site, locale, trail), webApplication(site, locale, last(trail))];
}

/** `/tools/tuning-fork/{frequency}/`: the tool is named "Tuning Fork 440 Hz". */
export function tuningForkFrequencyJsonLd(
  site: URL | undefined,
  locale: Locale,
  frequency: ReferenceFrequency,
): JsonLdNode[] {
  const parent = tuningForkTrail(locale);
  const page = { name: frequencyLabel(frequency), path: `${last(parent).path}/${frequency.slug}` };
  return [
    breadcrumbList(site, locale, [...parent, page]),
    webApplication(site, locale, { name: `${last(parent).name} ${page.name}`, path: page.path }),
  ];
}

/** `/tools/chords/`: breadcrumbs only. */
export function chordsHubJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  return [breadcrumbList(site, locale, chordsTrail(locale))];
}

/** `/tools/chords/{instrument}/`: lists every chord page of the instrument, as its chord grid does. */
export function instrumentChordsJsonLd(
  site: URL | undefined,
  locale: Locale,
  instrument: InstrumentChords,
): JsonLdNode[] {
  return [
    breadcrumbList(site, locale, instrumentChordsTrail(locale, instrument)),
    itemList(
      site,
      locale,
      getChordsByInstrument(instrument).map((chord) => ({
        name: chordName(locale, chord),
        path: chordPath(instrument, chord),
      })),
    ),
  ];
}

/** `/tools/chords/{instrument}/{chord}/`: breadcrumbs only. */
export function chordJsonLd(
  site: URL | undefined,
  locale: Locale,
  instrument: InstrumentChords,
  chord: Chord,
): JsonLdNode[] {
  return [
    breadcrumbList(site, locale, [
      ...instrumentChordsTrail(locale, instrument),
      { name: chordName(locale, chord), path: chordPath(instrument, chord) },
    ]),
  ];
}

/** `/artists/`: `artists` in the order the page lists them. */
export function artistsIndexJsonLd(site: URL | undefined, locale: Locale, artists: Artist[]): JsonLdNode[] {
  return [breadcrumbList(site, locale, artistsTrail(locale)), itemList(site, locale, artistPages(artists))];
}

/** `/artists/{artist}/`: a page about the artist (and the band, if the data names one). */
export function artistJsonLd(site: URL | undefined, locale: Locale, artist: Artist): JsonLdNode[] {
  const path = `/artists/${artist.slug}`;
  const person: JsonLdNode = { '@type': 'Person', name: artist.name };
  if (artist.band) person.memberOf = { '@type': 'MusicGroup', name: artist.band };
  return [
    breadcrumbList(site, locale, [...artistsTrail(locale), { name: artist.name, path }]),
    {
      '@type': 'WebPage',
      name: artistHeading(locale, artist),
      url: pageUrl(site, locale, path),
      inLanguage: locale,
      about: person,
    },
  ];
}

/** `/browse/tuning/{tuning}/`: `artists` in the order the page lists them. */
export function browseTuningJsonLd(
  site: URL | undefined,
  locale: Locale,
  tuning: Tuning,
  artists: Artist[],
): JsonLdNode[] {
  return [
    breadcrumbList(site, locale, [
      ...artistsTrail(locale),
      { name: tuningName(locale, tuning), path: `/browse/tuning/${tuning.slug}` },
    ]),
    itemList(site, locale, artistPages(artists)),
  ];
}

/** `/browse/genre/{genre}/`: `artists` in the order the page lists them. */
export function browseGenreJsonLd(
  site: URL | undefined,
  locale: Locale,
  genre: Genre,
  artists: Artist[],
): JsonLdNode[] {
  return [
    breadcrumbList(site, locale, [
      ...artistsTrail(locale),
      { name: genreName(locale, genre), path: `/browse/genre/${genre.slug}` },
    ]),
    itemList(site, locale, artistPages(artists)),
  ];
}

/** `/privacy/` and `/terms/`: breadcrumbs only, named like the page's `<h1>` (`legal.privacy.title`, `legal.terms.title`). */
export function legalPageJsonLd(site: URL | undefined, locale: Locale, page: 'privacy' | 'terms'): JsonLdNode[] {
  return [
    breadcrumbList(site, locale, [
      ...homeTrail(locale),
      { name: required(locale, 'legal', `${page}.title`), path: `/${page}` },
    ]),
  ];
}
