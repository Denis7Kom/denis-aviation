// The cards of the vote stay the same nodes while their values change, so a bar, a number and the
// mark of the own choice move to the new value instead of jumping (DA-FR-221).
const DURATION = 800;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const settle = (part) => 1 - (1 - part) ** 4;

function element(tag, className) {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function createRow(airport) {
  const node = element('li', 'vote-option');
  const place = element('strong', '');
  const share = element('span', 'vote-share');
  const bar = element('span', 'vote-bar');
  const count = element('small', '');
  const mark = element('span', 'vote-mark');
  const button = element('button', 'button');
  button.type = 'button';
  button.dataset.airport = airport;
  node.append(place, share, bar, count, mark, button);
  let shown = null;
  let frame = 0;

  function countTo(percent) {
    cancelAnimationFrame(frame);
    const from = shown;
    const show = (value) => {
      shown = value;
      share.textContent = `${Math.round(value)} %`;
    };
    if (from === null || from === percent || still.matches) return show(percent);
    const start = performance.now();
    const step = (now) => {
      const part = Math.min(Math.max((now - start) / DURATION, 0), 1);
      show(from + (percent - from) * settle(part));
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  return {
    node,
    update({ name, percent, votes, note, winner, own, sending, action, ready }) {
      place.textContent = name;
      countTo(percent);
      bar.style.setProperty('--share', percent / 100);
      count.textContent = votes;
      mark.textContent = note;
      mark.hidden = !note;
      node.toggleAttribute('data-winner', winner);
      node.toggleAttribute('data-own', own);
      node.toggleAttribute('data-sending', sending);
      button.hidden = !action;
      button.disabled = !ready;
      if (!action) return;
      const changed = button.textContent && button.textContent !== action;
      button.textContent = action;
      button.setAttribute('aria-pressed', String(own));
      button.setAttribute('aria-label', `${action}: ${name}`);
      if (changed && !still.matches)
        button.animate({ opacity: [0.3, 1] }, { duration: 400, easing: 'ease-out' });
    },
  };
}

export function createRows(list) {
  let rows = new Map();
  return (items) => {
    const same =
      rows.size === items.length &&
      items.every(({ airport }, i) => [...rows.keys()][i] === airport);
    if (!same) {
      rows = new Map(items.map(({ airport }) => [airport, createRow(airport)]));
      list.replaceChildren(...[...rows.values()].map(({ node }) => node));
    }
    for (const item of items) rows.get(item.airport).update(item);
  };
}
