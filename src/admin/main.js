import { createFlightAdmin } from '../../flight-admin.js';
import { createAboard } from './aboard.js';
import { createBriefing } from './briefing.js';
import { createChecklist } from './checklist.ts';
import { confirm } from './confirm.js';
import { copy, language, note } from './copy.js';
import { createEconomy } from './economy.js';
import { createFleet } from './fleet.js';
import { isClock, refusalNote } from './flight-data.js';
import { createFlightLog } from './flight-log.js';
import { createReplay } from '../replay/player.js';
import { createMonitoring } from './monitoring.js';
import { createPanel } from './panel.js';
import { createReview } from './review.js';
import { createRouteFinder } from './route-finder.js';
import { createInvited, invitationOf } from './invited.ts';
import { createSchedule } from './schedule.js';
import { createStaff } from './staff.ts';
import { createStaffRequests } from './staff-requests.ts';
import { walletAdjustment } from './wallet-adjustment.js';
import { createVote } from './vote.js';

const REFRESH = 60_000;
const STAFF_KEY = 'dk-aviation-staff';
const root = document.querySelector('.admin-panel');
const find = (name) => root.querySelector('[data-admin-' + name + ']');
const status = find('status');
const login = find('login');
const tools = find('tools');
const flightForm = find('flight-form');
const flightStatus = find('flight-status');
const discountForm = find('discount-form');
const discountStatus = find('discount-status');
const clubRows = find('club-rows');
const clubStatus = find('club-status');
const search = find('search');
const reviewStatus = find('review-status');
const aboard = createAboard(root.querySelector('#admin-manifest'), cancelTicket);
const refusals = { noTicket: 'noTicket', closed: 'ticketClosed', denied: 'denied' };
const panel = createPanel(tools);
let manifestRequest = 0;

async function watch(id) {
  if (!may('passengers')) return;
  panel.go('manifest');
  if (aboard.focus(id)) return;
  const session = generation;
  await loadAboard(session);
  if (session === generation && tools.dataset.shown === 'manifest') aboard.focus(id);
}
const briefing = createBriefing(root.querySelector('#admin-briefing'), api, () =>
  panel.go('schedule'),
);
// A route found or voted for is planned in «Мои рейсы».
const plan = (route) => {
  panel.go('schedule');
  schedule.plan(route);
};
const schedule = createSchedule(
  root.querySelector('#admin-schedule'),
  async (input) => {
    const id = generation;
    const result = await api('/admin/schedule', input);
    if (input && id === generation && may('passengers')) loadAboard(id);
    return result;
  },
  {
    showAboard: watch,
    canSeeAboard: () => may('passengers'),
    canSeeCreditProgress: () => Boolean(owner && !rights),
    canUsePlanner: () => Boolean(owner && !rights),
    templatesApi: (input) => plannerRequest('/admin/schedule-templates', input),
    previewApi: (input) => plannerRequest('/admin/schedule-preview', input),
    readCreditProgress: (id) => api('/admin/credit-status?flight=' + encodeURIComponent(id)),
    prepare(id, button) {
      panel.go('briefing');
      return briefing.open(id, button);
    },
    changed(flights) {
      panel.setFlights(flights);
      briefing.setFlights(flights);
      gates?.setFlights(flights);
    },
  },
);
const routeFinder = createRouteFinder(
  root.querySelector('#admin-routes'),
  (input) => api('/admin/routes', input),
  plan,
);
const vote = createVote(root.querySelector('#admin-vote'), {
  read: () => api('/admin/vote'),
  send: (input) => api('/admin/vote', input),
  plan,
});
const replay = createReplay((id) => api('/replay?flight=' + encodeURIComponent(id)), language);
const flightLog = createFlightLog(
  root.querySelector('#admin-log'),
  () => api('/admin/log'),
  (input) => api('/admin/log', input),
  replay,
);
const economy = createEconomy(
  root.querySelector('#admin-economy'),
  () => api('/admin/economy'),
  (input) => api('/admin/economy', input),
  () => may('rates'),
);
const checklist = createChecklist(root.querySelector('#admin-checklist'), api, {
  get aboard() {
    return may('passengers') ? watch : null;
  },
  changed(flights) {
    panel.setChecks(flights);
  },
});
const staff = createStaff(root.querySelector('#admin-staff'), api, confirm);
const staffRequests = createStaffRequests(
  root.querySelector('[data-staff-requests]'),
  api,
  ({ callsign, route }) => {
    const { title, rows, end, sure, back } = copy[language()].declineWindow;
    const facts = [callsign, route].map((value, index) => [rows[index], value]);
    return confirm({ title, lead: '', facts, end, sure, back });
  },
  panel.setRequests,
);
let invitation = invitationOf(location);
const invited = createInvited(find('invited'), api, () => {
  invitation = '';
  history.replaceState(null, '', '#admin-checklist');
  open(account);
});
const fleet = createFleet(
  root.querySelector('#admin-fleet'),
  (input) => api('/admin/fleet', input),
  (aircraft) => {
    schedule.setFleet(aircraft);
    flightLog.setFleet(aircraft);
    routeFinder.setFleet(aircraft);
  },
);
let gates = null;
let newRequests = null;
let endpoint = '';
// The signed-in person whose rights the service has confirmed, and these rights: `null` for the owner.
let owner = null;
let rights = null;
let account = null;
const may = (right) => Boolean(owner) && (!rights || rights.includes(right));
let clubData = [];
let manualSm = false;
const adjustment = walletAdjustment(find('wallet-dialog'), api, language);
let generation = 0;
let adminReady = false;
let standardLoaded = false;
let monitoringActive = false;
const monitoring = createMonitoring(root.querySelector('#admin-monitoring'), {
  language,
  async request(path, { auth = true, base = endpoint, signal, payload }) {
    const member = owner;
    if (!member || rights || !isOwner(member)) throw new Error('denied');
    const headers = auth ? { authorization: 'Bearer ' + (await member.getIdToken()) } : {};
    signal.throwIfAborted();
    if (member !== owner || rights) throw new Error('denied');
    const response = await fetch(base + path, {
      headers: payload ? { ...headers, 'content-type': 'application/json' } : headers,
      ...(payload ? { method: 'POST', body: JSON.stringify(payload) } : {}),
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    });
    const data = await response.json().catch(() => ({}));
    return { status: response.status, data };
  },
});
panel.onSelect(selectPanel);

function selectPanel(name) {
  if (!owner || !adminReady) return;
  if (name !== 'briefing') briefing.close();
  if (name === 'monitoring' && !rights) {
    if (!monitoringActive) {
      monitoringActive = true;
      gates?.(null);
      monitoring.show();
    }
    return;
  }
  if (monitoringActive) {
    monitoringActive = false;
    monitoring.hide();
    if (standardLoaded && !rights) gates?.(owner);
  }
  if (!standardLoaded) loadStandard(generation);
}

// Only the page is hidden here; the booking service and the database rules check the owner again.
const isOwner = (user) =>
  user.email === 'deniska7best@gmail.com' &&
  user.emailVerified &&
  user.providerData.some((item) => item.providerId === 'google.com');

async function api(path, payload) {
  const response = await fetch(endpoint + path, {
    method: payload ? 'POST' : 'GET',
    headers: {
      authorization: 'Bearer ' + (await (owner ?? account).getIdToken()),
      ...(payload ? { 'content-type': 'application/json' } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(response.status === 403 ? 'denied' : result.error);
    error.details = result;
    throw error;
  }
  return result;
}

async function plannerRequest(path, input) {
  const id = generation;
  if (!owner || rights) throw new Error('denied');
  const result = await api(path, input);
  if (id !== generation || !owner || rights) throw new Error('late');
  return result;
}

async function loadAboard(id) {
  const request = ++manifestRequest;
  try {
    const { manifests } = await api('/admin/manifest?view=upcoming');
    if (id !== generation || request !== manifestRequest) return;
    if (!Array.isArray(manifests)) throw new Error('unavailable');
    aboard.show(manifests);
    panel.setAboard(manifests.reduce((sum, { rows }) => sum + rows.length, 0));
  } catch (error) {
    if (id !== generation || request !== manifestRequest) return;
    aboard.fail();
    if (error.message === 'denied') deny();
  }
}

// The code of the sentence that tells the owner what has happened to the ticket (DA-FR-199).
async function cancelTicket(reference) {
  let code = 'ticketCancelled';
  try {
    await api('/admin/ticket/cancel', { reference });
  } catch (error) {
    code = refusals[error.message] ?? 'saveFailed';
  }
  await Promise.all([loadAboard(generation), loadSchedule(generation)]);
  return code;
}

async function loadSchedule(id) {
  try {
    const { flights } = await api('/admin/schedule');
    if (id !== generation) return;
    schedule.show(flights);
  } catch {
    if (id === generation) schedule.fail();
  }
}

// A failed refresh changes nothing: the next one comes in a minute.
const refreshSchedule = (id) =>
  schedule
    .refresh(async () => {
      const loaded = await api('/admin/schedule');
      if (id !== generation) throw new Error('late');
      return loaded;
    })
    .catch(() => {});

const refreshFleet = (id) =>
  fleet
    .refresh(async () => {
      const loaded = await api(may('fleet') ? '/admin/fleet' : '/fleet');
      if (id !== generation) throw new Error('late');
      return loaded;
    })
    .catch(() => {});

async function loadFleet(id) {
  try {
    // A dispatcher without the right to the fleet takes the public list for the form of a flight.
    const { aircraft } = await api(may('fleet') ? '/admin/fleet' : '/fleet');
    if (id === generation) fleet.show(aircraft);
  } catch {
    if (id === generation) fleet.fail();
  }
}

async function loadRequests(id) {
  const number = await newRequests().catch(() => Number.NaN);
  if (id === generation) panel.setRequests(number);
}

async function loadDiscount(id) {
  note(discountStatus, 'loading');
  discountForm.hidden = true;
  try {
    const { skyclubDiscountPercent } = await api('/admin/settings');
    if (id !== generation) return;
    if (
      !Number.isInteger(skyclubDiscountPercent) ||
      skyclubDiscountPercent < 0 ||
      skyclubDiscountPercent > 100
    )
      throw new Error('unsupported');
    discountForm.elements.skyclubDiscountPercent.value = skyclubDiscountPercent;
    discountForm.querySelector('button[type="submit"]').disabled = false;
    discountForm.hidden = false;
    note(discountStatus, '');
  } catch {
    if (id === generation) note(discountStatus, 'partDown');
  }
}

async function loadFlightData(id) {
  try {
    const manual = await api('/flight-manual');
    if (id !== generation) return;
    for (const input of flightForm.querySelectorAll('input'))
      input.value = manual[input.name] ?? '';
  } catch {
    if (id === generation) note(flightStatus, 'partDown');
  }
}

async function loadClub(id) {
  note(clubStatus, 'loading');
  try {
    const { passengers, manualSm: enabled } = await api('/admin/passengers');
    if (id !== generation) return;
    clubData = passengers;
    manualSm = Boolean(enabled && owner && !rights);
    note(clubStatus, passengers.length ? '' : 'clubEmpty');
    renderClub();
  } catch {
    if (id === generation) note(clubStatus, 'partDown');
  }
}

function renderClub() {
  const text = copy[language()];
  const hours = new Intl.NumberFormat(language(), { maximumFractionDigits: 1 });
  const heading = find('club-actions-heading');
  if (heading) {
    const labels = manualSm
      ? { ru: 'Действия', en: 'Actions', it: 'Azioni' }
      : { ru: 'Топ-3', en: 'Top three', it: 'Top tre' };
    heading.textContent = labels[language()];
    heading.dataset.en = labels.en;
    heading.dataset.it = labels.it;
  }
  const needle = search.value.trim().toLowerCase();
  const cell = (content) => {
    const node = document.createElement('td');
    node.append(content);
    return node;
  };
  let place = 0;
  clubRows.replaceChildren();
  for (const item of clubData) {
    if (!item.hidden) place += 1;
    if (needle && !item.nickname.toLowerCase().includes(needle)) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = item.hidden ? text.show : text.hide;
    button.setAttribute('aria-label', button.textContent + ': ' + item.nickname);
    button.addEventListener('click', () => toggle(item, button));
    const actions = document.createElement('div');
    actions.className = 'admin-buttons';
    actions.append(button);
    if (manualSm && owner && !rights) {
      const adjust = document.createElement('button');
      adjust.type = 'button';
      adjust.className = 'button';
      adjust.textContent = adjustment.action();
      adjust.setAttribute('aria-label', adjust.textContent + ': ' + item.nickname);
      adjust.addEventListener('click', () => adjustment.open(item));
      actions.append(adjust);
    }
    const line = document.createElement('tr');
    line.append(
      cell(item.hidden ? text.hiddenLabel : String(place)),
      cell(item.nickname),
      cell(item.tier),
      cell(hours.format(item.durationMs / 3600_000)),
      cell(actions),
    );
    clubRows.append(line);
  }
}

async function toggle(item, button) {
  button.disabled = true;
  try {
    await api('/admin/top/hide', { id: item.id, hidden: !item.hidden });
    item.hidden = !item.hidden;
    note(clubStatus, '');
  } catch {
    note(clubStatus, 'saveFailed');
  }
  renderClub();
}

async function saveFlight(payload, done) {
  try {
    await api('/admin/flight-data', payload);
    if (payload.reset) flightForm.reset();
    note(flightStatus, done);
  } catch (error) {
    note(flightStatus, refusalNote(error.message));
  }
}

search.addEventListener('input', renderClub);
flightForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const time = flightForm.elements.estimatedArrival;
  const valid = isClock(time.value);
  time.setAttribute('aria-invalid', String(!valid));
  if (!valid) {
    time.focus();
    return note(flightStatus, 'flightTime');
  }
  saveFlight(Object.fromEntries(new FormData(flightForm)), 'saved');
});
find('flight-reset').addEventListener('click', () => saveFlight({ reset: true }, 'resetDone'));
discountForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const id = generation;
  const input = discountForm.elements.skyclubDiscountPercent;
  const button = discountForm.querySelector('button[type="submit"]');
  if (discountForm.hidden || button.disabled) return;
  const value = Number(input.value);
  if (input.value === '' || !Number.isInteger(value) || value < 0 || value > 100) {
    input.focus();
    return note(discountStatus, 'discountRange');
  }
  button.disabled = true;
  try {
    // Partial update preserves the legacy EUR discount and every other setting.
    await api('/admin/settings', { skyclubDiscountPercent: value });
    if (id === generation) note(discountStatus, 'discountSaved');
  } catch {
    if (id === generation) note(discountStatus, 'saveFailed');
  } finally {
    if (id === generation) button.disabled = false;
  }
});
createReview(
  find('review-form'),
  (input) => api('/admin/review', input),
  (code) => note(reviewStatus, code),
);

// Only a mark on this device, so that the menu shows «Админка» to the staff; it opens nothing.
function remember(member) {
  try {
    if (member) localStorage.setItem(STAFF_KEY, account.uid);
    else localStorage.removeItem(STAFF_KEY);
  } catch {
    // Without the storage the address of the page still works.
  }
}

async function loadChecklist() {
  await checklist.load(may('release'));
}

function deny() {
  generation += 1;
  owner = null;
  schedule.resetPlanner();
  briefing.reset();
  adminReady = standardLoaded = monitoringActive = false;
  monitoring.reset();
  manualSm = false;
  adjustment.reset();
  aboard.wait();
  panel.setAboard(0);
  remember(false);
  tools.hidden = true;
  delete root.dataset.open;
  gates?.(null);
  note(status, 'denied');
}

async function open(user) {
  const id = ++generation;
  account = user;
  owner = rights = null;
  schedule.resetPlanner();
  briefing.reset();
  adminReady = standardLoaded = monitoringActive = false;
  monitoring.reset();
  manualSm = false;
  adjustment.reset();
  aboard.wait();
  panel.setAboard(0);
  clubData = [];
  renderClub();
  tools.hidden = true;
  delete root.dataset.open;
  login.hidden = Boolean(user);
  gates?.(null);
  for (const node of [flightStatus, reviewStatus]) note(node, '');
  discountForm.hidden = true;
  note(discountStatus, '');
  invited.close();
  if (!user) return note(status, invitation ? 'invited' : 'auth');
  if (invitation && !isOwner(user)) {
    note(status, '');
    return invited.open(invitation);
  }
  if (!isOwner(user)) {
    note(status, 'loading');
    try {
      const access = await api('/admin/access');
      if (id !== generation) return;
      rights = access.rights;
    } catch (error) {
      if (id !== generation) return;
      return error.message === 'denied' ? deny() : note(status, 'unavailable');
    }
    remember(true);
  }
  owner = user;
  note(status, '');
  panel.allow(rights);
  root.querySelector('[data-staff-requests]').hidden = !rights;
  for (const node of root.querySelectorAll('[data-owner-requests]')) node.hidden = Boolean(rights);
  tools.hidden = false;
  root.dataset.open = '';
  schedule.wait();
  fleet.wait();
  flightLog.wait();
  economy.wait();
  replay.close();
  routeFinder.wait();
  vote.wait();
  checklist.wait();
  adminReady = true;
  selectPanel(tools.dataset.shown);
}
function loadStandard(id) {
  standardLoaded = true;
  if (!rights) gates?.(owner);
  if (may('passengers')) loadAboard(id);
  if (may('schedule')) loadSchedule(id);
  if (may('schedule') || may('fleet')) loadFleet(id);
  if (may('economy')) economy.load(() => id === generation);
  if (may('checklist')) loadChecklist();
  if (rights) {
    if (may('requests')) staffRequests.load();
    return;
  }
  flightLog.load(() => id === generation);
  vote.load(() => id === generation);
  loadDiscount(id);
  loadFlightData(id);
  loadClub(id);
  loadRequests(id);
  staff.load();
}

async function start() {
  note(status, 'loading');
  const config = await fetch('../booking-config.json', { cache: 'no-store' }).then((response) =>
    response.json(),
  );
  if (!config.apiBase) throw new Error('unavailable');
  const url = new URL(config.apiBase);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
    throw new Error('unavailable');
  endpoint = url.href.replace(/\/$/, '');
  const [app, sdk, fs] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js'),
  ]);
  const firebase = app.getApps().length
    ? app.getApp()
    : app.initializeApp({
        apiKey: 'AIzaSyDNhB8EMckVFlh3r2hSJr9KRZv6Pjlv65w',
        authDomain: 'denis-komarov---aviation.firebaseapp.com',
        projectId: 'denis-komarov---aviation',
        appId: '1:700960122590:web:6dd66719232e8aaa35c44f',
        messagingSenderId: '700960122590',
      });
  const auth = sdk.getAuth(firebase);
  const db = fs.getFirestore(firebase);
  newRequests = async () => {
    const waiting = fs.query(fs.collection(db, 'flightRequests'), fs.where('status', '==', 'new'));
    return (await fs.getCountFromServer(waiting)).data().count;
  };
  gates = createFlightAdmin(find('gates'), db, fs, Boolean, (input) =>
    api('/admin/schedule', { action: 'gates', ...input }),
  );
  login.addEventListener('click', () => {
    const provider = new sdk.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    sdk.signInWithPopup(auth, provider).catch(() => note(status, 'auth'));
  });
  sdk.onAuthStateChanged(auth, open);
}

// New tickets appear without a reload while the page is in sight.
const refresh = () => {
  if (!owner || document.hidden || !adminReady || monitoringActive || !standardLoaded) return;
  gates?.refresh();
  if (may('passengers')) loadAboard(generation);
  if (may('checklist')) checklist.refresh();
  if (may('schedule')) refreshSchedule(generation);
  if (may('schedule') || may('fleet')) refreshFleet(generation);
};
setInterval(refresh, REFRESH);
document.addEventListener('visibilitychange', refresh);
new MutationObserver(() => {
  for (const node of root.querySelectorAll('[data-note]')) note(node, node.dataset.note);
  invited.render();
  if (!owner) return;
  if (!rights) staff.render();
  else staffRequests.render();
  checklist.render();
  panel.render();
  aboard.render();
  schedule.render();
  fleet.render();
  flightLog.render();
  economy.render();
  routeFinder.render();
  vote.render();
  briefing.render();
  renderClub();
  adjustment.render();
  monitoring.render();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

// A link of an invitation opened in a tab where this page is already open.
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#invite=')) location.reload();
});

start().catch(() => note(status, 'unavailable'));
