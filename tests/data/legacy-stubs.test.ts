import { describe, expect, it } from 'vitest';
import { instruments } from '../../src/lib/data/instruments';
import { guitarChords, ukuleleChords } from '../../src/lib/data/chords';
import { LEGACY_INSTRUMENTS } from '../../src/pages/tuner/_legacyInstruments';
import { LEGACY_CHORDS } from '../../src/pages/chords/_legacyChords';

/**
 * The old site's instrument and chord addresses, `/tuner/{instrument}/` and
 * `/chords/{instrument}/{chord}/`: the redirect stubs build exactly these, in
 * English and in es, de and fr. An instrument or a chord added to the data
 * after them gets no stub, so these lists never grow. The tuning addresses are
 * checked in `tuning-pages.test.ts`.
 */
const OLD_INSTRUMENTS = ['guitar', 'bass', 'bass-5-string', 'ukulele', 'banjo', 'violin', 'mandolin'];

const OLD_CHORDS = [
  'guitar/c-major',
  'guitar/c-minor',
  'guitar/c-7',
  'guitar/c-maj7',
  'guitar/d-major',
  'guitar/d-minor',
  'guitar/d-7',
  'guitar/e-major',
  'guitar/e-minor',
  'guitar/e-7',
  'guitar/f-major',
  'guitar/f-minor',
  'guitar/g-major',
  'guitar/g-minor',
  'guitar/g-7',
  'guitar/a-major',
  'guitar/a-minor',
  'guitar/a-7',
  'guitar/a-min7',
  'guitar/b-major',
  'guitar/b-minor',
  'guitar/b-7',
  'ukulele/c-major',
  'ukulele/c-minor',
  'ukulele/d-major',
  'ukulele/e-minor',
  'ukulele/f-major',
  'ukulele/g-major',
  'ukulele/a-major',
  'ukulele/a-minor',
];

const chordsOf: Record<string, { slug: string }[]> = { guitar: guitarChords, ukulele: ukuleleChords };

describe('legacy instrument redirect stubs', () => {
  it('cover exactly the old site’s instrument addresses', () => {
    expect([...LEGACY_INSTRUMENTS].sort()).toEqual([...OLD_INSTRUMENTS].sort());
    expect(new Set(LEGACY_INSTRUMENTS).size).toBe(LEGACY_INSTRUMENTS.length);
  });

  it('redirect only to instruments that exist', () => {
    for (const slug of LEGACY_INSTRUMENTS) {
      expect(instruments.some((instrument) => instrument.slug === slug), slug).toBe(true);
    }
  });
});

const legacyChords = LEGACY_CHORDS.map(({ instrument, chord }) => `${instrument}/${chord}`);

describe('legacy chord redirect stubs', () => {
  it('cover exactly the old site’s chord addresses', () => {
    expect([...legacyChords].sort()).toEqual([...OLD_CHORDS].sort());
    expect(new Set(legacyChords).size).toBe(legacyChords.length);
  });

  it('redirect only to chords that exist', () => {
    for (const { instrument, chord } of LEGACY_CHORDS) {
      const found = chordsOf[instrument]?.some((c) => c.slug === chord);
      expect(found, `${instrument}/${chord}`).toBe(true);
    }
  });
});
