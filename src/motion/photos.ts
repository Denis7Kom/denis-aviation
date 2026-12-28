// The photograph opens from its middle to its edges (DA-FR-236).
export function openPhotos(dialog: HTMLDialogElement | null): void {
  const image = dialog?.querySelector('img');
  if (!dialog || !image) return;
  image.addEventListener('load', () => {
    if (!dialog.open || !window.DKAviation.motion) return;
    image.animate(
      [{ clipPath: 'inset(12% 18% round 24px)', opacity: 0.4 }, { clipPath: 'inset(0 round 0)' }],
      { duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  });
}
