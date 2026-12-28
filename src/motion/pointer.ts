// Light and attraction follow a mouse; a finger has nothing to follow (DA-FR-237).
const mouse = matchMedia('(hover: hover) and (pointer: fine)');
const PULL = 0.16;
const FARTHEST = 7;

const active = () => mouse.matches && window.DKAviation.motion;

export function spotlight(tiles: Iterable<HTMLElement>): void {
  for (const tile of tiles) {
    tile.classList.add('spotlight');
    tile.addEventListener('pointermove', (event) => {
      if (!active()) return;
      const { left, top } = tile.getBoundingClientRect();
      tile.style.setProperty('--light-x', `${Math.round(event.clientX - left)}px`);
      tile.style.setProperty('--light-y', `${Math.round(event.clientY - top)}px`);
    });
  }
}

// The button leans to the pointer by a few pixels; the area that can be pressed moves with it.
export function magnetic(root: ParentNode, selector: string): void {
  const close = (value: number) => Math.max(-FARTHEST, Math.min(FARTHEST, value * PULL));
  const find = (event: Event) => (event.target as Element).closest?.<HTMLElement>(selector);
  root.addEventListener('pointermove', (event) => {
    const button = find(event);
    if (!button || !active()) return;
    const { left, top, width, height } = button.getBoundingClientRect();
    const { clientX, clientY } = event as PointerEvent;
    button.classList.add('magnetic');
    button.style.translate = `${close(clientX - left - width / 2)}px ${close(clientY - top - height / 2)}px`;
  });
  root.addEventListener('pointerout', (event) => {
    const button = find(event);
    if (button && !button.contains((event as PointerEvent).relatedTarget as Node | null))
      button.style.removeProperty('translate');
  });
}
