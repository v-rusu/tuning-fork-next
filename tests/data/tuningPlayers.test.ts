/**
 * The card of guitarists and songs on a guitar tuning's tuner page
 * (`src/lib/data/tuningPlayers.ts`). Its numbers are checked against the
 * browse page's functions on the real files; its rules (twelve at most, the
 * cut flags, one song per guitarist in turn, each song page once, only songs
 * with a page) on made-up guitarists, so they hold whatever the data; its
 * text on the real locale files, in the four languages.
 *
 * `meta-core.ts`, which the helper reads its wording with, imports
 * `@/i18n/utils`; Vitest runs without the `@/` alias, so the mock hands it
 * the real module.
 */
import { describe, expect, it, vi } from 'vitest';
import { getAllArtists, getArtistsByTuning, guitarTunings, type Artist, type ArtistSong } from '../../src/lib/data/artists';
import type { Song } from '../../src/lib/data/bands';
import { instruments, type Tuning } from '../../src/lib/data/instruments';
import { getTuningSongs, tuningSongCount, tuningSongGroups } from '../../src/lib/data/tuningSongs';
import { SHOWN, countsText, getTuningPlayers, tuningPlayers, tuningPlayersCard, type TuningPlayers } from '../../src/lib/data/tuningPlayers';
import { getLocalizedPath, locales, type Locale } from '../../src/i18n/utils';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';

vi.mock('@/i18n/utils', () => import('../../src/i18n/utils'));

const tuningById = (id: string) => guitarTunings.find((tuning) => tuning.id === id)!;
const DROP_D = tuningById('dropD');
const STANDARD = tuningById('standard');
const HALF_STEP_DOWN = tuningById('halfStepDown');
const OPEN_G = tuningById('openG');

const FILES = { en, es, de, fr };

/** The card's heading as the locale file writes it: `heading.songs` or `heading.noSongs`, the tuning's name filled in. */
const heading = (locale: Locale, form: 'songs' | 'noSongs', tuning: string) =>
  FILES[locale].tools.tunerPages.players.heading[form].replace('{tuning}', tuning);

/** The song page path the tests give `tuningPlayers`, as `songPath` writes it. */
const pathOf = (song: Song) => `/songs/${song.slug}`;

const slugOf = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** A made-up guitarist: a real artist object with another name and these songs, each in Drop D unless another tuning is given. */
function madeUpArtist(name: string, songs: { title: string; tuning?: Tuning; band?: string }[] = []): Artist {
  const base = getAllArtists()[0];
  return {
    ...base,
    name,
    slug: slugOf(name),
    songs: songs.map(
      (song): ArtistSong => ({
        title: song.title,
        ref: { kind: 'site', tuning: song.tuning ?? DROP_D },
        ...(song.band !== undefined && { band: song.band }),
        sources: [base.sources[0].id],
      }),
    ),
  };
}

/** A made-up catalogue with a song page for each of these titles: a new object per entry, as two entries of one song may give. */
const pagesFor =
  (titles: string[]) =>
  (entry: ArtistSong): Song | undefined =>
    titles.includes(entry.title) ? ({ slug: `test-band-${slugOf(entry.title)}`, title: entry.title } as Song) : undefined;

/** The card's data for made-up guitarists in Drop D, with song pages for `pages`. */
const madeUp = (artists: Artist[], pages: string[]) => tuningPlayers(artists, tuningSongGroups(artists, DROP_D, pagesFor(pages)), pathOf)!;

const titles = (players: TuningPlayers) => players.songs.map((song) => song.title);

/** The different song pages among a tuning's rows on its browse page. */
const songPages = (tuning: Tuning) =>
  new Set(getTuningSongs(tuning).flatMap((group) => group.rows.flatMap((row) => (row.song ? [pathOf(row.song)] : [])))).size;

// ---------------------------------------------------------------- the rules, on made-up guitarists

describe('tuner page card of guitarists and songs: the rules', () => {
  it('no guitarist, no card', () => {
    expect(tuningPlayers([], [], pathOf)).toBeUndefined();
  });

  it('the counts are the browse page\'s: every guitarist, and the different titles among the rows (a shared title counts once)', () => {
    const artists = [
      madeUpArtist('Test Player', [{ title: 'Shared Song' }, { title: 'Own Song' }, { title: 'Elsewhere', tuning: STANDARD }]),
      madeUpArtist('Other Player', [{ title: 'Shared Song' }]),
      madeUpArtist('Quiet Player'),
    ];
    const groups = tuningSongGroups(artists, DROP_D, pagesFor([]));
    const players = tuningPlayers(artists, groups, pathOf)!;
    expect(players.guitaristCount).toBe(3);
    expect(players.songCount).toBe(tuningSongCount(groups));
    expect(players.songCount).toBe(2);
  });

  it('twelve guitarists are all named and not cut; a thirteenth is cut, and the first twelve stay in order', () => {
    const twelve = Array.from({ length: SHOWN }, (_, index) => madeUpArtist(`Player ${index + 1}`));
    const atTwelve = madeUp(twelve, []);
    expect(SHOWN).toBe(12);
    expect(atTwelve.guitarists.map((artist) => artist.name)).toEqual(twelve.map((artist) => artist.name));
    expect(atTwelve.guitaristsCut).toBe(false);

    const thirteen = [...twelve, madeUpArtist('Player 13')];
    const atThirteen = madeUp(thirteen, []);
    expect(atThirteen.guitaristCount).toBe(13);
    expect(atThirteen.guitarists).toEqual(twelve.map((artist) => ({ name: artist.name, slug: artist.slug })));
    expect(atThirteen.guitaristsCut).toBe(true);
  });

  it('twelve song pages are all named and not cut; a thirteenth is cut; songs without a page do not count toward the twelve', () => {
    const songs = Array.from({ length: 13 }, (_, index) => ({ title: `Song ${index + 1}` }));
    const withPages = (count: number) => songs.slice(0, count).map((song) => song.title);

    const atTwelve = madeUp([madeUpArtist('Test Player', songs)], withPages(12));
    expect(titles(atTwelve)).toEqual(withPages(12));
    expect(atTwelve.songsCut).toBe(false);
    expect(atTwelve.songCount).toBe(13);

    const atThirteen = madeUp([madeUpArtist('Test Player', songs)], withPages(13));
    expect(titles(atThirteen)).toEqual(withPages(12));
    expect(atThirteen.songsCut).toBe(true);
  });

  it('songs are taken one per guitarist in turn: the first of each, in the order of the groups, then the second of each', () => {
    const artists = [
      madeUpArtist('First', [{ title: 'A1' }, { title: 'A2' }, { title: 'A3' }]),
      madeUpArtist('Second', [{ title: 'B1' }]),
      madeUpArtist('Third', [{ title: 'C1' }, { title: 'C2' }]),
    ];
    const players = madeUp(artists, ['A1', 'A2', 'A3', 'B1', 'C1', 'C2']);
    expect(titles(players)).toEqual(['A1', 'B1', 'C1', 'A2', 'C2', 'A3']);
  });

  it('the twelve in turn: the cut keeps the first turns, not the first guitarist\'s songs', () => {
    const artists = ['First', 'Second', 'Third'].map((name) =>
      madeUpArtist(name, Array.from({ length: 6 }, (_, index) => ({ title: `${name} ${index + 1}` }))),
    );
    const players = madeUp(artists, artists.flatMap((artist) => artist.songs.map((song) => song.title)));
    expect(titles(players)).toEqual([1, 2, 3, 4].flatMap((turn) => ['First', 'Second', 'Third'].map((name) => `${name} ${turn}`)));
    expect(players.songsCut).toBe(true);
  });

  it('a song page under two guitarists is named once, by the first to reach it; the other gives no song in that turn', () => {
    const artists = [
      madeUpArtist('First', [{ title: 'Shared' }, { title: 'A2' }]),
      madeUpArtist('Second', [{ title: 'Shared' }, { title: 'B2' }]),
    ];
    const players = madeUp(artists, ['Shared', 'A2', 'B2']);
    expect(titles(players)).toEqual(['Shared', 'A2', 'B2']);
    expect(new Set(players.songs.map((song) => song.path)).size).toBe(players.songs.length);
  });

  it('only songs with a page are named, the turns counted among those: a song without a page takes no turn', () => {
    const artists = [
      madeUpArtist('First', [{ title: 'No Page' }, { title: 'A Page' }]),
      madeUpArtist('Second', [{ title: 'B Page' }, { title: 'Also No Page' }]),
    ];
    const players = madeUp(artists, ['A Page', 'B Page']);
    expect(titles(players)).toEqual(['A Page', 'B Page']);
    expect(players.songs.map((song) => song.path)).toEqual(['/songs/test-band-a-page', '/songs/test-band-b-page']);
    expect(players.songCount).toBe(4);
  });

  it('no song page in the tuning: no song is named and nothing is cut, but the songs still count', () => {
    const artists = [madeUpArtist('First', [{ title: 'One' }, { title: 'Two' }]), madeUpArtist('Second')];
    const players = madeUp(artists, []);
    expect(players.songs).toEqual([]);
    expect(players.songsCut).toBe(false);
    expect(players.songCount).toBe(2);
  });

  it('a song is its entry\'s title, with the band where the entry names one', () => {
    const artists = [madeUpArtist('First', [{ title: 'Banded', band: 'Test Band' }, { title: 'Solo' }])];
    const players = madeUp(artists, ['Banded', 'Solo']);
    expect(players.songs).toEqual([
      { title: 'Banded', band: 'Test Band', path: '/songs/test-band-banded' },
      { title: 'Solo', path: '/songs/test-band-solo' },
    ]);
  });
});

// ---------------------------------------------------------------- the real files

describe('tuner page card of guitarists and songs: the real files', () => {
  const withGuitarists = guitarTunings.filter((tuning) => getArtistsByTuning(tuning).length > 0);

  it('there are tunings to check (else the tests on the real files say nothing)', () => {
    expect(withGuitarists.length).toBeGreaterThan(0);
  });

  it('a card for every guitar tuning that guitarists list, and for no other tuning of any instrument', () => {
    for (const instrument of instruments) {
      for (const tuning of instrument.tunings) {
        const expected = instrument.id === 'guitar' && getArtistsByTuning(tuning).length > 0;
        expect(getTuningPlayers(tuning, pathOf) !== undefined, `${instrument.slug}/${tuning.slug}`).toBe(expected);
      }
    }
  });

  it('the numbers are the browse page\'s, the lists its guitarists and its song pages, each list cut only past twelve', () => {
    for (const tuning of withGuitarists) {
      const players = getTuningPlayers(tuning, pathOf)!;
      const artists = getArtistsByTuning(tuning);
      const rows = getTuningSongs(tuning).flatMap((group) => group.rows);
      expect(players.guitaristCount, tuning.slug).toBe(artists.length);
      expect(players.songCount, tuning.slug).toBe(tuningSongCount(getTuningSongs(tuning)));
      expect(players.guitarists, tuning.slug).toEqual(artists.slice(0, SHOWN).map((artist) => ({ name: artist.name, slug: artist.slug })));
      expect(players.guitaristsCut, tuning.slug).toBe(artists.length > SHOWN);
      expect(players.songs.length, tuning.slug).toBe(Math.min(SHOWN, songPages(tuning)));
      expect(players.songsCut, tuning.slug).toBe(songPages(tuning) > SHOWN);
      expect(new Set(players.songs.map((song) => song.path)).size, tuning.slug).toBe(players.songs.length);
      for (const song of players.songs) {
        const row = rows.find((candidate) => candidate.song && pathOf(candidate.song) === song.path);
        expect(row, `${tuning.slug}: ${song.title}`).toBeDefined();
        expect(song.title, tuning.slug).toBe(row!.part.song.title);
        expect(song.band, tuning.slug).toBe(row!.part.song.band);
      }
    }
  });

  it('the heading names songs exactly when the card names one, in every language', () => {
    for (const tuning of withGuitarists) {
      const players = getTuningPlayers(tuning, pathOf)!;
      for (const locale of locales) {
        const card = tuningPlayersCard(locale, tuning, 'Test Tuning', players);
        const form = players.songs.length > 0 ? 'songs' : 'noSongs';
        expect(card.heading, `${locale} ${tuning.slug}`).toBe(heading(locale, form, 'Test Tuning'));
      }
    }
  });

  it('Open G: songs on the browse page and no song page give the guitarists\' heading, and the sentence keeps both numbers', () => {
    const players = getTuningPlayers(OPEN_G, pathOf)!;
    expect([players.guitaristCount, players.songCount, songPages(OPEN_G), players.songs.length]).toEqual([3, 6, 0, 0]);
    for (const locale of locales) {
      const card = tuningPlayersCard(locale, OPEN_G, 'Open G', players);
      expect(card.heading, locale).toBe(heading(locale, 'noSongs', 'Open G'));
      expect(card.counts.link, locale).toEqual({ href: getLocalizedPath('/browse/tuning/open-g', locale), text: countsText(locale, 3, 6) });
      expect(card.songs, locale).toEqual([]);
      expect(card, locale).not.toHaveProperty('more');
    }
  });

  it('Half Step Down: Until It Sleeps, under James Hetfield and Kirk Hammett, is named once', () => {
    const rows = getTuningSongs(HALF_STEP_DOWN).flatMap((group) => group.rows);
    const untilItSleeps = rows.filter((row) => row.part.song.title === 'Until It Sleeps' && row.song);
    expect(untilItSleeps.map((row) => row.part.artist.name)).toEqual(['James Hetfield', 'Kirk Hammett']);
    expect(new Set(untilItSleeps.map((row) => row.song))).toHaveProperty('size', 1);
    const players = getTuningPlayers(HALF_STEP_DOWN, pathOf)!;
    expect(players.songs.filter((song) => song.title === 'Until It Sleeps')).toHaveLength(1);
  });
});

// ---------------------------------------------------------------- the text

describe('tuner page card of guitarists and songs: the text', () => {
  it('the counts are the browse page\'s counts line, singular and plural, songs left out when there are none', () => {
    expect(countsText('en', 17, 78)).toBe('17 guitarists and 78 songs');
    expect(countsText('en', 1, 1)).toBe('1 guitarist and 1 song');
    expect(countsText('en', 2, 0)).toBe('2 guitarists');
    expect(countsText('es', 17, 78)).toBe('17 guitarristas y 78 canciones');
    expect(countsText('es', 1, 1)).toBe('1 guitarrista y 1 canción');
    expect(countsText('de', 17, 78)).toBe('17 Gitarristen und 78 Songs');
    expect(countsText('de', 1, 1)).toBe('1 Gitarrist und 1 Song');
    expect(countsText('fr', 17, 78)).toBe('17 guitaristes et 78 morceaux');
    expect(countsText('fr', 1, 1)).toBe('1 guitariste et 1 morceau');
    expect(countsText('fr', 1, 0)).toBe('1 guitariste');
  });

  const cut: TuningPlayers = {
    guitaristCount: 17,
    songCount: 78,
    guitarists: [{ name: 'Test Player', slug: 'test-player' }],
    guitaristsCut: true,
    songs: [
      { title: 'Banded', band: 'Test Band', path: '/songs/test-band-banded' },
      { title: 'Solo', path: '/songs/test-solo' },
    ],
    songsCut: false,
  };
  const small: TuningPlayers = { ...cut, guitaristCount: 2, songCount: 0, guitaristsCut: false, songs: [] };

  for (const locale of locales) {
    it(`${locale}: the heading names the tuning, the sentence links the browse page with its numbers, the lists link their pages`, () => {
      const card = tuningPlayersCard(locale, DROP_D, 'Test Tuning', cut);
      const browse = getLocalizedPath('/browse/tuning/drop-d', locale);
      expect(card.heading).toBe(heading(locale, 'songs', 'Test Tuning'));
      expect(card.counts.link).toEqual({ href: browse, text: countsText(locale, 17, 78) });
      expect(`${card.counts.before}${card.counts.after}`).not.toMatch(/[{}]/);
      expect(card.guitarists).toEqual([{ href: getLocalizedPath('/artists/test-player', locale), text: 'Test Player' }]);
      expect(card.songs).toEqual([
        { href: getLocalizedPath('/songs/test-band-banded', locale), text: 'Banded (Test Band)' },
        { href: getLocalizedPath('/songs/test-solo', locale), text: 'Solo' },
      ]);
      expect(card.more?.href).toBe(browse);
      expect(card.more?.text).toContain(countsText(locale, 17, 78));
    });

    it(`${locale}: without songs the guitarists' heading; nothing cut, no second link to the browse page`, () => {
      const withSongs = tuningPlayersCard(locale, DROP_D, 'Test Tuning', { ...cut, guitaristsCut: false });
      const withoutSongs = tuningPlayersCard(locale, DROP_D, 'Test Tuning', small);
      expect(heading(locale, 'noSongs', 'Test Tuning')).not.toBe(heading(locale, 'songs', 'Test Tuning'));
      expect(withoutSongs.heading).toBe(heading(locale, 'noSongs', 'Test Tuning'));
      expect(withoutSongs.counts.link.text).toBe(countsText(locale, 2, 0));
      expect(withSongs).not.toHaveProperty('more');
      expect(withoutSongs).not.toHaveProperty('more');
      expect(withoutSongs.songs).toEqual([]);
    });

    it(`${locale}: songs counted but none with a page: the guitarists' heading, and the sentence keeps both numbers`, () => {
      const card = tuningPlayersCard(locale, DROP_D, 'Test Tuning', { ...cut, guitaristCount: 3, songCount: 6, guitaristsCut: false, songs: [] });
      expect(card.heading).toBe(heading(locale, 'noSongs', 'Test Tuning'));
      expect(card.counts.link).toEqual({ href: getLocalizedPath('/browse/tuning/drop-d', locale), text: countsText(locale, 3, 6) });
      expect(card.songs).toEqual([]);
      expect(card).not.toHaveProperty('more');
    });

    it(`${locale}: a cut song list alone also gives the second link`, () => {
      expect(tuningPlayersCard(locale, DROP_D, 'Test Tuning', { ...cut, guitaristsCut: false, songsCut: true }).more?.text).toContain(
        countsText(locale, 17, 78),
      );
    });
  }
});
