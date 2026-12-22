import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { event } from '../backend/event.js';

const rootDir = dirname(fileURLToPath(import.meta.url));

function staticEventApi() {
  return {
    name: 'static-event-api',
    writeBundle(options) {
      const outDir = options.dir ? resolve(rootDir, options.dir) : resolve(rootDir, 'dist');
      const apiDir = resolve(outDir, 'api');
      mkdirSync(apiDir, { recursive: true });
      writeFileSync(resolve(apiDir, 'event.json'), JSON.stringify(event));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [staticEventApi()],
  server: { proxy: { '/api': 'http://127.0.0.1:4173' } },
});
