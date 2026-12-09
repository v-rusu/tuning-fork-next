// Artist slug generation
// We use URL-safe slugs based on artist names
// Artist slugs are kept in English for simplicity across all locales

/**
 * Generate a URL-safe slug from an artist name
 */
export function generateArtistSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[&]/g, 'and')
    .replace(/[']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Names whose slug is written here instead of made by `generateArtistSlug`
 * (name to slug). A band name with a character that is not plain ASCII, or
 * without a letter or digit, must have an entry ("Motörhead" would otherwise
 * be `mot-rhead`): `buildCatalogue` in `src/lib/songs/catalogue.ts` fails on
 * its band file without one.
 */
export const artistSlugOverrides: Record<string, string> = {
  'Stone Gossard & Mike McCready': 'stone-gossard-mike-mccready',
};

/**
 * Get the slug for an artist
 */
export function getArtistSlug(name: string): string {
  return artistSlugOverrides[name] || generateArtistSlug(name);
}
