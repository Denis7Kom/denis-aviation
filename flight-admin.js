import { gateTarget } from './src/flight-lifecycle/gate-target.js';

export function createFlightAdmin(shell, db, firestore, isAdmin, savePlanned) {
  const { doc, onSnapshot, runTransaction, serverTimestamp } = firestore;
  const selector = (id) => shell.querySelector(id);
  const gateForm = selector('#flight-gate-form');
  const collectorForm = selector('#flight-collector-form');
  const status = selector('#flight-admin-status');
  const target = selector('#flight-admin-target');
  const close = selector('#flight-end-uncertain');
  const actual = selector('#flight-actual-gate');
  const planned = selector('#flight-planned-gate');
  const departure = selector('#flight-departure-gate');
  const current = doc(db, 'liveFlight', 'current');
  let user = null;
  let flight = null;
  let live = null;
  let flights = [];
  let scheduled = false;
  let unsubscribeFlight = null;
  let unsubscribeGates = null;
  let displayedId = null;

  function message(ru, en, it, failed = false) {
    status.dataset.tone = failed ? 'error' : '';
    status.textContent = { ru, en, it }[document.documentElement.lang] || en;
  }

  function chooseFlight() {
    const target = gateTarget(live, flights, Date.now());
    scheduled = target.scheduled;
    showFlight(target.flight);
  }

  function showFlight(next) {
    const nextId = next?.id ?? null;
    const targetChanged =
      nextId !== displayedId ||
      next?.arrival !== flight?.arrival ||
      next?.departure !== flight?.departure;
    flight = next;
    displayedId = nextId;
    target.textContent = next
      ? [next.callsign, next.departure + ' → ' + next.arrival].filter(Boolean).join(' · ')
      : '';
    gateForm.hidden = !next || next.status === 'closed';
    actual.disabled = scheduled || (next?.phase !== 'parked' && !next?.arrivalStationary);
    if (close) close.hidden = scheduled || next?.status !== 'uncertain';
    if (!targetChanged) return;
    if (unsubscribeGates) unsubscribeGates();
    unsubscribeGates = null;
    gateForm.reset();
    if (!nextId) return;
    unsubscribeGates = onSnapshot(
      doc(db, 'liveFlightGates', nextId),
      (snapshot) => {
        if (displayedId !== nextId || !user) return;
        const data = snapshot.data();
        departure.value = data?.departureAirport === flight.departure ? data.departureGate : '';
        planned.value = data?.arrivalAirport === flight.arrival ? data.plannedArrivalGate : '';
        actual.value = data?.arrivalAirport === flight.arrival ? data.actualArrivalGate : '';
      },
      () =>
        message(
          'Гейты недоступны',
          'Gate records unavailable',
          'Dati dei gate non disponibili',
          true,
        ),
    );
  }

  function signIn(next) {
    if (unsubscribeFlight) unsubscribeFlight();
    unsubscribeFlight = null;
    live = null;
    flights = [];
    scheduled = false;
    showFlight(null);
    status.textContent = '';
    user = isAdmin(next) ? next : null;
    shell.hidden = !user;
    if (user) {
      unsubscribeFlight = onSnapshot(
        current,
        (snapshot) => {
          if (user === next) {
            live = snapshot.data();
            chooseFlight();
          }
        },
        () =>
          message(
            'Статус недоступен',
            'Flight status unavailable',
            'Stato del volo non disponibile',
            true,
          ),
      );
    }
  }

  const normalize = (value) => value.trim().toUpperCase();
  gateForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!user || !flight) return;
    const operator = user;
    const expected = flight;
    const inputs = [departure, planned, actual].map((input) => normalize(input.value));
    if (inputs.some((value) => !/^[A-Z0-9 -]{0,16}$/.test(value))) {
      message(
        'Допустимы буквы A–Z, цифры, пробел и дефис.',
        'Use A–Z, digits, spaces or hyphens.',
        'Usa A–Z, cifre, spazi o trattini.',
        true,
      );
      return;
    }
    if (scheduled) {
      try {
        await savePlanned({
          id: expected.id,
          departure: expected.departure,
          arrival: expected.arrival,
          departureGate: inputs[0],
          plannedArrivalGate: inputs[1],
        });
        if (operator === user && displayedId === expected.id)
          message('Гейты сохранены', 'Gate assignments saved', 'Gate salvati');
      } catch {
        if (operator === user && displayedId === expected.id)
          message(
            'Не удалось сохранить гейты',
            'Could not save gate assignments',
            'Impossibile salvare i gate',
            true,
          );
      }
      return;
    }
    const gates = doc(db, 'liveFlightGates', expected.id);
    const auditId = crypto.randomUUID();
    try {
      await runTransaction(db, async (transaction) => {
        const [live, previous] = await Promise.all([
          transaction.get(current),
          transaction.get(gates),
        ]);
        if (
          operator !== user ||
          live.data()?.id !== expected.id ||
          live.data()?.arrival !== expected.arrival ||
          live.data()?.status === 'closed'
        )
          throw new Error('Flight changed');
        const prior = previous.data() ?? null;
        const active = live.data();
        const manualArrival = inputs[2] && active.phase === 'taxiIn' && active.arrivalStationary;
        if (manualArrival) {
          const history = doc(db, 'flightHistory', expected.id);
          const archive = await transaction.get(history);
          if (
            !archive.exists() ||
            !Number.isFinite(active.telemetryTime) ||
            Date.now() - active.telemetryTime > 20_000
          )
            throw new Error('Stationary evidence expired');
          const final = {
            phase: 'parked',
            status: 'completed',
            blockOnAt: active.telemetryTime,
            updatedAt: serverTimestamp(),
          };
          transaction.update(current, final);
          transaction.update(history, final);
        }
        const next = {
          departureAirport: expected.departure,
          arrivalAirport: expected.arrival,
          departureGate: inputs[0],
          plannedArrivalGate: inputs[1],
          actualArrivalGate:
            active.phase === 'parked' || manualArrival
              ? inputs[2]
              : prior?.arrivalAirport === expected.arrival
                ? prior.actualArrivalGate
                : '',
          revision: (prior?.revision ?? 0) + 1,
          event: auditId,
          updatedAt: serverTimestamp(),
        };
        transaction.set(gates, next);
        transaction.set(doc(db, 'liveFlightGates', expected.id, 'audit', auditId), {
          actor: operator.uid,
          previous: prior,
          next,
          updatedAt: serverTimestamp(),
        });
      });
      message('Гейты сохранены', 'Gate assignments saved', 'Gate salvati');
    } catch {
      message(
        'Не удалось сохранить гейты',
        'Could not save gate assignments',
        'Impossibile salvare i gate',
        true,
      );
    }
  });

  close?.addEventListener('click', async () => {
    if (!user || flight?.status !== 'uncertain') return;
    const operator = user;
    const expectedId = flight.id;
    try {
      await runTransaction(db, async (transaction) => {
        const history = doc(db, 'flightHistory', expectedId);
        const [live, privateRecord] = await Promise.all([
          transaction.get(current),
          transaction.get(history),
        ]);
        const publicData = live.data();
        if (
          operator !== user ||
          publicData?.id !== expectedId ||
          publicData.status !== 'uncertain' ||
          !privateRecord.exists()
        )
          throw new Error('Flight changed');
        const update = {
          status: 'closed',
          boardingClosed: true,
          arrivalStationary: false,
          updatedAt: serverTimestamp(),
        };
        transaction.update(current, update);
        transaction.update(history, update);
        transaction.set(doc(db, 'flightHistory', expectedId, 'review', 'closed'), {
          actor: operator.uid,
          updatedAt: serverTimestamp(),
        });
      });
      message(
        'Полёт закрыт. Засчитать часы или нет, решите кнопкой «Завершить» в «Моих рейсах»',
        'The flight is closed. Decide about the hours with “Complete” in “My flights”',
        'Volo chiuso. Decidi se contare le ore con «Completa» in «I miei voli»',
      );
    } catch {
      message(
        'Не удалось закрыть полёт',
        'Could not close the flight',
        'Impossibile chiudere il volo',
        true,
      );
    }
  });

  collectorForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!user) return;
    const operator = user;
    const code = selector('#flight-pair-code');
    try {
      // Only an explicit owner action shares the short-lived ID token with their local collector.
      const token = await operator.getIdToken();
      if (operator !== user) return;
      const response = await fetch('http://127.0.0.1:4176/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.value.trim().toLowerCase(), token }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!response.ok) throw new Error('Pairing rejected');
      code.value = '';
      message('Коннектор подключён', 'Collector paired', 'Connettore associato');
    } catch {
      message(
        'Не удалось подключить коннектор',
        'Could not pair the collector',
        'Impossibile associare il connettore',
        true,
      );
    }
  });

  signIn.setFlights = (next) => {
    if (!user) return;
    flights = next;
    chooseFlight();
  };
  signIn.refresh = () => {
    if (user) chooseFlight();
  };
  return signIn;
}
