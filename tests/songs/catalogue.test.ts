import { describe, expect, it } from 'vitest';
import { buildCatalogue, CatalogueError } from '../../src/lib/songs/catalogue';
import { artistSlugOverrides } from '../../src/lib/data/artistSlugs';
import {
  artistsOf,
  BAND_FILE,
  CATALOGUE_CASES,
  catalogueOf,
  FIRST,
  fixture,
  MOTORHEAD,
  motorheadBand,
  problemsOf,
  withWrittenSlugs,
} from './fixtures';

describe('catalogue: one broken fixture per problem', () => {
  it.each(CATALOGUE_CASES.map((rule) => [rule.rule, rule] as const))('%s', (_name, rule) => {
    expect(problemsOf(rule.change, rule.slugs)).toEqual(rule.messages);
  });

  it('the error names every problem, each with its file', () => {
    const files = fixture();
    files.bands[BAND_FILE] = { name: 'Test Band', members: [] };
    files.first.songs[4].title = '?!';
    const error = (() => {
      try {
        buildCatalogue(artistsOf(files), files.bands);
      } catch (caught) {
        return caught as CatalogueError;
      }
    })();
    expect(error).toBeInstanceOf(CatalogueError);
    expect(error!.message.split('\n')).toEqual([
      'band and song data: 2 problems:',
      `${BAND_FILE}: members: unknown field (allowed: name)`,
      `${FIRST}: songs[4].slug: missing: the title "?!" has no letter or digit to make a slug of; write "slug", the title's part of the song's address, in lower-case ASCII letters and digits joined by hyphens`,
    ]);
  });
});

describe('the song entries as loaded', () => {
  it('an entry keeps its band and slug; an unassigned entry has neither', () => {
    const files = fixture();
    files.second.songs[0].slug = 'song-3';
    const [first, second] = artistsOf(files);
    expect(first.songs[0].band).toBe('Test Band');
    expect('slug' in first.songs[0]).toBe(false);
    expect(second.songs[0]).toMatchObject({ title: 'Song Three', band: 'Test Band', slug: 'song-3' });
    expect('band' in first.songs[3]).toBe(false);
    expect('slug' in first.songs[3]).toBe(false);
  });
});

describe('songs and parts', () => {
  it("two artists' entries of one band and title are one song, parts in the order of the artists, then of the file", () => {
    const { catalogue, first, second } = catalogueOf();
    const song = catalogue.songBySlug('test-band-song-one')!;
    expect(song).toMatchObject({ slug: 'test-band-song-one', title: 'Song One', band: 'Test Band', bandSlug: 'test-band' });
    expect(song.parts.map((part) => [part.artist.slug, part.artist.songs.indexOf(part.song)])).toEqual([
      ['first-player', 0],
      ['first-player', 2],
      ['second-player', 1],
    ]);
    expect(song.parts.map((part) => part.song)).toEqual([first.songs[0], first.songs[2], second.songs[1]]);
  });

  it('the order of the artists given decides the order of the parts', () => {
    const { catalogue } = catalogueOf(undefined, (artists) => [...artists].reverse());
    const song = catalogue.songBySlug('test-band-song-one')!;
    expect(song.parts.map((part) => [part.artist.slug, part.artist.songs.indexOf(part.song)])).toEqual([
      ['second-player', 1],
      ['first-player', 0],
      ['first-player', 2],
    ]);
    expect(catalogue.bandBySlug('test-band')!.artists.map((artist) => artist.slug)).toEqual(['second-player', 'first-player']);
  });

  it("two entries of one artist with one band and title (a studio and a live recording) are two parts of one song", () => {
    const { catalogue, first } = catalogueOf();
    const song = catalogue.songOfEntry(first.songs[2])!;
    expect(song.slug).toBe('test-band-song-one');
    expect(catalogue.songOfEntry(first.songs[0])).toBe(song);
    expect(song.parts.filter((part) => part.artist === first).map((part) => part.song)).toEqual([first.songs[0], first.songs[2]]);
  });

  it('an entry whose band has no band file is on no band and no song', () => {
    const { catalogue, first } = catalogueOf();
    expect(catalogue.songs.map((song) => song.title)).not.toContain('Other Song');
    expect(catalogue.songOfEntry(first.songs[4])).toBeUndefined();
    expect(catalogue.bandByName('Other Band')).toBeUndefined();
    expect(catalogue.bandBySlug('other-band')).toBeUndefined();
    expect(catalogue.songBySlug('other-band-other-song')).toBeUndefined();
  });

  it('an unassigned entry is on no song', () => {
    const { catalogue, first } = catalogueOf();
    expect(catalogue.songs.map((song) => song.title)).not.toContain('Solo Song');
    expect(catalogue.songOfEntry(first.songs[3])).toBeUndefined();
  });

  it('without a band file nothing is published', () => {
    const { catalogue, first } = catalogueOf((files) => (files.bands = {}));
    expect(catalogue.bands).toEqual([]);
    expect(catalogue.songs).toEqual([]);
    expect(catalogue.songOfEntry(first.songs[0])).toBeUndefined();
  });

  it("a title that cannot make its own slug is published under the entry's slug", () => {
    const { catalogue, second } = catalogueOf((files) => {
      files.second.songs[0].title = 'Söng Three';
      files.second.songs[0].slug = 'song-three';
    });
    const song = catalogue.songBySlug('test-band-song-three')!;
    expect(song.title).toBe('Söng Three');
    expect(catalogue.songOfEntry(second.songs[0])).toBe(song);
  });

  it('every entry of a song may give the same slug, which replaces the one the title makes', () => {
    const { catalogue } = catalogueOf((files) => {
      files.first.songs[0].slug = 'one';
      files.first.songs[2].slug = 'one';
      files.second.songs[1].slug = 'one';
    });
    expect(catalogue.songBySlug('test-band-one')?.title).toBe('Song One');
    expect(catalogue.songBySlug('test-band-song-one')).toBeUndefined();
  });
});

describe('bands', () => {
  it('a band: slug, name, file, songs by title, the artists with a part in the order given', () => {
    const { catalogue } = catalogueOf();
    const band = catalogue.bandBySlug('test-band')!;
    expect(band).toMatchObject({ slug: 'test-band', name: 'Test Band', file: BAND_FILE });
    expect(band.songs.map((song) => song.slug)).toEqual(['test-band-song-one', 'test-band-song-three', 'test-band-song-two']);
    expect(band.artists.map((artist) => artist.slug)).toEqual(['first-player', 'second-player']);
    expect(catalogue.bandByName('Test Band')).toBe(band);
  });

  it("an artist without a part in a band's songs is not among its artists", () => {
    const { catalogue } = catalogueOf((files) => {
      files.second.songs.forEach((song: any) => delete song.band);
    });
    expect(catalogue.bandBySlug('test-band')!.artists.map((artist) => artist.slug)).toEqual(['first-player']);
  });

  it('a band name outside plain ASCII is published at the slug written for it in artistSlugOverrides', () => {
    const file = 'src/data/bands/motorhead.json';
    const { catalogue, first } = withWrittenSlugs({ [MOTORHEAD]: 'motorhead' }, () => catalogueOf(motorheadBand(file)));
    const band = catalogue.bandBySlug('motorhead')!;
    expect(band).toMatchObject({ slug: 'motorhead', name: 'Motörhead', file });
    expect(band.songs.map((song) => [song.slug, song.bandSlug])).toEqual([['motorhead-other-song', 'motorhead']]);
    expect(catalogue.songOfEntry(first.songs[4])).toBe(band.songs[0]);
    expect(catalogue.bandByName('Motörhead')).toBe(band);
    expect(catalogue.bandBySlug('mot-rhead')).toBeUndefined();
    expect(Object.hasOwn(artistSlugOverrides, MOTORHEAD)).toBe(false);
  });

  it('without the written slug, the band file at the slug it would be written for is a problem too', () => {
    expect(problemsOf(motorheadBand('src/data/bands/motorhead.json'))).toEqual([
      `src/data/bands/motorhead.json: name: the band name "Motörhead" has a character that is not plain ASCII ("ö"), and the slug rule keeps only ASCII letters and digits; write the band's slug, in lower-case ASCII letters and digits joined by hyphens, in artistSlugOverrides in src/lib/data/artistSlugs.ts ("Motörhead": "<slug>"), and name this file <slug>.json`,
    ]);
  });

  it('with the written slug, a band file named otherwise is a problem', () => {
    expect(problemsOf(motorheadBand('src/data/bands/mot-rhead.json'), { [MOTORHEAD]: 'motorhead' })).toEqual([
      'src/data/bands/mot-rhead.json: name: the file name must be the slug of "Motörhead": motorhead.json, not mot-rhead.json',
    ]);
  });

  it('every band by name, every song band by band, each band by title', () => {
    const { catalogue } = catalogueOf((files) => (files.bands['src/data/bands/other-band.json'] = { name: 'Other Band' }));
    expect(catalogue.bands.map((band) => band.name)).toEqual(['Other Band', 'Test Band']);
    expect(catalogue.songs.map((song) => song.slug)).toEqual([
      'other-band-other-song',
      'test-band-song-one',
      'test-band-song-three',
      'test-band-song-two',
    ]);
    expect(catalogue.songs.every((song) => catalogue.songBySlug(song.slug) === song)).toBe(true);
    expect(catalogue.bandBySlug('other-band')!.file).toBe('src/data/bands/other-band.json');
  });
});
