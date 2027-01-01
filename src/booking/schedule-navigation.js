// The same links also work via ordinary navigation, including when the controller has not loaded.
const isFlight = (id) => /^[a-f0-9-]{36}$/.test(id);

export function bookingLocation(href, base = href) {
  const url = new URL(href, base);
  const candidate = url.searchParams.get('flight') ?? '';
  const id = isFlight(candidate) ? candidate : '';
  const journey = id
    ? [id, ...(url.searchParams.get('onward') ?? '').split(',')].filter(isFlight).slice(0, 3)
    : [];
  return { url, id, journey };
}

export function scheduleSelection(event, anchor, currentHref) {
  if (
    !anchor ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (anchor.target && anchor.target !== '_self') ||
    anchor.hasAttribute('download')
  )
    return null;
  const current = new URL(currentHref);
  const choice = bookingLocation(anchor.href, currentHref);
  return choice.id &&
    choice.url.origin === current.origin &&
    choice.url.pathname === current.pathname &&
    choice.url.hash === '#sim-reservations'
    ? choice
    : null;
}
