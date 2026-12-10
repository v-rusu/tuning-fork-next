/**
 * The cause of the NUL bytes that `controlBytesCheck()` (astro.config.mjs)
 * fails the build on, shown with the installed react-dom: the Node stream
 * writer of renderToPipeableStream, which @astrojs/react uses for the islands
 * under Node, encodes the markup into 2048-byte views, and when a multi-byte
 * character does not fit in what is left of a view it writes the whole view,
 * the unused zero bytes at its end included. renderToString builds a string
 * and has no such view.
 *
 * Both of the installed builds are tested: the development build, which
 * Vitest loads for `react-dom/server`, and the production build, which
 * `astro build` loads (it sets NODE_ENV to production).
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { Writable } from 'node:stream';
import { createElement, type ReactElement } from 'react';
import * as development from 'react-dom/server';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const cjs = join(dirname(require.resolve('react-dom/package.json')), 'cjs');
const production = {
  ...require(join(cjs, 'react-dom-server-legacy.node.production.min.js')),
  ...require(join(cjs, 'react-dom-server.node.production.min.js')),
} as typeof development;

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

/** Every byte that renderToPipeableStream writes for `node`. */
function pipeableBytes(server: typeof development, node: ReactElement): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const stream = server.renderToPipeableStream(node, {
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

const nulOffsets = (bytes: Buffer) => [...bytes.keys()].filter((i) => bytes[i] === 0);

function bugGone(server: typeof development, build: string) {
  return (
    `react-dom ${server.version} (${build} build): renderToPipeableStream wrote no NUL byte for a two-byte ` +
    `character at byte ${VIEW - 1}, the last byte of the 2048-byte view of react-dom 18.3.1. The bug is gone: ` +
    'React fixed it in 19.0.0 (react/react#26228, "[Fizz Node] Fix null bytes written at text chunk boundaries"). ' +
    'Reconsider then: agents.md, "Build: control bytes in the HTML", which says the islands render through this ' +
    'writer and why the build checks for control bytes; astro.config.mjs keeps controlBytesCheck() as a guard ' +
    'against control bytes from any source, and any renderer setting added there to avoid this bug can go. ' +
    'Then make this test assert that no NUL is written.'
  );
}

for (const [build, server] of [
  ['development', development],
  ['production', production],
] as const) {
  describe(`react-dom/server, ${build} build`, () => {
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
  });
}
