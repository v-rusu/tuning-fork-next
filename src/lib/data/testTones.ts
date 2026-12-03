// The test-tone pages, /tools/tone-generator/{slug}/, and the documents their
// statements come from. The wording is in src/i18n/locales/<locale>/toneGenerator.json:
// `tones.<id>.title`, `.description`, `.heading`, `.intro` and `.facts.<key>`
// for each tone here; a fact's `sources` are the documents that say it.
// Numbers that follow from the frequency (nearest note, cents, wavelength,
// period) are computed by src/lib/tones/, never written in the strings.

/**
 * A document a statement on the pages comes from: the primary source itself
 * (standard, regulation, journal article, university or broadcaster page),
 * not an encyclopedia that repeats it. `title` is its own title, in its own
 * language; `lang` is that language when it is not English, and needs a
 * `sources.language.<lang>` string in every locale ("in French").
 */
export interface ToneSource {
  url: string;
  title: string;
  publisher: string;
  lang?: string;
}

export const toneSources = {
  unswNotes: {
    url: 'https://newt.phys.unsw.edu.au/jw/notes.html',
    title: 'Note names, MIDI numbers and frequencies',
    publisher: 'Joe Wolfe, UNSW Sydney',
  },
  unswDecibel: {
    url: 'https://www.animations.physics.unsw.edu.au/jw/dB.htm',
    title: 'dB: What is a decibel?',
    publisher: 'Joe Wolfe, UNSW Sydney',
  },
  hyperphysicsHearing: {
    url: 'https://hyperphysics.gsu.edu/hbase/Sound/earsens.html',
    title: 'Sensitivity of Human Ear',
    publisher: 'HyperPhysics, Georgia State University',
  },
  hyperphysicsSoundSpeed: {
    url: 'https://hyperphysics.gsu.edu/hbase/Sound/souspe3.html',
    title: 'Sound Speed in Gases',
    publisher: 'HyperPhysics, Georgia State University',
  },
  hyperphysicsMagnetostriction: {
    url: 'https://hyperphysics.gsu.edu/hbase/Solids/magstrict.html',
    title: 'Magnetostriction',
    publisher: 'HyperPhysics, Georgia State University',
  },
  hyperphysicsScales: {
    url: 'https://hyperphysics.gsu.edu/hbase/Music/mussca.html',
    title: 'Musical Scales and Intervals',
    publisher: 'HyperPhysics, Georgia State University',
  },
  libretextsMissingFundamental: {
    url: 'https://phys.libretexts.org/Bookshelves/Waves_and_Acoustics/Sound_-_An_Interactive_eBook_(Forinash_and_Christian)/09%3A_The_Ear_and_Perception/9.01%3A_The_Ear_and_Perception/9.1.06%3A_Missing_Fundamental_Simulation',
    title: 'Missing Fundamental Simulation (Sound: An Interactive eBook)',
    publisher: 'Kyle Forinash and Wolfgang Christian, Physics LibreTexts',
  },
  mtsuTones: {
    url: 'https://www.mtsu.edu/faculty/wroberts/teaching/purecomp.php',
    title: 'Pure and Complex Tones',
    publisher: 'William Robertson, Middle Tennessee State University',
  },
  mollerPedersen2004: {
    url: 'https://pubmed.ncbi.nlm.nih.gov/15273023/',
    title: 'Hearing at low and infrasonic frequencies (Noise & Health, 2004)',
    publisher: 'H. Møller and C. S. Pedersen',
  },
  entsoePolicy1: {
    url: 'https://www.entsoe.eu/fileadmin/user_upload/_library/publications/entsoe/Operation_Handbook/Policy_1_final.pdf',
    title: 'UCTE Operation Handbook, Policy 1: Load-Frequency Control and Performance',
    publisher: 'ENTSO-E',
  },
  bbcMainsHum: {
    url: 'https://www.bbc.co.uk/news/science-environment-20629671',
    title: 'The hum that helps to fight crime',
    publisher: 'BBC News',
  },
  ieeeJapanGrid: {
    url: 'https://spectrum.ieee.org/why-japans-fragmented-grid-cant-cope',
    title: "Why Japan's Fragmented Grid Can't Cope",
    publisher: 'IEEE Spectrum',
  },
  naesbTimeError: {
    url: 'https://www.naesb.org/pdf2/weq_bklet_011505_tec_mc.pdf',
    title: 'Manual Time Error Correction',
    publisher: 'North American Energy Standards Board',
  },
  sfuHum: {
    url: 'https://www.sfu.ca/~gotfrit/ZAP_Sept.3_99/h/hum_interference.html',
    title: 'Hum & Interference',
    publisher: 'Simon Fraser University',
  },
  hubbellTransformerNoise: {
    url: 'https://www.hubbell.com/acmeelectric/en/faq-examples',
    title: 'Acme Electric transformer FAQ',
    publisher: 'Hubbell',
  },
  skeptoid: { url: 'https://skeptoid.com/episodes/474', title: 'Solfeggio Frequencies (Skeptoid #474)', publisher: 'Skeptoid' },
  scienceFeedback: {
    url: 'https://science.feedback.org/review/no-evidence-support-claim-solfeggio-frequencies-remove-toxins-from-body/',
    title: 'No evidence to support claim that Solfeggio frequencies remove toxins from body',
    publisher: 'Science Feedback',
  },
  ebuTech3304: {
    url: 'https://tech.ebu.ch/docs/tech/tech3304.pdf',
    title: 'Tech 3304: Multichannel audio line-up tones',
    publisher: 'European Broadcasting Union',
  },
  ebuR68: {
    url: 'https://tech.ebu.ch/docs/r/r068.pdf',
    title: 'R 68: Alignment level in digital audio production equipment and in digital audio recorders',
    publisher: 'European Broadcasting Union',
  },
  dancer1991: {
    url: 'https://www.ipubli.inserm.fr/bitstream/handle/10608/4361/MS_1991_4_357.pdf',
    title: 'Le traumatisme acoustique (médecine/sciences, 1991)',
    publisher: 'Armand Dancer, Inserm',
    lang: 'fr',
  },
  monteiro2006: {
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9443560/',
    title: 'High-frequency audiometry in young and older adults when conventional audiometry is normal (2006)',
    publisher: 'Brazilian Journal of Otorhinolaryngology',
  },
  rodriguezValiente2014: {
    url: 'https://pubmed.ncbi.nlm.nih.gov/24749665/',
    title: 'Extended high-frequency (9-20 kHz) audiometry reference thresholds in 645 healthy subjects (2014)',
    publisher: 'International Journal of Audiology',
  },
  ashihara2007: {
    url: 'https://pubmed.ncbi.nlm.nih.gov/17927307/',
    title: 'Hearing thresholds for pure tones above 16 kHz (2007)',
    publisher: 'Journal of the Acoustical Society of America',
  },
  fccFmDefinitions: {
    url: 'https://www.ecfr.gov/current/title-47/chapter-I/subchapter-C/part-73/subpart-B/section-73.310',
    title: '47 CFR 73.310: FM technical definitions',
    publisher: 'US Code of Federal Regulations (FCC rules)',
  },
  fccFmStereo: {
    url: 'https://www.ecfr.gov/current/title-47/chapter-I/subchapter-C/part-73/subpart-B/section-73.322',
    title: '47 CFR 73.322: FM stereophonic sound transmission standards',
    publisher: 'US Code of Federal Regulations (FCC rules)',
  },
} as const satisfies Record<string, ToneSource>;

export type ToneSourceId = keyof typeof toneSources;

/** A statement on a tone page: `tones.<id>.facts.<key>` in the strings, and the documents that support it. */
export interface ToneFact {
  key: string;
  sources: ToneSourceId[];
}

/**
 * A caution shown on the page, `page.caution.<kind>` in the strings:
 * `low`, small speakers often do not reproduce the tone; `high`, hearing of
 * high frequencies declines with age; `sensitive`, hearing is most sensitive here.
 */
export type ToneCaution = 'low' | 'high' | 'sensitive';

/** The source of each caution's statement. */
export const cautionSources: Record<ToneCaution, ToneSourceId[]> = {
  low: ['libretextsMissingFundamental'],
  high: ['monteiro2006'],
  sensitive: ['unswDecibel'],
};

/** The source of the wavelength every tone page computes (the speed of sound at 20 °C). */
export const wavelengthSource: ToneSourceId = 'hyperphysicsSoundSpeed';

/** The sources of the generator page's own statements, in the order the page cites them (cents, small speakers, hearing). */
export const generatorSources: ToneSourceId[] = [
  'unswNotes',
  'libretextsMissingFundamental',
  'monteiro2006',
  'ashihara2007',
];

export interface TestTone {
  /** Key of the tone in the strings: `tones.<id>`. */
  id: string;
  /** In Hz. */
  frequency: number;
  /** Last segment of the URL: `/tools/tone-generator/<slug>/`. */
  slug: string;
  facts: ToneFact[];
  caution?: ToneCaution;
  /**
   * A just interval to A4 = 440 Hz that the frequency is exactly, as
   * [numerator, denominator]; a fact may then use `{justCents}` and
   * `{temperedCents}`. The build fails if 440 × ratio is not the frequency.
   */
  justRatioToA4?: [number, number];
}

/** The test tones, lowest first: the order of the links to the neighbouring tones. */
export const testTones: TestTone[] = [
  {
    id: 'hz20',
    frequency: 20,
    slug: '20-hz',
    caution: 'low',
    facts: [
      { key: 'range', sources: ['hyperphysicsHearing'] },
      { key: 'infrasound', sources: ['mollerPedersen2004'] },
      { key: 'tone', sources: ['mollerPedersen2004'] },
      { key: 'level', sources: ['mollerPedersen2004'] },
    ],
  },
  {
    id: 'hz50',
    frequency: 50,
    slug: '50-hz',
    caution: 'low',
    facts: [
      { key: 'grid', sources: ['entsoePolicy1', 'bbcMainsHum'] },
      { key: 'japan', sources: ['ieeeJapanGrid'] },
      { key: 'forensic', sources: ['bbcMainsHum'] },
    ],
  },
  {
    id: 'hz60',
    frequency: 60,
    slug: '60-hz',
    caution: 'low',
    facts: [
      { key: 'grid', sources: ['naesbTimeError'] },
      { key: 'japan', sources: ['ieeeJapanGrid'] },
      { key: 'hum', sources: ['sfuHum'] },
      { key: 'transformer', sources: ['hyperphysicsMagnetostriction', 'hubbellTransformerNoise'] },
    ],
  },
  {
    id: 'hz100',
    frequency: 100,
    slug: '100-hz',
    facts: [
      { key: 'transformer', sources: ['hubbellTransformerNoise'] },
      { key: 'cause', sources: ['hyperphysicsMagnetostriction', 'hubbellTransformerNoise'] },
      { key: 'smallSpeakers', sources: ['libretextsMissingFundamental', 'mtsuTones'] },
    ],
  },
  {
    id: 'hz528',
    frequency: 528,
    slug: '528-hz',
    justRatioToA4: [6, 5],
    facts: [
      { key: 'interval', sources: ['hyperphysicsScales', 'unswNotes'] },
      { key: 'claims', sources: ['skeptoid'] },
      { key: 'evidence', sources: ['skeptoid', 'scienceFeedback'] },
    ],
  },
  {
    id: 'hz1000',
    frequency: 1000,
    slug: '1000-hz',
    facts: [
      { key: 'lineUp', sources: ['ebuTech3304'] },
      { key: 'alignment', sources: ['ebuR68'] },
      { key: 'threshold', sources: ['dancer1991', 'unswDecibel'] },
      { key: 'phon', sources: ['unswDecibel'] },
    ],
  },
  {
    id: 'hz4000',
    frequency: 4000,
    slug: '4000-hz',
    caution: 'sensitive',
    facts: [
      { key: 'sensitivity', sources: ['unswDecibel', 'dancer1991'] },
      { key: 'notch', sources: ['dancer1991'] },
    ],
  },
  {
    id: 'hz10000',
    frequency: 10000,
    slug: '10000-hz',
    caution: 'high',
    facts: [
      { key: 'audiometry', sources: ['monteiro2006'] },
      { key: 'study', sources: ['monteiro2006'] },
    ],
  },
  {
    id: 'hz15000',
    frequency: 15000,
    slug: '15000-hz',
    caution: 'high',
    facts: [
      { key: 'radio', sources: ['fccFmDefinitions', 'fccFmStereo'] },
      { key: 'thresholds', sources: ['rodriguezValiente2014'] },
      { key: 'abrupt', sources: ['ashihara2007'] },
    ],
  },
];

export function getTestToneBySlug(slug: string | undefined): TestTone | undefined {
  return testTones.find((tone) => tone.slug === slug);
}

/**
 * The documents a tone page lists, numbered in the order the page cites them:
 * the caution (shown under the player), the wavelength, then the facts.
 */
export function testToneSources(tone: TestTone): ToneSourceId[] {
  const ids: ToneSourceId[] = tone.caution ? [...cautionSources[tone.caution]] : [];
  ids.push(wavelengthSource, ...tone.facts.flatMap((fact) => fact.sources));
  return [...new Set(ids)];
}
