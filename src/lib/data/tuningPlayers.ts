/**
 * The card "guitarists and songs" of a guitar tuning's tuner page
 * (`/tools/tuner/guitar/<tuning>/`), under the microphone button: what the
 * browse page of the same tuning (`/browse/tuning/<tuning>/`) lists, in short,
 * with links to the guitarists' pages, the song pages and the browse page.
 *
 * Only a guitar tuning that some guitarist lists has the card. The tunings of
 * the other instruments share their ids with the guitar's (`standard`,
 * `dropD`, `halfStepDown`), so the guitar is checked by the tuning object,
 * one of `guitarTunings`, not by its id. A guitar tuning that no guitarist
 * lists has no browse page (its browse address is a redirect stub) and no card.
 *
 * Two steps, both called at build time by the two page files:
 * - `getTuningPlayers` (`tuningPlayers` on given data): the numbers of the
 *   browse page, from the functions it takes them from, and the lists, as
 *   plain data;
 * - `tuningPlayersCard`: the card's text and links in the page's language,
 *   the island's `players` prop, made only of strings and addresses, so the
 *   island imports no artist data.
 *
 * Relative imports only, so the tests load it directly; `meta-core.ts`
 * imports `@/i18n/utils`, which the tests hand it with `vi.mock`.
 */
import { getArtistsByTuning, guitarTunings, type Artist } from './artists';
import type { Song } from './bands';
import type { Tuning } from './instruments';
import { getTuningSongs, tuningSongCount, type TuningSongGroup } from './tuningSongs';
import { getLocalizedPath, type Locale } from '../../i18n/utils';
import { fill, optional, required } from '../seo/meta-core';
import type { TuningPlayersCard } from '../../components/pages/TuningTunerPageIsland';

/** The most guitarists, and the most songs, the card names. */
export const SHOWN = 12;

export interface TuningPlayers {
  /** The browse page's number of guitarists: every artist of `getArtistsByTuning`. */
  guitaristCount: number;
  /** The browse page's number of songs: `tuningSongCount`, so a title under two guitarists counts once. */
  songCount: number;
  /** The first `SHOWN` guitarists, in the order of `getArtistsByTuning`. */
  guitarists: { name: string; slug: string }[];
  /** True when there are more guitarists than `guitarists` names. */
  guitaristsCut: boolean;
  /** At most `SHOWN` songs with a song page, each page once, chosen one per guitarist in turn. */
  songs: { title: string; band?: string; path: string }[];
  /** True when more song pages are in the tuning than `songs` names. */
  songsCut: boolean;
}

/**
 * The card's data from the guitarists of a browse page and its song groups
 * (`tuningSongGroups`), or undefined without guitarists. `pathOf` gives a
 * song page's English path (`songPath`).
 *
 * The songs are the rows that have a song page (`row.song`), taken one per
 * guitarist in turn: the first of each group in the order of the groups,
 * then the second of each, and so on. A row whose song page is already taken
 * (a song under two guitarists) is passed over, and that guitarist gives no
 * song in that turn. The title and the band are the row's entry's, as the
 * browse page writes the row.
 */
export function tuningPlayers(
  artists: Artist[],
  groups: TuningSongGroup[],
  pathOf: (song: Song) => string,
): TuningPlayers | undefined {
  if (artists.length === 0) return undefined;
  const pages = groups.map((group) => group.rows.filter((row) => row.song !== undefined));
  const taken = new Set<string>();
  const songs: TuningPlayers['songs'] = [];
  const turns = Math.max(0, ...pages.map((rows) => rows.length));
  for (let turn = 0; turn < turns; turn++) {
    for (const rows of pages) {
      const row = rows[turn];
      if (row === undefined) continue;
      const path = pathOf(row.song!);
      if (taken.has(path)) continue;
      taken.add(path);
      const { title, band } = row.part.song;
      songs.push({ title, ...(band !== undefined && { band }), path });
    }
  }
  return {
    guitaristCount: artists.length,
    songCount: tuningSongCount(groups),
    guitarists: artists.slice(0, SHOWN).map((artist) => ({ name: artist.name, slug: artist.slug })),
    guitaristsCut: artists.length > SHOWN,
    songs: songs.slice(0, SHOWN),
    songsCut: songs.length > SHOWN,
  };
}

/**
 * The card's data for a tuning of a tuner page: undefined unless it is a
 * guitar tuning (one of `guitarTunings`) that some guitarist lists. The
 * numbers are those of the browse page: `getArtistsByTuning` and
 * `tuningSongCount(getTuningSongs(tuning))`.
 */
export function getTuningPlayers(tuning: Tuning, pathOf: (song: Song) => string): TuningPlayers | undefined {
  if (!guitarTunings.includes(tuning)) return undefined;
  return tuningPlayers(getArtistsByTuning(tuning), getTuningSongs(tuning), pathOf);
}

/**
 * A count in the browse page's words: `<namespace>.<key>.<form>`, the form
 * picked with `Intl.PluralRules`, else `.other`, as `pageCopy(...).count`
 * (`src/components/artists/copy.ts`) picks it.
 */
function count(locale: Locale, namespace: string, key: string, n: number): string {
  const form = new Intl.PluralRules(locale).select(n);
  return fill(optional(locale, namespace, `${key}.${form}`) ?? required(locale, namespace, `${key}.other`), { count: n });
}

/**
 * The browse page's counts line as text, "17 guitarists and 78 songs"
 * (`browse.tuningCounts` with `artists.artistsCount` and `browse.songsCount`),
 * or the guitarists alone when there is no song, as that page writes it.
 */
export function countsText(locale: Locale, guitarists: number, songs: number): string {
  const artists = count(locale, 'artists', 'artistsCount', guitarists);
  if (songs === 0) return artists;
  return fill(required(locale, 'browse', 'tuningCounts'), { artists, songs: count(locale, 'browse', 'songsCount', songs) });
}

/**
 * The card in the page's language, from `tools.tunerPages.players`; `name` is
 * the tuning's name (`tuningName`), as the browse page names it. A missing
 * key fails the build.
 * - `heading.songs`, with `{tuning}`: the `<h2>` when the card names a song
 *   (`songs` is not empty), else `heading.noSongs`, which names the guitarists
 *   alone. A tuning whose songs on the browse page have no song page takes
 *   `noSongs` too; its sentence still gives both numbers;
 * - `counts`, with `{counts}` once and no other placeholder: the sentence
 *   with the browse page's numbers (`countsText`), which link to that page;
 * - `more`, with `{counts}`: the text of a second link to the browse page,
 *   only when a list was cut.
 */
export function tuningPlayersCard(locale: Locale, tuning: Tuning, name: string, players: TuningPlayers): TuningPlayersCard {
  const key = (path: string) => `tunerPages.players.${path}`;
  const href = getLocalizedPath(`/browse/tuning/${tuning.slug}`, locale);
  const counts = countsText(locale, players.guitaristCount, players.songCount);
  const sentence = required(locale, 'tools', key('counts')).split('{counts}');
  if (sentence.length !== 2) throw new Error(`tools.${key('counts')} in the ${locale} locale file must contain {counts} exactly once`);
  return {
    heading: fill(required(locale, 'tools', key(players.songs.length > 0 ? 'heading.songs' : 'heading.noSongs')), { tuning: name }),
    // `fill` with no values: any other placeholder in the sentence fails the build.
    counts: { before: fill(sentence[0], {}), link: { href, text: counts }, after: fill(sentence[1], {}) },
    guitarists: players.guitarists.map((artist) => ({ href: getLocalizedPath(`/artists/${artist.slug}`, locale), text: artist.name })),
    songs: players.songs.map((song) => ({
      href: getLocalizedPath(song.path, locale),
      text: song.band === undefined ? song.title : `${song.title} (${song.band})`,
    })),
    ...((players.guitaristsCut || players.songsCut) && { more: { href, text: fill(required(locale, 'tools', key('more')), { counts }) } }),
  };
}
