import { enter } from '../motion/enter.ts';

const dialog = document.querySelector('[data-plan-dialog]');

// An official window names what happens to the tickets (DA-FR-192, 193, 198, 199); true when it
// is confirmed. «Вернуться» and Escape change nothing.
export function confirm({ title, lead, facts, end, sure, back }) {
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
  dialog.returnValue = '';
  dialog.showModal();
  enter(dialog);
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'sure'), { once: true });
  });
}
