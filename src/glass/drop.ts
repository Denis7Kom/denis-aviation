// The drop of glass under the chosen item of a menu (DA-FR-269). It flows to another item and stretches
// on the way; on a phone a finger can lead it along the menu.
type Options = {
  items: string;
  chosen: () => HTMLElement | null;
  hover?: boolean;
  drag?: boolean;
};

export function drop(bar: HTMLElement, { items, chosen, hover, drag }: Options): () => void {
  // The menu brings its drop in the page: CSS puts it under the current section until this script leads it.
  const ready = bar.querySelector<HTMLElement>(':scope > .glass-drop');
  const node = ready ?? document.createElement('span');
  if (!ready) {
    node.className = 'glass-drop';
    node.setAttribute('aria-hidden', 'true');
    bar.prepend(node);
  }
  const all = () =>
    [...bar.querySelectorAll<HTMLElement>(items)].filter((item) => item.offsetWidth > 0);
  let place = 0;
  let hovered: HTMLElement | null = null;
  let focused: HTMLElement | null = null;

  // Places are counted inside the bar: a menu that is still growing is drawn smaller than it is.
  function spot(item: HTMLElement): [left: number, top: number] {
    let [left, top] = [0, 0];
    for (let at: HTMLElement | null = item; at && at !== bar; at = at.offsetParent as HTMLElement) {
      left += at.offsetLeft;
      top += at.offsetTop;
    }
    return [left, top];
  }
  function move(left: number, item: HTMLElement): void {
    const far = Math.abs(left - place);
    node.style.setProperty('--x', `${left}px`);
    node.style.setProperty('--y', `${spot(item)[1]}px`);
    node.style.setProperty('--w', `${item.offsetWidth}px`);
    node.style.setProperty('--h', `${item.offsetHeight}px`);
    if (!hover && far > 12 && 'ready' in node.dataset && window.DKAviation.motion) {
      const stretch = Math.min(far / 600, 0.22);
      node.animate(
        { scale: ['1 1', `${1 + stretch} ${1 - stretch}`, '1 1'] },
        { duration: 420, easing: 'ease-out' },
      );
    }
    place = left;
  }
  function flow(item: HTMLElement | null): void {
    node.dataset.led = '';
    if (!item?.offsetWidth) {
      delete node.dataset.at;
      return;
    }
    move(spot(item)[0], item);
    node.dataset.at = '';
    // The first place is taken at once, without a flight from the corner.
    if (!('ready' in node.dataset)) requestAnimationFrame(() => (node.dataset.ready = ''));
  }
  const rest = () =>
    flow(hovered?.offsetWidth ? hovered : focused?.offsetWidth ? focused : chosen());

  if (hover) {
    bar.addEventListener('pointerover', (event) => {
      const item = (event.target as Element).closest<HTMLElement>(items);
      if (event.pointerType !== 'mouse' || !item || item === hovered || !bar.contains(item)) return;
      hovered = item;
      rest();
    });
    bar.addEventListener('pointerleave', () => {
      hovered = null;
      rest();
    });
    bar.addEventListener('focusin', (event) => {
      const item = (event.target as Element).closest<HTMLElement>(items);
      focused = item?.matches(':focus-visible') ? item : null;
      rest();
    });
    bar.addEventListener('focusout', (event) => {
      const next = event.relatedTarget as HTMLElement | null;
      focused = next && bar.contains(next) && next.matches(':focus-visible') ? next : null;
      rest();
    });
  }
  if (drag) lead();
  function lead(): void {
    let start: number | null = null;
    let moved = false;
    let quietUntil = 0;
    const under = (x: number) =>
      all().reduce((near, item) => {
        const away = (other: HTMLElement) => {
          const box = other.getBoundingClientRect();
          return Math.abs(box.left + box.width / 2 - x);
        };
        return away(item) < away(near) ? item : near;
      });
    bar.addEventListener('pointerdown', (event) => {
      const item = (event.target as Element).closest<HTMLElement>(items);
      if (event.pointerType === 'mouse' || !event.isPrimary || !item) return;
      start = event.clientX;
      moved = false;
      node.dataset.held = '';
      flow(item);
    });
    window.addEventListener('pointermove', (event) => {
      if (start === null || !event.isPrimary) return;
      moved ||= Math.abs(event.clientX - start) > 10;
      if (!moved) return;
      node.dataset.drag = '';
      const item = under(event.clientX);
      const width = item.offsetWidth;
      const left = event.clientX - bar.getBoundingClientRect().left - width / 2;
      move(Math.min(Math.max(left, 4), bar.offsetWidth - width - 4), item);
    });
    const release = (event: PointerEvent) => {
      if (start === null || !event.isPrimary) return;
      start = null;
      delete node.dataset.held;
      delete node.dataset.drag;
      const item = event.type === 'pointerup' && moved ? under(event.clientX) : null;
      if (!item) {
        // A tap opens the item by itself; a broken gesture brings the drop back.
        if (event.type === 'pointercancel') rest();
        return;
      }
      flow(item);
      item.click();
      quietUntil = Date.now() + 400;
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    bar.addEventListener(
      'click',
      (event) => {
        // The browser may send its own click after the finger has led the drop.
        if (event.isTrusted && Date.now() < quietUntil) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      true,
    );
  }

  const sizes = new ResizeObserver(rest);
  sizes.observe(bar);
  for (const item of bar.querySelectorAll<HTMLElement>(items)) sizes.observe(item);
  return rest;
}
