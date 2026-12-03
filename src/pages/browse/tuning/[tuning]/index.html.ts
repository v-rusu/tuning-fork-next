/**
 * `/browse/tuning/{tuning}/` for a published browse page that no artist uses
 * any more: a redirect stub to `/artists/`. See `../_published.ts`.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getLocalizedPath } from '@/i18n/utils';
import { getAllUsedTunings } from '@/lib/data/artists';
import { browseStubHtml, browseStubSlugs } from '../_published';

export const getStaticPaths: GetStaticPaths = () =>
  browseStubSlugs(getAllUsedTunings().map((tuning) => tuning.slug)).map((tuning) => ({ params: { tuning } }));

export const GET: APIRoute = ({ params, site }) => {
  const from = getLocalizedPath(`/browse/tuning/${params.tuning}`, 'en');
  return new Response(browseStubHtml(from, getLocalizedPath('/artists', 'en'), site), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
};
