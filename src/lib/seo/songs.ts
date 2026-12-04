/**
 * Headings, titles, descriptions and JSON-LD of the song pages
 * (`/songs/<slug>/`) and the song index (`/songs/`), from the `songs`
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
 * page lists, the index's description by its number of songs.
 */
import type { Locale } from '@/i18n/utils';
import { refName } from '@/components/artists/artistText';
import { getAllBands, getAllSongs, type Song } from '@/lib/data/bands';
import {
  descriptionFrom,
  fill,
  pickDescription,
  required,
  templates,
  titleFrom,
  type PageMeta,
  type Params,
} from '@/lib/seo/meta-core';
import { breadcrumbList, homeTrail, itemList, pageUrl, type JsonLdNode, type PageRef } from '@/lib/seo/structured-data-core';
import { songIndex, songLead } from '@/lib/songs/page';
import { pageSources } from '@/lib/songs/sources';
import { songTunings } from '@/lib/songs/tunings';

/** The namespace of the song pages' strings, which the band pages share. */
export const SONGS = 'songs';

/** The English path of the song index. */
export const SONGS_PATH = '/songs';

/** The English path of a song page. */
export const songPath = (song: Song) => `${SONGS_PATH}/${song.slug}`;

/** "A and B", "A, B, and C", "A, B y C": items joined as the language lists things. */
export const listText = (locale: Locale, items: string[]) =>
  new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);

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

const text = (locale: Locale, key: string, params: Params) => fill(required(locale, SONGS, key), params);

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
    .map((template) => fill(template, lead.params))
    .flatMap((sentence) => around.map((template) => fill(template, { lead: sentence })));
  return {
    title:
      tunings.length === 1
        ? titleFrom(locale, SONGS, 'title.oneTuning', { ...params, tuning: refName(locale, tunings[0].ref) })
        : titleFrom(locale, SONGS, 'title.tunings', params),
    description: pickDescription(descriptions),
  };
}

/** `/songs/`: a title without a count, led by the words of its `<h1>`; a description by the number of songs it lists. */
export function songsIndexMeta(locale: Locale): PageMeta {
  const count = getAllSongs().length;
  return {
    title: titleFrom(locale, SONGS, 'index.title'),
    description: descriptionFrom(locale, SONGS, pluralKey(locale, 'index.description', count), { count }),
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
