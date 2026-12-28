const assert = require('node:assert/strict');

// TCS-PRE-06 and 07: the order of tickets in the cabinet and the replacement played once.
(async () => {
  const { formerTicket, seenReplacements, ticketGroups } =
    await import('../src/account/tickets.js');
  const now = Date.parse('2027-01-08T10:00:00Z');
  const HOUR = 3600_000;
  const ticket = (reference, departsAt, more) => ({
    reference,
    departsAt,
    confirmedAt: now - HOUR,
    ...more,
  });
  const cancelled = { status: 'cancelled' };
  const tickets = [
    ticket('late', now + 90 * HOUR),
    ticket('third', now + 20 * HOUR, { replaces: 'second' }),
    ticket('gate', undefined, { confirmedAt: now - 900 * HOUR }),
    ticket('first', now + 20 * HOUR, cancelled),
    ticket('flown', now - 5 * HOUR, { confirmedAt: now - 50 * HOUR }),
    ticket('second', now + 20 * HOUR, { ...cancelled, replaces: 'first' }),
    ticket('gone', now + 5 * HOUR, cancelled),
    ticket('today', now - HOUR),
  ];
  const groups = ticketGroups(tickets, [{ reference: 'flown' }], now);
  assert.deepEqual(
    groups.map((group) => group.map(({ reference }) => reference)),
    [['today'], ['first', 'second', 'third'], ['late'], ['gone'], ['flown'], ['gate']],
  );
  // The former ticket was removed or damaged: the valid one stays in the list.
  assert.equal(ticketGroups([tickets[1]], [], now).length, 1);
  assert.equal(formerTicket(tickets[1], tickets).reference, 'second');
  assert.equal(formerTicket(tickets[0], tickets), null);
  assert.equal(formerTicket(undefined, undefined), null);

  const saved = new Map();
  globalThis.localStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
  };
  const [, third, , , , second] = tickets;
  let seen = seenReplacements();
  assert.equal(seen.isNew(third), true);
  assert.equal(seen.isNew(second), false, 'a cancelled replacement is not news');
  assert.equal(seen.isNew(tickets[0]), false);
  seen.add(third);
  assert.equal(seenReplacements().isNew(third), false, 'once per device');
  globalThis.localStorage.setItem = () => {
    throw new Error('blocked');
  };
  saved.clear();
  seen = seenReplacements();
  seen.add(third);
  assert.equal(seen.isNew(third), false, 'without the storage once per page');
  console.log('PASS: order of tickets, replaced tickets together, one movement per device');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
