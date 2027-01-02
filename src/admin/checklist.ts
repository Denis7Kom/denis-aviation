import { aircraftName } from '../data/aircraft-types.js';
import { MAX, SECTIONS, review, weightsOf } from '../data/checklist.js';
import { language, pick, type Words } from '../data/language.ts';
import { codeOf, h, type Api } from './dom.ts';
import { createPlane } from './plane.ts';

// «Чеклист перед вылетом» as a paper document that a supervisor fills in (DA-UC-83).
type Row = {
  id: string;
  departsAt: number;
  departure: string;
  arrival: string;
  aircraft: string;
  registration: string;
  tickets: number;
  status: string;
  state: 'empty' | 'started' | 'released' | 'withdrawn';
};
type Sheet = { done: string[]; remark: string; updatedAt: number; aboard?: number; fuel?: number };
type Paper = {
  flight: Row & { callsign: string };
  tickets: number;
  seats: string[];
  plan: { units: string; ramp: number | null; generatedAt: number; weights: object } | null;
  checks: { code: string; state: string }[];
  sheet: Sheet;
  released: boolean;
  withdrawn: string[];
  signed: { at: number; name: string } | null;
};
type Review = { missing: string[]; doubts: string[]; ready: boolean };
type NumberName = 'aboard' | 'fuel';

const SECTION_NAMES: Record<string, Words> = {
  documents: ['Документы', 'Documents', 'Documenti'],
  cabin: ['Пассажиры и багаж', 'Passengers and baggage', 'Passeggeri e bagagli'],
  fuel: ['Топливо', 'Fuel', 'Carburante'],
  weights: ['Веса', 'Weights', 'Pesi'],
  aircraft: ['Самолёт', 'Aircraft', 'Aereo'],
};
const POINT_NAMES: Record<string, Words> = {
  weather: [
    'Погода изучена: вылет, прилёт, запасной',
    'Weather studied: departure, arrival, alternate',
    'Meteo esaminato: partenza, arrivo, alternato',
  ],
  notam: ['Сообщения NOTAM прочитаны', 'NOTAMs read', 'NOTAM letti'],
  baggage: [
    'Багаж загружен и закреплён',
    'Baggage loaded and secured',
    'Bagagli caricati e fissati',
  ],
  balance: [
    'Веса и центровка сверены',
    'Weight and balance checked',
    'Peso e bilanciamento verificati',
  ],
  walkaround: ['Внешний осмотр выполнен', 'Walk-around completed', 'Ispezione esterna eseguita'],
  doors: ['Двери и люки закрыты', 'Doors and hatches closed', 'Porte e portelli chiusi'],
  ice: [
    'Обработка от льда выполнена или не нужна',
    'De-icing done or not needed',
    'Antighiaccio eseguito o non necessario',
  ],
  fresh: ['План полёта не старше суток', 'Flight plan made within a day', 'Piano di volo di oggi'],
  filed: ['План подан в VATSIM', 'Plan filed in VATSIM', 'Piano presentato su VATSIM'],
  time: ['Время вылета как в плане', 'Departure time as in the plan', 'Orario come nel piano'],
  type: [
    'Тип самолёта как в плане',
    'Aircraft type as in the plan',
    'Tipo di aereo come nel piano',
  ],
  registration: ['Борт как в плане', 'Registration as in the plan', 'Marche come nel piano'],
  place: [
    'Самолёт стоит в аэропорту вылета',
    'Aircraft is at the departure airport',
    'Aereo all’aeroporto di partenza',
  ],
  aboard: ['число пассажиров', 'number of passengers', 'numero di passeggeri'],
  fuel: ['топливо', 'fuel', 'carburante'],
  weights: ['веса', 'weights', 'pesi'],
};
// Only the first letter of a plain word: VATSIM and NOTAM keep their capitals.
const lower = (text: string) => text.replace(/^\p{Lu}(?!\p{Lu})/u, (first) => first.toLowerCase());
const MISSING: Record<string, Words> = {
  aboard: [
    'впишите, сколько пассажиров на борту',
    'enter the passengers on board',
    'inserisci i passeggeri a bordo',
  ],
  aboardOver: [
    'на борту больше людей, чем билетов',
    'more people on board than tickets',
    'a bordo più persone che biglietti',
  ],
  fuel: ['впишите залитое топливо', 'enter the fuel loaded', 'inserisci il carburante caricato'],
  fuelLow: [
    'топлива меньше, чем нужно по плану',
    'less fuel than the plan needs',
    'meno carburante del piano',
  ],
  overweight: ['вес выше предела', 'a weight is above its limit', 'un peso supera il limite'],
  remark: [
    'объясните расхождения в замечаниях',
    'explain the discrepancies in the remarks',
    'spiega le discrepanze nelle note',
  ],
};
const CHANGED: Record<string, Words> = {
  time: ['время вылета', 'departure time', 'orario di partenza'],
  route: ['маршрут', 'route', 'rotta'],
  type: ['тип самолёта', 'aircraft type', 'tipo di aereo'],
  registration: ['борт', 'registration', 'marche'],
  tickets: ['список билетов', 'list of tickets', 'elenco dei biglietti'],
  plan: ['план полёта', 'flight plan', 'piano di volo'],
};
const STATES: Record<Row['state'], Words> = {
  empty: ['Не начат', 'Not started', 'Non iniziata'],
  started: ['Заполняется', 'In progress', 'In compilazione'],
  released: ['Допущен', 'Released', 'Autorizzato'],
  withdrawn: ['Допуск снят', 'Release withdrawn', 'Autorizzazione ritirata'],
};
const NOTES: Record<string, Words> = {
  loading: ['Загружаем…', 'Loading…', 'Caricamento…'],
  none: [
    'Проверять пока нечего. Чеклист появится, когда в расписании будет запланированный рейс.',
    'Nothing to check yet. A checklist appears with a planned flight of the schedule.',
    'Niente da verificare. La lista appare con un volo in programma.',
  ],
  down: [
    'Не удалось загрузить чеклист.',
    'Could not load the checklist.',
    'Impossibile caricare la lista.',
  ],
  saving: ['Сохраняем…', 'Saving…', 'Salvataggio…'],
  saved: ['Все записи сохранены.', 'All entries are saved.', 'Tutto salvato.'],
  failed: [
    'Не удалось сохранить. Проверьте связь: следующая правка сохранит всё.',
    'Could not save. Check the connection: the next change saves everything.',
    'Impossibile salvare. Controlla la connessione: la prossima modifica salva tutto.',
  ],
  changed: [
    'Документ только что изменил другой сотрудник. Показаны его записи.',
    'Somebody else has just changed the document. Their entries are shown.',
    'Un altro ha appena modificato il documento. Ecco le sue voci.',
  ],
  gone: [
    'Рейс уже вылетел или отменён: документ закрыт.',
    'The flight has left or is cancelled: the document is closed.',
    'Il volo è partito o è annullato: il documento è chiuso.',
  ],
  denied: [
    'Это право у вас уже снято.',
    'You no longer have this right.',
    'Non hai più questo permesso.',
  ],
};
const say = (...words: Words) => pick(words, language());
const known = (list: Record<string, Words>, code: string) =>
  list[code] ? pick(list[code], language()) : code;
const TICK = 'M4.5 12.6c1.7 1.3 3.1 3 4.3 5.2 2.3-6 5.6-10.3 10.7-13.9';
const DELAY = 600;

export function createChecklist(
  card: HTMLElement,
  api: Api,
  actions: { aboard: ((id: string) => void) | null; changed: (rows: Row[]) => void },
) {
  const [list, message, paper] = ['flights', 'status', 'paper'].map((name) =>
    card.querySelector<HTMLElement>(`[data-checklist-${name}]`)!,
  ) as [HTMLElement, HTMLElement, HTMLElement];
  let rows: Row[] = [];
  let opened = '';
  let view: Paper | null = null;
  let sheet: Sheet = { done: [], remark: '', updatedAt: 0 };
  let mayRelease = false;
  let dirty = false;
  let sending: Promise<void> | null = null;
  let timer = 0;
  let code = '';
  let session = 0;
  let update = () => {};

  const note = (value: string) => {
    code = value;
    message.textContent = value ? known(NOTES, value) : '';
    message.dataset.tone = ['down', 'failed', 'gone', 'denied'].includes(value) ? 'error' : '';
  };
  const count = (value: number) => new Intl.NumberFormat(language()).format(value);
  const moment = (value: number, style: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language(), { timeZone: 'UTC', ...style }).format(value);
  const unit = () =>
    view?.plan?.units === 'lbs' ? say('фунтов', 'lb', 'lb') : say('кг', 'kg', 'kg');
  const judge = () => review(sheet, view!) as Review;

  // Entries go to the service by themselves, one after another (DA-FR-285).
  function edit(change: Partial<Sheet>) {
    if (!view || view.released) return;
    sheet = { ...sheet, ...change };
    dirty = true;
    note('saving');
    update();
    clearTimeout(timer);
    timer = window.setTimeout(save, DELAY);
  }
  async function save(): Promise<void> {
    const epoch = session;
    clearTimeout(timer);
    await sending;
    if (epoch !== session || !dirty || !view) return;
    dirty = false;
    sending = send('save').then(
      () => {
        if (epoch === session) note(dirty ? 'saving' : 'saved');
      },
      (error) => {
        if (epoch === session) return fail(error);
      },
    );
    await sending;
    if (epoch === session) sending = null;
  }
  async function send(action: string) {
    const epoch = session;
    const id = opened;
    const { done, aboard, fuel, remark, updatedAt } = sheet;
    const saved = await api<Paper>('/admin/checklist', {
      ...{ id, action, done, remark, updatedAt },
      ...(aboard === undefined ? {} : { aboard }),
      ...(fuel === undefined ? {} : { fuel }),
    });
    if (epoch !== session || id !== opened) return;
    const facts = ({ tickets, checks, plan }: Paper) => JSON.stringify([tickets, checks, plan]);
    const moved = facts(view!) !== facts(saved);
    view = saved;
    sheet = { ...(dirty ? sheet : saved.sheet), updatedAt: saved.sheet.updatedAt };
    const row = rows.find((item) => item.id === id);
    if (row?.state === 'empty') {
      row.state = 'started';
      drawList();
    }
    if (!moved || action !== 'save') return;
    // The flight has changed under the hand of the person: the document is drawn again.
    const field = (document.activeElement as HTMLElement | null)?.dataset.field;
    draw();
    if (field) paper.querySelector<HTMLElement>(`[data-field=${field}]`)?.focus();
  }
  async function fail(error: unknown) {
    const epoch = session;
    const reason = codeOf(error);
    if (reason === 'late') return;
    if (['changed', 'released'].includes(reason)) {
      await open(opened, false);
      if (epoch === session) return note('changed');
      return;
    }
    if (['notFound', 'closed'].includes(reason)) {
      paper.replaceChildren();
      return note('gone');
    }
    dirty = true;
    note(reason === 'denied' ? 'denied' : 'failed');
  }

  async function sign(action: 'release' | 'withdraw') {
    const epoch = session;
    await save();
    if (epoch !== session || dirty || !view) return;
    paper.inert = true;
    try {
      await send(action);
      if (epoch !== session) return;
      note('');
      draw(action === 'release');
      paper.querySelector<HTMLElement>('[data-sign]')?.focus({ preventScroll: true });
      if (action === 'release')
        paper
          .querySelector('.sheet-stamp')
          ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await loadList();
    } catch (error) {
      if (epoch === session) await fail(error);
    }
    if (epoch === session) paper.inert = false;
  }

  function drawList() {
    list.hidden = !rows.length;
    list.replaceChildren(
      ...rows.map((row) => {
        const state = h('small', { 'data-state': row.state }, known(STATES, row.state));
        const button = h(
          'button',
          { type: 'button', 'aria-pressed': String(row.id === opened) },
          h('strong', {}, `${row.departure} → ${row.arrival}`),
          h(
            'span',
            {},
            `${moment(row.departsAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} UTC`,
          ),
          state,
        );
        button.addEventListener('click', async () => {
          const epoch = session;
          await save();
          if (epoch !== session) return;
          await open(row.id);
          list.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
        });
        return button;
      }),
    );
  }

  // One line that the site has checked itself: printed, not written by hand.
  function siteLine(name: string) {
    const state = view!.checks.find((check) => check.code === name)?.state;
    const ok = state === 'ready';
    const words = ok
      ? say('подтвердил сайт', 'confirmed by the site', 'confermato dal sito')
      : state === 'notReady'
        ? name === 'filed'
          ? say('ещё не подан', 'not filed yet', 'non ancora presentato')
          : name === 'fresh'
            ? say('устарел', 'out of date', 'scaduto')
            : say('не совпадает', 'does not match', 'non corrisponde')
        : say('нет данных', 'no data', 'nessun dato');
    return h(
      'li',
      { class: 'sheet-line', 'data-ok': String(ok) },
      h('i', { class: 'sheet-mark', 'aria-hidden': 'true' }, ok ? '✓' : '!'),
      h('span', {}, known(POINT_NAMES, name)),
      h('em', {}, words),
    );
  }
  function pointLine(name: string) {
    const input = h('input', { type: 'checkbox', 'data-field': name });
    input.checked = sheet.done.includes(name);
    input.addEventListener('change', () =>
      edit({
        done: input.checked ? [...sheet.done, name] : sheet.done.filter((other) => other !== name),
      }),
    );
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    box.setAttribute('viewBox', '0 0 24 24');
    box.setAttribute('class', 'sheet-box');
    box.setAttribute('aria-hidden', 'true');
    const tick = document.createElementNS(box.namespaceURI, 'path');
    tick.setAttribute('d', TICK);
    tick.setAttribute('pathLength', '1');
    box.append(tick);
    return h(
      'li',
      {},
      h('label', { class: 'sheet-line' }, input, box, h('span', {}, known(POINT_NAMES, name))),
    );
  }
  function numberLine(name: NumberName, label: string, after: string, extra: Node[]) {
    const hint = h('p', { class: 'sheet-hint', id: `sheet-${name}` });
    const input = h('input', {
      ...{ inputmode: 'numeric', autocomplete: 'off', maxlength: '7', 'data-field': name },
      ...{ 'aria-describedby': hint.id },
    });
    const value = sheet[name];
    input.value = value === undefined ? '' : count(value);
    input.addEventListener('input', () => {
      const digits = input.value.replace(/\D/g, '');
      if (digits) return edit({ [name]: Math.min(Number(digits), MAX[name]) });
      const { [name]: _, ...rest } = sheet;
      sheet = rest;
      edit({});
    });
    input.addEventListener('blur', () => {
      const entered = sheet[name];
      input.value = entered === undefined ? '' : count(entered);
    });
    const line = h(
      'li',
      { class: 'sheet-number' },
      h('label', {}, h('span', {}, label), input, h('span', {}, after)),
      ...extra,
      hint,
    );
    return { line, input, hint };
  }
  const fill = (text: string, name: NumberName, value: number) => {
    const button = h('button', { type: 'button', class: 'sheet-fill' }, text);
    button.addEventListener('click', () => {
      paper.querySelector<HTMLInputElement>(`[data-field=${name}]`)!.value = count(value);
      edit({ [name]: value });
    });
    return button;
  };

  function draw(fresh = false) {
    const data = view!;
    const { flight, plan, tickets } = data;
    const plane = createPlane(flight.aircraft, data.seats);
    const cell = (label: string, value: string) =>
      h('div', {}, h('dt', {}, label), h('dd', {}, value || '—'));
    const time = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
    const head = h(
      'header',
      { class: 'sheet-head' },
      h(
        'div',
        {},
        h('b', {}, 'DENIS AVIATION'),
        h(
          'h3',
          {},
          say(
            'Карта предполётной проверки',
            'Pre-flight release sheet',
            'Scheda di controllo prevolo',
          ),
        ),
      ),
      h('span', {}, `№ ${flight.id.slice(0, 8).toUpperCase()}`),
      h(
        'dl',
        {},
        cell(say('Маршрут', 'Route', 'Rotta'), `${flight.departure} → ${flight.arrival}`),
        cell(
          say('Дата', 'Date', 'Data'),
          moment(flight.departsAt, { day: 'numeric', month: 'long', year: 'numeric' }),
        ),
        cell(say('Вылет, UTC', 'Departure, UTC', 'Partenza, UTC'), moment(flight.departsAt, time)),
        cell(say('Самолёт', 'Aircraft', 'Aereo'), aircraftName(flight.aircraft)),
        cell(say('Борт', 'Registration', 'Marche'), flight.registration),
        cell(say('Продано билетов', 'Tickets sold', 'Biglietti venduti'), count(tickets)),
      ),
    );

    const aboard = numberLine(
      'aboard',
      say('На борту', 'On board', 'A bordo'),
      say(`из ${count(tickets)}`, `of ${count(tickets)}`, `su ${count(tickets)}`),
      [
        h(
          'div',
          { class: 'sheet-buttons' },
          fill(
            tickets
              ? say(
                  `Все ${count(tickets)} на борту`,
                  `All ${count(tickets)} on board`,
                  `Tutti e ${count(tickets)} a bordo`,
                )
              : say('Пассажиров нет', 'No passengers', 'Nessun passeggero'),
            'aboard',
            tickets,
          ),
          ...(actions.aboard && tickets ? [namesButton(flight.id)] : []),
        ),
      ],
    );
    const ramp = plan?.ramp ?? null;
    const fuel = numberLine(
      'fuel',
      say('Залито', 'Loaded', 'Caricato'),
      unit(),
      ramp
        ? [
            h(
              'p',
              { class: 'sheet-plan' },
              `${say('По плану нужно', 'The plan needs', 'Il piano richiede')} ${count(ramp)} ${unit()}`,
            ),
          ]
        : [],
    );
    const bars = h('li', { class: 'sheet-bars' });
    const custom: Record<string, Node[]> = {
      cabin: [aboard.line],
      fuel: [fuel.line],
      weights: [bars],
    };
    const sections = Object.entries(SECTIONS).map(([name, { site, points }], index) =>
      h(
        'section',
        { 'data-part': name },
        h('h4', {}, h('i', {}, String(index + 1)), known(SECTION_NAMES, name)),
        h(
          'ul',
          {},
          ...(custom[name] ?? []),
          ...site.filter((item) => item !== 'weights').map(siteLine),
          ...points.map(pointLine),
        ),
      ),
    );

    const remark = h('textarea', {
      ...{ rows: '3', maxlength: String(MAX.remark), 'data-field': 'remark' },
      ...{ 'aria-describedby': 'sheet-doubts', 'aria-labelledby': 'sheet-remark' },
    });
    remark.value = sheet.remark;
    remark.addEventListener('input', () => edit({ remark: remark.value }));
    const doubts = h('p', { class: 'sheet-hint', id: 'sheet-doubts' });
    const remarks = h(
      'section',
      { 'data-part': 'remark' },
      h('h4', { id: 'sheet-remark' }, h('i', {}, '6'), say('Замечания', 'Remarks', 'Note')),
      remark,
      doubts,
    );

    const why = h('p', { class: 'sheet-why' });
    const button = h('button', { type: 'button', class: 'sheet-sign', 'data-sign': true });
    button.addEventListener('click', () => {
      if (view!.released) return void sign('withdraw');
      const [first] = judge().missing;
      if (!first) return void sign('release');
      const field = first.startsWith('aboard')
        ? 'aboard'
        : ['fuelLow', 'overweight'].includes(first)
          ? 'fuel'
          : first;
      paper.querySelector<HTMLElement>(`[data-field=${field}]`)?.focus();
    });
    const progress = h('i', {});
    const signature = h(
      'footer',
      { class: 'sheet-foot' },
      h('div', { class: 'sheet-progress', 'aria-hidden': 'true' }, progress),
    );
    if (data.released) {
      const { name, at } = data.signed!;
      const person = name || say('сотрудник', 'member of the staff', 'membro dello staff');
      signature.append(
        h(
          'div',
          { class: 'sheet-signature' },
          h('span', { class: 'sheet-hand' }, person),
          h(
            'small',
            {},
            `${say('Проверку выполнил', 'Checked by', 'Verificato da')}: ${person}, ${moment(at, { day: 'numeric', month: 'long', ...time })} UTC`,
          ),
        ),
        h(
          'div',
          { class: 'sheet-stamp' },
          h('b', {}, say('ДОПУЩЕН', 'RELEASED', 'AUTORIZZATO')),
          h(
            'small',
            {},
            `${flight.departure} → ${flight.arrival} · ${moment(at, { day: '2-digit', month: '2-digit', year: 'numeric' })}`,
          ),
        ),
      );
    }
    signature.append(why, button);

    const alarm = h('p', { class: 'sheet-alarm', role: 'status' });
    alarm.hidden = data.released || !data.signed;
    if (!alarm.hidden) {
      const what = data.withdrawn.map((key) => known(CHANGED, key)).join(', ');
      alarm.textContent = what
        ? say(
            `Допуск снят: после подписи изменилось: ${what}. Проверьте документ и поставьте отметку снова.`,
            `Release withdrawn: changed after signing: ${what}. Check the document and sign it again.`,
            `Autorizzazione ritirata: dopo la firma è cambiato: ${what}. Verifica e firma di nuovo.`,
          )
        : say(
            'Допуск снят. Проверьте документ и поставьте отметку снова.',
            'Release withdrawn. Check the document and sign it again.',
            'Autorizzazione ritirata. Verifica il documento e firma di nuovo.',
          );
    }

    update = () => {
      const { missing, doubts: open, ready } = judge();
      const all = [...paper.querySelectorAll('[data-field]')].length - 1;
      const left = missing.filter((item) => !['remark', 'overweight'].includes(item)).length;
      progress.style.transform = `scaleX(${1 - left / all})`;
      const done = sheet.done;
      plane.show({
        aboard: Math.min(sheet.aboard ?? 0, tickets),
        fuel: (sheet.fuel ?? 0) / (ramp ? ramp * 1.2 : sheet.fuel || 1),
        baggage: done.includes('baggage'),
        doors: done.includes('doors'),
        papers: SECTIONS.documents.points.every((point) => done.includes(point)),
      });
      for (const [name, { points, ...part }] of Object.entries(SECTIONS)) {
        const numbers = 'numbers' in part ? part.numbers : [];
        const bad = missing.some(
          (item) =>
            (points as string[]).includes(item) ||
            numbers.some((number) => item.startsWith(number)) ||
            (name === 'weights' && item === 'overweight'),
        );
        paper.querySelector(`[data-part=${name}]`)?.toggleAttribute('data-complete', !bad);
      }
      const short = tickets - (sheet.aboard ?? 0);
      aboard.hint.dataset.tone = sheet.aboard === undefined ? '' : short ? 'bad' : 'good';
      aboard.hint.textContent =
        sheet.aboard === undefined
          ? ''
          : short > 0
            ? say(
                `Не явились: ${count(short)}. Напишите об этом в замечаниях.`,
                `Not on board: ${count(short)}. Write about it in the remarks.`,
                `Assenti: ${count(short)}. Scrivilo nelle note.`,
              )
            : short < 0
              ? say(
                  `Лишних: ${count(-short)}. Билетов меньше.`,
                  `Too many: ${count(-short)}. There are fewer tickets.`,
                  `In più: ${count(-short)}. I biglietti sono meno.`,
                )
              : say('Совпадает с билетами.', 'Matches the tickets.', 'Corrisponde ai biglietti.');
      const more = ramp && sheet.fuel ? sheet.fuel - ramp : 0;
      fuel.hint.dataset.tone = !sheet.fuel ? '' : more < 0 || !ramp ? 'bad' : 'good';
      fuel.hint.textContent = !sheet.fuel
        ? ''
        : !ramp
          ? say(
              'Плана нет, сверить не с чем. Напишите об этом в замечаниях.',
              'No plan to compare with. Write about it in the remarks.',
              'Nessun piano per il confronto. Scrivilo nelle note.',
            )
          : more < 0
            ? `${say('Не хватает', 'Short by', 'Mancano')} ${count(-more)} ${unit()}.`
            : more
              ? `${say('Достаточно, запас', 'Enough, extra', 'Sufficiente, riserva')} ${count(more)} ${unit()}.`
              : say('Ровно по плану.', 'Exactly as planned.', 'Come da piano.');
      const names: Record<string, Words> = {
        zfw: ['Без топлива', 'Zero fuel', 'Senza carburante'],
        tow: ['Взлётный', 'Take-off', 'Al decollo'],
        ldw: ['Посадочный', 'Landing', 'All’atterraggio'],
      };
      const weights = weightsOf(plan, sheet.fuel);
      const old = [...bars.children];
      if (old.length !== weights.length || !weights.length)
        bars.replaceChildren(
          ...(weights.length
            ? weights.map(({ code: name }) =>
                h(
                  'div',
                  {},
                  h('span', {}, known(names, name)),
                  h('i', {}, h('b', {})),
                  h('em', {}),
                ),
              )
            : [
                h(
                  'p',
                  { class: 'sheet-hint', 'data-tone': 'bad' },
                  say('В плане нет весов.', 'The plan has no weights.', 'Il piano non ha pesi.'),
                ),
              ]),
        );
      weights.forEach(({ value, limit }, index) => {
        const row = bars.children[index]!;
        row.toggleAttribute('data-over', value > limit);
        row.querySelector('b')!.style.transform = `scaleX(${Math.min(value / limit, 1)})`;
        row.querySelector('em')!.textContent =
          `${count(value)} ${say('из', 'of', 'su')} ${count(limit)} ${unit()}`;
      });
      doubts.textContent = open.length
        ? `${say('Объясните здесь', 'Explain here', 'Spiega qui')}: ${open.map((item) => lower(known(POINT_NAMES, item))).join(', ')}.`
        : say(
            'Расхождений нет, можно оставить пустым.',
            'No discrepancies, may stay empty.',
            'Nessuna discrepanza, può restare vuoto.',
          );
      doubts.dataset.tone = open.length ? (missing.includes('remark') ? 'bad' : '') : 'good';
      if (data.released) {
        button.textContent = say('Снять допуск', 'Withdraw the release', 'Ritira l’autorizzazione');
        button.hidden = !mayRelease;
        return;
      }
      button.textContent = say('Поставить «Допущен»', 'Release the flight', 'Autorizza il volo');
      button.dataset.ready = String(ready);
      button.hidden = !mayRelease;
      const [first] = missing;
      why.textContent = ready
        ? mayRelease
          ? say(
              'Всё проверено. Отметку увидят пассажиры.',
              'Everything is checked. Passengers will see the mark.',
              'Tutto verificato. I passeggeri vedranno il segno.',
            )
          : say(
              'Всё проверено. Допуск ставит сотрудник с этим правом.',
              'Everything is checked. A person with the right releases the flight.',
              'Tutto verificato. Autorizza chi ha il permesso.',
            )
        : `${say('Осталось', 'Left', 'Restano')}: ${missing.length}. ${say('Дальше', 'Next', 'Poi')}: ${MISSING[first!] ? known(MISSING, first!) : lower(known(POINT_NAMES, first!))}.`;
    };

    const form = h(
      'fieldset',
      { class: 'sheet-body', disabled: data.released },
      h('legend', { class: 'sr-only' }, say('Проверка', 'Check', 'Controllo')),
      h('figure', { class: 'sheet-plane' }, plane.node),
      h('div', { class: 'sheet-sections' }, ...sections, remarks),
    );
    paper.replaceChildren(
      h(
        'article',
        { class: 'sheet', 'data-released': data.released, 'data-fresh': fresh },
        head,
        alarm,
        form,
        signature,
      ),
    );
    update();
  }
  function namesButton(id: string) {
    const button = h(
      'button',
      { type: 'button', class: 'sheet-fill' },
      say('Кто на борту', 'Who is on board', 'Chi è a bordo'),
    );
    button.addEventListener('click', () => actions.aboard?.(id));
    return button;
  }

  async function open(id: string, loud = true, current = () => true) {
    const epoch = session;
    opened = id;
    dirty = false;
    clearTimeout(timer);
    drawList();
    if (loud) note('loading');
    try {
      const loaded = await api<Paper>('/admin/checklist?flight=' + encodeURIComponent(id));
      if (epoch !== session || !current() || id !== opened || dirty) return false;
      view = loaded;
      sheet = loaded.sheet;
      draw();
      if (loud) note('');
      return true;
    } catch (error) {
      if (epoch === session && current() && id === opened) await fail(error);
      return false;
    }
  }
  async function loadList(current = () => true) {
    const epoch = session;
    const { flights } = await api<{ flights: Row[] }>('/admin/checklist');
    if (epoch !== session || !current()) throw new Error('late');
    rows = flights;
    drawList();
    actions.changed(rows);
    return rows;
  }
  async function load(right: boolean, current = () => true): Promise<boolean> {
    const epoch = session;
    mayRelease = right;
    note('loading');
    try {
      await loadList(current);
      if (epoch !== session || !current()) return false;
      const [next] = rows;
      if (next)
        return await open(rows.some(({ id }) => id === opened) ? opened : next.id, true, current);
      paper.replaceChildren();
      view = null;
      note('none');
      return true;
    } catch {
      if (epoch === session && current()) note('down');
      return false;
    }
  }

  return {
    load,
    // A change of the flight shows without a reload while nobody is writing.
    async refresh(current = () => true, invalidated = false) {
      const epoch = session;
      if (dirty || sending || paper.contains(document.activeElement)) return false;
      if (!view || invalidated) return load(mayRelease, current);
      const before = JSON.stringify(view);
      const id = opened;
      const loaded = await api<Paper>('/admin/checklist?flight=' + id).catch(() => null);
      if (!loaded || epoch !== session || !current() || id !== opened || dirty || sending)
        return false;
      if (JSON.stringify(loaded) === before) return true;
      view = loaded;
      sheet = loaded.sheet;
      draw();
      return Boolean(await loadList(current).catch(() => null));
    },
    wait() {
      session++;
      rows = [];
      view = null;
      opened = '';
      dirty = false;
      sending = null;
      mayRelease = false;
      sheet = { done: [], remark: '', updatedAt: 0 };
      clearTimeout(timer);
      paper.inert = false;
      list.replaceChildren();
      paper.replaceChildren();
      note('loading');
    },
    render() {
      note(code);
      drawList();
      if (view) draw();
    },
  };
}
