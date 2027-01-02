import { completeRights } from '../src/data/rights.js';
import { CHECKLIST_PATH, sheetsOf } from './checklist.js';
import { ScheduleError } from './schedule.js';

// The staff of the owner (DA-FR-280 to 284). One document: it is read at every request of the staff.
export const STAFF_PATH = 'staff/current';
const WEEK = 7 * 24 * 3600_000;
const LIMIT = 30;

const refuse = (code) => {
  throw new ScheduleError(code);
};
const peopleOf = (staff) => (Array.isArray(staff?.people) ? staff.people : []);
const waiting = (staff, now) =>
  (Array.isArray(staff?.invitations) ? staff.invitations : []).filter(
    ({ expiresAt }) => expiresAt > now,
  );
const logged = (tx, action, target, by, now, more = {}) =>
  tx.create('adminLog/' + crypto.randomUUID(), { action, target, by, at: now, ...more });
const saved = (tx, staff, data) =>
  staff ? tx.update(STAFF_PATH, data) : tx.create(STAFF_PATH, data);

export const memberOf = (staff, uid) => peopleOf(staff).find((person) => person.uid === uid);

// The right that an address of «Админка» needs. Any address without a line here is for the owner
// only, so that a new one is closed until somebody decides otherwise (DA-FR-282).
const NEEDS = {
  'GET /admin/manifest': 'passengers',
  'GET /admin/schedule': 'schedule',
  'POST /admin/schedule': 'schedule',
  'GET /admin/briefing': 'schedule',
  'POST /admin/briefing': 'schedule',
  'GET /admin/fleet': 'fleet',
  'POST /admin/fleet': 'fleet',
  'GET /admin/economy': 'economy',
  'POST /admin/economy': 'rates',
  'GET /admin/requests': 'requests',
  'POST /admin/requests': 'requests',
  'GET /admin/checklist': 'checklist',
  'POST /admin/checklist': 'checklist',
};
export const permits = (member, method, pathname) =>
  Boolean(member?.rights.includes(NEEDS[method + ' ' + pathname]));

const shown = (staff, now) => ({
  people: peopleOf(staff).map(({ uid, name, rights, since }) => ({ id: uid, name, rights, since })),
  invitations: waiting(staff, now),
});
export const readStaff = async (store, now) => shown(await store.get(STAFF_PATH), now);

async function hash(token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) refuse('invitation');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

function named(input) {
  const name = typeof input.name === 'string' ? input.name.trim().replace(/\s+/g, ' ') : '';
  if (!name || name.length > 60 || /[\p{Cc}\p{Cf}]/u.test(name)) refuse('staffName');
  return name.normalize('NFC');
}
function chosen(input) {
  const rights = completeRights(input.rights);
  if (!rights.length) refuse('staffRights');
  return rights;
}

// The owner invites, changes the rights, takes them away and withdraws an invitation.
export async function manageStaff(store, owner, input, now) {
  const token = input.action === 'invite' ? newToken() : '';
  const id = token ? await hash(token) : input.id;
  const result = await store.transaction(async (tx) => {
    const [staff] = await tx.get(STAFF_PATH);
    let people = peopleOf(staff);
    let invitations = waiting(staff, now);
    const known = (list, key) => list.some((item) => item[key] === id) || refuse('staffGone');
    let more = {};
    if (input.action === 'invite') {
      if (people.length + invitations.length >= LIMIT) refuse('staffFull');
      more = { rights: chosen(input) };
      invitations = [
        ...invitations,
        { id, name: named(input), rights: more.rights, expiresAt: now + WEEK },
      ];
    } else if (input.action === 'rights') {
      known(people, 'uid');
      more = { rights: chosen(input) };
      people = people.map((person) => (person.uid === id ? { ...person, ...more } : person));
    } else if (input.action === 'remove') {
      known(people, 'uid');
      people = people.filter(({ uid }) => uid !== id);
    } else if (input.action === 'withdraw') {
      known(invitations, 'id');
      invitations = invitations.filter((item) => item.id !== id);
    } else refuse('invalid');
    const data = { people, invitations, updatedAt: now };
    return {
      result: shown(data, now),
      writes: [
        saved(tx, staff, data),
        logged(tx, 'staff-' + input.action, String(id).slice(0, 128), owner, now, more),
      ],
    };
  });
  return token ? { ...result, token } : result;
}

// The invited person first sees the rights and then accepts them (DA-FR-281).
export async function answerInvitation(store, identity, input, now) {
  const id = await hash(input.token);
  if (identity.owner) refuse('staffOwner');
  if (identity.google !== true) refuse('staffGoogle');
  return store.transaction(async (tx) => {
    const [staff] = await tx.get(STAFF_PATH);
    const invitation = waiting(staff, now).find((item) => item.id === id);
    if (!invitation) refuse('invitation');
    const { name, rights } = invitation;
    if (input.accept !== true) return { result: { name, rights }, writes: [] };
    const { uid } = identity;
    return {
      result: { name, rights, accepted: true },
      writes: [
        tx.update(STAFF_PATH, {
          people: [
            ...peopleOf(staff).filter((person) => person.uid !== uid),
            { uid, name, rights, since: now },
          ],
          invitations: waiting(staff, now).filter((item) => item.id !== id),
          updatedAt: now,
        }),
        logged(tx, 'staff-accept', uid, uid, now, { rights }),
      ],
    };
  });
}

// With the removal of their data a person loses the rights, and the name leaves the signatures
// (DA-FR-290). The release itself stays: the flight was checked.
export async function forgetMember(store, uid, now) {
  await store.transaction(async (tx) => {
    const [staff, saved] = await tx.get(STAFF_PATH, CHECKLIST_PATH);
    const writes = [];
    if (memberOf(staff, uid))
      writes.push(
        tx.update(STAFF_PATH, {
          ...staff,
          people: peopleOf(staff).filter((person) => person.uid !== uid),
          updatedAt: now,
        }),
      );
    const sheets = sheetsOf(saved);
    if (sheets.some(({ signed }) => signed?.by === uid))
      writes.push(
        tx.update(CHECKLIST_PATH, {
          ...saved,
          sheets: sheets.map((sheet) =>
            sheet.signed?.by === uid
              ? { ...sheet, signed: { ...sheet.signed, by: '', name: '' } }
              : sheet,
          ),
        }),
      );
    return { writes };
  });
}

// The requests that wait for an answer. The address of the account is not for the staff.
const OPEN = ['new', 'review'];
const FIELDS = 'type network date time timezone callsign route contact notes status createdAt';
export async function openRequests(store) {
  const found = await store.findDocuments('flightRequests', 'status', OPEN);
  return {
    requests: found
      .map((request) =>
        Object.fromEntries(['id', ...FIELDS.split(' ')].map((key) => [key, request[key] ?? ''])),
      )
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
  };
}

const NEXT = { new: ['review', 'declined'], review: ['declined'] };
export async function decideRequest(store, uid, input, now, recordEvent = false) {
  const { id, status } = input;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) refuse('invalid');
  if (!['review', 'declined'].includes(status)) refuse('invalid');
  await store.transaction(async (tx) => {
    const path = 'flightRequests/' + id;
    const [request] = await tx.get(path);
    if (!request) refuse('requestGone');
    if (Object.hasOwn(request, 'retentionClaim') || !NEXT[request.status]?.includes(status))
      refuse('requestClosed');
    const writes = [];
    if (recordEvent) {
      const eventId = 'status:' + id + ':' + crypto.randomUUID();
      writes.push(
        tx.withServerTime(
          tx.patch(path, { status, lastStatusEventId: eventId }),
          'statusChangedAt',
        ),
        tx.withServerTime(
          tx.create('requestEvents/' + eventId, {
            version: 1,
            kind: 'status',
            requestId: id,
            before: request.status,
            after: status,
          }),
          'occurredAt',
        ),
      );
    } else writes.push(tx.withServerTime(tx.patch(path, { status }), 'statusChangedAt'));
    writes.push(logged(tx, 'request-' + status, id, uid, now));
    return { writes };
  });
  return openRequests(store);
}
