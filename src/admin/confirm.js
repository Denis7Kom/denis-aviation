import { enter } from '../motion/enter.ts';

const dialog = document.querySelector('[data-plan-dialog]');
// The second press of a double one falls on the window that has just opened: it answers nothing.
const SETTLE_MS = 500;
let opened = 0;
let session = 0;
export function cancelConfirmations() {
  session += 1;
  if (dialog.open) dialog.close('');
}
dialog.querySelector('form').addEventListener('submit', (event) => {
  if (performance.now() - opened < SETTLE_MS) event.preventDefault();
});

// An official window names what happens (DA-FR-192, 193, 198, 199, 336); true when it is confirmed.
// «Вернуться» and Escape change nothing. With `moment` the window also asks for a time in UTC, which
// may stay empty: then the answer is { time } or false.
export function confirm({ title, lead = '', facts = [], end, sure, back, moment }) {
  const part = (name) => dialog.querySelector('[data-plan-' + name + ']');
  const texts = { title, lead, end, sure, back };
  for (const [name, value] of Object.entries(texts)) part(name).textContent = value;
  part('facts').replaceChildren(
    ...facts.map(([label, value]) => {
      const row = document.createElement('div');
      for (const [tag, content] of [
        ['dt', label],
        ['dd', String(value)],
      ])
        row.appendChild(document.createElement(tag)).textContent = content;
      return row;
    }),
  );
  const field = part('moment');
  const input = field.querySelector('input');
  field.hidden = !moment;
  input.disabled = !moment;
  input.required = Boolean(moment?.required);
  part('moment-hint').textContent = moment?.hint ?? '';
  const utcMinute = (time) => new Date(time).toISOString().slice(0, 16);
  input.value = moment?.suggested == null ? '' : utcMinute(moment.suggested);
  if (moment) {
    field.querySelector('span').textContent = moment.label;
    for (const edge of ['min', 'max']) input[edge] = utcMinute(moment[edge]);
  }
  const id = session;
  dialog.returnValue = '';
  dialog.showModal();
  opened = performance.now();
  enter(dialog);
  return new Promise((resolve) => {
    const answer = () => {
      const agreed = id === session && dialog.returnValue === 'sure';
      if (!agreed || !moment) return resolve(agreed);
      resolve({ time: input.value ? Date.parse(input.value.slice(0, 16) + ':00Z') : 0 });
    };
    dialog.addEventListener('close', answer, { once: true });
  });
}
