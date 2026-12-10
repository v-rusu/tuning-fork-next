// Makes `astro build` render the React islands with renderToReadableStream.
// @astrojs/react imports `react-dom/server` and renders an island with
// renderToReadableStream when that module has it, else with
// renderToPipeableStream. React's Node build, which Node resolves
// `react-dom/server` to, has only the second, and its writer in react-dom 18
// can put NUL bytes before a multi-byte character (agents.md, "Build: control
// bytes in the HTML"). The alias points exactly `react-dom/server` at React's
// browser build, which has renderToReadableStream and writes no such byte.
//
// Only for `astro build`: with the alias, `astro dev` answers every page with
// a 500, "require is not defined" at react-dom/server.browser.js:8, so the dev
// server keeps the Node renderer.
//
// Only this module defines the alias: astro.config.mjs uses
// `reactServerAliasForBuild()`, and tests/build/react-server-alias.test.ts
// checks the object it adds, so the test cannot pass on a copy. Plain
// JavaScript with no dependencies, so that the config can import it.

/** Vite alias entry: the specifier `react-dom/server` and nothing else becomes `react-dom/server.browser`. */
export const reactServerAlias = {
  find: /^react-dom\/server$/,
  replacement: 'react-dom/server.browser',
};

/**
 * The integration that adds `reactServerAlias` to Vite's `resolve.alias` for
 * `astro build` only (`command` of `astro:config:setup`); for `astro dev`,
 * `preview` and `sync` it adds nothing.
 * @returns {import('astro').AstroIntegration}
 */
export function reactServerAliasForBuild() {
  return {
    name: 'react-server-alias',
    hooks: {
      'astro:config:setup': ({ command, updateConfig }) => {
        if (command === 'build') updateConfig({ vite: { resolve: { alias: [reactServerAlias] } } });
      },
    },
  };
}
