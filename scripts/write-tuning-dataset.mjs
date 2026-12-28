// Writes the open dataset, data/guitar-tunings.json and data/guitar-tunings.csv,
// from the artist files: `npm run data`. The rows and the text of both files
// come from `datasetFiles` in src/lib/data/tuningDataset.ts, which the test
// tests/data/tuningDataset.test.ts calls too, so the test fails when a data
// change is committed without the files this writes.
//
// That module reads the data through the site's own code, which imports with
// the `@/` alias of tsconfig.json and uses import.meta.glob. Plain Node has
// neither, so the script loads it through Vite (a dependency of Astro and
// Vitest, so nothing is added) with the alias the site's code needs, and
// closes the server when the files are written. The site's address is the
// `site` of astro.config.mjs. The paths are taken from this file's own
// place, so the script writes the same files from any working directory.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import config from '../astro.config.mjs';

const root = new URL('../', import.meta.url);

const server = await createServer({
  configFile: false,
  root: fileURLToPath(root),
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  // tsconfig.json: "@/*" is "./src/*".
  resolve: { alias: [{ find: /^@\//, replacement: fileURLToPath(new URL('src/', root)) }] },
});

try {
  const { datasetFiles } = await server.ssrLoadModule('/src/lib/data/tuningDataset.ts');
  for (const file of datasetFiles(new URL(config.site))) {
    writeFileSync(new URL(file.path, root), file.text);
    console.log(`wrote ${file.path}`);
  }
} finally {
  await server.close();
}
