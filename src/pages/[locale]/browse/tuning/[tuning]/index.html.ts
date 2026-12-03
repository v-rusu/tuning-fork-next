/**
 * `/{locale}/browse/tuning/{tuning}/` (es, de, fr) for a published browse page
 * that no artist uses any more: a redirect stub to `/{locale}/artists/`. See
 * `src/pages/browse/tuning/_published.ts`.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getLocalizedPath, type Locale } from '@/i18n/utils';
import { getAllUsedTunings } from '@/lib/data/artists';
import { browseStubHtml, browseStubSlugs } from '../../../../browse/tuning/_published';

export const getStaticPaths: GetStaticPaths = () => {
  const stubs = browseStubSlugs(getAllUsedTunings().map((tuning) => tuning.slug));
  const locales = ['es', 'de', 'fr'] as const;
  return locales.flatMap((locale) => stubs.map((tuning) => ({ params: { locale, tuning } })));
};

export const GET: APIRoute = ({ params, site }) => {
  const locale = params.locale as Locale;
  const from = getLocalizedPath(`/browse/tuning/${params.tuning}`, locale);
  return new Response(browseStubHtml(from, getLocalizedPath('/artists', locale), site), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
};
