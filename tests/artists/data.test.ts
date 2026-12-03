import { describe, expect, it } from 'vitest';
import {
  getAllArtists,
  getAllUsedTunings,
  getArtistBySlug,
  getArtistsByTuning,
  getGuitarTuningBySlug,
  guitarTunings,
  groupSongsByTuning,
} from '../../src/lib/data/artists';
import { LEGACY_ORDER } from '../../src/lib/data/artistOrder';
import { tuningKey } from '../../src/lib/data/artistModel';
import { browseStubHtml, browseStubSlugs, PUBLISHED_BROWSE_TUNINGS } from '../../src/pages/browse/tuning/_published';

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

  it('load: 30 artists, the indexed slugs, in the old list order', () => {
    expect(artists.map((artist) => artist.slug)).toEqual(INDEXED_SLUGS);
    expect([...LEGACY_ORDER]).toEqual(INDEXED_SLUGS);
    expect(getArtistBySlug('stone-gossard-mike-mccready')?.name).toBe('Stone Gossard & Mike McCready');
  });

  it('Kurt Cobain and Thurston Moore are sourced, the other 28 legacy', () => {
    const sourced = artists.filter((artist) => artist.status === 'sourced').map((artist) => artist.slug);
    expect(sourced).toEqual(['kurt-cobain', 'thurston-moore']);
  });

  it('every source of a sourced artist is cited, so the numbered list has no entry nothing points to', () => {
    for (const artist of artists.filter((a) => a.status === 'sourced')) {
      const cited = new Set([
        ...artist.tunings.flatMap((t) => t.sources),
        ...artist.songs.flatMap((s) => s.sources),
        ...artist.strings.flatMap((s) => s.sources),
        ...(artist.text ? [artist.text.summary, ...artist.text.setup].flatMap((p) => p.sources) : []),
      ]);
      expect(artist.sources.filter((source) => !cited.has(source.id)).map((s) => s.id), artist.slug).toEqual([]);
    }
  });

  it('a sourced artist lists every tuning its songs are in among its tunings', () => {
    for (const artist of artists.filter((a) => a.status === 'sourced')) {
      const tunings = new Set(artist.tunings.map((t) => tuningKey(t.ref)));
      expect(artist.songs.filter((song) => !tunings.has(tuningKey(song.ref))).map((s) => s.title), artist.slug).toEqual([]);
    }
  });

  it('legacy labels that name a site tuning exactly are that tuning (bead item 3)', () => {
    const exact: Record<string, string> = {
      'Eb Standard': 'halfStepDown',
      'D Standard': 'fullStepDown',
      'Drop Db': 'dropCSharp',
      'C# Standard': 'cSharpStandard',
      'Drop B': 'dropB',
      'Drop Cb': 'dropB',
      'Double Drop D (DADGBD)': 'doubleDropD',
    };
    const seen = new Set<string>();
    for (const artist of artists.filter((a) => a.status === 'legacy')) {
      for (const entry of [...artist.tunings, ...artist.songs]) {
        const id = entry.asWritten !== undefined ? exact[entry.asWritten] : undefined;
        if (id === undefined) continue;
        seen.add(entry.asWritten!);
        expect(entry.ref.kind === 'site' && entry.ref.tuning.id, `${artist.slug}: "${entry.asWritten}"`).toBe(id);
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(exact).sort());
  });

  it('legacy songs are grouped under their old label, sourced songs under their tuning', () => {
    const richards = getArtistBySlug('keith-richards')!;
    expect(groupSongsByTuning(richards).map((group) => group.asWritten)).toEqual([
      'Open G (5-string)', 'E Standard/Open E', 'E Standard', 'Open E', 'Open D (acoustic)', 'Open G',
    ]);
    const cobain = getArtistBySlug('kurt-cobain')!;
    expect(groupSongsByTuning(cobain).map((group) => (group.ref.kind === 'site' ? group.ref.tuning.id : group.ref.label))).toEqual([
      'fullStepDown', 'standard', 'dropD', 'halfStepDown',
    ]);
  });
});

describe('browse pages: exact membership', () => {
  /** /browse/tuning/{slug}/ and the artists it lists, in list order. */
  const MEMBERS: Record<string, string[]> = {
    'half-step-down': [
      'jimi-hendrix', 'eddie-van-halen', 'stevie-ray-vaughan', 'kurt-cobain', 'jerry-cantrell', 'stone-gossard-mike-mccready',
      'billy-corgan', 'james-hetfield', 'kirk-hammett', 'tony-iommi', 'zakk-wylde', 'dave-mustaine', 'kerry-king',
    ],
    standard: [
      'jimi-hendrix', 'eric-clapton', 'jimmy-page', 'david-gilmour', 'keith-richards', 'carlos-santana', 'jeff-beck',
      'brian-may', 'kurt-cobain', 'stone-gossard-mike-mccready', 'billy-corgan', 'dave-grohl', 'tom-morello', 'j-mascis',
      'james-hetfield', 'kirk-hammett', 'tony-iommi', 'randy-rhoads', 'dave-mustaine', 'john-petrucci',
    ],
    dadgad: ['jimmy-page'],
    'open-g': ['jimmy-page', 'stone-gossard-mike-mccready'],
    'drop-d': [
      'jimmy-page', 'david-gilmour', 'brian-may', 'kurt-cobain', 'stone-gossard-mike-mccready', 'billy-corgan', 'dave-grohl',
      'tom-morello', 'chris-cornell', 'kim-thayil', 'james-hetfield', 'kerry-king', 'adam-jones',
    ],
    'open-d': ['keith-richards'],
    'open-e': ['keith-richards'],
    'full-step-down': ['kurt-cobain', 'james-hetfield', 'kirk-hammett', 'zakk-wylde', 'dave-mustaine'],
    'drop-c-sharp': ['jerry-cantrell', 'tom-morello', 'zakk-wylde'],
    'drop-b': ['jerry-cantrell', 'dimebag-darrell', 'adam-jones'],
    'c-sharp-standard': ['billy-corgan', 'tony-iommi', 'dimebag-darrell', 'kerry-king'],
  };

  it('a browse page exists for each site tuning an artist lists, and only those', () => {
    expect(getAllUsedTunings().map((tuning) => tuning.slug).sort()).toEqual(Object.keys(MEMBERS).sort());
  });

  it.each(Object.entries(MEMBERS))('/browse/tuning/%s/ lists exactly its artists', (slug, members) => {
    const tuning = getGuitarTuningBySlug(slug)!;
    expect(getArtistsByTuning(tuning).map((artist) => artist.slug)).toEqual(members);
  });

  it('membership is the artist-level tunings: an artist is on a page if and only if one of its tunings is that site tuning', () => {
    for (const tuning of guitarTunings) {
      const expected = getAllArtists()
        .filter((artist) => artist.tunings.some((t) => t.ref.kind === 'site' && t.ref.tuning.id === tuning.id))
        .map((artist) => artist.slug);
      expect(getArtistsByTuning(tuning).map((artist) => artist.slug), tuning.slug).toEqual(expected);
    }
  });

  it('Drop D lost the Drop Db artists, and Drop C (C# standard, Drop B, B standard before) has none', () => {
    expect(MEMBERS['drop-d']).not.toContain('jerry-cantrell');
    expect(MEMBERS['drop-d']).not.toContain('zakk-wylde');
    expect(getArtistsByTuning(getGuitarTuningBySlug('drop-c')!)).toEqual([]);
  });
});

describe('browse pages: published pages never become 404s', () => {
  it('every browse page built today is in the published list (add new ones there)', () => {
    const published: readonly string[] = PUBLISHED_BROWSE_TUNINGS;
    expect(getAllUsedTunings().map((tuning) => tuning.slug).filter((slug) => !published.includes(slug))).toEqual([]);
  });

  it('every published slug is a guitar tuning of the site', () => {
    expect(PUBLISHED_BROWSE_TUNINGS.filter((slug) => !getGuitarTuningBySlug(slug))).toEqual([]);
  });

  it('a published page no artist uses any more builds as a redirect stub: today only drop-c', () => {
    expect(browseStubSlugs(getAllUsedTunings().map((tuning) => tuning.slug))).toEqual(['drop-c']);
  });

  it('the stub is the HTML of an Astro redirect: meta refresh, noindex, canonical to the target', () => {
    expect(browseStubHtml('/de/browse/tuning/drop-c/', '/de/artists/', new URL('https://tuningfork.co'))).toBe(
      '<!doctype html><title>Redirecting to: /de/artists/</title><meta http-equiv="refresh" content="0;url=/de/artists/">' +
        '<meta name="robots" content="noindex"><link rel="canonical" href="https://tuningfork.co/de/artists/">' +
        '<body>\t<a href="/de/artists/">Redirecting from <code>/de/browse/tuning/drop-c/</code> to <code>/de/artists/</code></a></body>',
    );
  });
});
