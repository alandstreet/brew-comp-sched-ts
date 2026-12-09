/**
 * Makes the production build installable and usable offline, without extra dependencies:
 *  - emits a web app manifest and icons, and links them from index.html
 *  - writes dist/sw.js, a service worker that caches every built file (including the
 *    solver worker and highs.wasm) on the first visit
 * The app registers the service worker in src/pwa.ts.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin, ResolvedConfig } from 'vite';

const HERE = dirname(fileURLToPath(import.meta.url));
const ICONS = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-64.png'];

export interface OfflineOptions {
  name: string;
  shortName: string;
  description: string;
  themeColor: string;
  backgroundColor: string;
}

function manifest(o: OfflineOptions) {
  return {
    name: o.name,
    short_name: o.shortName,
    description: o.description,
    start_url: './',
    scope: './',
    display: 'standalone',
    theme_color: o.themeColor,
    background_color: o.backgroundColor,
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

/** Builds sw.js from the template. `files` are paths relative to the output directory. */
export function generateServiceWorker(files: { path: string; content: Buffer }[]): string {
  const hash = createHash('sha256');
  for (const f of [...files].sort((a, b) => a.path.localeCompare(b.path))) {
    hash.update(f.path).update('\0').update(f.content).update('\0');
  }
  const version = hash.digest('hex').slice(0, 12);
  const paths = files.map((f) => f.path).filter((p) => p !== 'index.html').sort();
  const template = readFileSync(join(HERE, 'sw-template.js'), 'utf8');
  const fill = (text: string, placeholder: string, value: string) => {
    if (text.split(placeholder).length !== 2) throw new Error(`sw-template.js must contain ${placeholder} exactly once`);
    return text.replace(placeholder, () => value);
  };
  return fill(fill(template, "'__VERSION__'", `'${version}'`), '= __FILES__;', `= ${JSON.stringify(paths, null, 2)};`);
}

export function offline(options: OfflineOptions): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'brewcompsched-offline',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest(options), null, 2) });
      for (const icon of ICONS) {
        this.emitFile({ type: 'asset', fileName: `icons/${icon}`, source: readFileSync(join(HERE, 'icons', icon)) });
      }
    },
    transformIndexHtml: {
      // 'post' so Vite leaves these relative links exactly as written.
      order: 'post',
      handler: () => [
        { tag: 'link', attrs: { rel: 'manifest', href: 'manifest.webmanifest' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'icon', type: 'image/png', href: 'icons/favicon-64.png' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: 'icons/apple-touch-icon.png' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'theme-color', content: options.themeColor }, injectTo: 'head' },
      ],
    },
    // Runs after everything, including the solver worker's own bundle and its .wasm, is written.
    closeBundle() {
      const outDir = resolve(config.root, config.build.outDir);
      const files = listFiles(outDir)
        .map((full) => relative(outDir, full).split(sep).join('/'))
        .filter((p) => p !== 'sw.js' && !p.endsWith('.map'))
        .map((path) => ({ path, content: readFileSync(join(outDir, path)) }));
      writeFileSync(join(outDir, 'sw.js'), generateServiceWorker(files));
      config.logger.info(`\nOffline: sw.js caches ${files.length} files`);
    },
  };
}
