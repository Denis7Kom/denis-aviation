import { retentionAckDecision, validRetentionAck } from './retention-ack.js';
import { HISTORY_SEED_LIMIT } from './wallet-history.js';
import {
  REQUEST_RETENTION_TERMINAL,
  RETENTION_COUNT_LIMIT,
  RETENTION_SAMPLE_LIMIT,
  RETENTION_CLAIM_PAGE,
} from './request-retention.js';

export class FirestoreError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

function value(item) {
  if (item === null) return { nullValue: null };
  if (typeof item === 'number')
    return Number.isInteger(item) ? { integerValue: String(item) } : { doubleValue: item };
  if (typeof item === 'boolean') return { booleanValue: item };
  if (typeof item === 'string') return { stringValue: item };
  if (item instanceof Date) return { timestampValue: item.toISOString() };
  if (Array.isArray(item)) return { arrayValue: { values: item.map(value) } };
  return { mapValue: { fields: fields(item) } };
}

function fields(data) {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, item]) => item !== undefined)
      .map(([key, item]) => [key, value(item)]),
  );
}

function unpack(item) {
  if ('integerValue' in item) return Number(item.integerValue);
  if ('doubleValue' in item) return Number(item.doubleValue);
  if ('arrayValue' in item) return (item.arrayValue.values ?? []).map(unpack);
  if ('mapValue' in item) return decode(item.mapValue.fields);
  return item.stringValue ?? item.booleanValue ?? item.timestampValue ?? null;
}

function decode(data) {
  return Object.fromEntries(Object.entries(data ?? {}).map(([key, item]) => [key, unpack(item)]));
}

export function firestore({
  project,
  token,
  endpoint = 'https://firestore.googleapis.com',
  observeRead,
}) {
  const name = 'projects/' + project + '/databases/(default)/documents';
  const base = endpoint + '/v1/' + name;
  async function requestRaw(path, body, method = body === undefined ? 'GET' : 'POST') {
    let response;
    try {
      response = await fetch(base + path, {
        method,
        headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(6000),
      });
    } catch (error) {
      // A transport failure is unavailable, not proof of capacity exhaustion.
      throw new FirestoreError(
        503,
        error?.name === 'TimeoutError' ? 'DEADLINE_EXCEEDED' : 'UNAVAILABLE',
      );
    }
    if (method === 'GET' && response.status === 404) return null;
    if (!response.ok) {
      const problem = await response.json().catch(() => null);
      throw new FirestoreError(response.status, problem?.error?.status ?? 'UNAVAILABLE');
    }
    if (
      path === ':batchGet' ||
      path.endsWith(':runQuery') ||
      path.endsWith(':runAggregationQuery')
    ) {
      const body = await response.text();
      return body.trim().startsWith('[')
        ? JSON.parse(body)
        : body
            .trim()
            .split('\n')
            .filter(Boolean)
            .map((line) => JSON.parse(line));
    }
    return response.json();
  }

  // Count actual REST reads, including transaction retries and individual list pages. The estimate
  // is deliberately separate from returned documents and does not include index-entry billing.
  async function request(path, body, method = body === undefined ? 'GET' : 'POST') {
    const kind =
      path === ':batchGet'
        ? 'batch'
        : path.endsWith(':runAggregationQuery')
          ? 'aggregation'
          : path.endsWith(':runQuery')
            ? 'query'
            : method === 'GET'
              ? path.includes('?pageSize=')
                ? 'list'
                : 'document'
              : null;
    if (!observeRead || !kind) return requestRaw(path, body, method);
    const record = (measurement) => {
      try {
        observeRead(measurement);
      } catch {
        /* Diagnostics cannot fail a read. */
      }
    };
    let result;
    try {
      result = await requestRaw(path, body, method);
    } catch (error) {
      record({ requests: 1, documents: 0, estimatedReads: 0, failed: 1 });
      throw error;
    }
    const rows = Array.isArray(result) ? result : [];
    const documents =
      kind === 'batch'
        ? rows.filter((row) => row?.found).length
        : kind === 'query'
          ? rows.filter((row) => row?.document).length
          : kind === 'list'
            ? (result?.documents ?? []).length
            : kind === 'aggregation'
              ? 0
              : Number(result !== null);
    const estimatedReads = kind === 'batch' ? body.documents.length : Math.max(1, documents);
    record({ requests: 1, documents, estimatedReads, failed: 0 });
    return result;
  }

  // The answer comes in any order.
  function found(result, paths) {
    const rows = new Map(
      result.map((row) => [row.found?.name ?? row.missing, row.found && decode(row.found.fields)]),
    );
    return paths.map((path) => rows.get(name + '/' + path) ?? null);
  }

  function retentionQuery(cutoff) {
    const filter = {
      compositeFilter: {
        op: 'AND',
        filters: [
          {
            fieldFilter: {
              field: { fieldPath: 'status' },
              op: 'IN',
              value: value(REQUEST_RETENTION_TERMINAL),
            },
          },
          {
            fieldFilter: {
              field: { fieldPath: 'statusChangedAt' },
              op: 'LESS_THAN',
              value: value(cutoff),
            },
          },
        ],
      },
    };
    return {
      from: [{ collectionId: 'flightRequests' }],
      where: filter,
      orderBy: [
        { field: { fieldPath: 'statusChangedAt' }, direction: 'ASCENDING' },
        { field: { fieldPath: '__name__' }, direction: 'ASCENDING' },
      ],
    };
  }

  return {
    async acknowledgeRetention(input) {
      if (!validRetentionAck(input)) return false;
      const control = 'requestRetention/current';
      const controlName = name + '/' + control;
      const mask = new URLSearchParams();
      for (const field of [
        'state',
        'version',
        'token',
        'entries',
        'claimedAt',
        'notifierAck',
        'deletedIds',
        'retiredAt',
      ])
        mask.append('mask.fieldPaths', field);
      const doc = await request('/' + control + '?' + mask);
      const decision = retentionAckDecision(doc, controlName, input);
      if (decision === 'confirmed') return true;
      if (decision !== 'commit') return false;
      // A single atomic Compare-And-Set: any concurrent control update fails.
      // No other path or field, transaction retry, or caller timestamp can be written.
      const result = await request(':commit', {
        writes: [
          {
            update: {
              name: controlName,
              fields: fields({
                notifierAck: {
                  version: input.version,
                  token: input.token,
                  claimUpdateTime: input.claimUpdateTime,
                },
              }),
            },
            updateMask: { fieldPaths: ['notifierAck'] },
            updateTransforms: [{ fieldPath: 'notifierAck.at', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { updateTime: input.claimUpdateTime },
          },
        ],
      });
      return (
        result?.writeResults?.length === 1 &&
        typeof result.commitTime === 'string' &&
        Number.isFinite(Date.parse(result.commitTime))
      );
    },
    async get(path) {
      const result = await request('/' + path);
      return result ? decode(result.fields) : null;
    },
    async getAll(paths) {
      const result = await request(':batchGet', {
        documents: paths.map((path) => name + '/' + path),
      });
      return found(result, paths);
    },
    async listDocuments(path, fields = []) {
      const documents = [];
      let pageToken = '';
      do {
        const query = new URLSearchParams({ pageSize: '100' });
        for (const field of fields) query.append('mask.fieldPaths', field);
        if (pageToken) query.set('pageToken', pageToken);
        const result = await request('/' + path + '?' + query);
        documents.push(
          ...(result?.documents ?? []).map((document) => ({
            id: document.name.split('/').at(-1),
            ...decode(document.fields),
          })),
        );
        pageToken = result?.nextPageToken ?? '';
      } while (pageToken);
      return documents;
    },
    // The preview uses raw timestamp types and server document metadata without exposing them.
    // Both bounded reads share a read-only snapshot; no write, source document or ID is returned.
    async requestRetentionCandidates(cutoff) {
      const query = retentionQuery(cutoff);
      const { transaction } = await request(':beginTransaction', { options: { readOnly: {} } });
      if (typeof transaction !== 'string' || !transaction)
        throw new FirestoreError(503, 'UNAVAILABLE');
      try {
        const aggregate = await request(':runAggregationQuery', {
          structuredAggregationQuery: {
            structuredQuery: { ...query, limit: RETENTION_COUNT_LIMIT },
            aggregations: [{ count: {}, alias: 'candidates' }],
          },
          transaction,
        });
        const countValues = aggregate
          .filter((row) => row.result)
          .map((row) => row.result.aggregateFields?.candidates?.integerValue);
        if (
          countValues.length !== 1 ||
          typeof countValues[0] !== 'string' ||
          !/^\d+$/.test(countValues[0])
        )
          throw new FirestoreError(503, 'UNAVAILABLE');
        const count = Number(countValues[0]);
        const sample = await request(':runQuery', {
          structuredQuery: {
            ...query,
            select: {
              fields: ['status', 'statusChangedAt', 'retentionClaim'].map((fieldPath) => ({
                fieldPath,
              })),
            },
            limit: RETENTION_SAMPLE_LIMIT,
          },
          transaction,
        });
        return {
          count,
          rows: sample
            .filter(({ document }) => document)
            .map(({ document }) => ({
              status: document.fields?.status?.stringValue,
              statusChangedAt: document.fields?.statusChangedAt?.timestampValue,
              updateTime: document.updateTime,
              claimed: Object.hasOwn(document.fields ?? {}, 'retentionClaim'),
            })),
        };
      } finally {
        await request(':rollback', { transaction });
      }
    },
    async recentAdminAudit() {
      const rows = await request(':runQuery', {
        structuredQuery: {
          from: [{ collectionId: 'adminLog' }],
          select: { fields: [{ fieldPath: 'action' }, { fieldPath: 'at' }] },
          orderBy: [{ field: { fieldPath: 'at' }, direction: 'DESCENDING' }],
          limit: 10,
        },
      });
      return rows.flatMap(({ document }) => (document ? [decode(document.fields)] : []));
    },
    async rankedDocuments(field, prefix, limit) {
      const fieldRef = { fieldPath: field };
      const rows = await request(':runQuery', {
        structuredQuery: {
          from: [{ collectionId: 'publicPassengers' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                {
                  fieldFilter: {
                    field: fieldRef,
                    op: 'GREATER_THAN_OR_EQUAL',
                    value: value(prefix),
                  },
                },
                { fieldFilter: { field: fieldRef, op: 'LESS_THAN', value: value(prefix + '~') } },
              ],
            },
          },
          orderBy: [{ field: fieldRef, direction: 'ASCENDING' }],
          limit,
        },
      });
      return rows.flatMap(({ document }) =>
        document ? [{ id: document.name.split('/').at(-1), ...decode(document.fields) }] : [],
      );
    },
    // Documents matching one of the values; optional deterministic document-name pagination.
    async findDocuments(collectionPath, field, values, page) {
      const segments = collectionPath.split('/');
      const collectionId = segments.pop();
      const parent = segments.length ? '/' + segments.join('/') : '';
      const rows = await request(parent + ':runQuery', {
        structuredQuery: {
          from: [{ collectionId }],
          where: { fieldFilter: { field: { fieldPath: field }, op: 'IN', value: value(values) } },
          limit: page?.limit ?? (parent ? undefined : 200),
          ...(page
            ? {
                orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
                ...(page.after
                  ? {
                      startAt: {
                        values: [
                          { referenceValue: name + '/' + collectionPath + '/' + page.after },
                        ],
                        before: false,
                      },
                    }
                  : {}),
              }
            : {}),
        },
      });
      return rows
        .filter(({ document }) => document)
        .map(({ document }) => ({
          id: document.name.split('/').at(-1),
          ...decode(document.fields),
        }));
    },
    async transaction(run) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const { transaction } = await request(':beginTransaction', {});
        const tx = {
          async get(...paths) {
            const result = await request(':batchGet', {
              documents: paths.map((path) => name + '/' + path),
              transaction,
            });
            return found(result, paths);
          },
          // Raw masked server metadata read in the very transaction that claims the rows.
          async retentionClaimPage(cutoff, cursor) {
            const rows = await request(':runQuery', {
              structuredQuery: {
                ...retentionQuery(cutoff),
                select: {
                  fields: ['status', 'statusChangedAt', 'retentionClaim'].map((fieldPath) => ({
                    fieldPath,
                  })),
                },
                limit: RETENTION_CLAIM_PAGE,
                ...(cursor
                  ? {
                      startAt: {
                        values: [
                          { timestampValue: cursor.statusChangedAt },
                          { referenceValue: name + '/flightRequests/' + cursor.id },
                        ],
                        before: false,
                      },
                    }
                  : {}),
              },
              transaction,
            });
            return rows
              .filter(({ document }) => document)
              .map(({ document }) => ({
                id: document.name.split('/').at(-1),
                status: document.fields?.status?.stringValue,
                statusChangedAt: document.fields?.statusChangedAt?.timestampValue,
                updateTime: document.updateTime,
                claimed: Object.hasOwn(document.fields ?? {}, 'retentionClaim'),
              }));
          },
          // Deletion-specific masked metadata; never read passenger/contact/message text.
          async retentionParents(ids) {
            const names = ids.map((id) => name + '/flightRequests/' + id);
            const rows = await request(':batchGet', {
              documents: names,
              mask: { fieldPaths: ['status', 'statusChangedAt', 'retentionClaim'] },
              transaction,
            });
            const documents = new Map(
              rows.filter((row) => row.found).map(({ found }) => [found.name, found]),
            );
            return names.map((path, index) => {
              const document = documents.get(path);
              return document
                ? {
                    id: ids[index],
                    status: document.fields?.status?.stringValue,
                    statusChangedAt: document.fields?.statusChangedAt?.timestampValue,
                    claim: document.fields?.retentionClaim?.stringValue,
                    updateTime: document.updateTime,
                    createTime: document.createTime,
                  }
                : null;
            });
          },
          async retentionMessages(id, limit) {
            const parent = '/flightRequests/' + id;
            const prefix = name + parent + '/messages/';
            const rows = await request(parent + ':runQuery', {
              structuredQuery: {
                from: [{ collectionId: 'messages' }],
                select: { fields: [{ fieldPath: '__name__' }] },
                orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
                limit,
              },
              transaction,
            });
            return rows
              .filter(({ document }) => document)
              .map(({ document }) => {
                if (!document.name.startsWith(prefix)) throw new FirestoreError(503, 'UNAVAILABLE');
                return { id: document.name.slice(prefix.length), updateTime: document.updateTime };
              });
          },
          // All documents of a collection, read by a query: it takes the transaction in its body.
          async list(path, { limit, fields: selected } = {}) {
            const parts = path.split('/');
            const collectionId = parts.pop();
            const parent = parts.length ? '/' + parts.join('/') : '';
            const rows = await request(parent + ':runQuery', {
              structuredQuery: {
                from: [{ collectionId }],
                ...(limit ? { limit } : {}),
                ...(selected?.length
                  ? { select: { fields: selected.map((fieldPath) => ({ fieldPath })) } }
                  : {}),
              },
              transaction,
            });
            return rows
              .filter(({ document }) => document)
              .map(({ document }) => ({
                id: document.name.split('/').at(-1),
                ...decode(document.fields),
              }));
          },
          // Private account ledger, one bounded timestamp-ordered query; legacy undated opening
          // records are excluded by orderBy. Firestore appends name DESC as the deterministic tie.
          async recentWalletEvents(uid) {
            const rows = await request('/reservationUsers/' + uid + ':runQuery', {
              structuredQuery: {
                from: [{ collectionId: 'walletEvents' }],
                select: {
                  fields: ['action', 'sm', 'reservedSm', 'at'].map((fieldPath) => ({ fieldPath })),
                },
                orderBy: [{ field: { fieldPath: 'at' }, direction: 'DESCENDING' }],
                limit: HISTORY_SEED_LIMIT,
              },
              transaction,
            });
            return rows
              .filter(({ document }) => document)
              .map(({ document }) => ({
                id: document.name.split('/').at(-1),
                ...decode(document.fields),
              }));
          },
          async walletMovementPage(uid, cursor) {
            const parent = '/reservationUsers/' + uid;
            const prefix = name + parent + '/walletEvents/';
            const rows = await request(parent + ':runQuery', {
              structuredQuery: {
                from: [{ collectionId: 'walletEvents' }],
                select: {
                  fields: ['action', 'sm', 'reservedSm', 'at'].map((fieldPath) => ({ fieldPath })),
                },
                orderBy: [
                  { field: { fieldPath: 'at' }, direction: 'DESCENDING' },
                  { field: { fieldPath: '__name__' }, direction: 'DESCENDING' },
                ],
                ...(cursor
                  ? {
                      startAt: {
                        values: [value(cursor.at), { referenceValue: prefix + cursor.id }],
                        before: false,
                      },
                    }
                  : {}),
                limit: 21,
              },
              transaction,
            });
            return rows
              .filter(({ document }) => document)
              .map(({ document }) => {
                if (!document.name.startsWith(prefix)) throw new FirestoreError(503, 'UNAVAILABLE');
                return { id: document.name.slice(prefix.length), ...decode(document.fields) };
              });
          },
          create(path, data) {
            return {
              update: { name: name + '/' + path, fields: fields(data) },
              currentDocument: { exists: false },
            };
          },
          update(path, data) {
            return {
              update: { name: name + '/' + path, fields: fields(data) },
              currentDocument: { exists: true },
            };
          },
          // Only the named fields; the types of the others stay as they are.
          patch(path, data) {
            return {
              update: { name: name + '/' + path, fields: fields(data) },
              updateMask: { fieldPaths: Object.keys(data) },
              currentDocument: { exists: true },
            };
          },
          // Firestore commit time, never a caller-controlled Date. The narrow helper
          // preserves create/update preconditions and patch masks.
          withServerTime(write, fieldPath) {
            return {
              ...write,
              updateTransforms: [
                ...(write.updateTransforms || []),
                { fieldPath, setToServerValue: 'REQUEST_TIME' },
              ],
            };
          },
          delete(path) {
            return { delete: name + '/' + path, currentDocument: { exists: true } };
          },
        };
        try {
          const { result, writes } = await run(tx);
          if (writes.length) await request(':commit', { transaction, writes });
          else await request(':rollback', { transaction });
          return result;
        } catch (error) {
          await request(':rollback', { transaction }).catch(() => {});
          if (
            !['ABORTED', 'ALREADY_EXISTS', 'FAILED_PRECONDITION'].includes(error.code) ||
            attempt === 2
          )
            throw error;
          await new Promise((resolve) => setTimeout(resolve, (attempt + 1) * 40));
        }
      }
    },
    async purgeContacts(now) {
      const rows = await request(':runQuery', {
        structuredQuery: {
          from: [{ collectionId: 'reservationContacts' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'expiresAt' },
              op: 'LESS_THAN_OR_EQUAL',
              value: value(now),
            },
          },
          limit: 100,
        },
      });
      const writes = rows.flatMap(({ document }) =>
        document
          ? [{ delete: document.name, currentDocument: { updateTime: document.updateTime } }]
          : [],
      );
      if (writes.length) await request(':commit', { writes });
    },
    async removePassenger(uid, { cabinOccupancy = false, cabinPublication = false } = {}) {
      const owner = 'reservationUsers/' + uid;
      const marker = name + '/' + owner;
      const leaseDuration = 60_000;
      const previous = await request('/' + owner);
      if (previous && !previous.updateTime) throw new FirestoreError(503, 'UNAVAILABLE');
      const existing = decode(previous?.fields);
      if (existing.removing && existing.removalLeaseUntil > Date.now()) throw new Error('removing');

      // The marker blocks reservations throughout removal, even when a lease expires.
      // Each destructive commit must also advance the same marker version atomically.
      let precondition = previous ? { updateTime: previous.updateTime } : { exists: false };
      async function commitRemoval(writes = [], finish = false) {
        const guard = finish
          ? { delete: marker, currentDocument: precondition }
          : {
              update: {
                name: marker,
                fields: fields({ removing: true, removalLeaseUntil: Date.now() + leaseDuration }),
              },
              updateMask: { fieldPaths: ['removing', 'removalLeaseUntil'] },
              currentDocument: precondition,
            };
        let result;
        try {
          result = await request(':commit', { writes: [guard, ...writes] });
        } catch (error) {
          if (['ABORTED', 'ALREADY_EXISTS', 'FAILED_PRECONDITION'].includes(error.code))
            throw new Error('removing');
          throw error;
        }
        if (!finish) {
          const updateTime = result?.writeResults?.[0]?.updateTime;
          if (!updateTime) throw new FirestoreError(503, 'UNAVAILABLE');
          precondition = { updateTime };
        }
      }
      await commitRemoval();
      const schedule = decode((await request('/flightSchedule/current'))?.fields);
      // Before the flight a removed ticket frees its seat (DA-FR-194).
      const coming = new Set(
        (schedule.flights ?? [])
          .filter(({ status }) => status === 'published' || status === 'scheduled')
          .map(({ id }) => id),
      );
      for (const collection of [
        'tickets',
        'operations',
        'flights',
        'journeys',
        'ledger',
        'wallet',
        'walletEvents',
        'holds',
        'profile',
        'votes',
      ]) {
        for (let batch = 0; batch < 20; batch++) {
          const size = cabinOccupancy && collection === 'tickets' ? 80 : 100;
          const result = await request('/' + owner + '/' + collection + '?pageSize=' + size);
          const documents = result?.documents ?? [];
          if (!documents.length) break;
          const writes = documents.map((document) => ({ delete: document.name }));
          if (collection === 'walletEvents') {
            // Erase the adjustment outbox and its matching private audit along with the ledger.
            for (const document of documents) {
              const event = decode(document.fields);
              const id = document.name.split('/').at(-1);
              if (
                event.action === 'admin-adjustment' &&
                /^admin-sm-[a-f0-9-]{36}$/.test(id) &&
                Number.isSafeInteger(event.noticeVersion) &&
                event.noticeVersion > 0
              ) {
                writes.push(
                  {
                    delete:
                      name + '/walletNotices/' + String(event.noticeVersion).padStart(16, '0'),
                  },
                  { delete: name + '/adminLog/' + id },
                );
              }
            }
          }
          if (collection === 'holds')
            writes.push(
              ...documents.map((document) => ({
                delete: name + '/skyclubPending/' + document.name.split('/').at(-1),
              })),
            );
          if (collection === 'tickets') {
            writes.push(
              ...documents.map((document) => ({
                delete: name + '/reservationContacts/' + document.name.split('/').at(-1),
              })),
              ...documents.map((document) => ({
                delete: name + '/reservationBookings/' + document.name.split('/').at(-1),
              })),
              // The seat of a flown or live-only flight stays taken, without the name of the passenger.
              ...documents
                .map((document) => decode(document.fields))
                // The seat of a cancelled ticket may belong to another passenger now.
                .filter((ticket) => ticket.id && ticket.seat && ticket.status !== 'cancelled')
                .map((ticket) => {
                  const seat = `${name}/reservationFlights/${ticket.id}/seats${ticket.seatGeneration ? '-' + ticket.seatGeneration : ''}/${ticket.seat}`;
                  return coming.has(ticket.id)
                    ? { delete: seat }
                    : {
                        update: { name: seat, fields: {} },
                        updateMask: { fieldPaths: ['name', 'uid', 'reference'] },
                      };
                }),
            );
          }
          // Removal uses raw guarded commits, not the transaction helper. Deleting the
          // corresponding projection atomically is safe even if a backfill raced with erasure.
          // Keep batch under 500 writes (80*6 + lease guard and global revision).
          if (cabinOccupancy && collection === 'tickets') {
            const ids = new Set(
              documents
                .map((document) => decode(document.fields))
                .filter(
                  (ticket) =>
                    ticket.seat &&
                    ticket.status !== 'cancelled' &&
                    /^[a-f0-9-]{36}$/.test(ticket.id) &&
                    coming.has(ticket.id),
                )
                .map((ticket) => ticket.id),
            );
            writes.push(...[...ids].map((id) => ({ delete: name + '/cabinOccupancy/' + id })));
          }
          if (cabinPublication && collection === 'tickets') {
            const ids = new Set(
              documents
                .map((document) => decode(document.fields))
                .filter(
                  (ticket) =>
                    ticket.seat &&
                    ticket.status !== 'cancelled' &&
                    /^[a-f0-9-]{36}$/.test(ticket.id),
                )
                .map((ticket) => ticket.id),
            );
            writes.push(...[...ids].map((id) => ({ delete: name + '/bookingPublicCabins/' + id })));
            // The same guarded commit invalidates public choices/release metadata.
            // A mask-only upsert preserves readiness if present. If not, the partial
            // document is deliberately invalid and cannot negotiate until prepare.
            if (ids.size)
              writes.push({
                update: {
                  name: name + '/bookingPublicState/current',
                  fields: fields({ revision: crypto.randomUUID() }),
                },
                updateMask: { fieldPaths: ['revision'] },
              });
          }
          await commitRemoval(writes);
          if (batch === 19) throw new FirestoreError(503, 'REMOVAL_PENDING');
        }
      }
      // The public ranking entry goes with the rest of the passenger's data.
      await commitRemoval([{ delete: name + '/publicPassengers/' + uid }], true);
    },
  };
}

// A minute can keep its original batch after a successful single-attempt no-op.
// Writes, retries and errors invalidate it. Writers still read inside their transaction.
export function readTogether(store, paths, { retainReadOnly = false } = {}) {
  let remaining = [...paths];
  let read = null;
  return {
    ...store,
    remainingReads(needed) {
      remaining = remaining.filter((path) => needed.includes(path));
    },
    async get(path) {
      if (!remaining.includes(path)) return store.get(path);
      // Keep the original batch's indices when the remaining group is narrowed mid-run.
      if (!read) {
        const batch = { paths: remaining, values: null };
        batch.values = store.getAll(batch.paths).catch((error) => {
          if (read === batch) read = null;
          throw error;
        });
        read = batch;
      }
      const { paths, values } = read;
      return (await values)[paths.indexOf(path)];
    },
    async transaction(run) {
      let retain = false;
      let attempts = 0;
      try {
        const result = await store.transaction(async (tx) => {
          attempts++;
          const batch = retainReadOnly && read;
          let consistent = Boolean(batch);
          // Never reuse an earlier value when the transaction saw a newer revision.
          const observed = batch
            ? {
                ...tx,
                async get(...paths) {
                  const values = await tx.get(...paths);
                  const cached = await batch.values;
                  for (const [index, path] of paths.entries()) {
                    const prior = batch.paths.indexOf(path);
                    if (
                      prior >= 0 &&
                      JSON.stringify(cached[prior]) !== JSON.stringify(values[index])
                    )
                      consistent = false;
                  }
                  return values;
                },
              }
            : tx;
          const outcome = await run(observed);
          retain =
            consistent &&
            read === batch &&
            attempts === 1 &&
            Array.isArray(outcome.writes) &&
            outcome.writes.length === 0;
          return outcome;
        });
        return result;
      } catch (error) {
        retain = false;
        throw error;
      } finally {
        if (!retain) read = null;
      }
    },
  };
}
