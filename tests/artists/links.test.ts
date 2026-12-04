/**
 * The strings of the sentence on `/artists/` that links the song index and
 * the band index (`artists.songPages`, `songsLink`, `bandsLink`). The build
 * checks the placeholders only while the catalogue has songs, since the
 * sentence is left out without them; these tests check them in every
 * language, and that each link text is the name the linked page gives itself
 * in its `<h1>`.
 */
import { describe, expect, it } from 'vitest';
import en from '../../src/i18n/locales/en.json';
import es from '../../src/i18n/locales/es.json';
import de from '../../src/i18n/locales/de.json';
import fr from '../../src/i18n/locales/fr.json';
import enSongs from '../../src/i18n/locales/en/songs.json';
import esSongs from '../../src/i18n/locales/es/songs.json';
import deSongs from '../../src/i18n/locales/de/songs.json';
import frSongs from '../../src/i18n/locales/fr/songs.json';

/** A strings file read by key: the main files and `songs.json` have different shapes. */
type Strings = Record<string, any>;

const files: Record<string, { main: Strings; songs: Strings }> = {
  en: { main: en, songs: enSongs },
  es: { main: es, songs: esSongs },
  de: { main: de, songs: deSongs },
  fr: { main: fr, songs: frSongs },
};

/** Two texts that are equal but for the case of the first letter ("guitar tunings by song", "Guitar tunings by song"). */
const sameName = (a: string, b: string, locale: string) =>
  a.charAt(0).toLocaleLowerCase(locale) + a.slice(1) === b.charAt(0).toLocaleLowerCase(locale) + b.slice(1);

describe('the link sentence of /artists/', () => {
  it('the four main files have the same artists keys', () => {
    const keys = (strings: Strings) => Object.keys(strings.artists).sort();
    for (const [locale, { main }] of Object.entries(files)) expect(keys(main), locale).toEqual(keys(en));
  });

  for (const [locale, { main, songs }] of Object.entries(files)) {
    it(`${locale}: has {songs} and {bands} once each and no other placeholder`, () => {
      const template = main.artists.songPages as string;
      expect(typeof template, locale).toBe('string');
      expect([...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort(), template).toEqual(['bands', 'songs']);
    });

    it(`${locale}: names each page as its <h1> does`, () => {
      const songsLink = main.artists.songsLink as string;
      const bandsLink = main.artists.bandsLink as string;
      const songsHeading = songs.index.heading as string;
      const bandsHeading = songs.bands.heading as string;
      expect(sameName(songsLink, songsHeading, locale), `${songsLink} / ${songsHeading}`).toBe(true);
      expect(sameName(bandsLink, bandsHeading, locale), `${bandsLink} / ${bandsHeading}`).toBe(true);
    });
  }
});
