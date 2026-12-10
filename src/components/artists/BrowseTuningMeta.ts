/**
 * The title and the meta description of a browse-by-tuning page
 * (`/browse/tuning/<tuning>/`), as candidates in the order of preference.
 * `browseTuningMeta` in `src/lib/seo/meta.ts` calls these with the `seo`
 * templates and takes the first candidate that meets the length rules (title
 * at most 70 characters, description 70 to 160). Pure code without imports,
 * so `tests/artists/browseTuning.test.ts` checks it on the locale files.
 *
 * Each text says only what its page shows: the tuning, the songs in it with
 * their sources where the page lists songs, the guitarists who used it, the
 * notes of the strings where there are no songs, and the link to the tuner.
 * No string gauge: not every guitarist of a page has a strings entry.
 *
 * The wording, in the `seo` namespace:
 * - `browseTuningTitle.songs`: the title of a page that lists songs, the only
 *   one with the language's word for songs; `browseTuningTitle.noSongs.one`
 *   (one guitarist, `{artists}` is the name) and `.other` (several): the title
 *   of a page without songs;
 * - `browseTuningDescription.one`, `.all` and `.some`: the description of a
 *   page that lists songs, naming one guitarist (the only one), all of them or
 *   some of them; `{songs}` is `browseTuningDescription.songCount.one` or
 *   `.other` ("72 songs with their sources"), a whole template per plural
 *   form; `browseTuningDescription.noSongs.one`, `.all` and `.some`: the same
 *   for a page without songs, with no `{songs}`.
 *
 * At most three guitarists are named, in the order given (`browseTuningMeta`
 * puts first those who list the tuning first). The candidates go template by
 * template, preferred first, and within one template from three names down
 * to one, so naming fewer guitarists comes before a less preferred template.
 */

export interface BrowseTuningStrings {
  /** The templates of a key of the `seo` namespace, preferred first; throws if the key is missing. */
  templates: (key: string) => string[];
  /** Fills a template's `{placeholder}`s; throws if a value is missing. */
  fill: (template: string, params: Record<string, string | number>) => string;
}

export interface BrowseTuningInput {
  /** The tuning's name in the page's language. */
  tuning: string;
  /** The guitarists of the page, in the order the description may name them; at least one. */
  artists: string[];
  /** The number of songs the page lists: `tuningSongCount`, the different titles among its rows. */
  songs: number;
}

const MAX_NAMED = 3;

/** `one` or `other`: the plural form of a count of one or more in the language. */
const pluralForm = (locale: string, count: number) => (new Intl.PluralRules(locale).select(count) === 'one' ? 'one' : 'other');

const listText = (locale: string, items: string[]) =>
  new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);

function checked(input: BrowseTuningInput): void {
  if (input.artists.length === 0) throw new Error(`browse page ${input.tuning}: a page without guitarists`);
  if (!Number.isInteger(input.songs) || input.songs < 0) throw new Error(`browse page ${input.tuning}: songs must be a count, not ${input.songs}`);
}

/** Every candidate title, preferred first. */
export function browseTuningTitleCandidates(locale: string, input: BrowseTuningInput, strings: BrowseTuningStrings): string[] {
  checked(input);
  const key = input.songs > 0 ? 'browseTuningTitle.songs' : `browseTuningTitle.noSongs.${input.artists.length === 1 ? 'one' : 'other'}`;
  const params = { tuning: input.tuning, count: input.artists.length, artists: listText(locale, input.artists) };
  return strings.templates(key).map((template) => strings.fill(template, params));
}

/** Every candidate description, in the order of the rule above. */
export function browseTuningDescriptionCandidates(locale: string, input: BrowseTuningInput, strings: BrowseTuningStrings): string[] {
  checked(input);
  const count = input.artists.length;
  const prefix = input.songs > 0 ? 'browseTuningDescription' : 'browseTuningDescription.noSongs';
  const songs: Record<string, string> =
    input.songs > 0
      ? { songs: strings.fill(strings.templates(`browseTuningDescription.songCount.${pluralForm(locale, input.songs)}`)[0], { count: input.songs }) }
      : {};
  const sizes: number[] = [];
  for (let size = Math.min(MAX_NAMED, count); size >= 1; size--) sizes.push(size);
  const kind = (size: number) => (count === 1 ? 'one' : size === count ? 'all' : 'some');
  const lists = new Map(sizes.map((size) => [size, strings.templates(`${prefix}.${kind(size)}`)]));
  const longest = Math.max(...[...lists.values()].map((list) => list.length));
  const candidates: string[] = [];
  for (let index = 0; index < longest; index++) {
    for (const size of sizes) {
      const template = lists.get(size)![index];
      if (template === undefined) continue;
      candidates.push(
        strings.fill(template, { tuning: input.tuning, count, artists: listText(locale, input.artists.slice(0, size)), ...songs }),
      );
    }
  }
  return candidates;
}
