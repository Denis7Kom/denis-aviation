import { animate } from 'motion/mini';

// A window comes a few pixels down into its place (DA-FR-232); without animation it is just there.
export function enter(node: HTMLElement): void {
  if (!window.DKAviation.motion) return;
  animate(
    node,
    { opacity: [0, 1], transform: ['translateY(-10px) scale(0.985)', 'translateY(0) scale(1)'] },
    { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] },
  ).then(() => node.style.removeProperty('transform'));
}
