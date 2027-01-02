// A single accessible table row in both layouts; the phone labels are visual only.
const labels = {
  ru: { place: 'Место', tier: 'Уровень', hours: 'Часы' },
  en: { place: 'Place', tier: 'Tier', hours: 'Hours' },
  it: { place: 'Posizione', tier: 'Livello', hours: 'Ore' },
};

export function clubRow(item, place, hiddenLabel, actions, lang) {
  const row = document.createElement('tr');
  row.setAttribute('role', 'row');
  row.dataset.hiddenMember = String(Boolean(item.hidden));
  const cell = (kind, content) => {
    const node = document.createElement('td');
    node.setAttribute('role', 'cell');
    node.dataset.clubField = kind;
    const label = labels[lang]?.[kind];
    if (label) {
      const caption = document.createElement('span');
      caption.className = 'club-mobile-label';
      caption.setAttribute('aria-hidden', 'true');
      caption.textContent = label;
      node.append(caption);
    }
    node.append(content);
    return node;
  };
  const hours = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
  row.append(
    cell('place', item.hidden ? hiddenLabel : String(place)),
    cell('name', item.nickname),
    cell('tier', item.tier),
    cell('hours', hours.format(item.durationMs / 3600_000)),
    cell('actions', actions),
  );
  return row;
}
