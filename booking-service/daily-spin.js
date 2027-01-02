import { appendWalletMovement, publicWalletHistory } from './wallet-history.js';
import { dailySectorFor, dailySectors } from '../src/data/skyclub-daily-spin.js';
import { readWallet, walletSummary, walletWrites } from './skyclub-wallet.js';

export const utcDay = (now) => new Date(now).toISOString().slice(0, 10);

export function dailySpinStatus(wallet, now) {
  const day = utcDay(now);
  const nextAt = Date.parse(day) + 86_400_000;
  return {
    day,
    nextDay: utcDay(nextAt),
    nextAt,
    serverAt: now,
    result: wallet.lastDailySpin?.day === day ? wallet.lastDailySpin : null,
  };
}

export function drawDailySector(random = (bytes) => crypto.getRandomValues(bytes)) {
  const bytes = new Uint8Array(1);
  // 200 divides the accepted range, eliminating modulo bias entirely.
  do {
    random(bytes);
  } while (bytes[0] >= 200);
  return dailySectorFor(bytes[0]);
}

const validDay = (day) =>
  typeof day === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  Number.isFinite(Date.parse(day)) &&
  new Date(day).toISOString().slice(0, 10) === day;

export async function claimDailySpin(
  store,
  uid,
  intent,
  now,
  draw = drawDailySector,
  historyEpoch = '',
) {
  if (!validDay(intent?.day) || Object.keys(intent).length !== 1) throw Error('invalid');
  const root = `reservationUsers/${uid}`;
  const path = `${root}/walletEvents/daily-spin-${intent.day}`;
  return store.transaction(async (tx) => {
    const [account, previous] = await tx.get(root, path);
    if (account?.removing) throw Error('removing');
    const state = await readWallet(tx, uid, true);
    const wallet = state.wallet;
    const day = utcDay(now);
    let next = wallet;
    let result = null;
    let writes = [];
    if (previous) {
      if (
        !state.stored ||
        previous.action !== 'daily-spin' ||
        previous.day !== intent.day ||
        dailySectors[previous.sector]?.sm !== previous.sm
      )
        throw Error('invalid daily spin ledger');
      result = { day: previous.day, sm: previous.sm, sector: previous.sector };
    } else if (intent.day === day) {
      if (wallet.lastDailySpin?.day === day) throw Error('invalid daily spin ledger');
      const sector = draw();
      const sm = dailySectors[sector]?.sm;
      if (!sm) throw Error('invalid daily spin draw');
      result = { day, sm, sector };
      next = appendWalletMovement(
        wallet,
        {
          ...wallet,
          sm: wallet.sm + sm,
          lastDailySpin: wallet.lastDailySpin?.day > day ? wallet.lastDailySpin : result,
        },
        { id: 'daily-spin-' + day, action: 'daily-spin', sm, at: now },
      );
      writes = [
        ...walletWrites(tx, uid, state, next),
        tx.create(path, { action: 'daily-spin', ...result, xp: 0, at: now }),
      ];
    }
    return {
      result: {
        result,
        stale: !result,
        dailySpin: dailySpinStatus(next, now),
        wallet: walletSummary(next),
        ...(historyEpoch ? { smHistory: publicWalletHistory(next, historyEpoch) } : {}),
      },
      writes,
    };
  });
}
