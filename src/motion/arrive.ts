// Lists come row by row and the figures of the log count up when they are reached (DA-FR-278).
const GROUPS =
  '.help-links, .atc-links, .route-charts, .flight-tiles, .airframes-list, .events-list, [data-account-tickets], .surface-choices, #network-list';
const ROWS = 9;

const seen = (nodes: Iterable<Element>, reached: (node: HTMLElement) => void) => {
  const sight = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries)
        if (isIntersecting) {
          sight.unobserve(target);
          reached(target as HTMLElement);
        }
    },
    { rootMargin: '0px 0px -6% 0px' },
  );
  for (const node of nodes) sight.observe(node);
};

function comeInTurn(list: HTMLElement): void {
  if (!window.DKAviation.motion) return;
  [...list.children].slice(0, ROWS).forEach((row, turn) => {
    if (!(row instanceof HTMLElement)) return;
    row.style.setProperty('--turn', String(turn));
    row.classList.add('comes');
    row.addEventListener('animationend', () => row.classList.remove('comes'), { once: true });
  });
}

// A list may be filled after the answer of a service: its rows then come at that moment.
function whenFilled(list: HTMLElement): void {
  if (list.childElementCount) return comeInTurn(list);
  const filled = new MutationObserver(() => {
    if (!list.childElementCount) return;
    filled.disconnect();
    comeInTurn(list);
  });
  filled.observe(list, { childList: true });
}

/** «329,8k» counts from zero and keeps its comma and its letter. */
export function figure(text: string, share: number): string {
  return text.replace(/\d+(?:([.,])(\d+))?/, (number, mark?: string, tail = '') => {
    const value = Number(number.replace(',', '.')) * share;
    return value.toFixed(tail.length).replace('.', mark ?? '.');
  });
}

function countUp(node: HTMLElement): void {
  const holder = node.firstElementChild ?? node;
  const words = [...node.childNodes, ...holder.childNodes].find(
    (child): child is Text => child instanceof Text && /\d/.test(child.data),
  );
  if (!words || !window.DKAviation.motion) return;
  const whole = words.data;
  let shown = whole;
  const start = performance.now();
  const step = (now: number) => {
    // A change of language writes the figure anew: it is then left alone.
    if (words.data !== shown || !words.isConnected) return;
    const time = Math.min(1, Math.max(0, now - start) / 1400);
    const share = window.DKAviation.motion ? 1 - (1 - time) ** 4 : 1;
    words.data = shown = share === 1 ? whole : figure(whole, share);
    if (share < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function arrivals(): void {
  seen(document.querySelectorAll(GROUPS), whenFilled);
  seen(document.querySelectorAll('.log-metric strong'), countUp);
}
