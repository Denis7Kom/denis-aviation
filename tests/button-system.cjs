const assert = require('node:assert/strict');
const fs = require('node:fs');

// DA-FR-141 / TCS-BTN-01 (#177): one button system with primary, danger and disabled kinds.
const css = fs.readFileSync('style.css', 'utf8');
const rule = (selector) => {
  const start = css.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `${selector} rule exists`);
  return css.slice(start, css.indexOf('}', start));
};
assert.match(rule('.button'), /min-height: 48px/);
assert.match(rule('.button'), /border-radius: 12px/);
assert.match(rule('.button.primary'), /background: #8cc4ff/);
assert.match(rule('.button.danger'), /color: #ff9b92/);
assert.ok(css.includes('.button:disabled'), 'disabled kind exists');

// The ticket lookup and the data removal live in the cabinet (#218).
const booking = fs.readFileSync('account/index.html', 'utf8');
assert.doesNotMatch(
  fs.readFileSync('tickets/index.html', 'utf8') + fs.readFileSync('index.html', 'utf8'),
  /data-ticket-lookup|data-booking-removal/,
);
assert.match(
  booking,
  /<form[^>]*data-ticket-lookup[^>]*class="booking-lookup"|class="booking-lookup"[^>]*data-ticket-lookup/,
);
const removal = booking.slice(booking.indexOf('data-booking-removal'));
assert.match(removal, /class="button danger"/, 'removal button is the danger kind');
assert.match(
  fs.readFileSync('src/account/main.js', 'utf8'),
  /removalButton\.disabled = !removal\.querySelector\('input'\)\.checked/,
  'removal button waits for the box',
);
for (const page of ['account/index.html', 'admin/index.html']) {
  assert.match(fs.readFileSync(page, 'utf8'), /class="button primary"/, `${page} uses the system`);
}
