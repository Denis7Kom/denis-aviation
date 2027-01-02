import { appendWalletMovement } from './wallet-history.js';
import { settingsPath } from './admin.js';
import { readWallet, walletWrites } from './skyclub-wallet.js';

const identifier = /^[A-Za-z0-9_-]{1,128}$/;
const operation = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const MAX_ADJUSTMENT = 1_000_000;
const root = (uid) => 'reservationUsers/' + uid;
const eventId = (key) => 'admin-sm-' + key;
export const walletNoticePath = (version) => 'walletNotices/' + String(version).padStart(16, '0');
const summary = ({ sm, reservedSm }) => ({ availableSm: sm - reservedSm, reservedSm });

async function selected(tx, uid) {
  if (typeof uid !== 'string' || !identifier.test(uid)) throw Error('invalid');
  const [account, profile] = await tx.get(root(uid), root(uid) + '/profile/current');
  if (account?.removing) throw Error('removing');
  if (!profile?.nickname) throw Error('notFound');
  return profile;
}

export async function readAdjustmentWallet(store, uid) {
  return store.transaction(async (tx) => {
    const profile = await selected(tx, uid);
    const { wallet } = await readWallet(tx, uid, true);
    return { result: { nickname: profile.nickname, ...summary(wallet) }, writes: [] };
  });
}

export async function adjustWallet(store, owner, input, now) {
  const { id, key, delta, reason: raw, confirm } = input ?? {};
  const reason = typeof raw === 'string' && raw.trim().normalize('NFC');
  if (
    typeof id !== 'string' ||
    !identifier.test(id) ||
    typeof key !== 'string' ||
    !operation.test(key) ||
    !Number.isSafeInteger(delta) ||
    delta === 0 ||
    Math.abs(delta) > MAX_ADJUSTMENT ||
    !reason ||
    reason.length > 200 ||
    /[\p{Cc}\p{Cf}]/u.test(reason) ||
    confirm !== true ||
    Object.keys(input).some((field) => !['id', 'key', 'delta', 'reason', 'confirm'].includes(field))
  )
    throw Error('invalid');
  return store.transaction(async (tx) => {
    await selected(tx, id);
    const event = eventId(key);
    const path = root(id) + '/walletEvents/' + event;
    const audit = 'adminLog/' + event;
    const [existing, previousAudit] = await tx.get(path, audit);
    if (existing || previousAudit) {
      if (
        !existing ||
        !previousAudit ||
        existing.action !== 'admin-adjustment' ||
        previousAudit.target !== id ||
        previousAudit.by !== owner ||
        existing.sm !== delta ||
        existing.reason !== reason
      )
        throw Error('adjustmentConflict');
      return { result: existing.receipt, writes: [] };
    }
    const state = await readWallet(tx, id, true);
    const { wallet } = state;
    const available = wallet.sm - wallet.reservedSm;
    if (delta < 0 && -delta > available) throw Error('insufficientSm');
    if (!Number.isSafeInteger(wallet.sm + delta)) throw Error('invalid');
    const [settings] = await tx.get(settingsPath);
    const previousVersion = settings?.walletNoticeVersion ?? 0;
    if (
      !Number.isSafeInteger(previousVersion) ||
      previousVersion < 0 ||
      !Number.isSafeInteger(previousVersion + 1)
    )
      throw Error('invalid');
    const noticeVersion = previousVersion + 1;
    const next = appendWalletMovement(
      wallet,
      { ...wallet, sm: wallet.sm + delta },
      { id: event, action: 'admin-adjustment', sm: delta, at: now },
    );
    const receipt = { key, delta, ...summary(next) };
    return {
      result: receipt,
      writes: [
        ...walletWrites(tx, id, state, next),
        tx.create(path, {
          action: 'admin-adjustment',
          sm: delta,
          xp: 0,
          reason,
          receipt,
          noticeVersion,
          at: now,
        }),
        tx.create(audit, {
          action: 'skyclub-adjust',
          target: id,
          by: owner,
          delta,
          reason,
          at: now,
        }),
        tx.create(walletNoticePath(noticeVersion), { uid: id, delta, at: now }),
        (settings ? tx.update : tx.create)(settingsPath, {
          ...settings,
          walletNoticeVersion: noticeVersion,
        }),
      ],
    };
  });
}
