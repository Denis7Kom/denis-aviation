// One line for an element: its tag with classes, its attributes and what is inside.
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | boolean> = {},
  ...content: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes))
    if (value !== false) node.setAttribute(name, value === true ? '' : value);
  node.append(...content);
  return node;
}

// The booking service answers with a code; the page has the sentence for it.
export type Api = <T>(path: string, payload?: object) => Promise<T>;
export const codeOf = (error: unknown): string => (error instanceof Error ? error.message : '');
