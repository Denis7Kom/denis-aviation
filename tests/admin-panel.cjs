const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');

// DA-FR-252, 253 / TCS-ADM-06: every section of «Админка» has one link and one card.
const html = readFileSync('src/pages/admin.html', 'utf8');
const links = [...html.matchAll(/data-section="([\w-]+)"/g)].map(([, name]) => name);
const cards = [...html.matchAll(/<article[^>]*id="admin-([\w-]+)"/g)].map(([, name]) => name);
assert.deepEqual(links.toSorted(), cards.toSorted());
assert.equal(new Set(links).size, links.length);
const groups = (pattern) => [...html.matchAll(pattern)].map(([, name]) => name);
assert.deepEqual(groups(/data-open-group="(\w+)"/g), groups(/data-group="(\w+)"/g));

(async () => {
  const { nextFlight, timeLeft } = await import('../src/admin/panel.js');
  const now = Date.UTC(2026, 11, 28, 22);
  const at = (hours, status = 'published') => ({ departsAt: now + hours * 3600_000, status });
  const near = at(29.5);
  assert.equal(nextFlight([at(60), near, at(2, 'cancelled'), at(1, 'draft')]), near);
  assert.equal(nextFlight([at(-9, 'completed')]), undefined);
  const words = {
    in: (...parts) => parts.join(':'),
    flying: 'flying',
    past: 'past',
  };
  assert.equal(timeLeft(near, now, words), '1:5:30');
  assert.equal(timeLeft(at(0.5), now, words), '0:0:30');
  assert.equal(timeLeft(at(-1), now, words), 'past');
  assert.equal(timeLeft(at(-1, 'departed'), now, words), 'flying');
  console.log('PASS: sections of the side panel, the next flight and the time to it');
})();
