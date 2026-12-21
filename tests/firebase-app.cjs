const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// Firebase refuses a second app with the same name and other options. Several scripts of one page
// use it, and any of them may start first (Issue 196).
const files = [
  'requests.js',
  'request-status.js',
  'src/account/main.js',
  'src/admin/main.js',
  'src/booking/main.js',
];
const configs = files.map((file) => {
  const source = readFileSync(file, 'utf8');
  assert.match(source, /getApps\(\)\.length\s*\?\s*\w+\.getApp\(\)/, file + ' reuses the app');
  const block = /\{\s*(apiKey: '[^}]*)\}/.exec(source);
  assert(block, file + ' has a configuration');
  return Object.fromEntries(
    [...block[1].matchAll(/(\w+): '([^']*)'/g)].map(([, key, value]) => [key, value]),
  );
});
for (const [index, config] of configs.entries())
  assert.deepEqual(config, configs[0], files[index] + ' has the same configuration');
assert(configs[0].messagingSenderId, 'push needs the sender id');
console.log('PASS: every page script shares one Firebase app and configuration');
