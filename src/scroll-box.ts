// A long list scrolls inside its own block, so that the blocks below stay where they are (DA-FR-276).
// The box takes the keyboard only while there is something to scroll, as the ARIA practices ask.
export function scrollBox(box: HTMLElement, list: HTMLElement): void {
  const check = () => {
    const long = box.scrollHeight > box.clientHeight + 1;
    box.toggleAttribute('data-long', long);
    if (long) box.tabIndex = 0;
    else box.removeAttribute('tabindex');
    box.toggleAttribute('data-end', box.scrollTop + box.clientHeight >= box.scrollHeight - 2);
    box.toggleAttribute('data-start', box.scrollTop <= 2);
  };
  box.addEventListener('scroll', check, { passive: true });
  const sizes = new ResizeObserver(check);
  sizes.observe(box);
  sizes.observe(list);
  check();
}
