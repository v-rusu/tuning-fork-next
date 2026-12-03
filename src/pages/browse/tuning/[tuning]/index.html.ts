/**
 * `/browse/tuning/{tuning}/` for a guitar tuning of the site that no artist
 * lists: a redirect stub to `/artists/`. Every guitar tuning has a browse
 * address, a page (`../[tuning].astro`) when some artist lists it and this stub
 * otherwise, so a browse page that loses its last artist never becomes a 404.
 * An endpoint, not a page, so `@astrojs/sitemap` leaves it out.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getLocalizedPath } from '@/i18n/utils';
import { getUnusedGuitarTunings } from '@/lib/data/artists';
import { browseStubHtml } from '../_stub';

export const getStaticPaths: GetStaticPaths = () => getUnusedGuitarTunings().map((tuning) => ({ params: { tuning: tuning.slug } }));

export const GET: APIRoute = ({ params, site }) => {
  const from = getLocalizedPath(`/browse/tuning/${params.tuning}`, 'en');
  return new Response(browseStubHtml(from, getLocalizedPath('/artists', 'en'), site), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
};
