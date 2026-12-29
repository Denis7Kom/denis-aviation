// The rights that the owner can give to a member of the staff (DA-FR-280). The page shows them and
// the booking service checks them; a ready role is only a set of rights.
export const RIGHTS = [
  'checklist',
  'release',
  'passengers',
  'requests',
  'economy',
  'rates',
  'schedule',
  'fleet',
];
const INCLUDES = { release: 'checklist', rates: 'economy' };

export const ROLES = {
  supervisor: ['checklist', 'release', 'passengers', 'requests', 'economy', 'rates'],
  dispatcher: ['checklist', 'passengers', 'schedule', 'fleet'],
  observer: ['economy'],
};

// Known rights in their order, each with the right that it includes.
export function completeRights(rights) {
  const asked = new Set(Array.isArray(rights) ? rights : []);
  for (const [right, included] of Object.entries(INCLUDES))
    if (asked.has(right)) asked.add(included);
  return RIGHTS.filter((right) => asked.has(right));
}

export function roleOf(rights) {
  const own = completeRights(rights).join();
  return Object.keys(ROLES).find((role) => ROLES[role].join() === own) ?? '';
}
