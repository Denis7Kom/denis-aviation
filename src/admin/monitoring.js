import { createCabinRollout } from './cabin-rollout.js';
import { createRetentionPreview } from './request-retention.js';
import { NOTIFIER } from '../account/notifier.js';
import { LIVE_MAX_AGE, recent } from '../live-flight/state.js';
import {
  googleErrorReasons,
  googleMessageReasons,
  googleStatuses,
  httpCode,
  metricKinds,
  metricValueTypes,
} from '../data/monitoring-diagnostics.js';

const FEED = 'https://data.vatsim.net/v3/vatsim-data.json';
const LIMITS = { reads: 50000, writes: 20000, deletes: 20000 };
const copy = {
  ru: {
    retentionLabel: 'Хранение заявок',
    retention: {
      idle: 'Нет активной партии',
      acknowledged: 'Очереди очищены',
      'lock-contended': 'Проверка занята',
      'lock-stuck': 'Заблокировано: требуется проверка оператора',
      'marker-unavailable': 'Недоступна версия',
      'control-unavailable': 'Недоступна партия',
      'queue-unavailable': 'Недоступна очередь',
      'queue-pending': 'Очистка очереди продолжается',
      'ack-pending': 'Подтверждение ожидается',
      'lane-failed': 'Ошибка канала',
      'lock-unavailable': 'Недоступна блокировка',
    },
    statSince: 'Наблюдается с',
    scanSuccess: 'Проверка выполнена',
    scanPartial: 'Частичная проверка',
    scanFailed: 'Ошибка проверки',
    scanSkipped: 'Нет активных получателей',
    unknown: 'Недоступно',
    brevoReference: 'Справочный бесплатный лимит: 300 писем/день',
    network: 'Сеть',
    disabled: 'Источник не подключён',
    stale: 'Устаревшие данные',
    observed: 'Измерено',
    partial: 'Частичные данные',
    loading: 'Проверяем…',
    ready: 'Доступен',
    capacity: 'Ограничение ёмкости',
    failed: 'Не отвечает',
    denied: 'Нет доступа',
    configured: 'Настроен',
    unconfigured: 'Не настроен',
    pending: 'В очереди',
    last: 'Последняя проверка',
    reset: 'Следующий сброс',
    forecast: 'Прогноз до сброса',
    noForecast: 'Недостаточно данных',
    reference: 'Справочный бесплатный лимит',
    meter: 'Операции / лимит',
    noChart: 'Нет данных для графика',
    chart: 'Операции за 5 минут',
    noAudit: 'Нет сохранённых записей',
    detail: 'Проверить очередь и журнал',
    queue: 'Рейсов в очереди',
    attempts: 'Попыток',
    retry: 'Следующая попытка',
    noRetry: 'Не назначена',
    noDetails: 'Нажмите для проверки',
    detailUnavailable: 'Данные диагностики недоступны',
    version: 'Версия',
    dataAt: 'Данные от',
    independent: 'Состояние на момент запроса',
    notes: 'Настройка транспорта не означает доставку',
    reads: 'Чтения',
    writes: 'Записи',
    deletes: 'Удаления',
  },
  en: {
    retentionLabel: 'Request retention',
    retention: {
      idle: 'No active batch',
      acknowledged: 'Queues drained',
      'lock-contended': 'Check in progress',
      'lock-stuck': 'Blocked: operator verification required',
      'marker-unavailable': 'Marker unavailable',
      'control-unavailable': 'Batch unavailable',
      'queue-unavailable': 'Queue unavailable',
      'queue-pending': 'Queue drain pending',
      'ack-pending': 'Acknowledgement pending',
      'lane-failed': 'Channel failed',
      'lock-unavailable': 'Barrier unavailable',
    },
    statSince: 'Observed since',
    scanSuccess: 'Check completed',
    scanPartial: 'Partial check',
    scanFailed: 'Check failed',
    scanSkipped: 'No active recipients',
    unknown: 'Unavailable',
    brevoReference: 'Reference free allowance: 300 emails/day',
    network: 'Network',
    disabled: 'Source not enabled',
    stale: 'Stale data',
    observed: 'Observed',
    partial: 'Partial data',
    loading: 'Checking…',
    ready: 'Available',
    capacity: 'Capacity restriction',
    failed: 'Not responding',
    denied: 'Access denied',
    configured: 'Configured',
    unconfigured: 'Not configured',
    pending: 'Queued',
    last: 'Last check',
    reset: 'Next reset',
    forecast: 'Forecast at reset',
    noForecast: 'Not enough data',
    reference: 'Reference free allowance',
    meter: 'Operations / allowance',
    noChart: 'No chart data',
    chart: 'Operations per 5 minutes',
    noAudit: 'No saved records',
    detail: 'Check queue and audit',
    queue: 'Flights queued',
    attempts: 'Attempts',
    retry: 'Next retry',
    noRetry: 'Not scheduled',
    noDetails: 'Select to check',
    detailUnavailable: 'Diagnostic data unavailable',
    version: 'Version',
    dataAt: 'Data from',
    independent: 'Status at request time',
    notes: 'Transport configuration is not delivery',
    reads: 'Reads',
    writes: 'Writes',
    deletes: 'Deletes',
  },
  it: {
    retentionLabel: 'Conservazione richieste',
    retention: {
      idle: 'Nessun lotto attivo',
      acknowledged: 'Code svuotate',
      'lock-contended': 'Verifica in corso',
      'lock-stuck': 'Bloccato: verifica operatore richiesta',
      'marker-unavailable': 'Versione non disponibile',
      'control-unavailable': 'Lotto non disponibile',
      'queue-unavailable': 'Coda non disponibile',
      'queue-pending': 'Svuotamento coda in corso',
      'ack-pending': 'Conferma in attesa',
      'lane-failed': 'Errore canale',
      'lock-unavailable': 'Blocco non disponibile',
    },
    statSince: 'Osservato dal',
    scanSuccess: 'Verifica completata',
    scanPartial: 'Verifica parziale',
    scanFailed: 'Verifica fallita',
    scanSkipped: 'Nessun destinatario attivo',
    unknown: 'Non disponibile',
    brevoReference: 'Limite gratuito di riferimento: 300 email/giorno',
    network: 'Rete',
    disabled: 'Fonte non attiva',
    stale: 'Dati obsoleti',
    observed: 'Osservato',
    partial: 'Dati parziali',
    loading: 'Verifica…',
    ready: 'Disponibile',
    capacity: 'Limite di capacità',
    failed: 'Non risponde',
    denied: 'Accesso negato',
    configured: 'Configurato',
    unconfigured: 'Non configurato',
    pending: 'In coda',
    last: 'Ultima verifica',
    reset: 'Prossimo reset',
    forecast: 'Previsione al reset',
    noForecast: 'Dati insufficienti',
    reference: 'Limite gratuito di riferimento',
    meter: 'Operazioni / limite',
    noChart: 'Nessun dato per il grafico',
    chart: 'Operazioni ogni 5 minuti',
    noAudit: 'Nessun record salvato',
    detail: 'Verifica coda e registro',
    queue: 'Voli in coda',
    attempts: 'Tentativi',
    retry: 'Prossimo tentativo',
    noRetry: 'Non pianificato',
    noDetails: 'Seleziona per verificare',
    detailUnavailable: 'Diagnostica non disponibile',
    version: 'Versione',
    dataAt: 'Dati del',
    independent: 'Stato al momento della richiesta',
    notes: 'La configurazione del canale non è la consegna',
    reads: 'Letture',
    writes: 'Scritture',
    deletes: 'Eliminazioni',
  },
};
const SVG = 'http://www.w3.org/2000/svg';
const safeInt = (value) => Number.isSafeInteger(value) && value >= 0;
const validVersion = (value) =>
  typeof value === 'string' && /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(value);
const diagnosticCopy = {
  ru: {
    invalid_project: 'Не настроен проект',
    window_wait: 'Ожидаем первые данные',
    token_error: 'Ошибка авторизации',
    transport_error: 'Ошибка сети',
    http_error: 'Ошибка API',
    invalid_json: 'Неверный ответ API',
    invalid_shape: 'Неверный формат API',
    pagination: 'Ответ неполный',
    execution_errors: 'Ошибка запроса',
    no_data: 'Нет измерений',
    multiple_series: 'Несколько рядов',
    invalid_points: 'Неверные точки',
    partial_buckets: 'Пропуски измерений',
    series: 'Рядов',
    points: 'Точек',
    IAM_PERMISSION_DENIED: 'Нет разрешения IAM',
    ACCESS_TOKEN_SCOPE_INSUFFICIENT: 'Недостаточный OAuth scope',
    SERVICE_DISABLED: 'API выключен',
    BILLING_DISABLED: 'Биллинг отключён',
    BILLING_CHECK_FAILED: 'Проверка биллинга не прошла',
    BILLING_ACCOUNT_DISABLED: 'Биллинг отключён',
    PERMISSION_DENIED: 'Доступ отклонён',
  },
  en: {
    invalid_project: 'Project not configured',
    window_wait: 'Waiting for first data',
    token_error: 'Authorization failed',
    transport_error: 'Network error',
    http_error: 'API error',
    invalid_json: 'Invalid API response',
    invalid_shape: 'Invalid API format',
    pagination: 'Incomplete response',
    execution_errors: 'Query execution error',
    no_data: 'No measurements',
    multiple_series: 'Multiple series',
    invalid_points: 'Invalid points',
    partial_buckets: 'Missing measurements',
    series: 'Series',
    points: 'Points',
    IAM_PERMISSION_DENIED: 'IAM permission denied',
    ACCESS_TOKEN_SCOPE_INSUFFICIENT: 'Insufficient OAuth scope',
    SERVICE_DISABLED: 'API disabled',
    BILLING_DISABLED: 'Billing disabled',
    BILLING_CHECK_FAILED: 'Billing check failed',
    BILLING_ACCOUNT_DISABLED: 'Billing disabled',
    PERMISSION_DENIED: 'Access denied',
  },
  it: {
    invalid_project: 'Progetto non configurato',
    window_wait: 'In attesa dei primi dati',
    token_error: 'Autorizzazione fallita',
    transport_error: 'Errore di rete',
    http_error: 'Errore API',
    invalid_json: 'Risposta API non valida',
    invalid_shape: 'Formato API non valido',
    pagination: 'Risposta incompleta',
    execution_errors: 'Errore di interrogazione',
    no_data: 'Nessuna misura',
    multiple_series: 'Più serie',
    invalid_points: 'Punti non validi',
    partial_buckets: 'Misurazioni mancanti',
    series: 'Serie',
    points: 'Punti',
    IAM_PERMISSION_DENIED: 'Permesso IAM negato',
    ACCESS_TOKEN_SCOPE_INSUFFICIENT: 'Scope OAuth insufficiente',
    SERVICE_DISABLED: 'API disattivata',
    BILLING_DISABLED: 'Fatturazione disattivata',
    BILLING_CHECK_FAILED: 'Verifica fatturazione fallita',
    BILLING_ACCOUNT_DISABLED: 'Fatturazione disattivata',
    PERMISSION_DENIED: 'Accesso negato',
  },
};
// Render only our fixed vocabulary, not arbitrary fields from an API response.
export function quotaDiagnosticText(value, language = 'ru') {
  const text = Object.hasOwn(diagnosticCopy, language)
    ? diagnosticCopy[language]
    : diagnosticCopy.ru;
  if (
    !value ||
    typeof value.reason !== 'string' ||
    !Object.hasOwn(text, value.reason) ||
    [
      'series',
      'points',
      'IAM_PERMISSION_DENIED',
      'ACCESS_TOKEN_SCOPE_INSUFFICIENT',
      'SERVICE_DISABLED',
      'BILLING_DISABLED',
      'BILLING_CHECK_FAILED',
      'BILLING_ACCOUNT_DISABLED',
      'PERMISSION_DENIED',
    ].includes(value.reason)
  )
    return { line: '', detail: '' };
  const providerReason = googleErrorReasons.includes(value.providerReason)
    ? value.providerReason
    : null;
  const providerStatus = googleStatuses.includes(value.providerStatus)
    ? value.providerStatus
    : null;
  const status = httpCode(value.status);
  const messageReason =
    status === 403 &&
    providerStatus === 'PERMISSION_DENIED' &&
    !providerReason &&
    googleMessageReasons.includes(value.messageReason)
      ? value.messageReason
      : null;
  const fixedReason = providerReason ?? messageReason;
  const label = fixedReason
    ? Object.hasOwn(text, fixedReason)
      ? text[fixedReason]
      : fixedReason.replaceAll('_', ' ')
    : providerStatus === 'PERMISSION_DENIED'
      ? text.PERMISSION_DENIED
      : text[value.reason];
  const line = [label, status ? 'HTTP ' + status : null].filter(Boolean).join(' · ');
  const shape = value.shape;
  const count = (number) =>
    safeInt(number) && number <= 301 ? (number === 301 ? '300+' : String(number)) : null;
  const counts = [
    ['series', shape?.seriesCount],
    ['points', shape?.pointCount],
  ].flatMap(([key, n]) => (count(n) === null ? [] : [text[key] + ': ' + count(n)]));
  const fixed = (values, allow) =>
    Array.isArray(values)
      ? values.slice(0, 8).filter((v) => allow.includes(v) || v === 'UNKNOWN')
      : [];
  const kinds = fixed(shape?.metricKinds, metricKinds),
    types = fixed(shape?.valueTypes, metricValueTypes);
  const sampled = count(shape?.sampledPoints),
    five = count(shape?.intervals?.fiveMinute);
  const detail = [
    line,
    providerReason,
    messageReason,
    providerStatus,
    ...counts,
    ...kinds,
    ...types,
    sampled !== null && five !== null ? `${five}/${sampled} × 5 min` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return { line: [line, ...counts].join(' · '), detail };
}
export const serviceState = (status, data) =>
  status === 404
    ? 'unknown'
    : status === 401 || status === 403
      ? 'denied'
      : status === 503 &&
          data?.diagnostic?.provider === 'firestore' &&
          (data.diagnostic.code === 'RESOURCE_EXHAUSTED' || data.diagnostic.status === 429)
        ? 'capacity'
        : status >= 200 && status < 300
          ? 'ready'
          : 'failed';
export function feedStatus(data, now) {
  const snapshot = Date.parse(data?.general?.update_timestamp);
  if (!Array.isArray(data?.pilots) || !Number.isFinite(snapshot) || snapshot > now + 15000)
    return { state: 'unknown' };
  return { state: recent(snapshot, now, LIVE_MAX_AGE) ? 'ready' : 'stale', time: snapshot };
}
const make = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const svg = (tag, attrs) => {
  const element = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, String(value));
  return element;
};
const validMetric = (item) =>
  item && ['observed', 'partial'].includes(item.state) && safeInt(item.total);
export function createMonitoring(root, { request, language, fetcher = fetch, now = Date.now }) {
  if (!root) return { show() {}, hide() {}, reset() {}, render() {} };
  const rollout = createCabinRollout(root.querySelector('[data-cabin-rollout]'), {
    request,
    language,
  });
  const retention = createRetentionPreview(root.querySelector('[data-request-retention]'), {
    request,
    language,
  });
  const find = (key) => root.querySelector('[data-monitor-' + key + ']');
  const refresh = find('refresh'),
    detail = find('details');
  const cardOf = (name) => root.querySelector('[data-monitor-card="' + name + '"]');
  const widgets = ['version', 'health', 'feed', 'notifier'];
  let active = false,
    started = false,
    epoch = 0,
    controller,
    detailController,
    staleTimer,
    last = null,
    snapshot = {},
    details = null,
    waiting = false,
    detailsWaiting = false;
  const words = () => copy[language()] ?? copy.ru;
  const fmt = (n) => new Intl.NumberFormat(language()).format(n);
  const date = (n) =>
    Number.isFinite(n)
      ? new Intl.DateTimeFormat(language(), { dateStyle: 'short', timeStyle: 'short' }).format(n)
      : '—';
  function card(name, state, info = '') {
    const node = cardOf(name);
    if (!node) return;
    node.dataset.state = state;
    node.querySelector('[data-monitor-state]').textContent = words()[state] ?? words().unknown;
    node.querySelector('[data-monitor-info]').textContent = info;
  }
  function chart(quota) {
    const canvas = find('chart-svg');
    canvas.replaceChildren();
    const series = Object.entries(LIMITS).flatMap(([name]) => {
      const row = quota?.metrics?.[name];
      const points = (validMetric(row) && Array.isArray(row.points) ? row.points : [])
        .filter(
          (p) =>
            safeInt(p.value) &&
            Number.isFinite(p.at) &&
            p.at >= quota.dayStart &&
            p.at <= quota.nextReset,
        )
        .slice(0, 300);
      return points.length ? [{ name, points }] : [];
    });
    const usable =
      series.length &&
      Number.isFinite(quota.dayStart) &&
      Number.isFinite(quota.nextReset) &&
      quota.nextReset > quota.dayStart;
    find('chart-empty').hidden = Boolean(usable);
    canvas.toggleAttribute('hidden', !usable);
    find('chart-scale').hidden = !usable;
    if (!usable) return;
    const maximum = Math.max(1, ...series.flatMap(({ points }) => points.map((p) => p.value)));
    for (const y of [20, 75, 130, 185])
      canvas.append(svg('line', { x1: 40, y1: y, x2: 620, y2: y, class: 'monitor-grid' }));
    find('chart-scale').textContent =
      `${words().chart} · ${fmt(maximum)} / 0 · ${date(quota.dayStart)} → ${date(quota.nextReset)}`;
    const x = (n) => 40 + ((n - quota.dayStart) / (quota.nextReset - quota.dayStart)) * 580;
    const y = (n) => 185 - (n / maximum) * 165;
    for (const { name, points } of series) {
      let segment = [],
        previous;
      const draw = () => {
        if (segment.length > 1)
          canvas.append(
            svg('polyline', { points: segment.join(' '), class: 'monitor-series monitor-' + name }),
          );
        else if (segment.length) {
          const [cx, cy] = segment[0].split(',');
          canvas.append(svg('circle', { cx, cy, r: 3, class: 'monitor-point monitor-' + name }));
        }
      };
      for (const p of points.toSorted((a, b) => a.at - b.at)) {
        if (previous !== undefined && p.at - previous !== 300000) {
          draw();
          segment = [];
        }
        segment.push(`${x(p.at)},${y(p.value)}`);
        previous = p.at;
      }
      draw();
    }
  }
  function render() {
    rollout.render();
    retention.render();
    const text = words();
    const stale = last !== null && now() - last >= 5 * 60000;
    clearTimeout(staleTimer);
    // One local expiry redraw; it never sends a network request.
    if (active && last !== null && !stale)
      staleTimer = setTimeout(render, Math.max(1, last + 300000 - now() + 10));
    const status = (state) => (stale && state === 'ready' ? 'stale' : state);
    find('checked').textContent =
      last === null ? (waiting ? text.loading : text.noDetails) : `${text.last}: ${date(last)}`;
    refresh.disabled = waiting;
    detail.textContent = detailsWaiting ? text.loading : text.detail;
    detail.disabled = waiting || detailsWaiting || stale || snapshot.health?.state !== 'ready';
    for (const name of widgets) {
      const item = snapshot[name];
      if (!item) {
        card(name, waiting ? 'loading' : 'unknown');
        continue;
      }
      const state = status(item.state);
      const info =
        name === 'version'
          ? validVersion(item.data?.version)
            ? text.version + ' ' + item.data.version
            : ''
          : name === 'health'
            ? item.state === 'capacity'
              ? 'Firestore · RESOURCE_EXHAUSTED / 429'
              : item.http
                ? 'HTTP ' + item.http
                : ''
            : name === 'feed'
              ? item.time
                ? text.dataAt + ' ' + date(item.time)
                : ''
              : validVersion(item.data?.version)
                ? text.version + ' ' + item.data.version
                : '';
      card(name, state, info);
    }
    const quota = snapshot.quota?.data;
    find('reset').textContent =
      quota && Number.isFinite(quota.nextReset)
        ? `${text.reset}: ${date(quota.nextReset)} (00:00 Pacific)`
        : `${text.reset}: 00:00 Pacific`;
    for (const [name, limit] of Object.entries(LIMITS)) {
      const meter = cardOf(name),
        item = quota?.metrics?.[name];
      const valid = validMetric(item);
      const used = valid ? item.total : null;
      const percentage = valid ? Math.min(100, (used / limit) * 100) : 0;
      meter.dataset.state = valid
        ? stale
          ? 'stale'
          : item.state
        : item?.state === 'disabled'
          ? 'disabled'
          : waiting
            ? 'loading'
            : 'unknown';
      meter.dataset.tone = !valid
        ? 'unknown'
        : used >= limit
          ? 'critical'
          : used >= limit * 0.8
            ? 'warning'
            : 'good';
      meter
        .querySelector('[data-monitor-meter]')
        .setAttribute('stroke-dasharray', percentage + ' 100');
      meter
        .querySelector('[data-monitor-meter]')
        .setAttribute('visibility', valid ? 'visible' : 'hidden');
      // The reference track remains visible when unknown; never draw a fabricated zero needle.
      meter.querySelector('[data-monitor-number]').textContent = valid ? fmt(used) : '—';
      meter.querySelector('[data-monitor-limit]').textContent = fmt(limit);
      meter.querySelector('[data-monitor-meter-label]').textContent =
        (text[meter.dataset.state] ?? text.unknown) +
        (valid ? ` · ${fmt(Math.round((used / limit) * 100))}%` : '');
      meter.querySelector('[data-monitor-forecast]').textContent =
        valid && safeInt(item.forecast)
          ? `${text.forecast}: ${fmt(item.forecast)}`
          : text.noForecast;
      meter
        .querySelector('[data-monitor-forecast]')
        .classList.toggle(
          'monitor-forecast-warning',
          Boolean(valid && safeInt(item.forecast) && item.forecast >= limit),
        );
      const diagnostic = quotaDiagnosticText(item?.diagnostic, language());
      const asof = meter.querySelector('[data-monitor-asof]');
      asof.textContent =
        valid && Number.isFinite(item.asOf)
          ? `${text.dataAt}: ${date(item.asOf)}`
          : diagnostic.line;
      if (diagnostic.detail) asof.setAttribute('title', diagnostic.detail);
      else asof.removeAttribute('title');
      if (valid && item.state === 'partial' && diagnostic.line)
        meter.querySelector('[data-monitor-forecast]').textContent = diagnostic.line;
      meter
        .querySelector('svg')
        .setAttribute(
          'aria-label',
          `${text[name]}: ${valid ? fmt(used) : text.unknown}; ${text.reference}: ${fmt(limit)}`,
        );
    }
    chart(quota);
    for (const name of ['pwa', 'telegram', 'email']) {
      const row = root.querySelector('[data-monitor-channel="' + name + '"]');
      const channel = snapshot.notifier?.data?.channels?.[name];
      row.querySelector('[data-monitor-config]').textContent =
        typeof channel?.configured === 'boolean'
          ? text[channel.configured ? 'configured' : 'unconfigured']
          : text.unknown;
      row.querySelector('[data-monitor-pending]').textContent = safeInt(channel?.pending)
        ? fmt(channel.pending) + (channel.more ? '+' : '')
        : '—';
      const stats = channel?.stats;
      const known =
        safeInt(stats?.observedSince) &&
        stats.observedSince > 0 &&
        Math.floor(stats.observedSince / 86400000) === Math.floor(now() / 86400000);
      row.querySelector('[data-monitor-accepted-today]').textContent =
        known && safeInt(stats.acceptedToday) ? fmt(stats.acceptedToday) : '—';
      row.querySelector('[data-monitor-failed-today]').textContent =
        known && safeInt(stats.failedToday) ? fmt(stats.failedToday) : '—';
      row.querySelector('[data-monitor-stat-since]').textContent = known
        ? `${text.statSince}: ${date(stats.observedSince)}`
        : text.unknown;
      const failure = stats?.lastFailure;
      row.querySelector('[data-monitor-last-failure]').textContent =
        /^(network|[1-5][0-9]{2})$/.test(failure?.code) && safeInt(failure?.at) && failure.at > 0
          ? (failure.code === 'network' ? text.network : 'HTTP ' + failure.code) +
            ' · ' +
            date(failure.at)
          : '—';
    }
    const scan = snapshot.notifier?.data?.scan;
    const scanText = {
      success: text.scanSuccess,
      partial: text.scanPartial,
      failed: text.scanFailed,
      skipped: text.scanSkipped,
    }[scan?.status];
    find('scan').textContent =
      scanText && safeInt(scan?.at) && scan.at > 0 && scan.at <= now()
        ? `${scanText} · ${date(scan.at)}${now() - scan.at > 20 * 60000 ? ` · ${text.stale}` : ''}`
        : text.unknown;
    const retentionReason = snapshot.notifier?.data?.requestRetention?.reason;
    if (typeof retentionReason === 'string' && Object.hasOwn(text.retention, retentionReason))
      find('scan').textContent += ` · ${text.retentionLabel}: ${text.retention[retentionReason]}`;
    const brevo = snapshot.notifier?.state === 'ready' ? snapshot.notifier.data?.brevo : null;
    const validCredits = safeInt(brevo?.credits);
    find('brevo-credits').textContent = validCredits ? fmt(brevo.credits) : '—';
    find('brevo-reference').textContent =
      validCredits && brevo.freeDailyReference === 300 ? text.brevoReference : text.unknown;
    find('brevo-accepted').textContent =
      safeInt(brevo?.acceptedAt) && brevo.acceptedAt > 0 ? date(brevo.acceptedAt) : '—';
    const failure = brevo?.failure;
    find('brevo-failure').textContent =
      /^(network|[1-5][0-9]{2})$/.test(failure?.code) && safeInt(failure?.at) && failure.at > 0
        ? (failure.code === 'network' ? text.network : 'HTTP ' + failure.code) +
          ' · ' +
          date(failure.at)
        : '—';
    find('brevo-state').textContent = waiting
      ? text.loading
      : stale
        ? text.stale
        : validCredits
          ? text.observed
          : text.unknown;
    const credit = details?.credits;
    const summary = find('credit');
    summary.textContent = credit
      ? `${text.queue}: ${fmt(credit.queued)} · ${text.attempts}: ${fmt(credit.attempts)} · ${text.retry}: ${credit.retryAt ? date(credit.retryAt) : text.noRetry}`
      : details
        ? text.detailUnavailable
        : text.noDetails;
    const list = find('audit');
    list.replaceChildren();
    if (Array.isArray(details?.actions)) {
      for (const row of details.actions.slice(0, 10)) {
        if (!/^[a-z-]{1,60}$/.test(row.action) || !Number.isFinite(row.at)) continue;
        const li = make('li');
        li.append(make('time', date(row.at)), make('span', row.action));
        list.append(li);
      }
      if (!list.children.length) list.append(make('li', text.noAudit));
    } else list.append(make('li', details ? text.detailUnavailable : text.noDetails));
  }
  async function load() {
    if (!active || waiting) return;
    controller?.abort();
    detailController?.abort();
    detailsWaiting = false;
    details = null;
    const aborted = new AbortController();
    controller = aborted;
    const id = ++epoch;
    waiting = true;
    started = true;
    snapshot = {};
    last = null;
    render();
    const current = () => active && id === epoch && !aborted.signal.aborted;
    const run = async (name, task) => {
      try {
        const result = await task();
        if (current()) snapshot[name] = result;
      } catch {
        if (current()) snapshot[name] = { state: 'failed' };
      } finally {
        if (current()) render();
      }
    };
    const booking = async (path, auth = true) => {
      const result = await request(path, { auth, signal: aborted.signal });
      const state = serviceState(result.status, result.data);
      const valid =
        path === '/version'
          ? result.data?.service === 'denis-aviation-booking' && validVersion(result.data.version)
          : path === '/admin/health'
            ? result.data?.datastore === 'ok'
            : Boolean(result.data?.metrics);
      return {
        data: result.data,
        http: result.status,
        state: state === 'ready' && !valid ? 'unknown' : state,
      };
    };
    await Promise.all([
      run('version', () => booking('/version', false)),
      run('health', () => booking('/admin/health')),
      run('quota', () => booking('/admin/monitoring/quota')),
      run('notifier', async () => {
        const result = await request('/admin/monitoring/health', {
          base: NOTIFIER,
          signal: aborted.signal,
        });
        const state = serviceState(result.status, result.data);
        return {
          data: result.data,
          http: result.status,
          state:
            state === 'ready' &&
            (result.data?.service !== 'denis-aviation-notifier' || !result.data?.channels)
              ? 'unknown'
              : state,
        };
      }),
      run('feed', async () => {
        const response = await fetcher(FEED, {
          cache: 'no-store',
          signal: AbortSignal.any([aborted.signal, AbortSignal.timeout(8000)]),
        });
        if (!response.ok) return { state: 'failed' };
        return feedStatus(await response.json(), now());
      }),
    ]);
    if (current()) {
      waiting = false;
      last = now();
      render();
    }
  }
  refresh.addEventListener('click', load);
  detail.addEventListener('click', async () => {
    if (
      !active ||
      waiting ||
      detailsWaiting ||
      snapshot.health?.state !== 'ready' ||
      last === null ||
      now() - last > 300000
    )
      return;
    const id = epoch;
    detailController = new AbortController();
    const signal = detailController.signal;
    detailsWaiting = true;
    render();
    try {
      const result = await request('/admin/monitoring/details', { signal });
      if (active && id === epoch && !signal.aborted)
        details = result.status === 200 ? result.data : {};
    } catch {
      if (active && id === epoch && !signal.aborted) details = {};
    } finally {
      if (active && id === epoch && !signal.aborted) {
        detailsWaiting = false;
        render();
      }
    }
  });
  return {
    show() {
      rollout.show();
      retention.show();
      active = true;
      if (!started) load();
      else render();
    },
    hide() {
      rollout.hide();
      retention.hide();
      active = false;
      clearTimeout(staleTimer);
      controller?.abort();
      detailController?.abort();
      if (waiting) started = false;
      waiting = detailsWaiting = false;
      epoch++;
    },
    reset() {
      rollout.reset();
      retention.reset();
      active = false;
      clearTimeout(staleTimer);
      controller?.abort();
      detailController?.abort();
      waiting = detailsWaiting = started = false;
      epoch++;
      snapshot = {};
      details = null;
      last = null;
      render();
    },
    render,
  };
}
