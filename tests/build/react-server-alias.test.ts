/**
 * The setting that makes `astro build` render the React islands with
 * renderToReadableStream (`scripts/react-server-alias.mjs`, used by
 * astro.config.mjs): for the build only, a Vite alias that maps exactly
 * `react-dom/server` to a module that has renderToReadableStream.
 */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import config from '../../astro.config.mjs';
import { reactServerAlias, reactServerAliasForBuild } from '../../scripts/react-server-alias.mjs';

const require = createRequire(import.meta.url);

type Hook = (options: { command: string; updateConfig: (update: unknown) => void }) => void;

/** What an integration's `astro:config:setup` hook passes to `updateConfig` for `command`. */
function updatesFor(integration: { hooks: Record<string, unknown> }, command: string) {
  const updates: unknown[] = [];
  (integration.hooks['astro:config:setup'] as Hook)({ command, updateConfig: (update) => updates.push(update) });
  return updates;
}

/**
 * The specifier Vite's alias plugin makes of `id` with this entry. For a
 * RegExp `find`, vite 6.4.1 tests `find.test(id)` (`matches`) and replaces
 * with `id.replace(find, replacement)`.
 */
function aliased(id: string) {
  return reactServerAlias.find.test(id) ? id.replace(reactServerAlias.find, reactServerAlias.replacement) : id;
}

describe('reactServerAlias', () => {
  it('maps react-dom/server to react-dom/server.browser', () => {
    expect(aliased('react-dom/server')).toBe('react-dom/server.browser');
  });

  it('maps nothing wider: no other react-dom entry, no path under it, no look-alike', () => {
    // Catches a string `find` (Vite matches a string as a prefix of `<find>/...`)
    // or a RegExp without its anchors.
    for (const id of [
      'react-dom',
      'react-dom/client',
      'react-dom/server.node',
      'react-dom/server.browser',
      'react-dom/server.js',
      'react-dom/server/',
      'react-dom/server/x',
      'preact-dom/server',
      '/node_modules/react-dom/server',
    ]) {
      expect(aliased(id), id).toBe(id);
    }
  });

  it('maps to a module that has renderToReadableStream, which react-dom/server under Node lacks', () => {
    // @astrojs/react 4.4.2 (server.js) uses renderToReadableStream when the
    // module has it: that is what the alias is for.
    expect(typeof require(reactServerAlias.replacement).renderToReadableStream).toBe('function');
    expect('renderToReadableStream' in require('react-dom/server')).toBe(false);
  });
});

describe('reactServerAliasForBuild', () => {
  it('adds this alias object, and only it, to Vite for astro build', () => {
    const updates = updatesFor(reactServerAliasForBuild(), 'build');
    expect(updates).toEqual([{ vite: { resolve: { alias: [reactServerAlias] } } }]);
    expect((updates[0] as { vite: { resolve: { alias: unknown[] } } }).vite.resolve.alias[0]).toBe(reactServerAlias);
  });

  it('adds nothing for astro dev, preview and sync', () => {
    // astro dev answers every page with a 500 when the alias is set.
    for (const command of ['dev', 'preview', 'sync']) expect(updatesFor(reactServerAliasForBuild(), command), command).toEqual([]);
  });
});

describe('astro.config.mjs', () => {
  it('uses the integration of scripts/react-server-alias.mjs, which adds this module’s alias object', () => {
    // Catches a config that drops the integration or defines its own copy of the alias.
    const integrations = (config.integrations ?? []).filter((i) => i.name === 'react-server-alias');
    expect(integrations).toHaveLength(1);
    const updates = updatesFor(integrations[0], 'build') as { vite: { resolve: { alias: unknown[] } } }[];
    expect(updates[0].vite.resolve.alias[0]).toBe(reactServerAlias);
  });

  it('sets no alias of its own, which would reach astro dev too', () => {
    expect(config.vite?.resolve?.alias).toBeUndefined();
  });

  it('leaves experimentalDisableStreaming of @astrojs/react unset', () => {
    // The option calls renderToString without the island's id prefix, so
    // useId ids in the HTML differ from the browser's.
    const react = (config.integrations ?? []).filter((i) => i.name === '@astrojs/react');
    expect(react).toHaveLength(1);
    const updates: { vite?: { plugins?: { name?: string; load?: (id: string) => unknown }[] } }[] = [];
    (react[0].hooks['astro:config:setup'] as unknown as (o: unknown) => void)({
      command: 'build',
      updateConfig: (update: (typeof updates)[number]) => updates.push(update),
      addRenderer: () => {},
      injectScript: () => {},
    });
    const opts = updates
      .flatMap((update) => update.vite?.plugins ?? [])
      .find((plugin) => plugin?.name === '@astrojs/react:opts');
    expect(opts).toBeDefined();
    expect(String((opts!.load!('\0astro:react:opts') as { code: string }).code)).toMatch(
      /experimentalDisableStreaming: false/,
    );
  });
});
