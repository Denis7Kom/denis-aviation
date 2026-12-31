import { spawn } from 'node:child_process';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';
import { observeNetwork, OWNER_CID } from '../../src/live-flight/state.js';
import { fetchNetwork } from '../../src/live-flight/sources.js';
import { matchStand, samePosition } from './stands.mjs';
import { landingWatch } from './landing.mjs';
import { stepFlight } from '../../src/flight-lifecycle/phase.js';
import {
  authorizeCollector,
  publishFlight,
  readCollectorState,
} from '../../src/flight-lifecycle/store.js';

const reader = process.argv[2];
if (!reader) throw new Error('Usage: node tools/flight-collector/run.mjs <path-to-SimReader.exe>');
const origins = new Set([
  'https://denis7kom.github.io',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);
const port = 4176;
const collector = randomUUID();
const app = spawn(reader, [], { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
app.on('error', () => {
  console.error('The SimConnect reader could not start.');
  shutdown();
});
app.on('exit', () => {
  console.error('The SimConnect reader ended. Restart the collector when the simulator is ready.');
  shutdown();
});
let latest = null;
let stationary = null;
const landingRate = landingWatch();
const scenery = new Map();
const requestedAirports = new Map();
app.stdin.on('error', () => {});
const input = createInterface({ input: app.stdout });
input.on('line', (line) => {
  try {
    const decoded = JSON.parse(line);
    if (decoded.airport) {
      scenery.set(decoded.airport, decoded);
      return;
    }
    const received = { ...decoded, collector, time: Date.now() };
    const isStationary =
      received.onGround && received.parkingBrake && received.speed <= 1 && !received.pushback;
    if (!isStationary) stationary = null;
    else if (!stationary || !samePosition(stationary, received, 3)) stationary = received;
    latest = {
      ...received,
      stationarySince: stationary?.time,
      landingRate: landingRate(received),
    };
  } catch {
    latest = null;
  }
});

let token = null;
let expires = 0;
let code = null;
let codeExpires = 0;
let frame = null;
let cachedState = null;
let stateDue = 0;
let feedDue = 0;
let nextRun = 0;
let reported = '';
let stopping = false;

function rotateCode() {
  code = randomBytes(8).toString('hex');
  codeExpires = Date.now() + 10 * 60_000;
  console.log(
    'Site, Cabinet menu, «Админка», «Гейты», «Подключить симулятор». Local pairing code: ' + code,
  );
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (req.url !== '/pair' || !origins.has(origin)) return res.writeHead(403).end();
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
    return res.writeHead(405).end();
  }
  try {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk.toString();
      if (raw.length > 12_288) {
        res.writeHead(413).end();
        return;
      }
    }
    const candidate = JSON.parse(raw);
    const supplied = typeof candidate.code === 'string' ? candidate.code : '';
    if (
      !code ||
      Date.now() > codeExpires ||
      !/^[a-f0-9]{16}$/.test(supplied) ||
      !timingSafeEqual(Buffer.from(code), Buffer.from(supplied)) ||
      typeof candidate.token !== 'string' ||
      candidate.token.length > 10_000 ||
      !/^[\w.-]+$/.test(candidate.token)
    ) {
      return res.writeHead(403).end();
    }
    code = null;
    // Firestore, not the pairing service, verifies the ID token and authorizes writes.
    const authorization = candidate.token;
    await authorizeCollector(authorization, AbortSignal.timeout(8_000));
    cachedState = await readCollectorState(authorization, AbortSignal.timeout(8_000));
    token = authorization;
    expires = Date.now() + 50 * 60_000;
    reported = '';
    res.writeHead(204).end();
    rotateCode();
  } catch {
    res.writeHead(403).end();
    if (!code) rotateCode();
  }
});
server.requestTimeout = 6000;
server.listen(port, '127.0.0.1', rotateCode);
server.on('error', () => {
  console.error('Could not open the local owner pairing port.');
  shutdown();
});

function shutdown() {
  stopping = true;
  token = null;
  clearTimeout(nextRun);
  server.close();
  input.close();
  if (app.exitCode === null) app.kill();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

function status(message) {
  if (reported !== message) console.log(message);
  reported = message;
}

async function tick() {
  if (stopping) return;
  if (code && Date.now() > codeExpires) rotateCode();
  let interval = 3_000;
  try {
    if (token && Date.now() >= expires) {
      token = null;
      status(
        'Owner pairing expired. Pair again: Cabinet menu, «Админка», «Гейты», «Подключить симулятор».',
      );
    }
    if (!token || !latest) return;
    if (Date.now() >= feedDue) {
      feedDue = Date.now() + 15_000;
      try {
        frame = await fetchNetwork(AbortSignal.timeout(8_000));
      } catch {
        // observeNetwork rejects a reused feed once its source timestamp is stale.
      }
    }
    const now = Date.now();
    const authorization = token;
    if (!cachedState || now >= stateDue) {
      cachedState = await readCollectorState(authorization, AbortSignal.timeout(8_000));
      stateDue = now + 30_000;
    }
    const state = cachedState;
    if (authorization !== token || stopping) return;
    const old = state.history?.data ?? null;
    const observation = observeNetwork(frame, OWNER_CID, now);
    if (observation.status === 'live') {
      const airports = [observation.data.departure, observation.data.arrival];
      for (const airport of airports) {
        if (
          airport &&
          !scenery.has(airport) &&
          now - (requestedAirports.get(airport) ?? 0) > 60_000
        ) {
          requestedAirports.set(airport, now);
          app.stdin.write(airport + '\n');
        }
      }
      for (const airport of scenery.keys())
        if (!airports.includes(airport)) scenery.delete(airport);
      for (const airport of requestedAirports.keys())
        if (!airports.includes(airport)) requestedAirports.delete(airport);
    }
    const target = observation.data?.arrival;
    const sample = {
      ...latest,
      arrivalStand: matchStand(scenery.get(target), latest, stationary?.time, target),
    };
    const next = stepFlight(old, observation, sample, now, randomUUID);
    if (!next || next === old) return;
    if (next.phase === 'gate') {
      next.autoDepartureGate =
        matchStand(scenery.get(next.departure), latest, stationary?.time, next.departure) ||
        next.autoDepartureGate;
    }
    const transition =
      next.autoDepartureGate !== old?.autoDepartureGate ||
      next.autoArrivalGate !== old?.autoArrivalGate ||
      next.arrivalStationary !== old?.arrivalStationary ||
      next.phase !== old?.phase ||
      next.airborneObservedAt !== old?.airborneObservedAt ||
      next.status !== old?.status ||
      next.logon !== old?.logon ||
      next.arrival !== old?.arrival ||
      next.aircraft !== old?.aircraft;
    if (transition || next.telemetryTime - (old?.telemetryTime ?? 0) >= 10_000) {
      cachedState = await publishFlight(next, state, authorization, AbortSignal.timeout(8_000));
      status('Published flight state: ' + next.status + ' / ' + next.phase);
    }
  } catch (error) {
    cachedState = null;
    status(
      error.message.startsWith('Firestore')
        ? 'Firestore declined the update. Confirm owner sign-in and the deployed lifecycle rules.'
        : 'Flight observation unavailable. Retrying locally.',
    );
    interval = 10_000;
  } finally {
    if (!stopping) nextRun = setTimeout(tick, interval);
  }
}
tick();
