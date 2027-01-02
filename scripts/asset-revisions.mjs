import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { pageFiles, requestPath } from '../src/pages/routes.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex').slice(0, 16);
const read = async (file) => (await readFile(file, 'utf8')).replace(/\r\n/g, '\n');
// These exact binary/vector assets form the installed app identity.
const icons = [
  'favicon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/apple-touch-icon.png',
];
const lazy = [
  'palette.js',
  'profile-ticket.js',
  'globe-scene.js',
  'replay-map.js',
  'console-terminal.js',
];

// A revision changes with content, not with the version number or a release PR.
export async function assetRevisions() {
  const files = (await readdir('.'))
    .filter((name) => /\.(js|css)$/.test(name) && name !== 'sw.js')
    .sort();
  const revisions = Object.fromEntries(
    await Promise.all([
      ...files.map(async (file) => [file, hash(await read(file))]),
      ...icons.map(async (file) => [file, hash(await readFile(file))]),
    ]),
  );
  return { revisions, runtime: hash(JSON.stringify(lazy.map((name) => revisions[name]))) };
}

export function stampAssets(html, { revisions, runtime }) {
  return html
    .replace(
      /((?:src|href)="(?:\.\.?\/)?)([\w-]+\.(?:js|css))(\?v=[^"&]+)"/g,
      (original, root, file, query) =>
        revisions[file] ? `${root}${file}${query}&r=${revisions[file]}"` : original,
    )
    .replace(
      /((?:src|href)="(?:\.\.?\/)?)(favicon\.svg|assets\/icons\/(?:icon-192|icon-512|apple-touch-icon)\.png)(?:\?r=[a-f0-9]{16})?"/g,
      (original, root, file) =>
        revisions[file] ? `${root}${file}?r=${revisions[file]}"` : original,
    )
    .replace(
      /(data-site-root="[^"]+")/,
      `$1 data-runtime-revision="${runtime}" data-airport-revision="${revisions['airport-place-labels.js']}"`,
    );
}

// Keep the app identity and manifest URL stable; only content-revised icon URLs change.
export async function reviseManifest({ check = false } = {}) {
  const source = await read('manifest.webmanifest');
  const manifest = JSON.parse(source);
  const { revisions } = await assetRevisions();
  for (const icon of manifest.icons) {
    const path = icon.src.replace(/\?r=[a-f0-9]{16}$/, '');
    if (!icons.includes(path)) throw new Error('Unknown manifest icon: ' + path);
    icon.src = `${path}?r=${revisions[path]}`;
  }
  const output = JSON.stringify(manifest, null, 2) + '\n';
  if (check) {
    if (source !== output) throw new Error('manifest.webmanifest is stale. Run npm run build.');
  } else await writeFile('manifest.webmanifest', output);
}

// The worker should change even for HTML-only builds, independent of automatic semver bumps.
// Hash the worker source excluding generated values, all HTML, local assets and shell images.
export async function reviseWorker({ check = false } = {}) {
  const source = await read('sw.js');
  const { revisions, runtime } = await assetRevisions();
  const shellSource = source.slice(
    source.indexOf('const SHELL = ['),
    source.indexOf("self.addEventListener('install'"),
  );
  const shellFiles = [...shellSource.matchAll(/'\.\/([^'?]+)(?:\?[^']*)?'/g)].map(
    ([, file]) => file,
  );
  const cached = Object.fromEntries(
    [...new Set(shellFiles)]
      .filter((file) => revisions[file] && !lazy.includes(file))
      .sort()
      .map((file) => [file, revisions[file]]),
  );
  const content = source
    .replace(/const BUILD_REVISION = '[^']*';/, "const BUILD_REVISION = '';")
    .replace(/const RUNTIME_REVISION = '[^']*';/, "const RUNTIME_REVISION = '';")
    .replace(/const ASSET_REVISIONS = \{[^}]*\}\s*;/, 'const ASSET_REVISIONS = {};');
  const inputs = [
    content,
    JSON.stringify(revisions),
    await read('manifest.webmanifest'),
    ...(await Promise.all([...pageFiles, requestPath].map(read))),
    ...(await Promise.all(
      shellFiles
        .filter((file) => !revisions[file] && file !== 'manifest.webmanifest')
        .map(async (file) => hash(await readFile(file))),
    )),
  ];
  const output = content
    .replace("const BUILD_REVISION = '';", `const BUILD_REVISION = '${hash(inputs.join('\0'))}';`)
    .replace("const RUNTIME_REVISION = '';", `const RUNTIME_REVISION = '${runtime}';`)
    .replace('const ASSET_REVISIONS = {};', `const ASSET_REVISIONS = ${JSON.stringify(cached)};`);
  if (check) {
    if (source !== output) throw new Error('sw.js is stale. Run npm run build.');
  } else await writeFile('sw.js', output);
}
