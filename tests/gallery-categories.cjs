const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  vm = require('node:vm');
const s = fs.readFileSync('gallery-page.js', 'utf8'),
  part = s.slice(
    s.indexOf('  function galleryText()'),
    s.indexOf("  document.addEventListener('aviation:language'"),
  );
const win = {};
vm.runInNewContext(fs.readFileSync('gallery-data.js', 'utf8'), { window: win });
const gallery = win.DK_GALLERY,
  filters = ['all', 'together', 'atc', 'flight', 'infinite', 'msfs'].map((x) => ({
    dataset: { galleryFilter: x },
    attrs: {},
    count: {},
    querySelector() {
      return this.count;
    },
    focus() {
      this.focused = true;
    },
    getAttribute(k) {
      return this.attrs[k];
    },
    addEventListener(k, f) {
      this.click = f;
    },
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
  }));

const html = fs.readFileSync('gallery/index.html', 'utf8');
assert.match(html, /<dialog\b[^>]*id="gallery-dialog"/);
const folderPattern = /data-gallery-filter="([^"]+)"[^>]*>\s*<img\s+src="([^"]+)"/g;
const covers = [...html.matchAll(folderPattern)];
assert.equal(covers.length, filters.length);
for (const [, category, src] of covers) {
  const item = gallery.find((entry) => entry.src === src.replace(/^\.\.\//, ''));
  assert(item, `Cover image is missing from gallery: ${src}`);
  assert(category === 'all' || item.categories.includes(category));
}
for (const item of gallery) {
  assert(!(item.categories.includes('infinite') && item.categories.includes('msfs')));
}
let frames = [];
const nodes = {};
function node() {
  return {
    hidden: false,
    open: false,
    dataset: {},
    attrs: {},
    children: [],
    addEventListener(k, f) {
      this[k] = f;
    },
    append(x) {
      this.children.push(x);
    },
    querySelector(s) {
      return s === 'img' ? this.children[0] : this.children[1];
    },
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
    removeAttribute(k) {
      delete this.attrs[k];
    },
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    focus() {},
  };
}
for (const id of [
  '#gallery',
  '#gallery-link',
  '#gallery-grid',
  '#gallery-folders',
  '#gallery-collection',
  '#gallery-back',
  '#gallery-title',
  '#gallery-caption',
  '#gallery-dialog',
  '#gallery-image',
  '#gallery-counter',
  '#gallery-close',
  '#gallery-prev',
  '#gallery-next',
  '.lightbox-caption',
])
  nodes[id] = node();
nodes['#gallery-grid'].append = (x) => frames.push(x);
const context = {
  gallery,
  root: '../',
  galleryIndex: 0,
  galleryOpener: null,
  galleryVisible: gallery.map((_, i) => i),
  lang: 'ru',
  document: { createElement: () => node() },
  $: (s) => nodes[s],
  $$: (s) => (s === '[data-gallery-filter]' ? filters : frames),
};
vm.runInNewContext(part, context);
assert.equal(frames.length, gallery.length);
for (const item of gallery) assert(fs.existsSync(item.src), `Missing gallery image: ${item.src}`);
for (const f of filters) {
  f.click();
  assert.equal(nodes['#gallery-folders'].hidden, true);
  assert.equal(nodes['#gallery-collection'].hidden, false);
  const visible = frames.filter((x) => !x.hidden),
    expected = gallery.filter(
      (x) => f.dataset.galleryFilter === 'all' || x.categories.includes(f.dataset.galleryFilter),
    );
  assert.equal(visible.length, expected.length);
  assert(visible.length);
  assert.equal(f.attrs['aria-pressed'], 'true');
  assert.equal(f.count.textContent, expected.length);
  visible[0].click();
  assert.equal(nodes['#gallery-counter'].textContent, `1 / ${visible.length}`);
  nodes['#gallery-next'].click();
  assert.equal(
    nodes['#gallery-counter'].textContent,
    `${visible.length === 1 ? 1 : 2} / ${visible.length}`,
  );
  nodes['#gallery-back'].click();
  assert.equal(nodes['#gallery-folders'].hidden, false);
  assert.equal(nodes['#gallery-collection'].hidden, true);
  assert.equal(f.focused, true);
}
console.log('PASS: gallery filters, accessible state, and filtered navigation');
