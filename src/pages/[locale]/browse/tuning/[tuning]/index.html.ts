/**
 * `/{locale}/browse/tuning/{tuning}/` (es, de, fr) for a guitar tuning of the
 * site that no artist lists: a redirect stub to `/{locale}/artists/`. See
 * `src/pages/browse/tuning/[tuning]/index.html.ts`.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getLocalizedPath, type Locale } from '@/i18n/utils';
import { getUnusedGuitarTunings } from '@/lib/data/artists';
import { browseStubHtml } from '../../../../browse/tuning/_stub';

export const getStaticPaths: GetStaticPaths = () => {
  const locales = ['es', 'de', 'fr'] as const;
  return locales.flatMap((locale) => getUnusedGuitarTunings().map((tuning) => ({ params: { locale, tuning: tuning.slug } })));
};

export const GET: APIRoute = ({ params, site }) => {
  const locale = params.locale as Locale;
  const from = getLocalizedPath(`/browse/tuning/${params.tuning}`, locale);
  return new Response(browseStubHtml(from, getLocalizedPath('/artists', locale), site), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
};
