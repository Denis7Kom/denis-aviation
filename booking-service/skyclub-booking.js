import { appendWalletMovement } from './wallet-history.js';
import { skyclubProgress, skyclubSeatPrice } from '../src/data/skyclub-economy.js';
import { reportFailure } from './diagnostics.js';
import { openingWallet, readWallet, walletPath, walletWrites } from './skyclub-wallet.js';

const holdPath = (uid, id) => `reservationUsers/${uid}/holds/${id}`;
const pendingPath = (id) => `skyclubPending/${id}`;
const root = (uid) => `reservationUsers/${uid}`;
const eventPath = (uid, id, revision) => `${root(uid)}/walletEvents/${id}-hold-${revision}`;

export function redemptionEnabled(env) {
  return (
    env.SKYCLUB_V2_ACCRUAL === 'true' &&
    env.SKYCLUB_V2_REDEMPTION === 'true' &&
    env.SKYCLUB_V2_SETTLEMENT === 'true'
  );
}

export async function redemptionQuote(store, uid, seat, sale, adminDiscountPercent = 0) {
  const wallet =
    (await store.get(walletPath(uid))) ??
    openingWallet(await store.listDocuments(root(uid) + '/journeys'));
  const price = skyclubSeatPrice(
    seat,
    sale.plannedMinutes ?? sale.minutes,
    skyclubProgress(wallet.xp).discountPercent,
    adminDiscountPercent,
  );
  return {
    price: {
      ...price,
      durationSource: sale.plannedMinutes ? 'briefing' : sale.estimated ? 'estimate' : 'filed',
    },
    availableSm: wallet.sm - wallet.reservedSm,
  };
}

export const priceToken = (price, ...selection) =>
  JSON.stringify([
    price.version,
    ...selection,
    price.tariff,
    price.plannedMinutes,
    price.discountPercent,
    price.durationSource,
    price.sm,
    ...(price.adminDiscountPercent ? [price.adminDiscountPercent] : []),
  ]);

export async function reserveSkyMiles(
  tx,
  uid,
  ticket,
  seat,
  sale,
  input,
  now,
  adminDiscountPercent = 0,
) {
  const state = await readWallet(tx, uid, true);
  const { wallet } = state;
  const price = {
    ...skyclubSeatPrice(
      seat,
      sale.plannedMinutes ?? sale.minutes,
      skyclubProgress(wallet.xp).discountPercent,
      adminDiscountPercent,
    ),
    durationSource: sale.plannedMinutes ? 'briefing' : sale.estimated ? 'estimate' : 'filed',
  };
  if (
    input.skyclubQuote !== priceToken(price, ticket.id, seat.id) &&
    (price.sm || input.skyclubQuote !== undefined)
  )
    throw new Error('quoteChanged');
  ticket.skyclubPrice = price;
  return openHold(tx, uid, ticket, price.sm, now, state);
}

async function openHold(tx, uid, ticket, sm, now, state) {
  if (!sm) return [];
  const own = state ?? (await readWallet(tx, uid, true));
  const { wallet } = own;
  if (wallet.sm - wallet.reservedSm < sm) throw new Error('insufficientSm');
  const id = ticket.reference;
  ticket.skyclubHold = id;
  return [
    ...walletWrites(
      tx,
      uid,
      own,
      appendWalletMovement(
        wallet,
        { ...wallet, reservedSm: wallet.reservedSm + sm },
        { id: id + '-hold-1', action: 'reserve', reservedSm: sm, at: now },
      ),
    ),
    tx.create(holdPath(uid, id), { status: 'held', sm, revision: 1 }),
    tx.create(eventPath(uid, id, 1), { action: 'reserve', reservedSm: sm, at: now }),
    tx.create(pendingPath(id), {
      uid,
      flight: ticket.id,
      reference: ticket.reference,
      pending: true,
    }),
  ];
}

export async function changeSeatHold(tx, uid, ticket, now) {
  if (!ticket.skyclubHold) return openHold(tx, uid, ticket, ticket.skyclubPrice.sm, now);
  const changes = holdChanges(tx, now);
  await changes.change(uid, ticket, 'held', ticket.skyclubPrice.sm);
  return changes.writes();
}

export function flownEvidence(live, record) {
  return [live, record].some((item) => item?.airborneObservedAt || item?.status === 'completed');
}

// One wallet write per UID even when an automatic plan update touches several of their tickets.
export function holdChanges(tx, now) {
  const balances = new Map();
  const writes = [];
  return {
    async change(uid, ticket, action, amount = 0, replacement = '') {
      const id = ticket.skyclubHold;
      if (!id) return;
      const path = holdPath(uid, id);
      const [hold, pending, account] = await tx.get(path, pendingPath(id), root(uid));
      if (account?.removing) throw new Error('removing');
      if (action !== 'held' && hold?.status === action) return;
      if (action === 'released' && hold?.status === 'captured') return;
      if (hold?.status !== 'held' || !pending) throw new Error('closed');
      const wallet = balances.get(uid) ?? (await readWallet(tx, uid, false))?.wallet;
      if (!wallet) throw new Error('missingWallet');
      const sm = action === 'captured' ? -hold.sm : 0;
      const held = action === 'held' ? amount : 0;
      const reservedSm = held - hold.sm;
      if (reservedSm > 0 && wallet.sm - wallet.reservedSm < reservedSm)
        throw new Error('insufficientSm');
      const revision = hold.revision + 1;
      balances.set(
        uid,
        appendWalletMovement(
          wallet,
          {
            ...wallet,
            sm: wallet.sm + sm,
            reservedSm: wallet.reservedSm + reservedSm,
          },
          { id: id + '-hold-' + revision, action, sm, reservedSm, at: now },
        ),
      );
      writes.push(
        tx.update(path, { status: action, sm: action === 'held' ? amount : hold.sm, revision }),
        tx.create(eventPath(uid, id, revision), { action, sm, reservedSm, at: now }),
        action === 'held'
          ? tx.update(pendingPath(id), { ...pending, reference: replacement || pending.reference })
          : tx.delete(pendingPath(id)),
      );
    },
    writes({ wallets = true } = {}) {
      return wallets
        ? [
            ...writes,
            ...Array.from(balances, ([uid, wallet]) => tx.update(walletPath(uid), wallet)),
          ]
        : writes;
    },
    wallet(uid) {
      return balances.get(uid);
    },
  };
}

export async function captureSkyMiles(tx, uid, ticket, now) {
  const changes = holdChanges(tx, now);
  await changes.change(uid, ticket, 'captured');
  return changes;
}

const cursorPath = 'bookingMaintenance/skyclubSettlement';

// A bounded cursor persists between minute runs. Each debit is a transaction independent of the
// size of the aircraft. Completion also captures the hold if this worker has not reached it yet.
export async function settleSkyMiles(store, now, limit = 12) {
  const current = await store.get('liveFlight/current');
  const recovery = Math.floor(now / 60_000) % 5 === 0;
  let entries = [];
  let cursor;
  let scanning = false;
  if (flownEvidence(current, null)) {
    const schedule = await store.get('flightSchedule/current');
    const ids = [
      current.id,
      ...(schedule?.flights ?? [])
        .filter(({ flight }) => flight === current.id)
        .map(({ id }) => id),
    ];
    entries = await store.findDocuments('skyclubPending', 'flight', [...new Set(ids)], { limit });
  }
  if (!entries.length && recovery) {
    scanning = true;
    cursor = await store.get(cursorPath);
    entries = await store.findDocuments('skyclubPending', 'pending', [true], {
      after: cursor?.after ?? '',
      limit,
    });
  }
  let failed = false;
  for (const { id, uid } of entries) {
    try {
      await store.transaction(async (tx) => {
        const [pending, current, schedule, account] = await tx.get(
          pendingPath(id),
          'liveFlight/current',
          'flightSchedule/current',
          root(uid),
        );
        if (!pending || account?.removing) return { result: null, writes: [] };
        const [bound] = await tx.get('reservationFlights/' + pending.flight);
        if (bound?.replacing) return { result: null, writes: [] };
        const linked = schedule?.flights?.find(({ id }) => id === pending.flight);
        const flown = linked?.flight || bound?.completedFlight || pending.flight;
        const [ticket, record] = await tx.get(
          root(uid) + '/tickets/' + pending.reference,
          'flightHistory/' + flown,
        );
        if (
          !ticket ||
          ticket.status === 'cancelled' ||
          !flownEvidence(current?.id === flown ? current : null, record)
        )
          return { result: null, writes: [] };
        const changes = await captureSkyMiles(tx, uid, ticket, now);
        return { result: null, writes: changes.writes() };
      });
    } catch (error) {
      reportFailure('miles', error);
      failed = true;
    }
  }
  const after = entries.length === limit ? entries.at(-1).id : '';
  if (scanning && after !== (cursor?.after ?? ''))
    await store.transaction(async (tx) => {
      const [current] = await tx.get(cursorPath);
      if ((current?.after ?? '') !== (cursor?.after ?? '')) return { result: null, writes: [] };
      const write = current ? tx.update : tx.create;
      return { result: null, writes: [write(cursorPath, { after })] };
    });
  if (failed) throw new Error('Pending SkyMiles settlement');
}
