/**
 * The hangar over the whole screen (DA-FR-316). The stage and its controls move into a dialog and
 * back, so that the model, its position and its listeners stay the same.
 */
export function bindLargeModel({ dialog, opener, onChange = () => {} }) {
  const screen = dialog.querySelector('.hangar-large-screen'),
    parts = [
      [document.querySelector('.model-wrap'), dialog.querySelector('[data-large-model]')],
      [document.querySelector('.hangar-tools'), dialog.querySelector('[data-large-tools]')],
    ].map(([node, place]) => ({ node, place, gap: document.createElement('div') }));
  const choices = [...document.querySelectorAll('.fleet-btn')];
  const chosen = () => choices.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
  const title = dialog.querySelector('#hangar-large-title');
  function name() {
    title.textContent = choices[chosen()]?.querySelector('strong').textContent || '';
  }
  for (const [selector, step] of [
    ['[data-large-prev]', -1],
    ['[data-large-next]', 1],
  ])
    dialog.querySelector(selector).addEventListener('click', () => {
      choices[(chosen() + step + choices.length) % choices.length].click();
      name();
    });
  opener.addEventListener('click', () => {
    for (const { node, place, gap } of parts) {
      // The page behind keeps its height, so that it stands where it was after closing.
      gap.style.height = node.getBoundingClientRect().height + 'px';
      node.before(gap);
      node.classList.add('visible');
      place.append(node);
    }
    name();
    dialog.showModal();
    // iPhone has no full screen for a page element: the dialog fills the window there.
    Promise.resolve(screen.requestFullscreen?.()).catch(() => {});
    onChange();
  });
  dialog.querySelector('[data-large-close]').addEventListener('click', () => dialog.close());
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && dialog.open) dialog.close();
  });
  dialog.addEventListener('close', async () => {
    for (const { node, gap } of parts) gap.replaceWith(node);
    onChange();
    // The page takes the focus only after the full screen has ended.
    if (document.fullscreenElement === screen) await document.exitFullscreen().catch(() => {});
    opener.focus({ preventScroll: true });
  });
}
