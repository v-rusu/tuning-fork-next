import { centsBetween } from '../tuner/notes';

/**
 * A page the pitch pages cite. `title` and `publisher` are written as the
 * source writes them and are not translated; `lang` is the language of the
 * page, so a page in another language can say so.
 */
export interface PitchSource {
  title: string;
  publisher: string;
  url: string;
  lang: string;
}

export interface ReferenceFrequency {
  id: string;
  /** English short name; the pages show `tools.forkPages.pitchNames.{id}`. */
  name: string;
  slug: string;
  frequency: number;
  /**
   * Set on the pitches the compact controls offer (the hub's select and quick
   * links, the home page's fork and pitch cards, the hub's meta description):
   * their order there, 1 first. Pitches without it appear only in the full
   * list on the hub and as neighbours on the pitch pages.
   */
  featured?: number;
  /** Had a page at `/tuning-fork/{slug}/` before `/tools/` existed; the redirect stubs keep those URLs. */
  legacyRedirect?: boolean;
  /** What the pitch page's text rests on (`tools.forkPages.pitchInfo` and `.pitchHistory`). */
  sources: PitchSource[];
}

const wikipedia = (lang: string, article: string): PitchSource => ({
  title: article.replace(/_/g, ' '),
  publisher: 'Wikipedia',
  url: `https://${lang}.wikipedia.org/wiki/${article}`,
  lang,
});

const CONCERT_PITCH = wikipedia('en', 'Concert_pitch');
const A440_STANDARD = wikipedia('en', 'A440_(pitch_standard)');
const SCIENTIFIC_PITCH = wikipedia('en', 'Scientific_pitch');
const ISO_16: PitchSource = {
  title: 'ISO 16:1975 Acoustics — Standard tuning frequency (Standard musical pitch)',
  publisher: 'ISO',
  url: 'https://www.iso.org/standard/3601.html',
  lang: 'en',
};
const MONTAGU: PitchSource = {
  title: 'Why Differing Pitch Standards?',
  publisher: 'Jeremy Montagu (PDF)',
  url: 'https://www.jeremymontagu.co.uk/WhyDifferingPitchStandards.pdf',
  lang: 'en',
};
/** A piano maker's list of the pitches European orchestras tune to, on two pages (served over http only). */
const NISTL_AT_DK: PitchSource = {
  title: 'Europa AT - DK',
  publisher: 'Franz Nistl, Klaviermachermeister',
  url: 'http://www.nistl.com/europa%20at%20-%20dk.htm',
  lang: 'de',
};
const NISTL_ES_SK: PitchSource = {
  title: 'Europa ES - SK',
  publisher: 'Franz Nistl, Klaviermachermeister',
  url: 'http://www.nistl.com/europa%20es%20-%20sk.htm',
  lang: 'de',
};
const DIE_ZEIT: PitchSource = {
  title: 'Der Zauber des perfekten Klangs',
  publisher: 'Emanuel Eckardt, Die Zeit',
  url: 'https://www.zeit.de/2003/01/Philharmoniker/komplettansicht',
  lang: 'de',
};
const AUSTRIA_FORUM: PitchSource = {
  title: 'Wiener Philharmoniker (english)',
  publisher: 'AEIOU Österreich-Lexikon, Austria-Forum',
  url: 'https://austria-forum.org/af/AEIOU/Wiener_Philharmoniker/Wiener_Philharmoniker_english',
  lang: 'en',
};
const CAVANAGH: PitchSource = {
  title: 'A brief history of the establishment of international standard pitch a=440 hertz',
  publisher: 'Lynn Cavanagh (PDF)',
  url: 'https://www.wam.hr/sadrzaj/us/Cavanagh_440Hz.pdf',
  lang: 'en',
};
const LOCKHART: PitchSource = {
  title: 'Tuning Sounds in Italy, 1750–1885',
  publisher: 'Ellen Lockhart, Nineteenth-Century Music Review',
  url: 'https://www.cambridge.org/core/journals/nineteenth-century-music-review/article/tuning-sounds-in-italy-17501885/916BC4B2B1E69D460158640DFAA95957',
  lang: 'en',
};
const AP_432: PitchSource = {
  title: 'Why your co-worker might be listening to music tuned to 432 hertz',
  publisher: 'Associated Press',
  url: 'https://www.news4jax.com/business/2026/05/28/why-your-co-worker-might-be-listening-to-music-tuned-to-432-hertz/',
  lang: 'en',
};
const CMBV_RECORDERS: PitchSource = {
  title: 'Recorders',
  publisher: 'Centre de musique baroque de Versailles',
  url: 'https://cmbv.fr/en/node/19446',
  lang: 'en',
};
const DOLMETSCH: PitchSource = {
  title: 'Pitch, Temperament & Timbre',
  publisher: 'Dolmetsch Online',
  url: 'https://www.dolmetsch.com/musictheory27.htm',
  lang: 'en',
};
const HANDEL_HAYDN: PitchSource = {
  title: 'All That’s Old is New Again (Part 1 of 3)',
  publisher: 'Handel and Haydn Society',
  url: 'https://handelandhaydn.org/thats-old-new/',
  lang: 'en',
};
const MOZARTISTS: PitchSource = {
  title: 'About The Orchestra',
  publisher: 'The Mozartists',
  url: 'https://mozartists.com/our-orchestra/',
  lang: 'en',
};
const THOMANN_TUNERS: PitchSource = {
  title: 'Basics & Specialised Features',
  publisher: 'Thomann',
  url: 'https://www.thomann.co.uk/onlineexpert_page_tuners_basics_specialised_features.html',
  lang: 'en',
};

/** Every reference pitch, lowest first. Each has a page at `/tools/tuning-fork/{slug}/`. */
export const referenceFrequencies: ReferenceFrequency[] = [
  { id: 'a392', name: 'A392', slug: '392', frequency: 392, sources: [CMBV_RECORDERS, DOLMETSCH] },
  {
    id: 'a415',
    name: 'A415',
    slug: '415',
    frequency: 415,
    featured: 3,
    legacyRedirect: true,
    sources: [CONCERT_PITCH, MONTAGU],
  },
  { id: 'a430', name: 'A430', slug: '430', frequency: 430, sources: [HANDEL_HAYDN, MOZARTISTS] },
  {
    id: 'a432',
    name: 'A432',
    slug: '432',
    frequency: 432,
    featured: 2,
    legacyRedirect: true,
    sources: [LOCKHART, SCIENTIFIC_PITCH, CONCERT_PITCH, AP_432],
  },
  { id: 'a435', name: 'A435', slug: '435', frequency: 435, sources: [CONCERT_PITCH, CAVANAGH, LOCKHART, MONTAGU] },
  { id: 'a439', name: 'A439', slug: '439', frequency: 439, sources: [CAVANAGH, CONCERT_PITCH, MONTAGU] },
  {
    id: 'a440',
    name: 'A440',
    slug: '440',
    frequency: 440,
    featured: 1,
    legacyRedirect: true,
    sources: [ISO_16, CAVANAGH, A440_STANDARD, THOMANN_TUNERS],
  },
  { id: 'a441', name: 'A441', slug: '441', frequency: 441, sources: [NISTL_ES_SK, CONCERT_PITCH, THOMANN_TUNERS] },
  {
    id: 'a442',
    name: 'A442',
    slug: '442',
    frequency: 442,
    featured: 4,
    legacyRedirect: true,
    sources: [NISTL_AT_DK, NISTL_ES_SK, A440_STANDARD],
  },
  { id: 'a443', name: 'A443', slug: '443', frequency: 443, sources: [NISTL_AT_DK, AUSTRIA_FORUM, DIE_ZEIT] },
  {
    id: 'a444',
    name: 'A444',
    slug: '444',
    frequency: 444,
    featured: 5,
    legacyRedirect: true,
    sources: [A440_STANDARD, NISTL_AT_DK, CAVANAGH],
  },
  { id: 'a452', name: 'A452', slug: '452', frequency: 452, sources: [CONCERT_PITCH, DOLMETSCH] },
  { id: 'a466', name: 'A466', slug: '466', frequency: 466, sources: [A440_STANDARD, CONCERT_PITCH, DOLMETSCH] },
];

/** The pitches the compact controls offer, in their `featured` order. */
export const featuredFrequencies: ReferenceFrequency[] = referenceFrequencies
  .filter((frequency) => frequency.featured !== undefined)
  .sort((a, b) => a.featured! - b.featured!);

export function getFrequencyBySlug(slug: string): ReferenceFrequency | undefined {
  return referenceFrequencies.find((f) => f.slug === slug);
}

/** A440, the standard: the pitch the tuning forks start on and the one cents are counted from. */
export function getDefaultFrequency(): ReferenceFrequency {
  return referenceFrequencies.find((f) => f.id === 'a440')!;
}

/** Distance from A440 in whole cents, negative below it. */
export function centsFromStandard(frequency: ReferenceFrequency): number {
  return Math.round(centsBetween(frequency.frequency, getDefaultFrequency().frequency));
}

/** The values the pitch strings of the locale files take: `{frequency}`, and `{cents}` from A440 without a sign. */
export function pitchParams(frequency: ReferenceFrequency): { frequency: number; cents: number } {
  return { frequency: frequency.frequency, cents: Math.abs(centsFromStandard(frequency)) };
}

/** The next lower and next higher reference pitch, where there is one. */
export function frequencyNeighbours(frequency: ReferenceFrequency): ReferenceFrequency[] {
  const index = referenceFrequencies.findIndex((f) => f.id === frequency.id);
  return [referenceFrequencies[index - 1], referenceFrequencies[index + 1]].filter(
    (neighbour): neighbour is ReferenceFrequency => neighbour !== undefined,
  );
}

// Calculate frequency for any note based on a reference A4
export function calculateNoteFrequency(
  note: string,
  octave: number,
  referenceA4: number = 440
): number {
  const noteOffsets: Record<string, number> = {
    C: -9,
    'C#': -8,
    Db: -8,
    D: -7,
    'D#': -6,
    Eb: -6,
    E: -5,
    F: -4,
    'F#': -3,
    Gb: -3,
    G: -2,
    'G#': -1,
    Ab: -1,
    A: 0,
    'A#': 1,
    Bb: 1,
    B: 2,
  };

  const offset = noteOffsets[note];
  if (offset === undefined) return 440;

  // Calculate semitones from A4
  const semitonesFromA4 = offset + (octave - 4) * 12;

  // f = referenceA4 * 2^(n/12)
  return referenceA4 * Math.pow(2, semitonesFromA4 / 12);
}

// Generate all notes in a given octave range
export function generateNoteFrequencies(
  startOctave: number = 2,
  endOctave: number = 6,
  referenceA4: number = 440
): Record<string, number> {
  const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const frequencies: Record<string, number> = {};

  for (let octave = startOctave; octave <= endOctave; octave++) {
    for (const note of notes) {
      const key = `${note}${octave}`;
      frequencies[key] = calculateNoteFrequency(note, octave, referenceA4);
    }
  }

  return frequencies;
}
