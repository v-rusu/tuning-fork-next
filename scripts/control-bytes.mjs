// The build's check for control bytes in the built pages. `controlBytesCheck()`
// is an integration in astro.config.mjs: after the build (`astro:build:done`)
// it reads every `.html` file under the output directory and fails the build,
// naming each file and byte offset, if one holds a control byte other than
// tab, line feed and carriage return (0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F). It
// only reads: it changes no file.
//
// The likely source of such a byte is the renderer of the React islands:
// renderToPipeableStream of react-dom 18, which @astrojs/react uses under
// Node, writes one to three NUL bytes before a multi-byte character that does
// not fit in what is left of its 2048-byte buffer. agents.md, "Build: control
// bytes in the HTML", has the details; tests/build/ shows the bug.
//
// Plain JavaScript with only Node's built-in modules, so that astro.config.mjs
// can import it and Vitest can test it (tests/build/).

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * True for a byte the built HTML must not hold: 0x00-0x08, 0x0B, 0x0C and
 * 0x0E-0x1F. Tab (0x09), line feed (0x0A) and carriage return (0x0D) are
 * allowed. In UTF-8 a byte below 0x80 is always a character of its own, so
 * these bytes are exactly the characters U+0000-U+001F less those three.
 * @param {number} byte
 */
export function isControlByte(byte) {
  return byte <= 0x08 || byte === 0x0b || byte === 0x0c || (byte >= 0x0e && byte <= 0x1f);
}

/**
 * The control bytes of `bytes` (see `isControlByte`) in order, each with its
 * offset, counted from 0.
 * @param {Uint8Array} bytes
 * @returns {{ offset: number, byte: number }[]}
 */
export function findControlBytes(bytes) {
  const found = [];
  for (let offset = 0; offset < bytes.length; offset++) {
    if (isControlByte(bytes[offset])) found.push({ offset, byte: bytes[offset] });
  }
  return found;
}

/**
 * The `.html` files under `dir`, at any depth, as paths relative to `dir`
 * written with '/', sorted. Symbolic links are not followed.
 * @param {string} dir
 * @returns {string[]}
 */
export function htmlFiles(dir) {
  const files = [];
  const walk = (sub) => {
    for (const entry of readdirSync(join(dir, sub), { withFileTypes: true })) {
      const path = sub === '' ? entry.name : `${sub}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && entry.name.endsWith('.html')) files.push(path);
    }
  };
  walk('');
  return files.sort();
}

/**
 * Reads every `.html` file under `dir`: how many there are, and each one that
 * holds a control byte with its control bytes.
 * @param {string} dir
 * @returns {{ files: number, problems: { file: string, found: { offset: number, byte: number }[] }[] }}
 */
export function scanHtml(dir) {
  const files = htmlFiles(dir);
  const problems = [];
  for (const file of files) {
    const found = findControlBytes(readFileSync(join(dir, file)));
    if (found.length > 0) problems.push({ file, found });
  }
  return { files: files.length, problems };
}

/** How many offsets the message lists for one file; it gives the count of the others. */
const LISTED = 10;

const hex = (byte) => `0x${byte.toString(16).toUpperCase().padStart(2, '0')}`;

/**
 * The message the build fails with: each file `scanHtml` found, with the
 * offset and value of its control bytes (the first ten and the number of the
 * others), then the likely cause and where agents.md explains it.
 * @param {{ file: string, found: { offset: number, byte: number }[] }[]} problems
 * @returns {string}
 */
export function controlBytesMessage(problems) {
  const files = problems.map(({ file, found }) => {
    const listed = found
      .slice(0, LISTED)
      .map(({ offset, byte }) => `byte ${offset} (${hex(byte)})`)
      .join(', ');
    const others = found.length > LISTED ? `, and ${found.length - LISTED} more` : '';
    return `  ${file}: ${listed}${others}`;
  });
  const count = problems.length === 1 ? '1 built HTML file holds' : `${problems.length} built HTML files hold`;
  return [
    `${count} a control byte (0x00-0x08, 0x0B, 0x0C or 0x0E-0x1F; offsets count from 0):`,
    ...files,
    'A NUL (0x00) just before a multi-byte character, such as an accented letter, is most likely the renderer ' +
      'of the React islands: renderToPipeableStream of react-dom 18, which @astrojs/react uses under Node, writes ' +
      'one to three NUL bytes before a multi-byte character that does not fit in what is left of its 2048-byte buffer. ' +
      'Any other control byte most likely comes from the text the page was built from (src/data/, the locale files).',
    'See "Build: control bytes in the HTML" in agents.md.',
  ].join('\n');
}

/**
 * The integration that runs the check after the build. Its `astro:build:done`
 * hook reads every `.html` file of the output directory and throws, which
 * fails the build, with the message of `controlBytesMessage` when a file holds
 * a control byte, or when it finds no `.html` file at all and so cannot tell.
 * Otherwise it logs the number of files it read. It changes no file.
 * @returns {import('astro').AstroIntegration}
 */
export function controlBytesCheck() {
  return {
    name: 'control-bytes-check',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const path = fileURLToPath(dir);
        const { files, problems } = scanHtml(path);
        if (files === 0) {
          throw new Error(`Found no .html file under ${path}, so could not tell whether the built pages hold a control byte.`);
        }
        if (problems.length > 0) throw new Error(controlBytesMessage(problems));
        logger.info(`${files} HTML files read, no control byte`);
      },
    },
  };
}
