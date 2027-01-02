import { language } from './copy.js';
import { confirm } from './confirm.js';

const labels = {
  ru: {
    loading: 'Загрузка…',
    fail: 'Не удалось получить данные. Повторите вручную.',
    none: 'Нет шаблонов.',
    saved: 'Шаблон сохранён.',
    removed: 'Шаблон удалён.',
    apply: 'В новый черновик',
    update: 'Обновить из формы',
    remove: 'Удалить',
    openDraft: 'Откройте форму рейса, чтобы сохранить шаблон; закройте её, чтобы применить шаблон.',
    name: 'Укажите название шаблона.',
    templateInvalid: 'Проверьте название, маршрут, тип и время.',
    templateName: 'Шаблон с таким названием уже есть.',
    templateFull: 'Достигнут лимит 20 шаблонов.',
    templateGone: 'Шаблон уже удалён. Обновите список.',
    previewUnavailable: 'Предпросмотр для неопубликованных рейсов.',
    confirmRemove: 'Удалить шаблон?',
    confirmUpdate: 'Обновить шаблон из текущей формы?',
    back: 'Вернуться',
    unchanged: 'Расписание и билеты не изменятся.',
    previewError: 'Проверьте дату UTC, время, аэропорты, тип и борт. Предпросмотр не опубликован.',
    departed: 'Вылет',
    arrived: 'Прилёт (расчёт)',
    duration: 'Длительность',
    estimate: 'оценка по маршруту',
    briefing: 'план SimBrief',
    cabin: 'Класс',
    seats: 'Мест',
    base: 'Базовый тариф',
    net: 'После скидки',
    eur: 'Виртуальный EUR',
    discount: 'Общая скидка',
    sm: 'SkyMiles (без скидки за статус)',
    basis: 'Основа тарифа EUR: оценка',
    smBasis: 'Основа тарифа SM',
    noSeat: 'Без надбавок за конкретное место; фактический тариф может измениться.',
    overlap: 'Рейс пересекается по времени с другим.',
    away: (airport) => 'Борт находится в ' + airport + '.',
    noAirframe: 'Борт из парка не выбран.',
    past: 'Запланированное время уже прошло.',
    unknown: 'Неизвестно',
    economy: 'Эконом',
    comfort: 'Комфорт',
    business: 'Бизнес',
    first: 'Первый',
    min: 'мин',
  },
  en: {
    loading: 'Loading…',
    fail: 'Could not load data. Retry manually.',
    none: 'No templates.',
    saved: 'Template saved.',
    removed: 'Template deleted.',
    apply: 'New draft',
    update: 'Update from form',
    remove: 'Delete',
    openDraft: 'Open the flight form to save a template; close it to apply a template.',
    name: 'Enter a template name.',
    templateInvalid: 'Check the name, route, aircraft and time.',
    templateName: 'A template with this name exists.',
    templateFull: 'The 20-template limit is reached.',
    templateGone: 'The template was deleted. Refresh the list.',
    previewUnavailable: 'Preview is for unpublished flights.',
    confirmRemove: 'Delete template?',
    confirmUpdate: 'Update template from the current form?',
    back: 'Go back',
    unchanged: 'The schedule and tickets will not change.',
    previewError: 'Check the UTC date, time, airports, type and aircraft. Nothing was published.',
    departed: 'Departure',
    arrived: 'Arrival (estimated)',
    duration: 'Duration',
    estimate: 'route estimate',
    briefing: 'SimBrief plan',
    cabin: 'Class',
    seats: 'Seats',
    base: 'Base fare',
    net: 'After discount',
    eur: 'Virtual EUR',
    discount: 'Global discount',
    sm: 'SkyMiles (no status discount)',
    basis: 'EUR fare basis: estimate',
    smBasis: 'SM fare basis',
    noSeat: 'No specific seat premiums; the actual fare may change.',
    overlap: 'This flight overlaps another.',
    away: (airport) => 'The aircraft is at ' + airport + '.',
    noAirframe: 'No fleet aircraft chosen.',
    past: 'The planned time has passed.',
    unknown: 'Unknown',
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'First',
    min: 'min',
  },
  it: {
    loading: 'Caricamento…',
    fail: 'Dati non disponibili. Riprovare manualmente.',
    none: 'Nessun modello.',
    saved: 'Modello salvato.',
    removed: 'Modello eliminato.',
    apply: 'Nuova bozza',
    update: 'Aggiorna dal modulo',
    remove: 'Elimina',
    openDraft: 'Apri il modulo per salvare un modello; chiudilo per applicarne uno.',
    name: 'Inserisci un nome per il modello.',
    templateInvalid: 'Controlla nome, rotta, tipo e ora.',
    templateName: 'Esiste già un modello con questo nome.',
    templateFull: 'Limite di 20 modelli raggiunto.',
    templateGone: 'Modello eliminato. Aggiorna la lista.',
    previewUnavailable: 'Anteprima per voli non pubblicati.',
    confirmRemove: 'Eliminare il modello?',
    confirmUpdate: 'Aggiornare il modello dal modulo attuale?',
    back: 'Indietro',
    unchanged: 'Orari e biglietti non cambieranno.',
    previewError: 'Controlla data UTC, ora, aeroporti, tipo e aereo. Nessuna pubblicazione.',
    departed: 'Partenza',
    arrived: 'Arrivo (stimato)',
    duration: 'Durata',
    estimate: 'stima della rotta',
    briefing: 'piano SimBrief',
    cabin: 'Classe',
    seats: 'Posti',
    base: 'Tariffa base',
    net: 'Dopo lo sconto',
    eur: 'EUR virtuali',
    discount: 'Sconto globale',
    sm: 'SkyMiles (senza sconto di stato)',
    basis: 'Base tariffa EUR: stima',
    smBasis: 'Base tariffa SM',
    noSeat: 'Senza supplementi del posto specifico; la tariffa effettiva può cambiare.',
    overlap: 'Il volo si sovrappone a un altro.',
    away: (airport) => 'L’aereo si trova a ' + airport + '.',
    noAirframe: 'Nessun aereo della flotta scelto.',
    past: 'L’orario previsto è già passato.',
    unknown: 'Sconosciuto',
    economy: 'Economy',
    comfort: 'Comfort',
    business: 'Business',
    first: 'Prima',
    min: 'min',
  },
};
const words = () => labels[language()] ?? labels.ru;
const element = (tag, value, css) => {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (css) node.className = css;
  return node;
};
const button = (label, action, disabled = false) => {
  const node = element('button', label, 'button');
  node.type = 'button';
  node.disabled = disabled;
  node.addEventListener('click', action);
  return node;
};
const templateFields = ({ departure, arrival, aircraft, callsign, note, time }) => ({
  departure,
  arrival,
  aircraft,
  callsign,
  note,
  time,
});
const identity = (input) => JSON.stringify(input);

// Owner tools are separate from routine schedule polling and mutating save/publication.
// Each explicit action has a generation guard; account/form changes discard stale results.
export function createPlanner(
  card,
  { form, canUse, canPreview, input, apply, templatesApi, previewApi },
) {
  const find = (name) => card.querySelector('[data-planner-' + name + ']');
  const [toggle, panel, list, status, name, save, refresh, preview, output] = [
    'toggle',
    'panel',
    'list',
    'status',
    'name',
    'save',
    'refresh',
    'preview',
    'output',
  ].map(find);
  if (!toggle) return { render() {}, reset() {}, invalidate() {} };
  panel.id = 'flight-template-panel';
  toggle.setAttribute('aria-controls', panel.id);
  let records = [],
    templateState = '',
    templateBusy = false,
    templateGeneration = 0;
  let previewValue = null,
    previewState = '',
    previewKey = '',
    previewGeneration = 0;
  let previewBusy = false;

  function renderTemplates() {
    const text = words();
    toggle.hidden = !canUse();
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    save.disabled = templateBusy || form.hidden;
    refresh.disabled = templateBusy;
    name.disabled = templateBusy || form.hidden;
    status.textContent = text[templateState] ?? '';
    if (panel.hidden) return;
    list.replaceChildren(
      ...records.map((item) => {
        const row = element('li', undefined, 'planner-template');
        const detail = element('div');
        detail.append(
          element('strong', item.name),
          element(
            'p',
            `${item.departure} → ${item.arrival} · ${item.aircraft}${item.time ? ' · ' + item.time + ' UTC' : ''}`,
          ),
        );
        if (item.callsign || item.note)
          detail.append(element('p', [item.callsign, item.note].filter(Boolean).join(' · ')));
        const actions = element('div', undefined, 'admin-buttons');
        actions.append(
          button(
            text.apply,
            () => {
              if (!canUse() || !form.hidden || templateBusy) return;
              closePanel();
              apply(item);
            },
            templateBusy || !form.hidden,
          ),
          button(text.update, () => update(item), templateBusy || form.hidden),
          button(text.remove, () => remove(item), templateBusy),
        );
        row.append(detail, actions);
        return row;
      }),
    );
    if (!records.length && !templateBusy && !templateState) status.textContent = text.none;
  }
  async function load(payload, success = '') {
    if (!canUse() || panel.hidden || templateBusy) return;
    const generation = ++templateGeneration;
    templateBusy = true;
    templateState = 'loading';
    renderTemplates();
    try {
      const result = await templatesApi(payload);
      if (generation !== templateGeneration || !canUse() || panel.hidden) return;
      records = result.templates;
      templateState = success;
      if (success === 'saved') name.value = '';
    } catch (error) {
      if (generation !== templateGeneration || !canUse() || panel.hidden) return;
      templateState = Object.hasOwn(words(), error.message)
        ? error.message
        : ['airport', 'sameAirport', 'aircraft', 'callsign', 'invalid'].includes(error.message)
          ? 'templateInvalid'
          : 'fail';
    } finally {
      if (generation === templateGeneration && canUse()) {
        templateBusy = false;
        renderTemplates();
      }
    }
  }
  function closePanel() {
    templateGeneration++;
    panel.hidden = true;
    templateBusy = false;
    records = [];
    templateState = '';
    name.value = '';
    renderTemplates();
  }
  async function decide(item, action) {
    if (!canUse() || panel.hidden || templateBusy || (action === 'save' && form.hidden)) return;
    const generation = templateGeneration;
    const snapshot = action === 'save' ? templateFields(input()) : null;
    const entered = name.value.trim();
    const text = words();
    const accepted = await confirm({
      title: action === 'save' ? text.confirmUpdate : text.confirmRemove,
      lead: item.name,
      end: text.unchanged,
      sure: action === 'save' ? text.update : text.remove,
      back: text.back,
    });
    if (!accepted || generation !== templateGeneration || !canUse() || panel.hidden || templateBusy)
      return;
    if (
      snapshot &&
      (form.hidden ||
        identity(snapshot) !== identity(templateFields(input())) ||
        entered !== name.value.trim())
    )
      return;
    await load(
      action === 'save'
        ? { action, id: item.id, name: entered || item.name, ...snapshot }
        : { action, id: item.id },
      action === 'save' ? 'saved' : 'removed',
    );
  }
  const update = (item) => decide(item, 'save');
  const remove = (item) => decide(item, 'remove');
  toggle.addEventListener('click', () => {
    if (!canUse()) return;
    if (!panel.hidden) {
      closePanel();
      return;
    }
    panel.hidden = false;
    load();
  });
  refresh.addEventListener('click', () => load());
  save.addEventListener('click', () => {
    if (!canUse() || form.hidden || templateBusy) return;
    const entered = name.value.trim();
    if (!entered) {
      templateState = 'name';
      renderTemplates();
      name.focus();
      return;
    }
    load({ action: 'save', name: entered, ...templateFields(input()) }, 'saved');
  });

  function invalidate() {
    previewGeneration++;
    previewValue = null;
    previewState = '';
    previewKey = '';
    previewBusy = false;
    output.hidden = true;
    output.replaceChildren();
    renderPreview();
  }
  function renderPreview() {
    const text = words();
    preview.hidden = !canUse() || form.hidden || !canPreview();
    preview.disabled = previewBusy;
    if (previewKey && previewKey !== identity(input())) {
      invalidate();
      return;
    }
    if (preview.hidden) {
      output.hidden = true;
      return;
    }
    const value = previewValue;
    if (!value) {
      output.hidden = !previewState;
      output.textContent = previewState ? (text[previewState] ?? text.previewError) : '';
      return;
    }
    const localDate = (time, zone) =>
      new Intl.DateTimeFormat(language(), {
        dateStyle: 'long',
        timeStyle: 'short',
        hourCycle: 'h23',
        timeZone: zone,
      }).format(time);
    const when = (time) =>
      localDate(time, 'Europe/Rome') + ' (Europe/Rome) · ' + localDate(time, 'UTC') + ' UTC';
    const eur = (cents) =>
      cents == null
        ? text.unknown
        : new Intl.NumberFormat(language(), { style: 'currency', currency: 'EUR' }).format(
            cents / 100,
          );
    const sm = (amount) =>
      amount == null
        ? text.unknown
        : new Intl.NumberFormat(language(), { maximumFractionDigits: 2 }).format(amount) + ' SM';
    const facts = element('dl', undefined, 'planner-preview-facts');
    for (const [label, word] of [
      [text.departed, when(value.departsAt)],
      [text.arrived, when(value.arrivesAt)],
      [text.duration, `${value.minutes} ${text.min} · ${text[value.durationSource]}`],
      [text.basis, `${value.legacyMinutes} ${text.min}`],
      [text.eur, `${text.discount}: ${value.discountPercent}%`],
      ...(Object.hasOwn(value, 'skyclubDiscountPercent')
        ? [
            [text.sm, `${text.discount}: ${value.skyclubDiscountPercent}%`],
            [text.smBasis, `${value.skyclubMinutes} ${text.min}`],
          ]
        : []),
    ]) {
      const row = element('div');
      row.append(element('dt', label), element('dd', word));
      facts.append(row);
    }
    const table = element('table', undefined, 'planner-preview-table');
    const header = element('tr');
    for (const word of [
      text.cabin,
      text.seats,
      text.base + ' EUR',
      text.net + ' EUR',
      ...(Object.hasOwn(value, 'skyclubDiscountPercent')
        ? [text.base + ' SM', text.net + ' SM']
        : []),
    ]) {
      const th = element('th', word);
      th.scope = 'col';
      header.append(th);
    }
    const thead = element('thead');
    thead.append(header);
    table.append(thead);
    const tbody = element('tbody');
    for (const row of value.classes) {
      const tr = element('tr');
      const th = element('th', text[row.cabin] ?? row.cabin);
      th.scope = 'row';
      tr.append(th);
      for (const word of [
        row.seats,
        eur(row.fareCents),
        eur(row.totalCents),
        ...(Object.hasOwn(row, 'sm') ? [sm(row.baseSm), sm(row.sm)] : []),
      ])
        tr.append(element('td', word));
      tbody.append(tr);
    }
    table.append(tbody);
    const scroll = element('div', undefined, 'planner-preview-scroll');
    scroll.tabIndex = 0;
    scroll.append(table);
    const warning = [
      value.overlap && text.overlap,
      value.away && text.away(value.away),
      !value.hasAirframe && text.noAirframe,
      value.past && text.past,
    ].filter(Boolean);
    output.replaceChildren(
      facts,
      scroll,
      element('p', text.noSeat),
      ...warning.map((word) => element('p', word, 'planner-warning')),
    );
    output.hidden = false;
  }
  preview.addEventListener('click', async () => {
    if (!canUse() || !canPreview() || form.hidden || previewBusy) return;
    const value = input();
    const key = identity(value);
    const generation = ++previewGeneration;
    previewBusy = true;
    previewState = 'loading';
    previewValue = null;
    previewKey = key;
    renderPreview();
    try {
      const result = await previewApi(value);
      if (
        generation !== previewGeneration ||
        !canUse() ||
        !canPreview() ||
        form.hidden ||
        key !== identity(input())
      )
        return;
      previewValue = result;
    } catch (error) {
      if (generation !== previewGeneration || !canUse() || form.hidden || key !== identity(input()))
        return;
      previewState = Object.hasOwn(words(), error.message) ? error.message : 'previewError';
    } finally {
      if (generation === previewGeneration && canUse()) {
        previewBusy = false;
        renderPreview();
      }
    }
  });
  form.addEventListener('input', invalidate);
  form.addEventListener('change', invalidate);
  return {
    render() {
      renderTemplates();
      renderPreview();
    },
    reset() {
      closePanel();
      invalidate();
    },
    invalidate,
  };
}
