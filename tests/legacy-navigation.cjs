const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const read = (file) => readFileSync(file, 'utf8');
const home = read('index.html');
const links = home.match(/id="legacy-links"[^>]*>([^<]+)<\/script>/)[1];
const routes = JSON.parse(links);
const source = read('legacy-navigation.js');
const base = 'https://example.test/denis-aviation/';

function run(url) {
  let visited;
  let hashchange;
  const location = new URL(url, base);
  location.replace = (target) => {
    visited = target.href;
  };
  vm.runInNewContext(source, {
    URL,
    location,
    document: { getElementById: () => ({ textContent: links }) },
    window: {
      addEventListener: (event, fn) => {
        assert.equal(event, 'hashchange');
        hashchange = fn;
      },
    },
  });
  return {
    visited,
    location,
    hashchange: (hash) => {
      location.hash = hash;
      hashchange();
      return visited;
    },
  };
}

for (const [anchor, path] of Object.entries(routes)) {
  assert(read(path + 'index.html').includes('id="' + anchor + '"'), anchor);
  assert.equal(run('?via=legacy#' + anchor).visited, base + path + '?via=legacy#' + anchor);
}
// #162: parts of the long pages are reached on their section page.
assert.equal(routes.booking, 'flights/');
assert.equal(routes.logbook, 'destinations/');
assert.equal(routes.flying, 'fleet/');
assert.equal(routes.gallery, 'fleet/');
assert.equal(routes.privacy, 'privacy/');
assert.equal(run('index.html#%66lying').visited, base + 'fleet/#%66lying');
assert.equal(run('#site-intro').visited, undefined);
assert.equal(run('#constructor').visited, undefined);
assert.equal(run('#invalid%').visited, undefined);
assert.equal(run('').hashchange('#booking'), base + 'flights/#booking');
console.log('PASS: legacy fragment destinations under the GitHub Pages project base');
