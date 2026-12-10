/**
 * The cause of the NUL bytes that `controlBytesCheck()` (astro.config.mjs)
 * fails the build on, shown with the installed react-dom: the Node stream
 * writer of renderToPipeableStream, which @astrojs/react uses for the islands
 * under Node, encodes the markup into 2048-byte views, and when a multi-byte
 * character does not fit in what is left of a view it writes the whole view,
 * the unused zero bytes at its end included. renderToString builds a string
 * and has no such view. renderToReadableStream of React's browser build,
 * which `astro build` uses through the alias of scripts/react-server-alias.mjs,
 * encodes each chunk whole and writes none either.
 *
 * Both of the installed builds are tested: the development build, which
 * Vitest loads for `react-dom/server` and `react-dom/server.browser`, and the
 * production build, which `astro build` loads (it sets NODE_ENV to
 * production).
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { Writable } from 'node:stream';
import { createElement, useId, type ReactElement } from 'react';
import * as development from 'react-dom/server';
import * as browserDevelopment from 'react-dom/server.browser';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const cjs = join(dirname(require.resolve('react-dom/package.json')), 'cjs');
const production = {
  ...require(join(cjs, 'react-dom-server-legacy.node.production.min.js')),
  ...require(join(cjs, 'react-dom-server.node.production.min.js')),
} as typeof development;
const browserProduction = {
  ...require(join(cjs, 'react-dom-server-legacy.browser.production.min.js')),
  ...require(join(cjs, 'react-dom-server.browser.production.min.js')),
} as typeof browserDevelopment;

/** The size of the views react-dom 18's Node stream writer encodes into (`VIEW_SIZE`). */
const VIEW = 2048;

/** Three short paragraphs, a fourth of `pad` letters, then "Écouter C4". Each text is short enough (at most 682 characters) to go through the view. */
function element(pad: number): ReactElement {
  return createElement(
    'div',
    null,
    createElement('p', null, 'a'.repeat(600)),
    createElement('p', null, 'b'.repeat(600)),
    createElement('p', null, 'c'.repeat(600)),
    createElement('p', null, 'd'.repeat(pad)),
    createElement('span', null, 'Écouter C4'),
  );
}

const bytesOf = (text: string) => Buffer.from(text, 'utf8');

/** The UTF-8 offset of the "É" in `html`. */
const offsetOfE = (html: string) => bytesOf(html.slice(0, html.indexOf('É'))).length;

/** The padding that puts the first byte of the two-byte "É" on the last byte of the first view. */
function padForBoundary(server: typeof development) {
  const pad = VIEW - 1 - offsetOfE(server.renderToString(element(0)));
  if (pad < 0 || pad > 682) throw new Error(`padding ${pad} out of range: the markup of element() changed`);
  return pad;
}

/** Every byte that renderToPipeableStream writes for `node`, once all is ready, as @astrojs/react pipes it. */
function pipeableBytes(
  server: typeof development,
  node: ReactElement,
  options?: { identifierPrefix?: string },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const stream = server.renderToPipeableStream(node, {
      ...options,
      onShellError: reject,
      onError: reject,
      onAllReady() {
        stream.pipe(
          new Writable({
            write(chunk, _encoding, callback) {
              chunks.push(Buffer.from(chunk));
              callback();
            },
            final(callback) {
              resolve(Buffer.concat(chunks));
              callback();
            },
          }),
        );
      },
    });
  });
}

/**
 * Every byte that renderToReadableStream writes for `node`, read to the end
 * as @astrojs/react reads it (without waiting for `allReady`).
 */
async function readableBytes(
  server: typeof browserDevelopment,
  node: ReactElement,
  options?: { identifierPrefix?: string },
): Promise<Buffer> {
  const stream = await server.renderToReadableStream(node, options);
  const reader = stream.getReader();
  const chunks: Buffer[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks);
    chunks.push(Buffer.from(value));
  }
}

/** A component that writes a `useId` id, as the metronome does for its labels. */
function Labelled() {
  const id = useId();
  return createElement('label', { htmlFor: `${id}-bpm` }, 'BPM');
}

const nulOffsets = (bytes: Buffer) => [...bytes.keys()].filter((i) => bytes[i] === 0);
const withoutNul = (bytes: Buffer) => Buffer.from(bytes.filter((byte) => byte !== 0));

function bugGone(server: typeof development, build: string) {
  return (
    `react-dom ${server.version} (${build} build): renderToPipeableStream wrote no NUL byte for a two-byte ` +
    `character at byte ${VIEW - 1}, the last byte of the 2048-byte view of react-dom 18.3.1. The bug is gone: ` +
    'React fixed it in 19.0.0 (react/react#26228, "[Fizz Node] Fix null bytes written at text chunk boundaries"). ' +
    'Reconsider then: in astro.config.mjs, reactServerAliasForBuild() (scripts/react-server-alias.mjs), which ' +
    "makes the build render with renderToReadableStream of React's browser build only to avoid this writer, can go, " +
    'after every page built without it is compared with a build with it; controlBytesCheck() stays, as a guard ' +
    'against control bytes from any source. Update agents.md, "Build: control bytes in the HTML", which explains ' +
    'the alias by this bug. Then make this test assert that no NUL is written.'
  );
}

for (const [build, server, browser] of [
  ['development', development, browserDevelopment],
  ['production', production, browserProduction],
] as const) {
  describe(`react-dom/server and react-dom/server.browser, ${build} builds`, () => {
    it('is the Node build, the one @astrojs/react uses under Node: renderToPipeableStream, no renderToReadableStream', () => {
      // @astrojs/react 4.4.2 (server.js) takes renderToReadableStream when the
      // module has it, else renderToPipeableStream.
      expect(typeof server.renderToPipeableStream).toBe('function');
      expect('renderToReadableStream' in server).toBe(false);
    });

    it('renderToString writes no NUL, with the "É" on the view boundary', () => {
      const pad = padForBoundary(server);
      const html = server.renderToString(element(pad));
      expect(offsetOfE(html)).toBe(VIEW - 1);
      expect(nulOffsets(bytesOf(html))).toEqual([]);
    });

    it(`renderToPipeableStream writes a NUL at byte ${VIEW - 1}, before the "É" that does not fit, and loses nothing`, async () => {
      const pad = padForBoundary(server);
      const bytes = await pipeableBytes(server, element(pad));
      const nuls = nulOffsets(bytes);
      expect(nuls.length, bugGone(server, build)).toBeGreaterThan(0);
      expect(nuls).toEqual([VIEW - 1]);
      expect(bytes.subarray(VIEW - 1, VIEW + 2)).toEqual(Buffer.from([0x00, 0xc3, 0x89]));
      // Bytes are only added: without the NUL the output is renderToString's.
      expect(Buffer.concat([bytes.subarray(0, VIEW - 1), bytes.subarray(VIEW)])).toEqual(
        bytesOf(server.renderToString(element(pad))),
      );
    });

    it('renderToPipeableStream writes no NUL when the "É" does not fall on the boundary', async () => {
      // Catches a test that would pass on any output with a NUL.
      const pad = padForBoundary(server);
      for (const other of [pad - 1, pad + 1]) {
        expect(nulOffsets(await pipeableBytes(server, element(other))), `padding ${other}`).toEqual([]);
      }
    });

    it('renderToReadableStream of react-dom/server.browser writes no NUL, and the same bytes as the other two less the NUL', async () => {
      // The whole output, byte for byte, of the same element with the same
      // padding: this element has no Suspense boundary and no useId, so the
      // three renderers write the same markup.
      const pad = padForBoundary(server);
      const bytes = await readableBytes(browser, element(pad));
      expect(nulOffsets(bytes)).toEqual([]);
      expect(offsetOfE(bytes.toString('utf8'))).toBe(VIEW - 1);
      const piped = await pipeableBytes(server, element(pad));
      expect(bytes).toEqual(withoutNul(piped));
      expect(bytes).toEqual(bytesOf(server.renderToString(element(pad))));
    });

    it('renderToReadableStream with the island\'s identifierPrefix writes the useId ids of renderToPipeableStream; renderToString as @astrojs/react calls it does not', async () => {
      // @astrojs/react 4.4.2 passes the island's prefix to both stream
      // renderers and to the browser's hydrateRoot, but calls
      // renderToString(vnode) without it (experimentalDisableStreaming).
      const options = { identifierPrefix: 'r5' };
      const readable = (await readableBytes(browser, createElement(Labelled), options)).toString('utf8');
      const piped = (await pipeableBytes(server, createElement(Labelled), options)).toString('utf8');
      expect(readable).toBe('<label for=":r5R0:-bpm">BPM</label>');
      expect(piped).toBe(readable);
      expect(server.renderToString(createElement(Labelled))).toBe('<label for=":R0:-bpm">BPM</label>');
    });
  });
}
