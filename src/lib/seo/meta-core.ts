/**
 * The rules every page title and meta description follows, and the helpers
 * that read their wording from the locale files. `meta.ts` builds the titles
 * and descriptions of the existing page types with them; a feature builds its
 * own in `src/lib/seo/<feature>.ts`, with its templates in its namespace file
 * (`src/i18n/locales/<locale>/<feature>.json`).
 *
 * A key holds one template or a list of templates, preferred first: the first
 * one that meets the length rules is used. A missing key, a template
 * placeholder without a value, or no template that fits throws, so the build
 * fails instead of publishing a raw key or an over-long text.
 *
 * Rules: a title is at most 70 characters, and gets " | TuningFork" only if
 * the result stays within 60. A description is 70 to 160 characters.
 */
import { getNamespace, type Locale } from '@/i18n/utils';

export interface PageMeta {
  title: string;
  description: string;
}

/** Values for a template's `{placeholder}`s. */
export type Params = Record<string, string | number>;

export const BRAND_SUFFIX = ' | TuningFork';
export const MAX_BRANDED_TITLE = 60;
export const MAX_TITLE = 70;
export const MIN_DESCRIPTION = 70;
export const MAX_DESCRIPTION = 160;

const charCount = (text: string) => [...text].length;

function lookup(locale: Locale, namespace: string, key: string): unknown {
  let value: unknown = getNamespace(locale, namespace);
  for (const part of key.split('.')) {
    if (value == null || typeof value !== 'object') return undefined;
    value = (value as Record<string, unknown>)[part];
  }
  return value;
}

/** A string that may be absent: translated data (genre names, pitch notes) falls back to the English data. */
export function optional(locale: Locale, namespace: string, key: string): string | undefined {
  const value = lookup(locale, namespace, key);
  return typeof value === 'string' ? value : undefined;
}

/** A string that must exist (`key` may be a dot path): throws, failing the build, if it does not. */
export function required(locale: Locale, namespace: string, key: string): string {
  const value = optional(locale, namespace, key);
  if (value === undefined) throw new Error(`seo meta: missing "${namespace}.${key}" in the ${locale} locale file`);
  return value;
}

/** The templates of `<namespace>.<key>` (one string or a list of strings), preferred first. */
export function templates(locale: Locale, namespace: string, key: string): string[] {
  const value = lookup(locale, namespace, key);
  if (typeof value === 'string') return [value];
  if (Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string')) return value;
  throw new Error(`seo meta: missing "${namespace}.${key}" in the ${locale} locale file`);
}

/** Replaces every `{name}` in `template` with `params[name]`; throws if a value is missing. */
export function fill(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (params[name] === undefined) throw new Error(`seo meta: no value for {${name}} in "${template}"`);
    return String(params[name]);
  });
}

/** The title rule: the first candidate of at most 70 characters, with " | TuningFork" if that stays within 60. */
export function pickTitle(candidates: string[]): string {
  const title = candidates.find((candidate) => charCount(candidate) <= MAX_TITLE);
  if (title === undefined) {
    throw new Error(`seo meta: no title of at most ${MAX_TITLE} characters in ${JSON.stringify(candidates)}`);
  }
  const branded = title + BRAND_SUFFIX;
  return charCount(branded) <= MAX_BRANDED_TITLE ? branded : title;
}

/** The description rule: the first candidate of 70 to 160 characters. */
export function pickDescription(candidates: string[]): string {
  const description = candidates.find((candidate) => {
    const length = charCount(candidate);
    return length >= MIN_DESCRIPTION && length <= MAX_DESCRIPTION;
  });
  if (description === undefined) {
    throw new Error(
      `seo meta: no description of ${MIN_DESCRIPTION}-${MAX_DESCRIPTION} characters in ${JSON.stringify(candidates)}`,
    );
  }
  return description;
}

/** A title from the templates of `<namespace>.<key>`, placeholders filled, by the title rule. */
export const titleFrom = (locale: Locale, namespace: string, key: string, params: Params = {}) =>
  pickTitle(templates(locale, namespace, key).map((template) => fill(template, params)));

/** A description from the templates of `<namespace>.<key>`, placeholders filled, by the description rule. */
export const descriptionFrom = (locale: Locale, namespace: string, key: string, params: Params = {}) =>
  pickDescription(templates(locale, namespace, key).map((template) => fill(template, params)));
