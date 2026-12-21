// Original simulator layouts. Publish a new version when any seat or cabin position changes.
const layouts = [
  {
    family: 'B737',
    codes: 'B731 B732 B733 B734 B735 B736 B737 B738 B739 B37M B38M B39M B3XM',
    classes: [
      ['business', 3, 'AB/EF'],
      ['comfort', 6, 'ABC/DEF'],
      ['economy', 25, 'ABC/DEF'],
    ],
    wings: [9, 16],
    exits: [11],
    wc: [
      [1, 'left'],
      [26, 'both'],
    ],
  },
  {
    family: 'B777-200',
    codes: 'B772 B77L',
    classes: [
      ['business', 7, 'A/DG/K'],
      ['comfort', 11, 'AC/DEFG/HK'],
      ['economy', 34, 'ABC/DEFG/HJK'],
    ],
    wings: [12, 24],
    exits: [8, 24],
    wc: [
      [1, 'left'],
      [24, 'both'],
      [35, 'both'],
    ],
  },
  {
    family: 'B777-300',
    codes: 'B773 B77W',
    classes: [
      ['first', 2, 'A/DG/K'],
      ['business', 10, 'A/DG/K'],
      ['comfort', 14, 'AC/DEFG/HK'],
      ['economy', 43, 'ABC/DEFG/HJK'],
    ],
    wings: [15, 29],
    exits: [11, 29],
    wc: [
      [1, 'left'],
      [29, 'both'],
      [44, 'both'],
    ],
  },
  {
    family: 'B787',
    codes: 'B788 B789 B78X',
    classes: [
      ['business', 7, 'A/DG/K'],
      ['comfort', 11, 'AC/DFG/HK'],
      ['economy', 35, 'ABC/DFG/HJK'],
    ],
    wings: [13, 25],
    exits: [8, 25],
    wc: [
      [1, 'left'],
      [25, 'both'],
      [36, 'both'],
    ],
  },
  {
    family: 'A320',
    codes: 'A318 A319 A320 A19N A20N',
    classes: [
      ['business', 3, 'AB/EF'],
      ['comfort', 6, 'ABC/DEF'],
      ['economy', 23, 'ABC/DEF'],
    ],
    wings: [8, 15],
    exits: [10],
    wc: [
      [1, 'left'],
      [24, 'both'],
    ],
  },
  {
    family: 'A321',
    codes: 'A321 A21N',
    classes: [
      ['business', 4, 'AB/EF'],
      ['comfort', 8, 'ABC/DEF'],
      ['economy', 33, 'ABC/DEF'],
    ],
    wings: [11, 22],
    exits: [12, 21],
    wc: [
      [1, 'left'],
      [34, 'both'],
    ],
  },
  {
    family: 'A330',
    codes: 'A332 A333 A338 A339',
    classes: [
      ['business', 7, 'A/DG/K'],
      ['comfort', 11, 'AC/DEFG/HK'],
      ['economy', 36, 'AC/DEFG/HK'],
    ],
    wings: [13, 25],
    exits: [8, 25],
    wc: [
      [1, 'left'],
      [25, 'both'],
      [37, 'both'],
    ],
  },
  {
    family: 'A350',
    codes: 'A359 A35K',
    classes: [
      ['first', 2, 'A/DG/K'],
      ['business', 10, 'A/DG/K'],
      ['comfort', 14, 'AC/DEFG/HK'],
      ['economy', 44, 'ABC/DFG/HJK'],
    ],
    wings: [15, 30],
    exits: [11, 30],
    wc: [
      [1, 'left'],
      [30, 'both'],
      [45, 'both'],
    ],
  },
  {
    family: 'B747',
    codes: 'B741 B742 B743 B744 B748 B74S',
    classes: [
      ['first', 2, 'A/DG/K'],
      ['business', 10, 'AC/DG/HK'],
      ['comfort', 20, 'AC/DEFG/HK'],
      ['economy', 52, 'ABC/DEFG/HJK'],
    ],
    wings: [20, 34],
    exits: [12, 34],
    wc: [
      [1, 'left'],
      [34, 'both'],
      [53, 'both'],
    ],
  },
  {
    family: 'A380',
    codes: 'A388',
    classes: [
      ['first', 3, 'A/DG/K'],
      ['business', 14, 'AC/DG/HK'],
      ['comfort', 26, 'AC/DEFG/HK'],
      ['economy', 60, 'ABC/DEFG/HJK'],
    ],
    wings: [22, 36],
    exits: [14, 36],
    wc: [
      [1, 'left'],
      [36, 'both'],
      [61, 'both'],
    ],
  },
];

function expandLayout({ family, classes, wings, exits, wc }) {
  let number = 0;
  const [wingStart, wingEnd] = wings;
  const sections = classes.map(([cabin, last, pattern]) => {
    const groups = pattern.split('/');
    const rows = [];
    while (number < last) {
      number++;
      const exit = exits.includes(number);
      const blocks = groups.map((group, block) =>
        Array.from(group, (letter, column) => {
          const lastBlock = block === groups.length - 1;
          const lastColumn = column === group.length - 1;
          const window = (block === 0 && column === 0) || (lastBlock && lastColumn);
          const aisle = (block > 0 && column === 0) || (!lastBlock && lastColumn);
          const attributes = [];
          if (window) attributes.push('window');
          if (aisle) attributes.push('aisle');
          if (!window && !aisle) attributes.push('standard');
          if (exit) attributes.push('exit');
          if (exit || cabin === 'comfort') attributes.push('extraLegroom');
          return { id: number + letter, cabin, attributes };
        }),
      );
      rows.push({ number, exit, wing: number >= wingStart && number <= wingEnd, blocks });
    }
    return { cabin, rows };
  });

  return { family, version: 1, sections, wings, wc, lastRow: number };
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
