import { useState } from 'react';
import { getLocalizedPath, getPathnameWithoutLocale, type Locale } from '@/i18n/utils';
import { LocaleSwitcher } from './LocaleSwitcher';

/**
 * The pages under "Tools" in the mobile menu, in the order of the cards on the
 * tools page and of `toolsHubJsonLd`: English path and `nav` key. Islands must
 * not import `src/lib/seo/*` (it reads every locale file), so every path is
 * written out here, the tone generator's too rather than taken from
 * `TONE_GENERATOR_PATH`.
 */
const toolLinks = [
  { path: '/tools/tuner', key: 'tuner' },
  { path: '/tools/tuning-fork', key: 'tuningFork' },
  { path: '/tools/metronome', key: 'metronome' },
  { path: '/tools/tone-generator', key: 'toneGenerator' },
  { path: '/tools/chords', key: 'chords' },
  { path: '/notes', key: 'notes' },
];

/**
 * The sections "Artists" is lit on, in the desktop bar and the mobile menu:
 * the guitarists, the browse pages, and the band and song pages, which are
 * made from the guitarists' song entries. English paths, written out for the
 * reason above.
 */
export const artistsSections = ['/artists', '/browse', '/bands', '/songs'];

/** Whether a path without its locale prefix is `section` or a page under it; `/` is only itself. */
export function inSection(pathname: string, section: string) {
  if (section === '/') return pathname === '/';
  return pathname === section || pathname.startsWith(section + '/');
}

interface HeaderProps {
  locale: Locale;
  /**
   * The page's path with its locale prefix, `Astro.url.pathname` in
   * `BaseLayout` (`/es/artists/`). The lit item is read from it in the server
   * render and in the browser alike, so the HTML as built lights it and
   * hydration changes nothing.
   */
  path: string;
  messages: { nav: Record<string, string> };
}

export function Header({ locale, path, messages }: HeaderProps) {
  /** A `nav` label; a key missing from the locale file fails the build, which renders this component. */
  const t = (key: string) => {
    const label = messages.nav[key];
    if (label === undefined) throw new Error(`Header: missing "nav.${key}" in the ${locale} locale file`);
    return label;
  };
  // Read on every render, the server one included, so a missing label fails the build even though the menu starts closed.
  const toolItems = toolLinks.map((link) => ({ href: getLocalizedPath(link.path, locale), label: t(link.key) }));
  const pathname = getPathnameWithoutLocale(path);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const isActive = (section: string) => inSection(pathname, section);
  const artistsActive = artistsSections.some((section) => isActive(section));

  return (
    <header className="sticky top-0 z-50 bg-tuner-background/95 backdrop-blur-sm border-b border-tuner-faded/30">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <a href={getLocalizedPath('/', locale)} className="flex items-center gap-2">
            <svg
              className="w-8 h-8 text-primary-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            <span className="text-xl font-bold text-white">TuningFork</span>
          </a>

          <nav className="hidden md:flex items-center gap-6">
            <a
              href={getLocalizedPath('/', locale)}
              className={`text-sm font-medium transition-colors ${
                isActive('/')
                  ? 'text-primary-500'
                  : 'text-text-secondary hover:text-white'
              }`}
            >
              {t('home')}
            </a>
            <a
              href={getLocalizedPath('/artists', locale)}
              className={`text-sm font-medium transition-colors ${
                artistsActive
                  ? 'text-primary-500'
                  : 'text-text-secondary hover:text-white'
              }`}
            >
              {t('artists')}
            </a>
            <a
              href={getLocalizedPath('/tools', locale)}
              className={`text-sm font-medium transition-colors ${
                isActive('/tools')
                  ? 'text-primary-500'
                  : 'text-text-secondary hover:text-white'
              }`}
            >
              {t('tools')}
            </a>
          </nav>

          <div className="flex items-center gap-4">
            <LocaleSwitcher locale={locale} />
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="md:hidden p-2 text-text-secondary hover:text-white"
              aria-label="Menu"
              aria-expanded={isMenuOpen}
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                {isMenuOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {isMenuOpen && (
          <nav className="md:hidden py-4 border-t border-tuner-faded/30">
            <div className="flex flex-col gap-2">
              <a
                href={getLocalizedPath('/', locale)}
                onClick={() => setIsMenuOpen(false)}
                className={`px-2 py-3 text-base font-medium rounded transition-colors ${
                  isActive('/')
                    ? 'text-primary-500 bg-tuner-card'
                    : 'text-text-secondary hover:text-white hover:bg-tuner-card'
                }`}
              >
                {t('home')}
              </a>
              <a
                href={getLocalizedPath('/artists', locale)}
                onClick={() => setIsMenuOpen(false)}
                className={`px-2 py-3 text-base font-medium rounded transition-colors ${
                  artistsActive
                    ? 'text-primary-500 bg-tuner-card'
                    : 'text-text-secondary hover:text-white hover:bg-tuner-card'
                }`}
              >
                {t('artists')}
              </a>
              <a
                href={getLocalizedPath('/tools', locale)}
                onClick={() => setIsMenuOpen(false)}
                className={`px-2 py-3 text-base font-medium rounded transition-colors ${
                  isActive('/tools')
                    ? 'text-primary-500 bg-tuner-card'
                    : 'text-text-secondary hover:text-white hover:bg-tuner-card'
                }`}
              >
                {t('tools')}
              </a>
              <div className="border-t border-tuner-faded/30 my-2"></div>
              {toolItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMenuOpen(false)}
                  className="px-2 py-2 text-sm text-text-secondary hover:text-white hover:bg-tuner-card rounded transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
