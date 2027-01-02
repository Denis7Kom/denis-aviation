import { readFlightFields, ScheduleError } from './schedule.js';

export const TEMPLATES_PATH = 'flightTemplates/current';
const LIMIT = 20;
const ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const refuse = (code) => {
  throw new ScheduleError(code);
};
const text = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
const fields = [
  'id',
  'action',
  'name',
  'departure',
  'arrival',
  'aircraft',
  'callsign',
  'note',
  'time',
];

function templatesOf(doc) {
  if (!doc) return [];
  if (!Array.isArray(doc.templates) || doc.templates.length > LIMIT) refuse('templateInvalid');
  return doc.templates;
}

export const readTemplates = async (store) => ({
  templates: templatesOf(await store.get(TEMPLATES_PATH)),
});

// Only the owner calls this API. One bounded document, transactional explicit writes;
// never copy a date, schedule state, flight identity or a particular airframe.
export async function saveTemplate(store, input, now, allocateId = () => crypto.randomUUID()) {
  if (
    !input ||
    !['save', 'remove'].includes(input.action) ||
    !Object.keys(input).every((key) => fields.includes(key))
  )
    refuse('templateInvalid');
  if (input.id !== undefined && (typeof input.id !== 'string' || !ID.test(input.id)))
    refuse('templateInvalid');
  if (
    input.action === 'remove' &&
    (!input.id || Object.keys(input).some((key) => !['action', 'id'].includes(key)))
  )
    refuse('templateInvalid');
  if (
    input.action === 'save' &&
    ['name', 'departure', 'arrival', 'aircraft', 'callsign', 'note', 'time'].some(
      (key) => Object.hasOwn(input, key) && typeof input[key] !== 'string',
    )
  )
    refuse('templateInvalid');
  let value;
  if (input.action === 'save') {
    const name = text(input.name).normalize('NFC');
    const time = text(input.time);
    if (!name || name.length > 60 || /[\p{Cc}\p{Cf}]/u.test(name) || (time && !TIME.test(time)))
      refuse('templateInvalid');
    value = { name, ...readFlightFields(input), ...(time ? { time } : {}) };
  }
  const id = input.id ?? allocateId();
  return store.transaction(async (tx) => {
    const [current] = await tx.get(TEMPLATES_PATH);
    const before = templatesOf(current);
    if (input.id && !before.some((item) => item.id === id)) refuse('templateGone');
    let templates;
    if (input.action === 'remove') {
      templates = before.filter((item) => item.id !== id);
    } else {
      if (!input.id && before.length >= LIMIT) refuse('templateFull');
      if (
        before.some(
          (item) => item.id !== id && item.name.toLowerCase() === value.name.toLowerCase(),
        )
      )
        refuse('templateName');
      if (!input.id && before.some((item) => item.id === id)) refuse('templateInvalid');
      templates = [...before.filter((item) => item.id !== id), { id, ...value }];
    }
    const data = { templates, updatedAt: now };
    return {
      result: { templates },
      writes: [current ? tx.update(TEMPLATES_PATH, data) : tx.create(TEMPLATES_PATH, data)],
    };
  });
}
