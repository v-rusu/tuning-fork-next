/**
 * Headings, titles, descriptions and JSON-LD of the song pages
 * (`/songs/<slug>/`), the song index (`/songs/`), the band pages
 * (`/bands/<slug>/`) and the band index (`/bands/`), from the `songs`
 * namespace (`src/i18n/locales/<locale>/songs.json`) and the catalogue
 * (`src/lib/data/bands.ts`, `src/lib/songs/`).
 *
 * Tuning names are `refName` of `artistText.ts`: a site tuning's name in the
 * page's language (`tuningName`), a described tuning's label. Song titles,
 * band and artist names are never translated.
 *
 * A text that depends on a number has one whole template per plural form
 * (`.one`, `.other`, or another `Intl.PluralRules` category if the file has
 * it): the heading by the song's number of tunings, the `oneTuning` lead by
 * its number of guitarists, the description by the number of sources the
 * page lists, the index's description by its number of songs. The band
 * page's lead depends on two numbers and has one whole template per pair of
 * forms (`pluralKey2`).
 *
 * Every template of the namespace is filled by `fillSongs`, here and in
 * `src/components/songs/copy.ts`: page text, titles, descriptions and the
 * names in the JSON-LD. A French string writes `{ofBand}` where it means
 * "de {band}", and `fillSongs` writes "d'" before a band that starts with a
 * vowel (`fillBand` in `src/lib/songs/band.ts`).
 */
import type { Locale } from '@/i18n/utils';
import { refName } from '@/components/artists/artistText';
import { getAllBands, getAllSongs, type Band, type Song } from '@/lib/data/bands';
import {
  fill,
  pickDescription,
  pickTitle,
  required,
  templates,
  type PageMeta,
  type Params,
} from '@/lib/seo/meta-core';
import { breadcrumbList, homeTrail, itemList, pageUrl, type JsonLdNode, type PageRef } from '@/lib/seo/structured-data-core';
import { bandCounts, bandDescriptionCandidates, bandIndex, bandPageSongs, fillBand, pairKey } from '@/lib/songs/band';
import { songIndex, songLead } from '@/lib/songs/page';
import { pageSources } from '@/lib/songs/sources';
import { bandTunings, songTunings } from '@/lib/songs/tunings';

/** The namespace of the song pages' strings, which the band pages share. */
export const SONGS = 'songs';

/** The English path of the song index. */
export const SONGS_PATH = '/songs';

/** The English path of a song page. */
export const songPath = (song: Song) => `${SONGS_PATH}/${song.slug}`;

/** The English path of the band index. */
export const BANDS_PATH = '/bands';

/** The English path of a band page. */
export const bandPath = (band: Band) => `${BANDS_PATH}/${band.slug}`;

/** "A and B", "A, B, and C", "A, B y C": items joined as the language lists things. */
export const listText = (locale: Locale, items: string[]) =>
  new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);

/**
 * `listText` in pieces, so that a page can render each item as an element (a
 * link): `{ item }` for each item, in the order given, and `{ text }` for the
 * words and commas between them.
 */
export function listParts<T>(locale: Locale, items: T[], name: (item: T) => string): ({ item: T } | { text: string })[] {
  let next = 0;
  return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' })
    .formatToParts(items.map(name))
    .map((part) => (part.type === 'element' ? { item: items[next++] } : { text: part.value }));
}

const exists = (locale: Locale, key: string) => {
  try {
    templates(locale, SONGS, key);
    return true;
  } catch {
    return false;
  }
};

/**
 * The key of the plural form of `key` for the number `n`: `<key>.<category>`
 * by `Intl.PluralRules` when the file has it, else `<key>.other`, which
 * every plural text must have (reading it fails the build if it is missing).
 */
export function pluralKey(locale: Locale, key: string, n: number): string {
  const form = `${key}.${new Intl.PluralRules(locale).select(n)}`;
  return exists(locale, form) ? form : `${key}.other`;
}

/**
 * `pluralKey` for a text with two numbers: `<key>.<form of a>.<form of b>`,
 * each form falling back to `other` when the file does not have it
 * (`pairKey`). Every such text must have `<key>.other.other`.
 */
export function pluralKey2(locale: Locale, key: string, a: number, b: number): string {
  const rules = new Intl.PluralRules(locale);
  return pairKey(key, rules.select(a), rules.select(b), (candidate) => exists(locale, candidate));
}

/**
 * Fills a `songs` template: `fill` of `meta-core.ts`, and `{ofBand}`, when
 * the template has it, from `params.band` and the file's `ofBand` forms
 * (`fillBand`).
 */
export function fillSongs(locale: Locale, template: string, params: Params): string {
  return fillBand(template, params, { templates: (key) => templates(locale, SONGS, key), fill });
}

const text = (locale: Locale, key: string, params: Params) => fillSongs(locale, required(locale, SONGS, key), params);

/** `titleFrom` and `descriptionFrom` of `meta-core.ts`, each template filled by `fillSongs`. */
const titleFrom = (locale: Locale, key: string, params: Params = {}) =>
  pickTitle(templates(locale, SONGS, key).map((template) => fillSongs(locale, template, params)));
const descriptionFrom = (locale: Locale, key: string, params: Params = {}) =>
  pickDescription(templates(locale, SONGS, key).map((template) => fillSongs(locale, template, params)));

/** The `<h1>` of a song page, also the name of its `WebPage`: "Black Hole Sun by Soundgarden: guitar tuning". */
export function songHeading(locale: Locale, song: Song): string {
  return text(locale, pluralKey(locale, 'heading', songTunings(song).length), { song: song.title, band: song.band });
}

/**
 * The key and values of the sentence that answers "what tuning is this
 * song", in one of three cases (`songLead`): `<base>.onePart`,
 * `<base>.oneTuning.<form>` (by the number of guitarists) or
 * `<base>.tunings`. `base` is `lead` for the page and `description.lead`
 * for the meta description. Values: `{song}`, `{band}`, `{artist}` (one
 * part), `{artists}` (the guitarists, listed), `{tuning}` (one tuning),
 * `{tunings}` (listed) and `{count}` (guitarists or tunings).
 */
function leadKey(locale: Locale, song: Song, base: 'lead' | 'description.lead'): { key: string; params: Params } {
  const lead = songLead(song);
  const params: Params = { song: song.title, band: song.band };
  switch (lead.kind) {
    case 'onePart':
      return {
        key: `${base}.onePart`,
        params: { ...params, artist: lead.part.artist.name, tuning: refName(locale, lead.tuning.ref) },
      };
    case 'oneTuning':
      return {
        key: pluralKey(locale, `${base}.oneTuning`, lead.artists.length),
        params: {
          ...params,
          artists: listText(locale, lead.artists.map((artist) => artist.name)),
          count: lead.artists.length,
          tuning: refName(locale, lead.tuning.ref),
        },
      };
    case 'tunings':
      return {
        key: `${base}.tunings`,
        params: {
          ...params,
          tunings: listText(locale, lead.tunings.map((tuning) => refName(locale, tuning.ref))),
          count: lead.tunings.length,
        },
      };
  }
}

/** The page's lead sentence, under the `<h1>`: `lead.<case>`, one template each. */
export function songLeadSentence(locale: Locale, song: Song): string {
  const { key, params } = leadKey(locale, song, 'lead');
  return text(locale, key, params);
}

/**
 * `/songs/<slug>/`.
 *
 * Title: `title.oneTuning` (with `{tuning}`) when the parts are in one
 * tuning, else `title.tunings`; song and band lead, shorter templates follow.
 *
 * Description: a lead sentence of `description.lead.<case>` (as on the page,
 * with the band) as `{lead}` in a template of `description.<tuner>.<form>`,
 * the form by the number of sources the page lists, the tuner part by what
 * the page offers: `tuner` (every tuning is a site tuning, so every box has
 * a button), `someTuner`, `noTuner` (only described tunings, no button).
 * Candidates: the first lead template with each template around it,
 * preferred first, then the next lead template with each, and so on.
 */
export function songMeta(locale: Locale, song: Song): PageMeta {
  const tunings = songTunings(song);
  const siteTunings = tunings.filter((tuning) => tuning.ref.kind === 'site').length;
  const tuner = siteTunings === 0 ? 'noTuner' : siteTunings === tunings.length ? 'tuner' : 'someTuner';
  const sourceCount = pageSources(song.parts).sources.length;
  const params: Params = { song: song.title, band: song.band };
  const lead = leadKey(locale, song, 'description.lead');
  const around = templates(locale, SONGS, pluralKey(locale, `description.${tuner}`, sourceCount));
  const descriptions = templates(locale, SONGS, lead.key)
    .map((template) => fillSongs(locale, template, lead.params))
    .flatMap((sentence) => around.map((template) => fillSongs(locale, template, { lead: sentence })));
  return {
    title:
      tunings.length === 1
        ? titleFrom(locale, 'title.oneTuning', { ...params, tuning: refName(locale, tunings[0].ref) })
        : titleFrom(locale, 'title.tunings', params),
    description: pickDescription(descriptions),
  };
}

/** `/songs/`: a title without a count, led by the words of its `<h1>`; a description by the number of songs it lists. */
export function songsIndexMeta(locale: Locale): PageMeta {
  const count = getAllSongs().length;
  return {
    title: titleFrom(locale, 'index.title'),
    description: descriptionFrom(locale, pluralKey(locale, 'index.description', count), { count }),
  };
}

/** Home › Songs: the song index, named as the song pages' link back and the breadcrumb show it. */
const songsTrail = (locale: Locale): PageRef[] => [
  ...homeTrail(locale),
  { name: text(locale, 'section', {}), path: SONGS_PATH },
];

/**
 * `/songs/<slug>/`: Home › Songs › the song, and a `WebPage` about the
 * recording (`MusicRecording`, its title and `byArtist` the band as a
 * `MusicGroup`), named by the page's `<h1>`.
 */
export function songJsonLd(site: URL | undefined, locale: Locale, song: Song): JsonLdNode[] {
  const path = songPath(song);
  return [
    breadcrumbList(site, locale, [...songsTrail(locale), { name: song.title, path }]),
    {
      '@type': 'WebPage',
      name: songHeading(locale, song),
      url: pageUrl(site, locale, path),
      inLanguage: locale,
      about: { '@type': 'MusicRecording', name: song.title, byArtist: { '@type': 'MusicGroup', name: song.band } },
    },
  ];
}

/** `/songs/`: Home › Songs, and the song pages it links to, in its order. */
export function songsIndexJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  const pages = songIndex(getAllBands()).flatMap((group) =>
    group.songs.map(({ song }) => ({ name: song.title, path: songPath(song) })),
  );
  return [breadcrumbList(site, locale, songsTrail(locale)), itemList(site, locale, pages)];
}

/** The `<h1>` of a band page, also the name of its `WebPage`: "Soundgarden: guitar tunings by song". */
export function bandHeading(locale: Locale, band: Band): string {
  return text(locale, 'band.heading', { band: band.name });
}

/**
 * The band page's lead: how many songs the page lists and in how many
 * tunings, both counted from its list (`bandCounts`), one whole template per
 * pair of plural forms, `band.lead.<songs form>.<tunings form>`. Values:
 * `{band}`, `{songs}`, `{tunings}`.
 */
export function bandLeadSentence(locale: Locale, band: Band): string {
  const counts = bandCounts(bandTunings(band));
  return text(locale, pluralKey2(locale, 'band.lead', counts.songs, counts.tunings), {
    band: band.name,
    songs: counts.songs,
    tunings: counts.tunings,
  });
}

/** "19 songs", "1 tuning": `count.songs` or `count.tunings` in the plural form of `n`. */
export function countText(locale: Locale, what: 'songs' | 'tunings', n: number): string {
  return text(locale, pluralKey(locale, `count.${what}`, n), { count: n });
}

/**
 * `/bands/<slug>/`.
 *
 * Title: `band.title`, the band first, shorter templates follow.
 *
 * Description: `band.description.lead` (by the number of tunings) names the
 * tunings in the page's order as `{lead}` in a template of
 * `band.description.text`. A list too long for 160 characters is cut by
 * `bandDescriptionCandidates` (`src/lib/songs/band.ts`): the first n-1
 * tunings and "1 more", and so on down to the first and "n-1 more", each
 * form with every template, preferred first, before the next shorter form.
 * No name is ever cut.
 */
export function bandMeta(locale: Locale, band: Band): PageMeta {
  const names = bandTunings(band).map((tuning) => refName(locale, tuning.ref));
  const candidates = bandDescriptionCandidates(band.name, names, {
    templates: (key, n) => templates(locale, SONGS, n === undefined ? key : pluralKey(locale, key, n)),
    fill: (template, params) => fillSongs(locale, template, params),
    list: (items) => listText(locale, items),
  });
  return {
    title: titleFrom(locale, 'band.title', { band: band.name }),
    description: pickDescription(candidates),
  };
}

/** `/bands/`: a title without a count, led by the words of its `<h1>`; a description by the number of bands it lists. */
export function bandsIndexMeta(locale: Locale): PageMeta {
  const count = getAllBands().length;
  return {
    title: titleFrom(locale, 'bands.title'),
    description: descriptionFrom(locale, pluralKey(locale, 'bands.description', count), { count }),
  };
}

/** Home › Bands: the band index, named as the band pages' link back shows it. */
const bandsTrail = (locale: Locale): PageRef[] => [
  ...homeTrail(locale),
  { name: text(locale, 'bands.section', {}), path: BANDS_PATH },
];

/**
 * `/bands/<slug>/`: Home › Bands › the band, a `WebPage` about the band
 * (`MusicGroup`), named by the page's `<h1>`, and an `ItemList` of the song
 * pages it links to, each once, in the order of their first row.
 */
export function bandJsonLd(site: URL | undefined, locale: Locale, band: Band): JsonLdNode[] {
  const path = bandPath(band);
  const songs = bandPageSongs(bandTunings(band)).map((song) => ({ name: song.title, path: songPath(song) }));
  return [
    breadcrumbList(site, locale, [...bandsTrail(locale), { name: band.name, path }]),
    {
      '@type': 'WebPage',
      name: bandHeading(locale, band),
      url: pageUrl(site, locale, path),
      inLanguage: locale,
      about: { '@type': 'MusicGroup', name: band.name },
    },
    itemList(site, locale, songs),
  ];
}

/** `/bands/`: Home › Bands, and the band pages it links to, in its order. */
export function bandsIndexJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  const pages = bandIndex(getAllBands()).map(({ band }) => ({ name: band.name, path: bandPath(band) }));
  return [breadcrumbList(site, locale, bandsTrail(locale)), itemList(site, locale, pages)];
}
