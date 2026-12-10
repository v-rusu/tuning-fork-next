/**
 * The build's check for control bytes in the built HTML
 * (`scripts/control-bytes.mjs`, `controlBytesCheck()` in astro.config.mjs),
 * on bytes and on files in a temporary directory: no build is run.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  controlBytesCheck,
  controlBytesMessage,
  findControlBytes,
  htmlFiles,
  isControlByte,
  scanHtml,
} from '../../scripts/control-bytes.mjs';

const utf8 = (text: string) => new TextEncoder().encode(text);

/** A string button as react-dom 18's stream writer can write it: a NUL before the "É" of its aria-label. */
const BUTTON = utf8('<button aria-pressed="false" aria-label="\u0000Écouter C4 (261,6 Hz)">');

describe('isControlByte', () => {
  it('is true for 0x00-0x08, 0x0B, 0x0C and 0x0E-0x1F, and for no other byte', () => {
    // Catches a range that lets one of them through, or that takes tab, line
    // feed or carriage return, which every page has.
    const expected = [0, 1, 2, 3, 4, 5, 6, 7, 8, 0x0b, 0x0c];
    for (let byte = 0x0e; byte <= 0x1f; byte++) expected.push(byte);
    const found = [];
    for (let byte = 0; byte <= 0xff; byte++) if (isControlByte(byte)) found.push(byte);
    expect(found).toEqual(expected);
  });

  it('is false for tab, line feed, carriage return, space and DEL', () => {
    for (const byte of [0x09, 0x0a, 0x0d, 0x20, 0x7f]) expect(isControlByte(byte), `0x${byte.toString(16)}`).toBe(false);
  });
});

describe('findControlBytes', () => {
  it('finds the NUL of the button, at its offset counted from 0', () => {
    const offset = BUTTON.indexOf(0);
    expect(offset).toBe('<button aria-pressed="false" aria-label="'.length);
    expect(findControlBytes(BUTTON)).toEqual([{ offset, byte: 0 }]);
  });

  it('finds nothing in UTF-8 text with two-, three- and four-byte characters, tabs and both line ends', () => {
    // Catches a scan that reads a byte of a multi-byte character as a control
    // byte: every such byte is 0x80 or above.
    expect(findControlBytes(utf8('Écouter\tla ré\r\nの音 🎸 ß Ω\n'))).toEqual([]);
    expect(findControlBytes(new Uint8Array(0))).toEqual([]);
  });

  it('finds every control byte, in order, with its value', () => {
    const bytes = utf8('\u0000a\u000bé\u001f\u0001');
    expect(findControlBytes(bytes)).toEqual([
      { offset: 0, byte: 0x00 },
      { offset: 2, byte: 0x0b },
      { offset: 5, byte: 0x1f },
      { offset: 6, byte: 0x01 },
    ]);
  });
});

describe('controlBytesMessage', () => {
  it('names each file with the offset and value of each control byte', () => {
    const message = controlBytesMessage([
      { file: 'fr/tools/tuner/banjo/double-c/index.html', found: [{ offset: 15123, byte: 0 }] },
      { file: 'index.html', found: [{ offset: 7, byte: 0x0b }, { offset: 9, byte: 0x1f }] },
    ]);
    expect(message).toContain('2 built HTML files hold a control byte');
    expect(message).toContain('  fr/tools/tuner/banjo/double-c/index.html: byte 15123 (0x00)\n');
    expect(message).toContain('  index.html: byte 7 (0x0B), byte 9 (0x1F)\n');
  });

  it('lists ten offsets of a file and counts the others', () => {
    const found = Array.from({ length: 13 }, (_, offset) => ({ offset, byte: 0 }));
    const message = controlBytesMessage([{ file: 'a/index.html', found }]);
    expect(message).toContain('1 built HTML file holds a control byte');
    expect(message).toContain('byte 9 (0x00), and 3 more\n');
    expect(message).not.toContain('byte 10 (0x00)');
  });

  it('says that the renderer is the likely cause and where agents.md explains it', () => {
    const message = controlBytesMessage([{ file: 'index.html', found: [{ offset: 0, byte: 0 }] }]);
    expect(message).toContain('renderToPipeableStream of react-dom 18');
    expect(message).toContain('"Build: control bytes in the HTML" in agents.md');
  });

  it('names a section that agents.md has', () => {
    // Catches a renamed section that leaves the message pointing nowhere.
    const agents = readFileSync(new URL('../../agents.md', import.meta.url), 'utf8');
    expect(agents.split('\n')).toContain('## Build: control bytes in the HTML');
  });
});

describe('on files', () => {
  let dir = '';
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = '';
  });

  /** A temporary output directory with these files (path relative to it, content). */
  function dist(files: Record<string, string | Uint8Array>) {
    dir = mkdtempSync(join(tmpdir(), 'control-bytes-'));
    for (const [path, content] of Object.entries(files)) {
      const file = join(dir, path);
      mkdirSync(join(file, '..'), { recursive: true });
      writeFileSync(file, content);
    }
    return dir;
  }

  const logger = () => {
    const lines: string[] = [];
    return { lines, info: (line: string) => lines.push(line) };
  };

  /** Runs the integration's hook as Astro does after a build of `out`. */
  function runHook(out: string, log = logger()) {
    const hook = controlBytesCheck().hooks['astro:build:done'] as (options: { dir: URL; logger: unknown }) => void;
    hook({ dir: pathToFileURL(`${out}/`), logger: log });
    return log.lines;
  }

  it('htmlFiles lists the .html files at any depth, relative and sorted, and nothing else', () => {
    const out = dist({
      'index.html': '',
      'fr/tools/tuner/banjo/double-c/index.html': '',
      '404.html': '',
      'sitemap-0.xml': '',
      '_astro/client.js': '',
      'notes.html.txt': '',
      'odd.html/index.htm': '',
    });
    expect(htmlFiles(out)).toEqual(['404.html', 'fr/tools/tuner/banjo/double-c/index.html', 'index.html']);
  });

  it('scanHtml reads every .html file and reports only those with a control byte', () => {
    const out = dist({
      'index.html': '<p>ok</p>\n',
      'fr/tools/tuner/banjo/double-c/index.html': BUTTON,
      'sitemap-0.xml': '\u0000',
    });
    expect(scanHtml(out)).toEqual({
      files: 2,
      problems: [{ file: 'fr/tools/tuner/banjo/double-c/index.html', found: [{ offset: BUTTON.indexOf(0), byte: 0 }] }],
    });
  });

  it('the hook fails the build with the file and the offset', () => {
    const out = dist({ 'index.html': '<p>ok</p>', 'fr/tools/tuner/banjo/double-c/index.html': BUTTON });
    expect(() => runHook(out)).toThrow(`  fr/tools/tuner/banjo/double-c/index.html: byte ${BUTTON.indexOf(0)} (0x00)`);
  });

  it('the hook passes a clean build and logs how many files it read', () => {
    const out = dist({ 'index.html': '<p>Écouter</p>\r\n', 'es/index.html': '<p>\tÉ</p>' });
    expect(runHook(out)).toEqual(['2 HTML files read, no control byte']);
  });

  it('the hook fails when it finds no .html file, as it cannot tell', () => {
    // Catches a check that reads the wrong directory and reports it clean.
    const out = dist({ 'sitemap-0.xml': '' });
    expect(() => runHook(out)).toThrow('could not tell');
  });

  it('the hook changes no file', () => {
    const out = dist({ 'index.html': '<p>ok</p>', 'fr/index.html': BUTTON });
    const before = ['index.html', 'fr/index.html'].map((path) => ({
      bytes: readFileSync(join(out, path)),
      mtime: statSync(join(out, path)).mtimeMs,
    }));
    expect(() => runHook(out)).toThrow();
    ['index.html', 'fr/index.html'].forEach((path, i) => {
      expect(readFileSync(join(out, path)).equals(before[i].bytes), path).toBe(true);
      expect(statSync(join(out, path)).mtimeMs, path).toBe(before[i].mtime);
    });
  });
});
