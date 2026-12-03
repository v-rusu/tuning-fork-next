import type { Locale } from '@/i18n/utils';
import { descriptionFrom, titleFrom, type PageMeta } from '@/lib/seo/meta-core';

/**
 * `/tools/metronome/`: title and description from the `metronome` namespace
 * (`src/i18n/locales/<locale>/metronome.json`). The page is `noindex` until
 * a later change publishes it; this function stays as it is then.
 */
export function metronomeMeta(locale: Locale): PageMeta {
  return {
    title: titleFrom(locale, 'metronome', 'title'),
    description: descriptionFrom(locale, 'metronome', 'description'),
  };
}
