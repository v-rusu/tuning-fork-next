/**
 * The artist files as the site loads them, and the browse pages. These tests
 * check rules, not today's contents: turning a legacy artist into a sourced
 * one, or adding an artist file, needs no edit here. The behaviour of the
 * loader and of the grouping is tested on the fixtures (`./fixtures.ts`).
 */
import { describe, expect, it } from 'vitest';
import {
  getAllArtists,
  getAllUsedTunings,
  getArtistBySlug,
  getArtistsByTuning,
  getUnusedGuitarTunings,
  groupSongsByTuning,
  guitarTunings,
  tuningsWithSongs,
} from '../../src/lib/data/artists';
import { LEGACY_ORDER } from '../../src/lib/data/artistOrder';
import { loadArtistFiles } from '../../src/lib/data/artistValidation';
import { browseStubHtml } from '../../src/pages/browse/tuning/_stub';
import { context, FILE, validLegacy, validSourced } from './fixtures';

/** The 30 artist URLs indexed before the model: they must not change. */
const INDEXED_SLUGS = [
  'jimi-hendrix', 'eric-clapton', 'jimmy-page', 'david-gilmour', 'eddie-van-halen', 'stevie-ray-vaughan',
  'keith-richards', 'carlos-santana', 'jeff-beck', 'brian-may', 'kurt-cobain', 'jerry-cantrell',
  'stone-gossard-mike-mccready', 'billy-corgan', 'dave-grohl', 'tom-morello', 'chris-cornell', 'j-mascis',
  'kim-thayil', 'thurston-moore', 'james-hetfield', 'kirk-hammett', 'tony-iommi', 'dimebag-darrell',
  'randy-rhoads', 'zakk-wylde', 'dave-mustaine', 'kerry-king', 'adam-jones', 'john-petrucci',
];

describe('the artist files', () => {
  const artists = getAllArtists();

  it('the 30 indexed slugs exist and lead the list, in the old order', () => {
    expect(artists.slice(0, INDEXED_SLUGS.length).map((artist) => artist.slug)).toEqual(INDEXED_SLUGS);
    expect([...LEGACY_ORDER]).toEqual(INDEXED_SLUGS);
    expect(getArtistBySlug('stone-gossard-mike-mccready')?.name).toBe('Stone Gossard & Mike McCready');
  });

  it('artists after the 30 old ones are in order of name', () => {
    const rest = artists.slice(INDEXED_SLUGS.length).map((artist) => artist.name);
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b, 'en')));
  });

  it('Kurt Cobain and Thurston Moore are sourced', () => {
    expect(getArtistBySlug('kurt-cobain')?.status).toBe('sourced');
    expect(getArtistBySlug('thurston-moore')?.status).toBe('sourced');
  });

  it('every song of a sourced artist is shown under one of its tunings', () => {
    for (const artist of artists.filter((a) => a.status === 'sourced')) {
      const shown = tuningsWithSongs(artist).flatMap((entry) => entry.songs);
      expect(shown.length, artist.slug).toBe(artist.songs.length);
    }
  });
});

describe('songs under their tunings (fixtures)', () => {
  it('a legacy page groups songs under their old label, in the order of their first song', () => {
    const file = validLegacy();
    file.songs.push({ title: 'Song three', tuning: 'halfStepDown', note: { en: 'Ozzy' }, asWritten: 'Eb Standard (Ozzy)' });
    const [artist] = loadArtistFiles({ [FILE]: file }, context);
    expect(groupSongsByTuning(artist).map((group) => [group.asWritten, group.songs.map((song) => song.title)])).toEqual([
      ['Eb Standard (Ozzy)', ['Song one', 'Song three']],
      ['Open Dm (DADFAD)', ['Song two']],
    ]);
  });

  it('a sourced page shows each tuning in the order of the file with its songs; a tuning without songs has none', () => {
    const file = validSourced();
    file.tunings.push({ tuning: 'standard', sources: ['mag'] });
    file.songs.unshift({ title: 'Song zero', tuning: { label: 'CGDGCD', notes: ['C2', 'G2', 'D3', 'G3', 'C4', 'D4'] }, sources: ['heft'] });
    const [artist] = loadArtistFiles({ [FILE]: file }, context);
    const entries = tuningsWithSongs(artist).map((entry) => [
      entry.tuning.ref.kind === 'site' ? entry.tuning.ref.tuning.id : entry.tuning.ref.label,
      entry.songs.map((song) => song.title),
    ]);
    expect(entries).toEqual([
      ['dropD', ['Song one']],
      ['CGDGCD', ['Song zero', 'Song two']],
      ['standard', []],
    ]);
  });

  it('a song is shown once, under the first entry of its tuning', () => {
    const file = validSourced();
    file.tunings.push({ tuning: 'dropD', note: { en: 'Studio', es: 'Estudio', de: 'Studio', fr: 'Studio' }, sources: ['mag'] });
    const [artist] = loadArtistFiles({ [FILE]: file }, context);
    expect(tuningsWithSongs(artist).map((entry) => entry.songs.map((song) => song.title))).toEqual([['Song one'], ['Song two'], []]);
  });

  it('a legacy artist is grouped by label only, a sourced one by tuning only', () => {
    const [sourced] = loadArtistFiles({ [FILE]: validSourced() }, context);
    expect(() => groupSongsByTuning(sourced)).toThrow(/legacy/);
  });
});

describe('browse pages', () => {
  it('membership is the artist-level tunings: an artist is on a page if and only if one of its tunings is that site tuning', () => {
    for (const tuning of guitarTunings) {
      const expected = getAllArtists()
        .filter((artist) => artist.tunings.some((t) => t.ref.kind === 'site' && t.ref.tuning.id === tuning.id))
        .map((artist) => artist.slug);
      expect(getArtistsByTuning(tuning).map((artist) => artist.slug), tuning.slug).toEqual(expected);
    }
  });

  it('every guitar tuning has a browse address: a page when some artist lists it, else a redirect stub', () => {
    const pages = getAllUsedTunings().map((tuning) => tuning.id);
    const stubs = getUnusedGuitarTunings().map((tuning) => tuning.id);
    expect(pages.filter((id) => stubs.includes(id))).toEqual([]);
    expect([...pages, ...stubs].sort()).toEqual(guitarTunings.map((tuning) => tuning.id).sort());
    for (const tuning of guitarTunings) {
      expect(stubs.includes(tuning.id), tuning.slug).toBe(getArtistsByTuning(tuning).length === 0);
    }
  });

  it('the stub is the HTML of an Astro redirect: meta refresh, noindex, canonical to the target', () => {
    expect(browseStubHtml('/de/browse/tuning/drop-c/', '/de/artists/', new URL('https://tuningfork.co'))).toBe(
      '<!doctype html><title>Redirecting to: /de/artists/</title><meta http-equiv="refresh" content="0;url=/de/artists/">' +
        '<meta name="robots" content="noindex"><link rel="canonical" href="https://tuningfork.co/de/artists/">' +
        '<body>\t<a href="/de/artists/">Redirecting from <code>/de/browse/tuning/drop-c/</code> to <code>/de/artists/</code></a></body>',
    );
  });
});
