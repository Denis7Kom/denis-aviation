const fs = require('fs'),
  vm = require('vm'),
  assert = require('assert'),
  html = fs.readFileSync(require('path').join(__dirname, '..', 'flights/index.html'), 'utf8');
const { functionSource: fn, declarationRange } = require('./helpers/application.cjs');
function setup() {
  let nodes = {},
    ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  let c = {
    Math,
    Number,
    String,
    Map,
    Set,
    D: Math.PI / 180,
    lang: 'ru',
    bank: 0,
    targetBank: 0,
    motion: true,
    horizon: { visible: true },
    radar: { visible: true, el: { setAttribute() {} } },
    read: () => null,
    save() {},
    gameText() {},
    drawHorizon() {},
    drawRadar() {},
    $: (s) => {
      assert(ids.has(s.slice(1)), s);
      return (nodes[s] ??= {
        textContent: '',
        innerHTML: '',
        value: 0,
        dataset: {},
        setAttribute() {},
      });
    },
  };
  vm.createContext(c);
  vm.runInContext(declarationRange('pitch', 'countryNames'), c);
  for (let n of [
    'radarOrigin',
    'radarTargets',
    'updateRadarRange',
    'updateRadarTraffic',
    'trafficConflict',
    'flightScore',
    'endFlight',
    'updateFlightSafety',
    'safetyText',
    'hudReadouts',
    'ownshipReadout',
    'updateFlightDeck',
    'flightCommandChecks',
    'updateFlightGame',
    'resetFlightDeck',
  ])
    vm.runInContext(fn(n), c);
  return { c, nodes, run: (s) => vm.runInContext(s, c) };
}
let z = setup(),
  o = { east: 0, north: 0, altitude: 12000, heading: 90, speed: 250 },
  t = { east: 0.5, north: 0, altitude: 12200, heading: 270, speed: 250 };
assert.equal(z.c.trafficConflict(o, t).level, 'danger');
assert.equal(z.c.trafficConflict(o, { ...t, altitude: 14000 }).level, 'clear');
assert.equal(z.c.trafficConflict(o, { ...t, east: 5 }).level, 'caution');
assert.equal(z.c.trafficConflict(o, { ...t, east: 0.01, altitude: 12030 }).level, 'collision');
z.run(
  "gameState='active';radarTraffic[0].east=.5;radarTraffic[0].north=0;radarTraffic[0].altitude=12200",
);
z.c.updateFlightSafety();
z.c.updateFlightSafety();
assert.equal(z.run('safetyPenalty'), 100);
z.run('altitude=0');
z.c.updateFlightSafety();
assert.equal(z.run('failureReason'), 'ground');
let e = z.run('ownEast');
z.c.updateFlightDeck(70);
assert.equal(z.run('ownEast'), e);
z.c.resetFlightDeck();
assert(!z.run('flightEnded'));
assert.equal(z.run('safetyPenalty'), 0);
let speed = setup();
speed.run('targetSpeed=280');
speed.c.updateFlightDeck(70);
assert(speed.run('airspeed>250&&airspeed<251'));
for (let i = 0; i < 500; i++) speed.c.updateFlightDeck(70);
assert.equal(speed.nodes['#speed-output'].textContent, '280 KT');
assert(speed.run('airspeed>279'));
for (const [pitch, condition] of [
  [5, 'airspeed<245'],
  [-5, 'airspeed>255'],
]) {
  let q = setup();
  q.run('targetPitch=' + pitch);
  for (let i = 0; i < 500; i++) q.c.updateFlightDeck(70);
  assert(q.run(condition));
}
let route = setup(),
  waypoints = new Set();
for (let i = 0; i < 18000; i++) {
  route.c.updateRadarTraffic(100);
  waypoints.add(route.run('radarTraffic[0].waypoint'));
  assert(route.run('radarTraffic.every(t=>Math.hypot(t.east,t.north)<10)'));
}
assert.equal(waypoints.size, 4);
let v = setup();
v.run(
  "gameState='active';gameStep=2;heading=330;altitude=12500;airspeed=210;gameHold=4.99;safetyPenalty=200",
);
v.c.updateFlightGame(70);
assert.equal(v.run('gameState'), 'won');
assert(v.c.flightScore() <= 800);
let timeout = setup();
timeout.run("gameState='active';gameLegElapsed=120");
timeout.c.updateFlightGame(70);
assert.equal(timeout.run('failureReason'), 'timeout');
console.log(
  'PASS: conflict prediction, altitude separation, collision, single-episode penalty, ground impact, freeze/reset, stable target speed, acceleration, climb/descent, routes, victory scoring, timeout',
);
let ui = setup();
ui.run('radarTraffic[0].east=.5;radarTraffic[0].north=0;radarTraffic[0].altitude=12200');
ui.c.updateFlightSafety();
assert.equal(ui.nodes['#flight-safety'].dataset.level, 'danger');
assert(ui.nodes['#flight-safety-title'].textContent.includes('DLH430'));
assert.equal(ui.nodes['#flight-safety-detail'].textContent, '0,5 NM / 200 FT');
ui.c.lang = 'en';
ui.c.safetyText();
assert.equal(ui.nodes['#flight-safety-detail'].textContent, '0.5 NM / 200 FT');
assert.equal(ui.c.radarTargets()[0].label, 'AFL246');
assert.deepEqual(
  Array.from(ui.c.radarTargets(), (t) => t.label),
  ['AFL246', 'DLH430', 'UAE208', 'BAW315'],
);
console.log('PASS: traffic status, target callsign, RU/EN separation details, all radar callsigns');
