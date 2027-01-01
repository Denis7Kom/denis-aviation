import { newLayouts } from './cabin-layouts-v6.js';

// The cabins of Denis Aviation, one for each family (docs/CABIN_LAYOUTS_DESIGN.md). Publish a new
// version when any seat or cabin position changes.
//
// A deck is read from the nose to the tail. A room is what stands across the cabin between two
// rows: left, centre, right and a pair of doors. 'wcWide' is one larger lavatory. A cabin part has its rows and the letters of
// a full row; `cut` lists the rows with other letters, `*` stands for a toilet in place of seats.
const room = (left, centre, right, door) => ({ room: [left, centre, right], door: Boolean(door) });
const part = (cabin, from, to, letters, cut = {}) => ({ cabin, from, to, letters, cut });
const wall = { wall: true };

const layouts = [
  {
    family: 'E190',
    codes:
      'E170 E75S E75L E190 E195 E290 E295 BCS1 BCS3 CRJ1 CRJ2 CRJ7 CRJ9 CRJX ' +
      // Every civil Cessna for passengers: pistons, turboprops, Citation jets.
      'C120 C140 C150 C152 C162 C170 C172 C72R C175 C177 C77R C180 C182 C82R C82S C82T C185 C195 ' +
      'C205 C206 T206 C207 C210 P210 T210 C240 COL3 COL4 C303 C310 C320 C335 C336 C337 P337 C340 ' +
      'C402 C404 C411 C414 C421 C425 C441 C208 F406 C02T C04T C06T C07T C10T C14T C21T ' +
      'C500 C501 C510 C525 C25A C25B C25C C25M C526 C550 C551 C55B C560 C56X C650 C680 C68A C700 C750',
    exits: [11],
    quiet: [6, 7],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', null, 'galley', true),
          part('economy', 1, 25, 'AC/DF'),
          room('galley', null, 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'B737',
    codes: 'B731 B732 B733 B734 B735 B736 B737 B37M',
    exits: [10],
    quiet: [6, 7],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', null, 'galley', true),
          part('economy', 1, 21, 'ABC/DEF'),
          room('wc', null, 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'B737-900',
    // The Boeing 757 has the same fuselage in width.
    codes: 'B738 B739 B38M B39M B3XM B752 B753',
    exits: [17, 18, 27],
    quiet: [11, 12],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', null, 'galley', true),
          part('economy', 1, 36, 'ABC/DEF', { 27: 'BC/DE', 36: 'BC/DE' }),
          room('wc', null, 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'A320',
    codes: 'A318 A319 A320 A19N A20N',
    exits: [12, 13],
    quiet: [7, 8],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', null, 'galley', true),
          part('economy', 1, 30, 'ABC/DEF'),
          room('wc', null, 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'A321',
    codes: 'A321 A21N',
    exits: [8, 21],
    quiet: [13, 14],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', null, 'galley', true),
          part('business', 1, 4, 'AB/EF'),
          wall,
          part('economy', 6, 33, 'ABC/DEF', { 8: 'BC/DE', 21: 'BC/DE' }),
          room('wcWide', null, 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'A330',
    codes: 'A332 A333 A338 A339',
    // The A340 has the fuselage of the A330 and two engines more.
    fourEngined: 'A342 A343 A345 A346',
    exits: [42],
    quiet: [35, 36, 49, 50],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', 'galley', null, true),
          part('business', 1, 7, 'A/DG/K'),
          room('wc', 'galley', null, true),
          part('comfort', 20, 23, 'AC/DEG/HK'),
          wall,
          part('economy', 30, 41, 'AC/DEFG/HK'),
          room('wc', 'wcWide', 'wc', true),
          part('economy', 42, 58, 'AC/DEFG/HK', { 57: '/DEFG/', 58: '/DEFG/' }),
          room('wc', 'galley', 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'A350',
    codes: 'A359 A35K',
    exits: [40],
    quiet: [49, 50],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', 'galley', null, true),
          part('first', 1, 2, 'A/DG/K'),
          room(null, 'galley', null),
          part('business', 5, 12, 'A/DG/K'),
          room('wc', 'galley', 'wc', true),
          part('business', 14, 16, 'A/DG/K'),
          wall,
          part('comfort', 20, 23, 'AC/DEFG/HK'),
          wall,
          part('economy', 30, 35, 'ABC/DFG/HJK'),
          room('wc', 'wcWide', 'wc', true),
          part('economy', 40, 60, 'ABC/DFG/HJK', { 40: 'ABC//HJK', 59: '/DFG/', 60: '/DFG/' }),
          room('wc', 'galley', 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'B787',
    codes: 'B788 B789 B78X',
    exits: [30],
    quiet: [23, 24, 37, 38],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', 'galley', 'wc', true),
          part('first', 1, 2, 'A/DG/K'),
          room(null, 'galley', null),
          part('business', 3, 9, 'A/DG/K'),
          room(null, 'galley', null, true),
          part('comfort', 11, 14, 'AC/DEG/HK'),
          wall,
          part('economy', 17, 29, 'ABC/DFG/HJK'),
          room('wc', 'wcWide', 'wc', true),
          part('economy', 30, 45, 'ABC/DFG/HJK', { 30: 'ABC//HJK', 45: '/DFG/' }),
          room('wc', 'galley', 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'B777-200',
    codes: 'B772 B77L MD11',
    exits: [32],
    quiet: [25, 26, 38, 39],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', 'galley', 'wc', true),
          part('business', 1, 3, 'A/DG/K'),
          room('wc', 'galley', 'wc', true),
          part('comfort', 10, 16, 'AC/DEFG/HK'),
          wall,
          part('economy', 20, 31, 'ABC/DEFG/HJK'),
          room('wc', 'wc', 'wc', true),
          part('economy', 32, 45, 'ABC/DEFG/HJK', {
            32: 'ABC//HJK',
            44: 'AC/DEFG/HK',
            45: 'AC/DEFG/HK',
          }),
          room('wc', 'wc', 'wc', true),
          room(null, 'galley', null),
        ],
      },
    ],
  },
  {
    family: 'B777-300',
    codes: 'B773 B77W',
    exits: [30],
    quiet: [37, 38],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', 'galley', 'wc', true),
          part('first', 1, 2, 'A/DG/K'),
          room(null, 'galley', null),
          part('business', 5, 6, 'A/DG/K'),
          room('wc', 'galley', 'wc', true),
          part('business', 7, 16, 'A/DG/K'),
          room('wc', 'galley', 'wc', true),
          part('comfort', 25, 27, 'AC/DEFG/HK'),
          room(null, 'wc', null, true),
          part('economy', 30, 46, 'ABC/DEFG/HJK', {
            30: 'ABC//HJK',
            44: 'AC/DEFG/HK',
            45: 'AC/DEFG/HK',
            46: '/DEFG/',
          }),
          room('wc', 'wc', 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'B747',
    fourEngined: 'B741 B742 B743 B744 B748 B74S',
    exits: [36],
    quiet: [31, 32, 41, 42],
    decks: [
      {
        deck: 'main',
        plan: [
          part('first', 1, 3, 'A/DG/K', { 1: 'A//K', 2: 'A//K' }),
          room('wc', null, 'wc', true),
          part('business', 4, 9, 'AC/DG/HK'),
          room('wc', 'galley', 'wc', true),
          part('economy', 16, 20, 'ABC/DEFG/HJK'),
          wall,
          part('comfort', 21, 21, 'AC/DEFG/HK'),
          room('wc', 'galley', 'wc', true),
          part('comfort', 22, 25, 'AC/DEFG/HK'),
          wall,
          part('economy', 27, 35, 'ABC/DEFG/HJK', { 27: '/DEFG/' }),
          room(null, 'galley', null, true),
          part('economy', 36, 49, 'ABC/DEFG/HJK', {
            44: 'AC/DEFG/HK',
            45: 'AC/DEFG/HK',
            46: 'AC/DEFG/HK',
            47: 'AC/DEFG/HK',
            48: '/DEFG/',
            49: '/DEFG/',
          }),
          room('wc', 'wcWide', 'wc', true),
        ],
      },
      {
        deck: 'upper',
        wing: false,
        plan: [
          room('wc', null, 'wc', true),
          part('business', 81, 87, 'AC/HK'),
          room('wc', null, 'galley'),
        ],
      },
    ],
  },
  {
    family: 'A380',
    fourEngined: 'A388',
    exits: [52, 67, 78],
    quiet: [59, 60, 72, 73],
    decks: [
      {
        deck: 'main',
        plan: [
          room('wc', 'galley', 'wc', true),
          part('comfort', 33, 40, 'AC/DEFG/HK', { 33: '/DEFG/', 40: '/DEFG/' }),
          room('wc', 'galley', null, true),
          part('economy', 52, 66, 'ABC/DEFG/HJK', { 52: 'ABC//HJK', 66: '/DEFG/HJK' }),
          room('wc', 'wc', 'wc', true),
          part('economy', 67, 77, 'ABC/DEFG/HJK', { 67: 'ABC//HJK' }),
          room(null, 'galley', null, true),
          part('economy', 78, 88, 'ABC/DEFG/HJK', { 86: '/DEFG/', 87: '/DEFG/', 88: '/DEFG/' }),
          room('wc', 'wcWide', 'wc', true),
        ],
      },
      {
        deck: 'upper',
        plan: [
          room('wc', 'galley', 'wc', true),
          part('first', 1, 4, 'A/DG/K', { 1: 'A//K' }),
          room('wc', 'galley', null),
          part('business', 6, 15, 'A/DG/K', { 6: 'A//K' }),
          room(null, 'galley', null, true),
          part('business', 16, 26, 'A/DG/K', { 16: 'A//K', 17: 'A//K', 26: 'A//K' }),
          room(null, 'bar', null),
          room('wc', 'wcWide', 'wc', true),
        ],
      },
    ],
  },
];

function expandRow(number, cabin, letters, exit, quiet) {
  const groups = letters.split('/');
  const blocks = groups.map((group, block) => {
    const seats = [...group.replaceAll('*', '')];
    return seats.map((letter, column) => {
      const lastBlock = block === groups.length - 1;
      const lastColumn = column === seats.length - 1;
      const window = (block === 0 && column === 0) || (lastBlock && lastColumn);
      const aisle = (block > 0 && column === 0) || (!lastBlock && lastColumn);
      const attributes = [];
      if (window) attributes.push('window');
      if (aisle) attributes.push('aisle');
      if (!window && !aisle) attributes.push('standard');
      if (exit) attributes.push('exit');
      if (exit || cabin === 'comfort') attributes.push('extraLegroom');
      if (quiet) attributes.push('quiet');
      // A cabin of its own: in odd rows the chair is by the window, the two in the middle are
      // apart; in even rows it is by the aisle and the two in the middle are side by side.
      if (cabin === 'business' && letters === 'A/DG/K') {
        if (window && number % 2) attributes.push('solo');
        if (!window && number % 2 === 0) attributes.push('pair');
      }
      return { id: number + letter, cabin, attributes };
    });
  });
  return { number, exit, blocks, wc: groups.map((group) => group === '*') };
}

// The first and the last row of Economy: what stands before and behind the seats of each lane.
function markEnds(rows, before, behind) {
  rows.forEach(({ blocks, exit }, index) => {
    blocks.forEach((block, lane) => {
      if (!block.length) return;
      const first = !index || !rows[index - 1].blocks[lane].length;
      const last = index + 1 === rows.length || !rows[index + 1].blocks[lane].length;
      for (const { attributes } of block) {
        if (first && before && !exit) attributes.push('front');
        if (last && behind) attributes.push('last');
      }
    });
  });
}

function expandLayout({ family, version = 5, exits, quiet, decks, rearEngines }) {
  const sections = new Map();
  const drawn = decks.map(({ deck, wing = true, plan }) => ({
    deck,
    wing,
    ...(rearEngines ? { rearEngines } : {}),
    ...(version === 6 ? { serviceClearance: true, overwing: family === 'B767' } : {}),
    plan: plan.map((item, index) => {
      if (!item.cabin) return item;
      const { cabin, from, to, letters, cut } = item;
      const rows = [];
      for (let number = from; number <= to; number++) {
        const own = Object.hasOwn(cut, number) ? cut[number] : letters;
        if (own !== null)
          rows.push(expandRow(number, cabin, own, exits.includes(number), quiet.includes(number)));
      }
      if (cabin === 'economy')
        markEnds(rows, plan[index - 1]?.room || plan[index - 1]?.wall, plan[index + 1]?.room);
      if (!sections.has(cabin)) sections.set(cabin, []);
      sections.get(cabin).push(...rows);
      return { cabin, letters, rows };
    }),
  }));
  const order = ['first', 'business', 'comfort', 'economy'].filter((cabin) => sections.has(cabin));
  return {
    family,
    version,
    engines: 2,
    // The service looks for a seat in the only section of its class.
    sections: order.map((cabin) => ({ cabin, rows: sections.get(cabin) })),
    decks: drawn,
  };
}

function indexByCode(sources) {
  const index = new Map();
  for (const source of sources) {
    // Resolve only the maps actually opened on this page or requested from the Worker.
    let layout;
    let fourEngines;
    const two = () => (layout ??= expandLayout(source));
    const four = () => (fourEngines ??= { ...two(), engines: 4 });
    for (const code of source.codes?.split(' ') ?? []) index.set(code, two);
    for (const code of source.fourEngined?.split(' ') ?? []) index.set(code, four);
  }
  return index;
}

const legacyByCode = indexByCode(layouts);
const latestByCode = indexByCode(newLayouts);

// A reservation binds a flight to the original map. The aircraft code also preserves drawing
// details such as the A340 engines and prevents using a version for the wrong aircraft.
export function resolveCabinLayout(reportedAircraft, identity) {
  if (typeof reportedAircraft !== 'string') return null;
  const code = reportedAircraft.trim().toUpperCase();
  const legacy = legacyByCode.get(code);
  const latest = latestByCode.get(code) ?? legacy;
  if (!identity?.version) return latest?.() ?? null;
  const layout = (identity.version === 5 ? legacy : latest)?.();
  return layout?.version === identity.version &&
    (!identity.family || layout.family === identity.family)
    ? layout
    : null;
}
