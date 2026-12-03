import { describe, expect, it } from 'vitest';
import {
  centsFromStandard,
  featuredFrequencies,
  frequencyNeighbours,
  getDefaultFrequency,
  pitchParams,
  referenceFrequencies,
} from '../../src/lib/data/frequencies';
import { centsBetween } from '../../src/lib/tuner/notes';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';

const localeFiles = { en, es, de, fr } as Record<string, any>;

/** How each language says "below 440" and "above 440" in the sentence that carries `{cents}`. */
const direction: Record<string, { below: string; above: string }> = {
  en: { below: 'below 440', above: 'above 440' },
  es: { below: 'por debajo de 440', above: 'por encima de 440' },
  de: { below: 'unter 440', above: 'über 440' },
  fr: { below: 'plus bas que le 440', above: 'plus haut que le 440' },
};

describe('reference pitches', () => {
  it('are whole numbers of hertz, lowest first, each with its own id and slug', () => {
    const hz = referenceFrequencies.map((f) => f.frequency);
    expect(hz).toEqual([...hz].sort((a, b) => a - b));
    expect(new Set(hz).size).toBe(hz.length);
    for (const f of referenceFrequencies) {
      expect(Number.isInteger(f.frequency)).toBe(true);
      expect(f.slug).toBe(String(f.frequency));
      expect(f.id).toBe(`a${f.slug}`);
    }
  });

  it('feature the five pitches the compact controls offered before, A440 first', () => {
    expect(featuredFrequencies.map((f) => f.frequency)).toEqual([440, 432, 415, 442, 444]);
    expect(featuredFrequencies[0]).toBe(getDefaultFrequency());
    expect(getDefaultFrequency().frequency).toBe(440);
  });

  it('keep redirect stubs only for the pitches that had a page under /tuning-fork/', () => {
    const legacy = referenceFrequencies.filter((f) => f.legacyRedirect).map((f) => f.frequency);
    expect(legacy).toEqual([415, 432, 440, 442, 444]);
  });

  it('each list at least one source, a web link with its language', () => {
    for (const f of referenceFrequencies) {
      expect(f.sources.length, f.id).toBeGreaterThan(0);
      for (const source of f.sources) {
        // One source, Franz Nistl's list of orchestra pitches, is served over http only.
        expect(source.url, f.id).toMatch(source.url.startsWith('http://www.nistl.com/') ? /^http:\/\// : /^https:\/\//);
        expect(source.title.length, f.id).toBeGreaterThan(0);
        expect(source.publisher.length, f.id).toBeGreaterThan(0);
        expect(source.lang, f.id).toMatch(/^[a-z]{2}$/);
      }
    }
  });

  it('measure cents from A440 with centsBetween, rounded', () => {
    for (const f of referenceFrequencies) {
      expect(centsFromStandard(f)).toBe(Math.round(centsBetween(f.frequency, 440)));
      expect(pitchParams(f)).toEqual({ frequency: f.frequency, cents: Math.abs(centsFromStandard(f)) });
    }
    // The texts call 392 Hz a whole tone below and 466 Hz almost a semitone above.
    const at = (hz: number) => centsBetween(hz, 440);
    expect(Math.abs(at(392) + 200)).toBeLessThan(1);
    expect(at(466)).toBeGreaterThan(95);
    expect(at(466)).toBeLessThan(100);
  });

  it('link each pitch to the next lower and the next higher one', () => {
    const [first, second] = referenceFrequencies;
    const last = referenceFrequencies[referenceFrequencies.length - 1];
    expect(frequencyNeighbours(first)).toEqual([second]);
    expect(frequencyNeighbours(last)).toEqual([referenceFrequencies[referenceFrequencies.length - 2]]);
    const a440 = getDefaultFrequency();
    expect(frequencyNeighbours(a440).map((f) => f.frequency)).toEqual([439, 441]);
  });
});

describe.each(Object.keys(localeFiles))('tuning-fork strings in %s', (locale) => {
  const fork = localeFiles[locale].tools.forkPages;
  const labels = localeFiles[locale].seo.pitchLabels;

  it('name, describe and label every pitch', () => {
    for (const f of referenceFrequencies) {
      for (const group of [fork.pitchNames, fork.pitchInfo, fork.pitchHistory, labels]) {
        expect(typeof group[f.id], `${f.id}`).toBe('string');
      }
    }
    for (const key of ['hubListHeading', 'centsBelow', 'centsAbove', 'sourcesHeading', 'sourceLanguage', 'allPitches']) {
      expect(typeof fork[key], key).toBe('string');
    }
  });

  it('take the distance in cents from {cents}, never typed, on the right side of 440', () => {
    for (const f of referenceFrequencies) {
      const texts = [fork.pitchInfo[f.id], fork.pitchHistory[f.id]];
      for (const text of texts) expect(text, f.id).not.toMatch(/\d\s*(cents?|Cent)\b/);
      if (f.frequency === 440) continue;
      const withCents = texts.filter((text: string) => text.includes('{cents}'));
      expect(withCents.length, `${f.id} gives its distance from 440`).toBeGreaterThan(0);
      const side = f.frequency < 440 ? direction[locale].below : direction[locale].above;
      const info = fork.pitchInfo[f.id] as string;
      if (info.includes('{cents}')) expect(info, f.id).toContain(side);
    }
    expect(fork.centsBelow).toContain('{cents}');
    expect(fork.centsAbove).toContain('{cents}');
  });
});
