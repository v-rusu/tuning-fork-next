import type { Locale } from '@/i18n/utils';
import { descriptionFrom, required, titleFrom, type PageMeta } from '@/lib/seo/meta-core';
import { breadcrumbList, toolsTrail, webApplication, type JsonLdNode, type PageRef } from '@/lib/seo/structured-data-core';

/**
 * `/tools/metronome/`: title and description from the `metronome` namespace
 * (`src/i18n/locales/<locale>/metronome.json`).
 */
export function metronomeMeta(locale: Locale): PageMeta {
  return {
    title: titleFrom(locale, 'metronome', 'title'),
    description: descriptionFrom(locale, 'metronome', 'description'),
  };
}

/**
 * `/tools/metronome/`: Home › Tools › Metronome, and the metronome as a free
 * web application, like the tuner and the tuning fork. Both are named by the
 * page's `<h1>` (`heading`).
 */
export function metronomeJsonLd(site: URL | undefined, locale: Locale): JsonLdNode[] {
  const page: PageRef = { name: required(locale, 'metronome', 'heading'), path: '/tools/metronome' };
  return [breadcrumbList(site, locale, [...toolsTrail(locale), page]), webApplication(site, locale, page)];
}
