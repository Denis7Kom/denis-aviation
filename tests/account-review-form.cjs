const assert = require('node:assert/strict');

// The form of the admin page (#276) with a small fake DOM.
const control = (value = '') => ({
  value,
  required: false,
  listeners: {},
  addEventListener(type, handler) {
    this.listeners[type] = handler;
  },
});
const times = { hidden: true };
const button = { disabled: false };
const elements = {
  action: control('reverse'),
  reference: control(),
  reason: control(),
  blockOffAt: control(),
  blockOnAt: control(),
};
const review = {
  elements,
  listeners: {},
  addEventListener(type, handler) {
    this.listeners[type] = handler;
  },
  // A browser reports invalid for any required empty control, even a hidden one.
  reportValidity() {
    return Object.values(elements).every((item) => !item.required || item.value !== '');
  },
  reset() {
    elements.action.value = 'reverse';
    for (const name of ['reference', 'reason', 'blockOffAt', 'blockOnAt'])
      elements[name].value = '';
  },
  querySelector: (selector) => (selector === 'button' ? button : times),
};
elements.reference.required = true;
elements.reason.required = true;
const requests = [];
const codes = [];
let failure = '';

const select = (action) => {
  elements.action.value = action;
  elements.action.listeners.change();
};
const fill = (values) => {
  for (const [name, value] of Object.entries(values)) elements[name].value = value;
};
const submit = () => review.listeners.submit({ preventDefault() {} });

(async () => {
  const { createReview } = await import('../src/admin/review.js');
  createReview(
    review,
    async (payload) => {
      if (failure) throw new Error(failure);
      requests.push(payload);
    },
    (code) => codes.push(code),
  );
  // Timing fields are required only for the correction action.
  assert.equal(elements.blockOffAt.required, false);
  select('correct');
  assert.equal(times.hidden, false);
  assert.equal(elements.blockOffAt.required && elements.blockOnAt.required, true);
  fill({ reference: 'ref-1', reason: 'Collector gap, owner checked.' });
  await submit();
  assert.equal(requests.length, 0, 'correction without timestamps must stay blocked');

  // A valid correction submits and resets the form to the reversal action.
  fill({ blockOffAt: '2026-12-20T10:00', blockOnAt: '2026-12-20T12:30' });
  await submit();
  assert.equal(requests.length, 1);
  assert.equal(requests[0].action, 'correct');
  assert.equal(Number.isFinite(requests[0].blockOnAt), true);
  assert.equal(elements.action.value, 'reverse');
  assert.equal(times.hidden, true);
  assert.equal(elements.blockOffAt.required || elements.blockOnAt.required, false);

  // The next reversal works without reloading or toggling the selector.
  fill({ reference: 'ref-2', reason: 'Credit reversed after review.' });
  await submit();
  assert.equal(requests.length, 2, 'reversal after a correction must submit');
  assert.equal(requests[1].action, 'reverse');
  assert.equal('blockOffAt' in requests[1], false);

  // A refused review keeps the typed text and says why.
  fill({ reference: 'ref-3', reason: 'Credit reversed after review.' });
  failure = 'notFound';
  await submit();
  failure = 'anything else';
  await submit();
  assert.deepEqual(codes, ['saved', 'saved', 'notFound', 'saveFailed']);
  assert.equal(elements.reference.value, 'ref-3');
  assert.equal(button.disabled, false);
  console.log('PASS: review form timing fields, required validation and reset after correction');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
