// Cabins of real airlines, one for each type (docs/CABIN_LAYOUTS_DESIGN.md). Publish a new version
// when any seat or cabin position changes.
//
// A deck is read from the nose to the tail. A room is what stands across the cabin between two
// rows: left, centre, right and a pair of doors. A cabin part has its rows and the letters of
// a full row; `cut` lists the rows with other letters, `*` stands for a toilet in place of seats.
const room = (left, centre, right, door) => ({ room: [left, centre, right], door: Boolean(door) });
const part = (cabin, from, to, letters, cut = {}) => ({ cabin, from, to, letters, cut });
const wall = { wall: true };

const layouts = [
  {
    family: 'B737',
    codes: 'B731 B732 B733 B734 B735 B736 B737 B738 B739 B37M B38M B39M B3XM',
    exits: [17, 18],
    decks: [
      {
        deck: 'main',
        wing: [14, 21],
        plan: [
          room('wc', null, 'galley', true),
          part('business', 1, 4, 'AB/EF'),
          wall,
          part('comfort', 10, 18, 'ABC/DEF'),
          part('economy', 19, 33, 'ABC/DEF'),
          room('wc', null, 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'A320',
    codes: 'A318 A319 A320 A19N A20N',
    exits: [15, 16],
    decks: [
      {
        deck: 'main',
        wing: [13, 20],
        plan: [
          room('wc', null, 'galley', true),
          part('business', 1, 4, 'AB/EF'),
          wall,
          part('comfort', 10, 12, 'ABC/DEF'),
          part('economy', 13, 33, 'ABC/DEF', { 33: 'ABC/' }),
          room('wc', null, 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'A321',
    codes: 'A321 A21N',
    exits: [23, 24],
    decks: [
      {
        deck: 'main',
        wing: [20, 28],
        plan: [
          room('wc', null, 'galley', true),
          part('business', 1, 5, 'AB/EF'),
          wall,
          part('comfort', 10, 20, 'ABC/DEF', { 10: 'ABC/*' }),
          part('economy', 21, 39, 'ABC/DEF', { 39: 'ABC/' }),
          room('wc', null, 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'A330',
    codes: 'A332 A333 A338 A339',
    exits: [42],
    decks: [
      {
        deck: 'main',
        wing: [30, 42],
        plan: [
          room('wc', 'galley', null, true),
          part('business', 1, 8, 'A/DG/K', { 8: 'A//' }),
          room('wc', 'galley', null, true),
          part('comfort', 20, 23, 'AC/DEG/HK'),
          wall,
          part('economy', 30, 41, 'AC/DEFG/HK'),
          room('wc', 'wc2', 'wc', true),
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
    decks: [
      {
        deck: 'main',
        wing: [20, 34],
        plan: [
          room('wc', 'galley', null, true),
          part('business', 1, 11, 'A/DG/K'),
          room('wc', 'galley', 'wc', true),
          part('business', 15, 17, 'A/DG/K'),
          wall,
          part('comfort', 20, 26, 'AC/DEFG/HK'),
          wall,
          part('economy', 30, 35, 'ABC/DFG/HJK'),
          room('wc', 'wc2', 'wc', true),
          part('economy', 40, 59, 'ABC/DFG/HJK', { 40: 'ABC//HJK', 58: '/DFG/', 59: '/DFG/' }),
          room('wc', 'galley', 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'B787',
    codes: 'B788 B789 B78X',
    exits: [28],
    decks: [
      {
        deck: 'main',
        wing: [15, 26],
        plan: [
          room('wc', 'galley', null, true),
          part('business', 1, 8, 'A/DG/K', { 1: 'A//K' }),
          room('wc', 'galley', 'wc', true),
          part('business', 9, 11, 'A/DG/K', { 11: 'A//K' }),
          wall,
          part('comfort', 15, 16, 'AC/DEG/HK'),
          wall,
          part('economy', 20, 27, 'ABC/DFG/HJK'),
          room('wc', 'wc', 'wc', true),
          part('economy', 28, 42, 'ABC/DFG/HJK', { 28: 'ABC//HJK', 41: '*/DFG/*', 42: '/DFG/' }),
          room(null, 'galley', null, true),
        ],
      },
    ],
  },
  {
    family: 'B777-200',
    codes: 'B772 B77L',
    exits: [30],
    decks: [
      {
        deck: 'main',
        wing: [15, 29],
        plan: [
          room('wc', 'galley', 'wc', true),
          part('business', 1, 9, 'A/DG/K', { 1: 'A//K' }),
          room('wc', 'galley', null, true),
          part('business', 10, 14, 'A/DG/K', { 13: null, 14: 'A//K' }),
          wall,
          part('comfort', 15, 19, 'AC/DEFG/HK'),
          wall,
          part('economy', 25, 29, 'ABC/DEFG/HJK'),
          room('wc', 'wc', 'wc', true),
          part('economy', 30, 44, 'ABC/DEFG/HJK', { 30: 'ABC//HJK', 43: '/DEFG/', 44: '/DEFG/' }),
          room('wc', 'galley', 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'B777-300',
    codes: 'B773 B77W',
    exits: [30],
    decks: [
      {
        deck: 'main',
        wing: [17, 30],
        plan: [
          room('wc', 'galley', 'wc', true),
          part('first', 1, 2, 'A/DG/K'),
          room(null, 'galley', null),
          part('business', 5, 6, 'A/DG/K'),
          room('wc', 'galley', 'wc', true),
          part('business', 7, 16, 'A/DG/K'),
          room('wc', 'galley', 'wc', true),
          part('business', 17, 20, 'A/DG/K'),
          wall,
          part('comfort', 25, 27, 'AC/DEFG/HK'),
          room(null, 'wc', null, true),
          part('economy', 30, 42, 'ABC/DEFG/HJK', {
            30: 'ABC//HJK',
            40: 'AC/DEFG/HK',
            41: 'AC/DEFG/HK',
            42: '/DEFG/',
          }),
          room('wc', 'wc', 'wc', true),
        ],
      },
    ],
  },
  {
    family: 'B747',
    codes: 'B741 B742 B743 B744 B748 B74S',
    exits: [36],
    decks: [
      {
        deck: 'main',
        wing: [17, 30],
        plan: [
          part('first', 1, 3, 'A/DG/K', { 1: 'A//K', 2: 'A//K' }),
          room('wc', null, 'wc', true),
          part('business', 4, 9, 'AC/DG/HK'),
          room('wc', 'galley', 'wc', true),
          part('business', 10, 11, 'AC/DG/HK'),
          wall,
          part('economy', 16, 20, 'ABC/DEFG/HJK', { 16: '/DEFG/' }),
          wall,
          part('comfort', 21, 21, 'AC/DEFG/HK', { 21: '/DEFG/' }),
          room('wc', 'galley', 'wc', true),
          part('comfort', 22, 25, 'AC/DEFG/HK', { 25: '/DEFG/' }),
          wall,
          part('economy', 27, 35, 'ABC/DEFG/HJK', { 27: '/DEFG/' }),
          room(null, 'galley', null, true),
          part('economy', 36, 49, 'ABC/DEFG/HJK', {
            44: 'AC/DEFG/HK',
            45: 'AC/DEFG/HK',
            46: 'AC/DEFG/HK',
            47: '/DEFG/',
            48: '/DEFG/',
            49: '/DEFG/',
          }),
          room('wc', 'wc2', 'wc', true),
        ],
      },
      {
        deck: 'upper',
        wing: null,
        plan: [
          room('wc', null, 'wc', true),
          part('business', 81, 88, 'AC/HK'),
          room('wc', null, 'galley'),
        ],
      },
    ],
  },
  {
    family: 'A380',
    codes: 'A388',
    exits: [52, 67, 78],
    decks: [
      {
        deck: 'main',
        wing: [52, 66],
        plan: [
          room('wc', 'galley', 'wc', true),
          part('comfort', 33, 40, 'AC/DEFG/HK', { 33: '/DEFG/', 40: '/DEFG/' }),
          room('wc', 'galley', null, true),
          part('economy', 52, 66, 'ABC/DEFG/HJK', { 52: 'ABC//HJK', 66: '/DEFG/HJK' }),
          room('wc', 'wc', 'wc', true),
          part('economy', 67, 77, 'ABC/DEFG/HJK', { 67: 'ABC//HJK' }),
          room(null, 'galley', null, true),
          part('economy', 78, 88, 'ABC/DEFG/HJK', { 86: '/DEFG/', 87: '/DEFG/', 88: '/DEFG/' }),
          room('wc', 'wc2', 'wc', true),
        ],
      },
      {
        deck: 'upper',
        wing: [11, 19],
        plan: [
          room('wc', 'galley', 'wc', true),
          part('first', 1, 4, 'A/DG/K', { 1: 'A//K' }),
          room('wc', 'galley', null),
          part('business', 6, 15, 'A/DG/K', { 6: 'A//K' }),
          room(null, 'galley', null, true),
          part('business', 16, 26, 'A/DG/K', { 16: 'A//K', 17: 'A//K', 26: 'A//K' }),
          room('wc', 'wc2', 'wc', true),
        ],
      },
    ],
  },
];

function expandRow(number, cabin, letters, exit) {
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
      return { id: number + letter, cabin, attributes };
    });
  });
  return { number, exit, blocks, wc: groups.map((group) => group === '*') };
}

function expandLayout({ family, exits, decks }) {
  const sections = new Map();
  const drawn = decks.map(({ deck, wing, plan }) => ({
    deck,
    wing,
    plan: plan.map((item) => {
      if (!item.cabin) return item;
      const { cabin, from, to, letters, cut } = item;
      const rows = [];
      for (let number = from; number <= to; number++) {
        const own = Object.hasOwn(cut, number) ? cut[number] : letters;
        if (own !== null) rows.push(expandRow(number, cabin, own, exits.includes(number)));
      }
      if (!sections.has(cabin)) sections.set(cabin, []);
      sections.get(cabin).push(...rows);
      return { cabin, letters, rows };
    }),
  }));
  const order = ['first', 'business', 'comfort', 'economy'].filter((cabin) => sections.has(cabin));
  return {
    family,
    version: 2,
    // The service looks for a seat in the only section of its class.
    sections: order.map((cabin) => ({ cabin, rows: sections.get(cabin) })),
    decks: drawn,
  };
}

const cabinByCode = new Map(
  layouts.flatMap((source) => {
    const layout = expandLayout(source);
    return source.codes.split(' ').map((code) => [code, layout]);
  }),
);

export function resolveCabinLayout(reportedAircraft) {
  if (typeof reportedAircraft !== 'string') return null;
  return cabinByCode.get(reportedAircraft.trim().toUpperCase()) ?? null;
}
