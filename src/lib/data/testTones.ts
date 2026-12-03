// The test-tone pages, /tools/tone-generator/{slug}/, and the documents their
// statements come from. The wording is in src/i18n/locales/<locale>/toneGenerator.json:
// `tones.<id>.title`, `.description`, `.heading`, `.intro` and `.facts.<key>`
// for each tone here; a fact's `sources` are the documents that say it.
// Numbers that follow from the frequency (nearest note, cents, wavelength,
// period) are computed by src/lib/tones/, never written in the strings.

/** A document a statement on the pages comes from. `title` is its own title, in its own language. */
export interface ToneSource {
  url: string;
  title: string;
  publisher: string;
}

export const toneSources = {
  speedOfSound: { url: 'https://en.wikipedia.org/wiki/Speed_of_sound', title: 'Speed of sound', publisher: 'Wikipedia' },
  cent: { url: 'https://en.wikipedia.org/wiki/Cent_(music)', title: 'Cent (music)', publisher: 'Wikipedia' },
  hearingRange: { url: 'https://en.wikipedia.org/wiki/Hearing_range', title: 'Hearing range', publisher: 'Wikipedia' },
  infrasound: { url: 'https://en.wikipedia.org/wiki/Infrasound', title: 'Infrasound', publisher: 'Wikipedia' },
  missingFundamental: {
    url: 'https://en.wikipedia.org/wiki/Missing_fundamental',
    title: 'Missing fundamental',
    publisher: 'Wikipedia',
  },
  sineWave: { url: 'https://en.wikipedia.org/wiki/Sine_wave', title: 'Sine wave', publisher: 'Wikipedia' },
  sawtoothWave: { url: 'https://en.wikipedia.org/wiki/Sawtooth_wave', title: 'Sawtooth wave', publisher: 'Wikipedia' },
  utilityFrequency: {
    url: 'https://en.wikipedia.org/wiki/Utility_frequency',
    title: 'Utility frequency',
    publisher: 'Wikipedia',
  },
  mainsHum: { url: 'https://en.wikipedia.org/wiki/Mains_hum', title: 'Mains hum', publisher: 'Wikipedia' },
  minorThird: { url: 'https://en.wikipedia.org/wiki/Minor_third', title: 'Minor third', publisher: 'Wikipedia' },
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
  bleepCensor: { url: 'https://en.wikipedia.org/wiki/Bleep_censor', title: 'Bleep censor', publisher: 'Wikipedia' },
  phon: { url: 'https://en.wikipedia.org/wiki/Phon', title: 'Phon', publisher: 'Wikipedia' },
  noiseInducedHearingLoss: {
    url: 'https://en.wikipedia.org/wiki/Noise-induced_hearing_loss',
    title: 'Noise-induced hearing loss',
    publisher: 'Wikipedia',
  },
  audiometry: {
    url: 'https://en.wikipedia.org/wiki/Pure-tone_audiometry',
    title: 'Pure-tone audiometry',
    publisher: 'Wikipedia',
  },
  presbycusis: { url: 'https://en.wikipedia.org/wiki/Presbycusis', title: 'Presbycusis', publisher: 'Wikipedia' },
  fmBroadcasting: { url: 'https://en.wikipedia.org/wiki/FM_broadcasting', title: 'FM broadcasting', publisher: 'Wikipedia' },
} as const satisfies Record<string, ToneSource>;

export type ToneSourceId = keyof typeof toneSources;

/** A statement on a tone page: `tones.<id>.facts.<key>` in the strings, and the documents that support it. */
export interface ToneFact {
  key: string;
  sources: ToneSourceId[];
}

/**
 * A caution shown on the page, `page.caution.<kind>` in the strings:
 * `low`, small speakers may not play the tone; `high`, hearing of high
 * frequencies declines with age; `sensitive`, hearing is most sensitive here.
 */
export type ToneCaution = 'low' | 'high' | 'sensitive';

/** The source of each caution's statement. */
export const cautionSources: Record<ToneCaution, ToneSourceId[]> = {
  low: ['missingFundamental'],
  high: ['hearingRange'],
  sensitive: ['hearingRange'],
};

/** The source of the wavelength every tone page computes (the speed of sound at 20 °C). */
export const wavelengthSource: ToneSourceId = 'speedOfSound';

/** The sources of the generator page's own statements, in the order the page cites them (cents, small speakers, hearing). */
export const generatorSources: ToneSourceId[] = ['cent', 'missingFundamental', 'hearingRange'];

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
      { key: 'range', sources: ['hearingRange', 'infrasound'] },
      { key: 'pressure', sources: ['infrasound'] },
      { key: 'laboratory', sources: ['hearingRange'] },
    ],
  },
  {
    id: 'hz50',
    frequency: 50,
    slug: '50-hz',
    caution: 'low',
    facts: [
      { key: 'grid', sources: ['utilityFrequency'] },
      { key: 'history', sources: ['utilityFrequency'] },
      { key: 'audio', sources: ['mainsHum'] },
      { key: 'forensic', sources: ['mainsHum'] },
    ],
  },
  {
    id: 'hz60',
    frequency: 60,
    slug: '60-hz',
    caution: 'low',
    facts: [
      { key: 'grid', sources: ['utilityFrequency'] },
      { key: 'history', sources: ['utilityFrequency'] },
      { key: 'japan', sources: ['utilityFrequency'] },
      { key: 'transformer', sources: ['mainsHum'] },
      { key: 'lennon', sources: ['mainsHum'] },
    ],
  },
  {
    id: 'hz100',
    frequency: 100,
    slug: '100-hz',
    facts: [
      { key: 'transformer', sources: ['mainsHum'] },
      { key: 'cause', sources: ['mainsHum'] },
      { key: 'ground', sources: ['mainsHum'] },
      { key: 'smallSpeakers', sources: ['missingFundamental', 'sineWave', 'sawtoothWave'] },
    ],
  },
  {
    id: 'hz528',
    frequency: 528,
    slug: '528-hz',
    justRatioToA4: [6, 5],
    facts: [
      { key: 'interval', sources: ['minorThird'] },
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
      { key: 'bleep', sources: ['bleepCensor'] },
      { key: 'phon', sources: ['phon'] },
    ],
  },
  {
    id: 'hz4000',
    frequency: 4000,
    slug: '4000-hz',
    caution: 'sensitive',
    facts: [
      { key: 'sensitivity', sources: ['hearingRange'] },
      { key: 'notch', sources: ['noiseInducedHearingLoss'] },
    ],
  },
  {
    id: 'hz10000',
    frequency: 10000,
    slug: '10000-hz',
    caution: 'high',
    facts: [
      { key: 'audiometry', sources: ['audiometry'] },
      { key: 'age', sources: ['presbycusis'] },
      { key: 'range', sources: ['hearingRange'] },
    ],
  },
  {
    id: 'hz15000',
    frequency: 15000,
    slug: '15000-hz',
    caution: 'high',
    facts: [
      { key: 'threshold', sources: ['hearingRange'] },
      { key: 'radio', sources: ['fmBroadcasting'] },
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
