/**
 * The meta description of a `sourced` artist page, built from the list of the
 * artist's tunings, never from a "main" one: no source has to say which tuning
 * an artist used most for the description to be true. `artistMeta` in
 * `src/lib/seo/meta.ts` calls it with the `seo` templates and picks the first
 * candidate that meets the description rule (70 to 160 characters). Pure code
 * without imports, so `tests/artists/descriptions.test.ts` checks it at the
 * length limits in the four languages.
 *
 * The wording, in the `seo` namespace:
 * - `artistTuningsLead.one` / `.other`: "{name}'s tuning: {tunings}", with the
 *   singular for one tuning;
 * - `artistTuningsMore.one` / `.other`: "{count} more", the last item of a cut list;
 * - `artistSourcedDescription.<case>`: the sentences around it, `{lead}` and
 *   `{gauge}`, preferred first. The case is `preset` when the first tuning is a
 *   site tuning (the page has a tuner set up to match, and only then may the
 *   text say so), else `noPreset`; with `NoStrings` when the artist has no
 *   strings entry.
 *
 * The rule that cuts a long list: candidates come fullest list first. Every
 * tuning named, in the file's order, joined as the language lists things
 * (`Intl.ListFormat`: "A, B, C, and D", "A, B, C und D"), with each template of
 * the case, preferred first; then the
 * first n-1 tunings and "1 more" as the last item ("A, B, and 1 more"), with
 * each template; and so on down to the first tuning and "n-1 more" ("A and 3
 * more"). A shorter sentence around the list is preferred to naming fewer
 * tunings.
 */

export interface DescriptionStrings {
  /** The templates of a key of the `seo` namespace, preferred first; throws if the key is missing. */
  templates: (key: string) => string[];
  /** Fills a template's `{placeholder}`s; throws if a value is missing. */
  fill: (template: string, params: Record<string, string | number>) => string;
}

export interface SourcedDescriptionInput {
  name: string;
  /** The names of the artist's tunings in the page's language, in the file's order. */
  tunings: string[];
  /** The gauge text (".010-.052"), or undefined when the artist has no strings entry. */
  gauge?: string;
  /** True when the first tuning is a site tuning: the page has a tuner set up to match. */
  preset: boolean;
}

/** `one` or `other`: the plural form of a count of one or more in the language. */
const pluralForm = (locale: string, count: number) => (new Intl.PluralRules(locale).select(count) === 'one' ? 'one' : 'other');

/** The forms of the list of tunings, fullest first (see the rule above). */
export function tuningListForms(locale: string, tunings: string[], strings: DescriptionStrings): string[] {
  if (tunings.length === 0) throw new Error('artist description: an artist without tunings');
  const list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' });
  const forms = [list.format(tunings)];
  for (let shown = tunings.length - 1; shown >= 1; shown--) {
    const left = tunings.length - shown;
    const more = strings.fill(strings.templates(`artistTuningsMore.${pluralForm(locale, left)}`)[0], { count: left });
    forms.push(list.format([...tunings.slice(0, shown), more]));
  }
  return forms;
}

/** Every candidate description, in the order of the rule; the caller takes the first that fits. */
export function sourcedDescriptionCandidates(locale: string, input: SourcedDescriptionInput, strings: DescriptionStrings): string[] {
  const lead = strings.templates(`artistTuningsLead.${pluralForm(locale, input.tunings.length)}`)[0];
  const key = `artistSourcedDescription.${input.preset ? 'preset' : 'noPreset'}${input.gauge === undefined ? 'NoStrings' : ''}`;
  const sentences = strings.templates(key);
  return tuningListForms(locale, input.tunings, strings).flatMap((form) =>
    sentences.map((template) =>
      strings.fill(template, {
        lead: strings.fill(lead, { name: input.name, tunings: form }),
        ...(input.gauge === undefined ? {} : { gauge: input.gauge }),
      }),
    ),
  );
}
