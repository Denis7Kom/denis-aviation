const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const session = (id, start, end) => ({ id, vatsim_id: '1942713', start, end });
const history = (rows, count = rows.length) => ({
  fetch: async (url) => {
    const [limit, offset] = ['limit', 'offset'].map((name) => Number(url.searchParams.get(name)));
    return { ok: true, json: async () => ({ count, items: rows.slice(offset, offset + limit) }) };
  },
});

// TCS-HOURS-01: DA-FR-296.
async function hours() {
  const { readPilotHistory } = await import('../src/live-flight/pilot-history.js');
  const now = Date.parse('2026-12-29T12:00:00Z');
  const rows = Array.from({ length: 150 }, (_, i) => {
    const start = Date.parse('2026-01-01T00:00:00Z') + i * 86_400_000;
    return session(i + 1, new Date(start).toISOString(), new Date(start + 36e5).toISOString());
  });
  const read = (list, count) => readPilotHistory(1942713, now, history(list, count));
  assert.deepEqual(await read(rows), {
    pilotMinutes: 9_000,
    sessions: 150,
    observedAt: '2026-12-29T12:00:00.000Z',
  });
  const flying = [...rows, session(900, '2026-12-29T11:00:00Z', null)];
  assert.equal((await read(flying)).pilotMinutes, 9_000, 'A flight of this moment has no end');
  await assert.rejects(read(rows, 160), /incomplete/);
  await assert.rejects(read([rows[0], rows[0]]), /duplicate/);
  await assert.rejects(read([{ ...rows[0], vatsim_id: '1' }]), /mismatched/);

  const { bookingApi } = await import('../booking-service/worker.js');
  const HOUR = 3_600_000;
  let time = now;
  let asked = 0;
  let down = false;
  let saved = null;
  const write = (path, data) => ({ path, data });
  const store = {
    transaction: async (run) => {
      const { result, writes } = await run({
        get: async () => [saved],
        create: write,
        update: write,
      });
      for (const { path, data } of writes) {
        assert.equal(path, 'pilotHours/current');
        saved = data;
      }
      return result;
    },
  };
  // Cloudflare runs several copies of the service and restarts them; the stored answer is common.
  const copy = () =>
    bookingApi({
      connect: async () => store,
      now: () => time,
      history: async () => {
        asked++;
        if (down) throw new Error('down');
        return { pilotMinutes: 26_852 + asked };
      },
    });
  let api = copy();
  const ask = () => api(new Request('https://x.example/pilot-hours'), {});
  const minutes = async () => (await (await ask()).json()).pilotMinutes;
  down = true;
  assert.equal((await ask()).status, 204, 'No hours before the first answer');
  time += HOUR;
  down = false;
  assert.equal(await minutes(), 26_854, 'A failed question is repeated after an hour');
  assert.match((await ask()).headers.get('cache-control'), /max-age=3600/);
  api = copy();
  time += 23 * HOUR;
  assert.equal(await minutes(), 26_854);
  assert.equal(asked, 2, 'Another copy of the service does not ask within the day');
  time += HOUR;
  down = true;
  assert.equal(await minutes(), 26_854, 'The last hours stay');
  time += HOUR / 2;
  api = copy();
  await ask();
  assert.equal(asked, 3, 'A silent network is not asked before an hour has passed');
  time += HOUR / 2;
  down = false;
  assert.equal(await minutes(), 26_856);
  assert.deepEqual(Object.keys(await (await ask()).json()), ['pilotMinutes']);

  const { pilotMinutes } = JSON.parse(readFileSync('src/live-flight/pilot-hours.json', 'utf8'));
  const shown = String(Math.floor(pilotMinutes / 60));
  const home = readFileSync('index.html', 'utf8');
  assert(
    home.includes(`data-count="${shown}"`) && home.includes(`${shown} hours on VATSIM, 1250+`),
  );
  const pilot = readFileSync('src/pages/console.js', 'utf8');
  assert(pilot.includes('Infinite Flight 1250+ h') && !/600\+|250\+ h \/ I/.test(pilot));
}

// TCS-HINT-01: DA-FR-298.
async function hints() {
  const { correction } = await import('../src/data/game-words.js');
  assert.equal(correction('heading', 20.4, 'ru'), 'ПРАВЕЕ НА 20°');
  assert.equal(correction('heading', -7, 'en'), 'LEFT 7°');
  assert.equal(correction('altitude', -830, 'it'), 'SCENDI DI 850 FT');
  assert.equal(correction('altitude', 130, 'ru'), 'ВЫШЕ НА 150 FT');
  assert.equal(correction('speed', 9, 'en'), 'FASTER 9 KT');
}

// TCS-SPEED-01: DA-FR-295. Only what moves is counted again.
function renderer() {
  const uploads = [];
  const gl = new Proxy(
    {
      isContextLost: () => false,
      getProgramParameter: () => true,
      getShaderParameter: () => true,
      getAttribLocation: () => 0,
      createBuffer: () => ({}),
      bufferData: (_, data) => uploads.push(data.length / 30),
      bufferSubData: (_, __, data) => uploads.push(data.length / 30),
    },
    { get: (own, name) => own[name] ?? (/^[A-Z_\d]+$/.test(String(name)) ? 1 : () => ({})) },
  );
  const canvas = {
    width: 0,
    height: 0,
    addEventListener() {},
    getContext: (kind) => (/webgl/.test(kind) ? gl : null),
  };
  const window = {};
  const context = vm.createContext({ window, document: { createElement: () => canvas } });
  vm.runInContext(readFileSync('aircraft-renderer.js', 'utf8'), context);
  const face = (kind) => ({
    p: [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
    ],
    color: [1, 2, 3],
    part: kind && { kind },
  });
  // One triangle of the skin, two of the fan, three of the flaps, four of the gear.
  const kinds = [
    undefined,
    'fan',
    'fan',
    'flap',
    'slat',
    'spoiler',
    'mainGear',
    'mainGear',
    'noseGear',
    'noseGear',
  ];
  const faces = kinds.map(face);
  const drawer = window.createAircraftRenderer();
  assert.equal(drawer.mode, 'webgl');
  const draw = (pose, gear) => {
    uploads.length = 0;
    const options = { width: 9, height: 9, dpr: 1, angle: 0, pitch: 0, scale: 1, focus: [0, 0, 0] };
    drawer.draw({ drawImage() {} }, faces, { ...options, gear, pose, transform: (p) => p });
    return [...uploads];
  };
  assert.deepEqual(draw('0,0,0', 0), [1, 2, 3]);
  assert.deepEqual(draw('0,0,0', 0), [2], 'Still controls are not counted again');
  assert.deepEqual(draw('0,0.5,0', 0), [2, 3]);
  assert.deepEqual(draw('1,0.5,0', 1), [2, 3, 4]);
  assert.deepEqual(draw('1,0.5,0', 1), [2]);
}

(async () => {
  await hours();
  await hints();
  renderer();
  console.log('PASS: pilot hours, hints of the game, light drawing of the aircraft');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
