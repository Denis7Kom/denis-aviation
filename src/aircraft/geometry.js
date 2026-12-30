import { letterMarks, liveryMarks } from './livery-marks.js';

/** Procedural meshes in metres: x = span, y = up, z = nose to tail. */
export function airframe(a) {
  if (!airframe.specs)
    airframe.specs = {
      B737: {
        narrow: true,
        engine: 1.0,
        engineY: -1.9,
        engineScale: 0.64,
        ex: 4.83,
        ez: -6.455,
        tail: 7.2,
        tip: 2.4,
        axles: 1,
        gearX: 2.86,
        gearZ: -0.125,
        ground: -3.17,
        tire: 0.48,
        noseTire: 0.34,
        noseGearD: 4.09,
        noseLength: 6.5,
        doors: [4.9, 14.8, 26.1],
        exits: [1],
        ru: 'Короткий фюзеляж · CFM56-7B · Винглеты · Выходы над крылом',
        en: 'Short fuselage · CFM56-7B · Blended winglets · Overwing exits',
      },
      A321: {
        narrow: true,
        engine: 1.055,
        engineY: -2.15,
        engineScale: 0.67,
        ex: 5.755,
        ez: -6.795,
        tail: 6.225,
        tip: 0.75,
        axles: 1,
        gearX: 3.795,
        gearZ: -0.285,
        ground: -3.7,
        tire: 0.52,
        noseTire: 0.36,
        noseGearD: 5.07,
        noseLength: 6.8,
        doors: [5.1, 13.9, 24.7, 36.2],
        ru: 'Удлинённый фюзеляж · CFM56-5B · Четыре пары дверей · Концевые шайбы',
        en: 'Stretched fuselage · CFM56-5B · Four door pairs · Wingtip fences',
      },
      B738: {
        narrow: true,
        engine: 1.0,
        engineY: -1.9,
        engineScale: 0.64,
        ex: 4.83,
        ez: -6.375,
        tail: 7.2,
        tip: 2.4,
        axles: 1,
        gearX: 2.86,
        gearZ: -0.045,
        ground: -3.17,
        tire: 0.48,
        noseTire: 0.34,
        noseGearD: 4.09,
        noseLength: 6.5,
        doors: [4.9, 17.35, 18.4, 31.95],
        exits: [1, 2],
        cargo: [9.6, 27.6],
        ru: 'Средний фюзеляж · CFM56-7B · Винглеты · По два выхода над крылом',
        en: 'Mid-length fuselage · CFM56-7B · Blended winglets · Two overwing exits per side',
      },
      E190: {
        narrow: true,
        engine: 0.9,
        engineY: -1.72,
        engineScale: 0.6,
        ex: 4.45,
        ez: -5.1,
        tail: 6.04,
        tip: 1.9,
        axles: 1,
        gearX: 2.97,
        gearZ: -0.17,
        ground: -3.4,
        tire: 0.5,
        noseTire: 0.3,
        noseGearD: 4.1,
        noseLength: 6,
        slats: 3,
        doors: [5.4, 16.1, 28.4],
        exits: [1],
        cargo: [9.3, 25.4],
        windowY: 0.8,
        windowStep: 0.81,
        windowEnd: 8.9,
        doorY: 0.72,
        exitY: 0.72,
        ru: 'Два прохода кресел 2+2 · CF34-10E под крылом · Угловые винглеты',
        en: 'Four seats abreast · CF34-10E under the wing · Angled winglets',
      },
      CRJ7: {
        narrow: true,
        rear: true,
        airstair: true,
        engine: 0.78,
        engineY: 0.42,
        engineScale: 0.6,
        ex: 2.42,
        ez: 7.6,
        tail: 4.27,
        tip: 1.6,
        axles: 1,
        gearX: 2.05,
        gearZ: 2.3,
        ground: -2.85,
        tire: 0.42,
        noseTire: 0.22,
        noseGearD: 2.95,
        noseLength: 5,
        slats: 4,
        doors: [4.86, 17.05],
        exits: [1],
        cargo: [21.6],
        windowY: 0.34,
        windowStep: 0.81,
        windowEnd: 8.9,
        doorY: 0.22,
        exitY: 0.1,
        ru: 'Двигатели CF34-8C на хвосте · Т-образное оперение · Винглеты',
        en: 'CF34-8C engines on the tail · T-tail · Winglets',
      },
      B77W: {
        wingZ: -4.6,
        noseGearD: 5.88,
        engine: 2.04,
        ex: 10.6,
        ez: -7.5,
        tail: 10.8,
        tip: 0,
        axles: 3,
        gearX: 5.5,
        gearZ: 4.8,
        ground: -5.65,
        tire: 0.69,
        fin: 11.4,
        noseLength: 9.2,
        doors: [6.1, 17.3, 31.1, 48.2, 63.2],
        exits: [2],
        ru: 'Стреловидные законцовки · Крупные GE90 · 6 колёс на основной стойке',
        en: 'Raked wingtips · Large GE90 nacelles · 6-wheel main bogies',
      },
      A339: {
        wingZ: -5.6,
        noseGearD: 6.67,
        engine: 1.78,
        ex: 10.1,
        ez: -6.7,
        tail: 9.7,
        tip: 3.2,
        axles: 2,
        gearX: 5.3,
        gearZ: 5.8,
        ground: -5.2,
        tire: 0.64,
        fin: 10.1,
        noseLength: 8.8,
        doors: [5.85, 17.74, 35.96, 50.96],
        ru: 'Плавные винглеты · Trent 7000 · 4 колеса на основной стойке',
        en: 'Blended winglets · Trent 7000 · 4-wheel main bogies',
      },
      A332: {
        wingZ: -6.35,
        noseGearD: 6.67,
        engine: 1.43,
        ex: 9.7,
        ez: -6.3,
        tail: 9.7,
        tip: 1.6,
        axles: 2,
        gearX: 5.3,
        gearZ: 5.8,
        ground: -5.2,
        tire: 0.64,
        fin: 12.1,
        noseLength: 8.8,
        doors: [5.85, 14.55, 33.3, 46.6],
        exits: [2],
        ru: 'Короче A330-300 на пять метров · Выше киль · Угловые винглеты',
        en: 'Five metres shorter than the A330-300 · Taller fin · Angled winglets',
      },
      A333: {
        wingZ: -5.6,
        noseGearD: 6.67,
        engine: 1.43,
        ex: 9.7,
        ez: -6.3,
        tail: 9.7,
        tip: 1.6,
        axles: 2,
        gearX: 5.3,
        gearZ: 5.8,
        ground: -5.2,
        tire: 0.64,
        fin: 10.1,
        noseLength: 8.8,
        doors: [5.85, 17.74, 35.96, 50.96],
        ru: 'Угловые винглеты · Узкие гондолы · 4 колеса на основной стойке',
        en: 'Angled winglets · Slender nacelles · 4-wheel main bogies',
      },
      A35K: {
        wingZ: -4.5,
        noseGearD: 4.7,
        engine: 1.91,
        ex: 10.5,
        ez: -7.4,
        tail: 10.3,
        tip: 3.7,
        axles: 3,
        gearX: 5.365,
        gearZ: 4.8,
        ground: -5.55,
        tire: 0.69,
        fin: 10.6,
        noseLength: 10.2,
        doors: [6.82, 23.3, 42.38, 59.53],
        ru: 'Изогнутые законцовки · Маска кабины · 6 колёс на основной стойке',
        en: 'Curved wingtips · Cockpit mask · 6-wheel main bogies',
      },
    };
  const s = airframe.specs[a.code];
  // The wing, its engines and the main gear keep their distance from each other and stand where
  // the wheelbase puts them (DA-FR-353).
  if (s.wingZ && !s.nose) {
    s.ez += s.wingZ;
    s.gearZ += s.wingZ;
  }
  if (a.code === 'E190' && !s.nose) {
    // By side photographs of the E190 and its published length, span, height and wheel track.
    s.nose = [
      [0, 0.025, -0.52, -0.57],
      [0.15, 0.3, -0.28, -0.85],
      [0.3, 0.42, -0.16, -0.98],
      [0.5, 0.55, -0.03, -1.1],
      [0.75, 0.68, 0.1, -1.2],
      [1, 0.8, 0.23, -1.29],
      [1.5, 0.99, 0.5, -1.42],
      [2, 1.15, 0.92, -1.51],
      [2.5, 1.28, 1.25, -1.58],
      [3, 1.38, 1.45, -1.63],
      [4, 1.47, 1.62, -1.67],
      [5, 1.5, 1.675, -1.675],
      [6, 1.505, 1.675, -1.675],
    ];
    s.bodyVertical = 1.675 / a.r;
    s.tailStart = 25.5;
    s.tailEnd = 0.95;
    s.aft = [
      [25.5, 1.505, 1.675, -1.675],
      [28, 1.42, 1.675, -1.33],
      [30.5, 1.15, 1.65, -0.72],
      [33, 0.74, 1.5, 0.02],
      [35, 0.36, 1.25, 0.5],
      [36.24, 0.16, 1.1, 0.78],
    ];
    // The E190 has four cockpit windows: two windscreens and one pane on each side.
    s.cockpit = [
      [
        [null, 2.46],
        [1.1, 2.68],
        [0.66, 2.36],
        [null, 1.78],
      ],
      [
        [1.08, 2.79],
        [1.05, 3.25],
        [0.6, 3.2],
        [0.65, 2.47],
      ],
    ];
    s.fin = 7.17;
    s.finSections = [
      [1.3, 8.8, 7.75, 0.24],
      [1.7, 6.8, 5.7, 0.36],
      [2.3, 5.95, 4.85, 0.33],
      [6.9, 2.35, 1.75, 0.12],
      [7.17, 2.1, 1.45, 0.04],
    ];
    s.stabilizer = [
      [0.5, 0.85, 5.2, 3.3, 0.24],
      [2.6, 1.05, 3.95, 2.45, 0.18],
      [5.6, 1.34, 2.05, 1.3, 0.08],
      [6.04, 1.38, 1.75, 0.8, 0.025],
    ];
  }
  if (a.code === 'CRJ7' && !s.nose) {
    s.nose = [
      [0, 0.025, -0.62, -0.66],
      [0.15, 0.22, -0.45, -0.85],
      [0.3, 0.3, -0.38, -0.93],
      [0.5, 0.41, -0.28, -1.0],
      [0.75, 0.53, -0.16, -1.07],
      [1, 0.64, -0.04, -1.13],
      [1.5, 0.83, 0.2, -1.21],
      [2, 0.98, 0.52, -1.27],
      [2.5, 1.1, 0.88, -1.31],
      [3, 1.2, 1.1, -1.335],
      [4, 1.31, 1.29, -1.345],
      [5, 1.345, 1.345, -1.345],
    ];
    s.bodyVertical = 1;
    s.tailStart = 22;
    s.tailEnd = 0.5;
    s.aft = [
      [22, 1.345, 1.345, -1.345],
      [24.5, 1.3, 1.345, -1.2],
      [26.5, 1.12, 1.3, -0.8],
      [28.5, 0.8, 1.15, -0.25],
      [30.2, 0.42, 0.9, 0.1],
      [31.2, 0.2, 0.72, 0.3],
    ];
    // So has the CRJ700, with a side pane that is longer and lies lower.
    s.cockpit = [
      [
        [null, 2.32],
        [0.82, 2.5],
        [0.41, 2.12],
        [null, 1.56],
      ],
      [
        [0.79, 2.61],
        [0.76, 3.25],
        [0.38, 3.23],
        [0.4, 2.23],
      ],
    ];
    s.fin = 4.72;
    s.finSections = [
      [0.85, 7.1, 5.6, 0.2],
      [1.3, 5.5, 3.9, 0.3],
      [1.8, 5.0, 3.5, 0.28],
      [4.5, 2.55, 2.45, 0.2],
      [4.72, 2.35, 2.4, 0.08],
    ];
    s.stabilizer = [
      [0.02, 4.72, 2.75, 2.5, 0.2],
      [1.6, 4.67, 1.75, 1.95, 0.15],
      [3.95, 4.6, 0.3, 1.15, 0.07],
      [4.27, 4.59, 0.05, 0.9, 0.025],
    ];
  }
  if (s.narrow && !s.nose) {
    // The 737-800 is the 737-700 with two plugs: 3.00 m ahead of the wing and 2.84 m behind it.
    const b = a.code.startsWith('B73'),
      plug = a.code === 'B738' ? 5.84 : 0;
    // Independent 737NG and A321ceo silhouettes, traced against the side and
    // plan views in Boeing D6-58325-7 rev C and Airbus A321 ACP Dec 2023.
    // Each station is [distance from nose, half-width, crown, belly] in metres.
    s.bodyVertical = b ? 2.005 / a.r : 2.07 / a.r;
    s.nose = b
      ? [
          [0, 0.025, -0.45, -0.5],
          [0.15, 0.27, -0.17, -0.85],
          [0.3, 0.38, -0.04, -1.01],
          [0.5, 0.49, 0.09, -1.16],
          [0.75, 0.63, 0.31, -1.32],
          [1, 0.76, 0.5, -1.45],
          [1.4, 0.94, 0.77, -1.61],
          [1.8, 1.085, 1.1, -1.75],
          [2.2, 1.23, 1.48, -1.86],
          [2.6, 1.35, 1.68, -1.95],
          [3.2, 1.48, 1.81, -2.005],
          [4, 1.66, 1.91, -2.005],
          [5, 1.8, 1.98, -2.005],
          [6, 1.875, 2.005, -2.005],
          [6.5, 1.88, 2.005, -2.005],
        ]
      : [
          [0, 0.025, -0.58, -0.63],
          [0.15, 0.34, -0.14, -1.08],
          [0.3, 0.49, -0.015, -1.2],
          [0.5, 0.65, 0.11, -1.33],
          [0.75, 0.78, 0.24, -1.43],
          [1, 0.91, 0.36, -1.55],
          [1.5, 1.13, 0.64, -1.71],
          [2, 1.33, 1.14, -1.83],
          [2.5, 1.51, 1.43, -1.93],
          [3, 1.66, 1.62, -2.0],
          [4, 1.86, 1.87, -2.06],
          [5, 1.96, 2.02, -2.07],
          [6, 1.975, 2.07, -2.07],
          [6.8, 1.975, 2.07, -2.07],
        ];
    if (b)
      s.cockpit = [
        [
          [null, 1.96],
          [1.2, 2.25],
          [0.58, 1.74],
          [null, 1.22],
        ],
        [
          [1.22, 2.32],
          [1.23, 2.72],
          [0.4, 2.6],
          [0.58, 1.87],
        ],
        [
          [1.23, 2.8],
          [1.19, 3.36],
          [0.69, 3.34],
          [0.4, 2.69],
        ],
      ];
    s.tailStart = b ? 23.0 + plug : 33.2;
    s.tailEnd = b ? 1.68 : 1.28;
    s.fin = b ? 9.4 : 8.06;
    // The crown stays nearly level as the belly rises into the APU cone.
    // A 737's short, raised cone differs from the longer A321 tail taper.
    s.aft = b
      ? [
          [23, 1.88, 2.005, -2.005],
          [25, 1.78, 2.005, -1.73],
          [27, 1.51, 1.99, -1.18],
          [29, 1.12, 1.97, -0.41],
          [31, 0.65, 1.92, 0.58],
          [32.6, 0.31, 1.88, 1.28],
          [33.63, 0.18, 1.86, 1.5],
        ].map(([d, ...section]) => [d + plug, ...section])
      : [
          [33.2, 1.975, 2.07, -2.07],
          [35.5, 1.78, 2.07, -1.64],
          [38, 1.43, 2.055, -0.98],
          [40.5, 0.95, 2.0, -0.16],
          [42.6, 0.5, 1.79, 0.62],
          [44.51, 0.2, 1.48, 1.08],
        ];
    s.finSections = b
      ? [
          [1.55, 10.6, 9.95, 0.28],
          [1.95, 8.45, 7.8, 0.43],
          [2.35, 6.8, 6.2, 0.44],
          [3.25, 6.2, 5.7, 0.38],
          [7.9, 3.15, 2.65, 0.16],
          [9.25, 2.17, 1.87, 0.075],
          [9.4, 2.0, 1.65, 0.04],
        ]
      : [
          [1.55, 9.7, 9.05, 0.38],
          [2.07, 8.5, 7.85, 0.45],
          [2.65, 7.5, 6.85, 0.42],
          [3.5, 6.85, 6.15, 0.34],
          [6.9, 3.7, 3.03, 0.15],
          [7.94, 2.64, 2.03, 0.07],
          [8.06, 2.49, 1.84, 0.04],
        ];
    s.stabilizer = b
      ? [
          [0.75, 1.44, 7.75, 4.8, 0.38],
          [2.8, 1.7, 6.3, 3.7, 0.29],
          [6.65, 2.15, 2.38, 1.45, 0.1],
          [7.175, 2.2, 2.1, 0.77, 0.028],
        ]
      : [
          [0.8, 1.05, 7.75, 4.7, 0.36],
          [2.8, 1.3, 6.0, 3.55, 0.27],
          [5.75, 1.68, 2.6, 1.5, 0.085],
          [6.225, 1.75, 2.1, 0.8, 0.027],
        ];
  }

  if (!s.nose) {
    const boeing = a.code === 'B77W',
      xwb = a.code === 'A35K';
    // Side and plan silhouettes sampled from the Boeing/Airbus airport
    // planning drawings and A350 photo contours. Units: distance, half-width, top, belly.
    s.nose = boeing
      ? [
          [0, 0.025, -0.5, -0.55],
          [0.25, 0.48, 0.04, -1.17],
          [0.5, 0.68, 0.2, -1.33],
          [1, 1.07, 0.52, -1.57],
          [1.5, 1.31, 1.01, -1.81],
          [2, 1.55, 1.41, -1.97],
          [2.5, 1.71, 1.65, -2.13],
          [3, 1.95, 1.89, -2.29],
          [3.5, 2.11, 2.05, -2.46],
          [4, 2.27, 2.29, -2.54],
          [5, 2.5, 2.54, -2.78],
          [6, 2.74, 2.78, -2.94],
          [7, 2.98, 2.94, -3.007],
          [8, 3.1, 3.007, -3.007],
          [9.2, 3.1, 3.007, -3.007],
        ]
      : xwb
        ? [
            [0, 0.025, -1.14, -1.19],
            [0.25, 0.45, -0.77, -1.56],
            [0.5, 0.65, -0.52, -1.74],
            [1, 1.02, -0.05, -2.05],
            [1.5, 1.3, 0.34, -2.28],
            [2, 1.54, 0.72, -2.45],
            [2.8, 1.91, 1.45, -2.62],
            [3.8, 2.25, 2.1, -2.74],
            [5, 2.6, 2.55, -2.82],
            [6.5, 2.84, 2.82, -2.89],
            [8, 2.96, 2.89, -2.89],
            [10.2, 2.98, 2.8906, -2.8906],
          ]
        : [
            [0, 0.025, -0.32, -0.37],
            [0.25, 0.47, 0.16, -0.88],
            [0.5, 0.65, 0.36, -1.07],
            [1, 0.93, 0.55, -1.33],
            [1.5, 1.16, 0.88, -1.52],
            [2, 1.4, 1.32, -1.72],
            [2.5, 1.58, 1.66, -1.91],
            [3, 1.77, 1.89, -2.04],
            [3.5, 1.91, 2.04, -2.17],
            [4, 2.05, 2.17, -2.3],
            [5, 2.33, 2.43, -2.43],
            [6, 2.51, 2.56, -2.63],
            [7, 2.65, 2.69, -2.69],
            [8, 2.79, 2.7354, -2.7354],
            [8.8, 2.82, 2.7354, -2.7354],
          ];
    s.tailStart = a.len - (boeing ? 18.0 : xwb ? 18.8 : 16.3);
    s.tailEnd = boeing ? 1.32 : xwb ? 1.24 : 1.12;
    s.fin = boeing ? 12.87 : xwb ? 11.5 : 11.5;
    s.finSections = boeing
      ? [
          [2.55, 14.4, 13.3, 0.63],
          [3.05, 12.1, 10.9, 0.62],
          [4.25, 10.2, 8.9, 0.5],
          [8.5, 6.45, 5.4, 0.3],
          [12.55, 2.75, 1.65, 0.095],
          [12.87, 2.35, 1.28, 0.055],
        ]
      : xwb
        ? [
            [2.4, 14.5, 13.3, 0.61],
            [2.95, 12.3, 11, 0.57],
            [4.15, 10.55, 9.2, 0.47],
            [7.9, 6.45, 5.8, 0.27],
            [11.3, 2.65, 2.0, 0.09],
            [11.5, 2.35, 1.72, 0.05],
          ]
        : [
            [2.28, 12.9, 11.9, 0.59],
            [2.8, 11.15, 10.1, 0.54],
            [3.7, 9.95, 8.9, 0.46],
            [7.7, 6.2, 5.65, 0.27],
            [11.32, 2.55, 2.17, 0.09],
            [11.5, 2.35, 1.88, 0.05],
          ];
    s.stabilizer = boeing
      ? [
          [1.2, 1.32, 12.3, 8.2, 0.34],
          [4.1, 1.73, 9.4, 6.05, 0.26],
          [9.7, 2.57, 3.75, 1.8, 0.085],
          [10.76, 2.72, 2.8, 0.8, 0.025],
        ]
      : xwb
        ? [
            [1.1, 1.45, 12.7, 8.1, 0.32],
            [4.1, 1.9, 9.55, 5.8, 0.24],
            [9.45, 2.7, 3.9, 1.7, 0.075],
            [10.0, 2.8, 3.3, 0.92, 0.022],
          ]
        : [
            [1.1, 1.16, 11.0, 7.35, 0.3],
            [3.7, 1.57, 8.55, 5.15, 0.23],
            [8.9, 2.39, 3.25, 1.6, 0.075],
            [9.7, 2.52, 2.75, 0.82, 0.022],
          ];
    if (a.code === 'A332') {
      // The shorter fuselage has a fin 0.6 m taller.
      s.fin = 12.1;
      s.finSections = s.finSections.map(([y, ...q]) => [2.28 + ((y - 2.28) * 9.82) / 9.22, ...q]);
    }
    // A finite-thickness root and forward maximum thickness keep the tail
    // from reading as a pair of flat cards in front and rear views.
    s.finSections = s.finSections.map((q) => [q[0], q[1], q[2], q[3] * 1.35]);
    s.stabilizer = s.stabilizer.map((q) => [q[0], q[1], q[2], q[3], q[4] * 1.4]);
  }
  return s;
}

export function wingGeometry(a) {
  const spec = airframe(a);
  if (spec.wing) return spec.wing;
  const finish = (stations, nav, tip) =>
    (spec.wing = {
      stations,
      nav,
      tip,
      fractions: [0, 0.012, 0.035, 0.075, 0.16, 0.38, 0.56, 0.7, 0.72, 0.86, 0.94, 1],
      point(s, f, sign = 1, side = 1) {
        const thickness =
          2.969 * Math.sqrt(f) -
          1.26 * f -
          3.516 * f * f +
          2.843 * f * f * f -
          1.036 * f * f * f * f;
        const camber = 0.12 * Math.sin(Math.PI * f);
        return [sign * s[0], s[1] + (camber + side * thickness) * s[4], s[2] + f * s[3]];
      },
    });
  if (spec.narrow) {
    const stations =
      {
        E190: [
          [a.r * 0.66, -0.85, -4.3, 6.3, 0.34],
          [4.45, -0.55, -2.2, 4.3, 0.24],
          [9.3, 0, 0.55, 2.85, 0.14],
          [12.6, 0.42, 2.45, 1.85, 0.07],
          [13.35, 0.55, 2.9, 1.55, 0.05],
          [13.75, 0.85, 3.15, 1.25, 0.04],
          [14.1, 1.6, 3.6, 0.85, 0.028],
          [14.36, 2.6, 4.15, 0.4, 0.015],
        ],
        CRJ7: [
          [a.r * 0.66, -0.95, -1.5, 5.6, 0.3],
          [3.3, -0.72, 0.1, 3.9, 0.2],
          [7.2, -0.3, 2.0, 2.5, 0.12],
          [10.1, 0.02, 3.45, 1.55, 0.06],
          [10.75, 0.12, 3.8, 1.3, 0.045],
          [11.05, 0.4, 4.0, 1.1, 0.035],
          [11.35, 1.0, 4.4, 0.75, 0.024],
          [11.62, 1.75, 4.95, 0.35, 0.012],
        ],
      }[a.code] ||
      (a.code.startsWith('B73')
        ? [
            [a.r * 0.66, -0.66, -5.1, 7.1, 0.35],
            [4.83, -0.39, -3.65, 5.25, 0.27],
            [11.2, 0.15, -0.1, 3.15, 0.15],
            [16.3, 0.86, 3.5, 1.65, 0.07],
            [17.05, 1.07, 4.08, 1.38, 0.045],
            [17.38, 1.45, 4.3, 1.21, 0.037],
            [17.65, 2.25, 4.63, 0.86, 0.026],
            [17.83, 3.18, 4.96, 0.55, 0.018],
            [17.9, 3.5, 5.12, 0.3, 0.012],
          ]
        : [
            [a.r * 0.66, -0.72, -5.5, 7.5, 0.38],
            [5.755, -0.37, -3.45, 5.2, 0.28],
            [11.4, 0.21, -0.18, 2.9, 0.15],
            [15.8, 0.76, 2.82, 1.72, 0.07],
            [16.78, 0.91, 3.47, 1.22, 0.041],
            [17.05, 0.95, 3.64, 0.82, 0.025],
          ]);
    return finish(stations, stations[4], stations.at(-1));
  }
  const b = a.span / 2,
    s = airframe(a),
    root = a.code === 'B77W' ? -9.8 : a.code === 'A35K' ? -9 : -8;
  let stations = [
    [a.r * 0.65, -0.85, root, 16, 0.66],
    [b * 0.3, -0.55, -4.6, 10.8, 0.46],
    [b * 0.64, 0.25, 2.7, 6, 0.22],
  ];
  if (a.code === 'B77W')
    stations.push(
      [b * 0.86, 1.25, 8.1, 3.4, 0.12],
      [b * 0.94, 1.7, 11.1, 1.8, 0.06],
      [b, 1.95, 14.2, 0.32, 0.02],
    );
  else if (a.code === 'A333' || a.code === 'A332')
    stations.push(
      [b * 0.89, 1.25, 9.1, 2.7, 0.09],
      [b * 0.955, 1.6, 10.9, 2, 0.055],
      [b * 0.98, 2.25, 11.8, 1.45, 0.04],
      [b, 3.25, 12.8, 0.72, 0.025],
    );
  else if (a.code === 'A339')
    stations.push(
      [b * 0.86, 1.3, 8.5, 3, 0.1],
      [b * 0.925, 1.75, 10.5, 2.25, 0.075],
      [b * 0.963, 2.25, 11.6, 1.8, 0.06],
      [b * 0.985, 3.0, 12.5, 1.25, 0.04],
      [b * 0.997, 4.0, 13.2, 0.8, 0.025],
      [b, 4.9, 13.8, 0.38, 0.015],
    );
  else
    stations.push(
      [b * 0.85, 1.5, 8, 3.2, 0.11],
      [b * 0.91, 2.05, 9.7, 2.55, 0.08],
      [b * 0.95, 2.7, 10.8, 2, 0.06],
      [b * 0.977, 3.5, 11.8, 1.45, 0.04],
      [b * 0.993, 4.5, 12.9, 0.9, 0.025],
      [b, 5.25, 13.8, 0.36, 0.015],
    );
  stations = stations.map(([x, y, z, ...q]) => [x, y, z + spec.wingZ, ...q]);
  const nav = stations[a.code === 'B77W' ? stations.length - 1 : 4];
  return finish(stations, nav, stations[stations.length - 1]);
}

export function fuselageSection(a, z, theta = null, lift = 0) {
  const b737 = a.code.startsWith('B73'),
    bulge = a.code === 'B738' ? 13.8 : 10.8;
  if (theta !== null) {
    const q = fuselageSection(a, z),
      d = z + a.len / 2,
      v = Math.sin(theta),
      r = q.radius + lift;
    function cheek(d, v) {
      let x = Math.sqrt(Math.max(0, 1 - v * v));
      if (b737 && v > 0 && d > 1.05 && d < 4.6) {
        // The crown over the cockpit is flatter than a circle. The change is smooth in both
        // directions, so that no edge shows in the paint (DA-FR-380).
        const fade = Math.min(1, (d - 1.05) / 0.9, (4.6 - d) / 1.6);
        x -= 0.36 * v ** 6 * Math.sqrt(1 - Math.min(1, v)) * fade * fade * (3 - 2 * fade);
      }
      if (b737 && v < -0.12) {
        // A narrower lower cargo lobe and a shallow floor-level waist give
        // the 737 barrel its own section instead of an Airbus-like oval.
        const axial = Math.max(0, Math.min(1, (d - 4.6) / 2, (a.len - 6.13 - d) / 3)),
          t = Math.min(1, (-v - 0.12) / 0.88);
        x *= 1 - 0.055 * Math.sin(Math.PI * t) * axial;
      }
      if (b737 && v > -0.74 && v < 0.05 && d > bulge && d < bulge + 10) {
        const f = (d - bulge) / 10,
          h = (v + 0.74) / 0.79;
        x += 0.052 * Math.sin(Math.PI * f) ** 2 * Math.sin(Math.PI * h) ** 2;
      }
      return x;
    }
    let xx = cheek(d, v) * q.radius;
    if (b737 && v > 0 && d > 1.0 && d < 4.0) {
      const spec = airframe(a);
      // Cut actual flat windshield seats into the skin, rather than laying
      // flat glass across a curved body where its middle would disappear.
      if (!spec.cockpitSeats)
        spec.cockpitSeats = spec.cockpit.map((p) =>
          p.map(([y, dd]) => {
            const zz = -a.len / 2 + dd,
              s = fuselageSection(a, zz),
              vv = y === null ? Math.sin(1.54) : (y - s.center) / (s.radius * s.vertical);
            return [cheek(dd, vv) * s.radius, s.center + vv * s.radius * s.vertical, zz];
          }),
        );
      // Inside a pane the skin is its flat seat. Around it the skin keeps the step of the nearest
      // edge and loses it within REACH metres (DA-FR-380).
      const REACH = 0.4,
        yy = q.center + v * q.radius * q.vertical,
        inside = xx;
      let seat = null;
      for (const quad of spec.cockpitSeats)
        for (const ids of [
          [0, 1, 2],
          [0, 2, 3],
        ]) {
          const t = ids.map((i) => quad[i]);
          if (
            z < Math.min(t[0][2], t[1][2], t[2][2]) - REACH ||
            z > Math.max(t[0][2], t[1][2], t[2][2]) + REACH ||
            yy < Math.min(t[0][1], t[1][1], t[2][1]) - REACH ||
            yy > Math.max(t[0][1], t[1][1], t[2][1]) + REACH
          )
            continue;
          const [z0, y0] = [t[0][2], t[0][1]],
            den = (t[1][1] - y0) * (t[2][2] - z0) - (t[1][2] - z0) * (t[2][1] - y0);
          if (Math.abs(den) < 1e-9) continue;
          const depth = (zz, y) => {
            const b = ((y - y0) * (t[2][2] - z0) - (zz - z0) * (t[2][1] - y0)) / den,
              c = ((t[1][1] - y0) * (zz - z0) - (t[1][2] - z0) * (y - y0)) / den;
            return [b, c, t[0][0] + b * (t[1][0] - t[0][0]) + c * (t[2][0] - t[0][0])];
          };
          let [b, c, target] = depth(z, yy),
            away = 0;
          if (Math.min(1 - b - c, b, c) < 0) {
            away = Infinity;
            for (let i = 0; i < 3; i++) {
              const e = t[i],
                f = t[(i + 1) % 3],
                dz = f[2] - e[2],
                dy = f[1] - e[1],
                k = Math.max(
                  0,
                  Math.min(1, ((z - e[2]) * dz + (yy - e[1]) * dy) / (dz * dz + dy * dy)),
                ),
                far = Math.hypot(z - e[2] - k * dz, yy - e[1] - k * dy);
              if (far < away) {
                away = far;
                target = [e[2] + k * dz, e[1] + k * dy];
              }
            }
            if (away >= REACH) continue;
            const s = fuselageSection(a, target[0]),
              vv = (target[1] - s.center) / (s.radius * s.vertical),
              skin = cheek(target[0] + a.len / 2, Math.min(1, vv)) * s.radius;
            // A share of the width and not a distance: near the crown the hull is narrow.
            target = inside * Math.min(1, (depth(...target)[2] + 0.25) / (skin + 0.25));
          }
          if (away === 0) seat = Math.min(inside, target);
          const w = 1 - away / REACH;
          xx = Math.min(xx, inside + (target - inside) * w * w * (3 - 2 * w));
        }
      xx = seat ?? xx;
    }
    return [(Math.sign(Math.cos(theta)) * xx * r) / q.radius, q.center + v * r * q.vertical, z];
  }
  const d = Math.max(0, Math.min(a.len, z + a.len / 2)),
    spec = airframe(a),
    profile = spec.aft && d >= spec.tailStart ? spec.aft : spec.nose;
  if (d < spec.noseLength || (spec.aft && d >= spec.tailStart)) {
    let i = 1;
    while (i < profile.length - 1 && d > profile[i][0]) i++;
    const p = profile[i - 1],
      q = profile[i],
      // Along the nose the parameter is the square root of the distance: a radome is a blunt
      // paraboloid, and its tip stays round from every side (DA-FR-410). Cubic interpolation avoids
      // joins and overshoot; top and belly are shaped independently of width.
      along = profile === spec.nose ? Math.sqrt : (v) => v,
      h = along(q[0]) - along(p[0]),
      t = (along(d) - along(p[0])) / h;
    // Distances between the four profiles around the place, shared by all its curves.
    const knots = [i - 1, i, i + 1].map((j) =>
      j > 0 && j < profile.length ? along(profile[j][0]) - along(profile[j - 1][0]) : 1,
    );
    const value = (k) => {
      const chord = (j) => (profile[j][k] - profile[j - 1][k]) / knots[j - i + 1],
        slope = (j) => {
          if (j === 0) return chord(1);
          if (j === profile.length - 1) return 0;
          const v = chord(j),
            w = chord(j + 1);
          return v * w <= 0 ? 0 : (2 * v * w) / (v + w);
        };
      return (
        (2 * t * t * t - 3 * t * t + 1) * p[k] +
        (t * t * t - 2 * t * t + t) * h * slope(i - 1) +
        (-2 * t * t * t + 3 * t * t) * q[k] +
        (t * t * t - t * t) * h * slope(i)
      );
    };
    const radius = Math.max(0.025, value(1)),
      top = value(2),
      bottom = value(3);
    return { radius, center: (top + bottom) / 2, vertical: (top - bottom) / (2 * radius) };
  }
  const t = Math.max(0, (d - spec.tailStart) / (a.len - spec.tailStart)),
    s = t * t,
    tip = a.code === 'B77W' ? 0.32 : 0.28,
    radius = a.r * (1 - s) + tip * s,
    center = spec.tailEnd * t * t * (3 - 2 * t);
  return { radius, center, vertical: (spec.bodyVertical || 0.97) - 0.07 * s };
}

export function aircraftLightLayout(a) {
  const spec = airframe(a);
  if (spec.lights) return spec.lights;
  const half = a.len / 2,
    geo = wingGeometry(a),
    q = geo.nav,
    lamps = [];
  const add = (id, point, normal, color, group, size = 1.35, part = null) =>
    lamps.push({ id, point, normal, color, group, size, part });
  // Locate a lamp on an actual fixed lower-wing triangle. Using the same
  // diagonal as the renderer avoids floating fixtures on the swept wing.
  function wingMount(x, f, side = -1) {
    const stations = geo.stations;
    let k = 1;
    while (k < stations.length - 1 && x > stations[k][0]) k++;
    const p = stations[k - 1],
      q = stations[k],
      w = (x - p[0]) / (q[0] - p[0]),
      j = geo.fractions.findIndex((value) => value >= f),
      lo = geo.fractions[Math.max(0, j - 1)],
      hi = geo.fractions[j],
      u = (f - lo) / (hi - lo),
      at = (s, t) => geo.point(s, t, 1, side),
      corners = [at(p, lo), at(q, lo), at(q, hi), at(p, hi)],
      indices = u <= w ? [0, 1, 2] : [0, 2, 3],
      weights = u <= w ? [1 - w, w - u, u] : [1 - u, w, u - w],
      v = indices.map((i) => corners[i]),
      anchor = [0, 1, 2].map((i) => v.reduce((s, p, k) => s + p[i] * weights[k], 0)),
      a1 = v[1].map((x, i) => x - v[0][i]),
      b1 = v[2].map((x, i) => x - v[0][i]),
      n = [
        a1[1] * b1[2] - a1[2] * b1[1],
        a1[2] * b1[0] - a1[0] * b1[2],
        a1[0] * b1[1] - a1[1] * b1[0],
      ],
      len = Math.hypot(...n),
      normal = n.map((x) => (x / len) * (n[1] * side < 0 ? -1 : 1));
    return { point: anchor.map((x, i) => x + normal[i] * 0.018), normal };
  }

  for (const sign of [-1, 1]) {
    // The nose is at negative z, so that the left wing of the pilot is at positive x (DA-FR-319).
    const side = sign > 0 ? 'left' : 'right';
    const tipMount = (f) => {
      const mount = wingMount(q[0] - 0.035, f, 1);
      return {
        point: [sign * mount.point[0], mount.point[1], mount.point[2]],
        normal: [sign * mount.normal[0], mount.normal[1], mount.normal[2]],
      };
    };
    const navMount = tipMount(0.16),
      rearMount = tipMount(0.92),
      strobeMount = tipMount(0.68);
    add(
      'nav-' + side,
      navMount.point,
      [sign * 0.65, 0.12, -0.45],
      side === 'left' ? '#ff4358' : '#57e58a',
      'navigation',
    );
    lamps.at(-1).housingNormal = navMount.normal;
    add(
      'rear-nav-' + side,
      rearMount.point,
      [sign * 0.35, 0.1, 0.8],
      '#e8f4ff',
      'navigation',
      1.05,
    );
    lamps.at(-1).housingNormal = rearMount.normal;
    add('strobe-' + side, strobeMount.point, [sign * 0.55, 0.25, 0], '#e9f6ff', 'strobe', 2.0);
    lamps.at(-1).housingNormal = strobeMount.normal;
    for (const [id, x, f, size, color] of [
      ['landing', spec.gearX + (spec.narrow ? 0.55 : 0.9), 0.18, 2.2, '#f5f2df'],
      ['turnoff', a.r + 0.8, 0.19, 1.45, '#fff0d1'],
    ]) {
      const mount = wingMount(x, f),
        point = [sign * mount.point[0], mount.point[1], mount.point[2]],
        normal = [sign * mount.normal[0], mount.normal[1], mount.normal[2]];
      add(
        id + '-' + side,
        point,
        [id === 'turnoff' ? sign * 0.6 : 0, -0.35, -0.9],
        color,
        'landing',
        size,
      );
      lamps[lamps.length - 1].housingNormal = normal;
    }
    const z = -half + spec.doors[1] - 0.95,
      s = fuselageSection(a, z),
      y = 0.25;
    add(
      'wing-scan-' + side,
      [
        sign *
          Math.sqrt(Math.max(0, s.radius * s.radius - ((y - s.center) / s.vertical) ** 2)) *
          0.999 +
          sign * 0.018,
        y,
        z,
      ],
      [sign * 0.9, -0.1, 0.3],
      '#e3edff',
      'scan',
      0.9,
    );
    const stab = spec.stabilizer[1],
      sf = 0.6,
      foilHeight =
        2.969 * Math.sqrt(sf) - 1.26 * sf - 3.516 * sf * sf + 2.843 * sf ** 3 - 1.036 * sf ** 4;
    add(
      'tail-flood-' + side,
      [sign * stab[0], stab[1] + foilHeight * stab[4] + 0.018, half - stab[2] + stab[3] * sf],
      [-sign * 0.8, 0.65, 0],
      '#dce9ff',
      'scan',
      1.0,
    );
    lamps.at(-1).housingNormal = [0, 1, 0];
  }
  const topZ = -half + a.len * 0.44,
    bottomZ = -half + a.len * 0.53,
    top = fuselageSection(a, topZ),
    bottom = fuselageSection(a, bottomZ);
  add(
    'beacon-upper',
    [0, top.center + top.radius * top.vertical + 0.025, topZ],
    [0, 1, 0],
    '#ff344c',
    'beacon',
    1.65,
  );
  add(
    'beacon-lower',
    [0, bottom.center - bottom.radius * bottom.vertical - 0.025, bottomZ],
    [0, -1, 0],
    '#ff344c',
    'lowerBeacon',
    1.65,
  );
  for (const [id, dz, color, group, size] of [
    ['nav-tail', 0.19, '#e6f1ff', 'navigation', 1.1],
    ['strobe-tail', 0.42, '#edf7ff', 'strobe', 1.65],
  ]) {
    const tail = fuselageSection(a, half - dz);
    add(
      id,
      [0, tail.center + tail.radius * tail.vertical + 0.018, half - dz],
      [0, 0.2, 1],
      color,
      group,
      size,
    );
    lamps.at(-1).housingNormal = [0, 1, 0];
  }
  const z = -half + (spec.noseGearD || 8.6),
    s = fuselageSection(a, z),
    pivot = [0, s.center - s.radius * s.vertical - 0.035, z],
    part = { kind: 'noseGear', pivot };
  add(
    'taxi',
    [0, spec.ground + (spec.narrow ? 0.86 : 1.53), z - 0.2],
    [0, -0.12, -1],
    '#fff2d8',
    'taxi',
    1.8,
    part,
  );
  add(
    'takeoff',
    [0.18, spec.ground + (spec.narrow ? 0.86 : 1.53), z - 0.17],
    [0, -0.16, -1],
    '#f4f3e7',
    'taxi',
    1.55,
    part,
  );
  return (spec.lights = lamps);
}

export function aircraftLightVisible(point, normal, a, eye) {
  if (normal.reduce((n, v, i) => n + v * eye[i], 0) < -0.04) return false;
  // Check the hull along the view ray so a lamp on the far side cannot shine
  // through the nose or tail. This runs for a few lamps, never for mesh faces.
  for (const t of [0.12, 0.4, 0.9, 1.7, 2.8, 4.4, 6.5, 9, 13, 19, 28, 42, 65, 100]) {
    const p = point.map((v, i) => v + eye[i] * t);
    if (Math.abs(p[2]) > a.len / 2 || Math.abs(p[0]) > a.r || Math.abs(p[1]) > a.r + 2) continue;
    const s = fuselageSection(a, p[2]);
    if (Math.hypot(p[0], (p[1] - s.center) / s.vertical) < s.radius - 0.025) return false;
  }
  // Intersect the wing and stabilizer planes as well: their light housings
  // must disappear when those surfaces stand between the lamp and camera.
  const spec = airframe(a),
    occluders =
      spec.lightOccluders ||
      (spec.lightOccluders = [
        wingGeometry(a).stations,
        spec.stabilizer.map((s) => [s[0], s[1], a.len / 2 - s[2], s[3], s[4]]),
      ]);
  for (const stations of occluders)
    for (const sign of [-1, 1])
      for (let k = 1; k < stations.length; k++) {
        const p = stations[k - 1],
          q = stations[k],
          slope = (q[1] - p[1]) / (q[0] - p[0]),
          den = eye[1] - slope * sign * eye[0];
        if (Math.abs(den) < 1e-5) continue;
        const t = (p[1] + slope * (sign * point[0] - p[0]) - point[1]) / den;
        if (t <= 0.08) continue;
        const x = sign * (point[0] + eye[0] * t);
        if (x < p[0] || x > q[0]) continue;
        const u = (x - p[0]) / (q[0] - p[0]),
          z = point[2] + eye[2] * t,
          le = p[2] + u * (q[2] - p[2]),
          chord = p[3] + u * (q[3] - p[3]);
        if (z > le && z < le + chord) return false;
      }
  return true;
}

export function buildPlane(a, wireframe = false) {
  const faces = [],
    half = a.len / 2,
    r = a.r,
    spec = airframe(a),
    N = wireframe ? 24 : 48,
    b737 = a.code.startsWith('B73'),
    airline = {
      B77W: 'AEROFLOT',
      A339: 'condor',
      A333: 'American',
      A332: 'American',
      A35K: 'Lufthansa',
      B737: 'S7',
      B738: 'S7',
      A321: 'spirit',
      E190: 'Alitalia',
      CRJ7: 'DELTA',
    }[a.code],
    body = {
      condor: [238, 241, 240],
      Lufthansa: [14, 27, 82],
      S7: [164, 208, 30],
      spirit: [247, 210, 23],
      Alitalia: [240, 242, 242],
      DELTA: [236, 238, 240],
    }[airline] || [205, 214, 222],
    engineColor = {
      condor: [238, 241, 240],
      Lufthansa: [242, 244, 246],
      S7: [62, 150, 48],
      spirit: body,
      Alitalia: [214, 219, 223],
      DELTA: [232, 235, 238],
      AEROFLOT: [24, 51, 105],
    }[airline],
    finColor = {
      Lufthansa: body,
      condor: body,
      S7: body,
      spirit: body,
      Alitalia: [0, 104, 64],
      DELTA: [20, 45, 98],
      AEROFLOT: [24, 51, 105],
      American: [226, 231, 236],
    }[airline],
    // A door is only an outline, so that the paint and the letters run through it (DA-FR-351).
    outlineColor = airline === 'Lufthansa' ? [150, 165, 190] : [87, 103, 120],
    wingColor = [150, 171, 194],
    dark = [12, 27, 44],
    airlineColor = {
      AEROFLOT: [24, 51, 105],
      American: [74, 84, 95],
      spirit: [20, 21, 22],
      condor: [24, 28, 30],
      Alitalia: [0, 104, 64],
      DELTA: [20, 45, 98],
    }[airline] || [250, 252, 247],
    GREEN = [0, 146, 90],
    // Edges of the green stripes round the hull of Condor, in metres from the nose.
    stripes =
      airline === 'condor' && !wireframe
        ? [
            [-1, 1.7],
            ...Array.from({ length: 14 }, (_, i) => [3.9 + 4 * i, 5.9 + 4 * i]),
            [62.7, 99],
          ]
        : [];
  /**
   * Registrations of the aircraft in the hangar (DA-FR-413): the text, where it starts in metres from
   * the nose, its lower edge and height, and the start and middle of the flag beside it.
   */
  const registrations = {
    B77W: ['RA-73131', 49.4, 1.45, 0.42],
    A339: ['D-ANRE', 51.9, 0.35, 0.4, 54, 0.55],
    A35K: ['D-AIFA', 62.3, 0.4, 0.42, 64.5, 0.61],
    A321: ['N657NK', 37.1, 0.42, 0.29, 37.1, 0.16],
    A332: ['N286AY', 43.6, 0.02, 0.34, 42.6, 0.19],
    B738: ['VP-BDF', 32.55, 0.3, 0.3, 3.68, 0.42],
    E190: ['EI-RNE', 24.8, 1.2, 0.27],
    CRJ7: ['N659CA', 20.5, 0.72, 0.28, 22.1, 0.86],
  };

  /**
   * Antennas on the crown (DA-FR-414), in metres from the nose: blades, and the hump of the
   * satellite link where the photographs show one.
   */
  const antennas = {
    B77W: { blades: [9.6, 24, 41], hump: 28.8 },
    A339: { blades: [7.4, 28.5], hump: 45 },
    A333: { blades: [7.4, 28.5], hump: 24.8 },
    A35K: { blades: [9.4, 31], hump: 53.6 },
    A332: { blades: [8.7, 26], hump: 39.6 },
    A321: { blades: [6.9, 16.3, 30.5], hump: null },
    B737: { blades: [6.4, 18.4], hump: null },
    B738: { blades: [6.6, 21.4], hump: null },
    E190: { blades: [6.6, 17.6], hump: null },
    CRJ7: { blades: [7.3, 13.9], hump: null },
  };

  // Smooth painted skin: the renderer draws the panel lines on it (DA-FR-415).
  const HULL = 0.06;
  // Where the radome ends, in metres from the nose.
  const radome = { A35K: 1.75, B77W: 1.35, B737: 1.33, B738: 1.33 }[a.code] ?? 1.05;
  let part = null;
  const add = (p, color = body, edge = true, normals = null, material = 0) =>
    faces.push({ p, color, edge, part, normals, material });
  const radius = (z) => fuselageSection(a, z).radius;
  function surface(theta, z, lift = 0) {
    if (b737) return fuselageSection(a, z, theta, lift);
    const s = fuselageSection(a, z);
    return [
      Math.cos(theta) * (s.radius + lift),
      s.center + Math.sin(theta) * (s.radius + lift) * s.vertical,
      z,
    ];
  }
  function surfaceNormal(p) {
    if (b737) {
      const z = p[2],
        q = fuselageSection(a, z),
        v = Math.max(-0.999999, Math.min(0.999999, (p[1] - q.center) / (q.radius * q.vertical))),
        t = p[0] >= 0 ? Math.asin(v) : Math.PI - Math.asin(v),
        // A wider step in the nose keeps the light even where the skin bends.
        e = z + half < 4.8 ? 0.05 : 0.001;
      const l = surface(t - e, z),
        r = surface(t + e, z),
        b = surface(t, z - e),
        f = surface(t, z + e),
        u = r.map((v, i) => v - l[i]),
        w = f.map((v, i) => v - b[i]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
        len = Math.hypot(...n) || 1;
      return n.map((v) => v / len);
    }
    const z = p[2];
    if (z < 0.002 - half) return [0, 0, -1];
    const s = fuselageSection(a, z),
      before = fuselageSection(a, z - 0.01),
      after = fuselageSection(a, z + 0.01),
      ny = (p[1] - s.center) / (s.radius * s.vertical * s.vertical),
      nx = p[0] / s.radius;
    return [
      nx,
      ny,
      -(after.radius - before.radius) / 0.02 -
        (ny * (after.center - before.center)) / 0.02 -
        (((ny * (p[1] - s.center)) / s.vertical) * (after.vertical - before.vertical)) / 0.02,
    ];
  }
  // Paint is cut out of the skin itself: a convex outline in the side view, metres from the nose and
  // height, is projected on the given faces and lies just above them (DA-FR-351).
  function range(points, axis) {
    let from = Infinity,
      to = -Infinity;
    for (const point of points) {
      if (point[axis] < from) from = point[axis];
      if (point[axis] > to) to = point[axis];
    }
    return [from, to];
  }
  // Most faces lie outside an outline: the same side of its extent for every corner.
  function apart({ p }, fromZ, toZ, fromY, toY) {
    let ahead = true,
      behind = true,
      below = true,
      above = true;
    for (const [, y, z] of p) {
      ahead &&= z < fromZ;
      behind &&= z > toZ;
      below &&= y < fromY;
      above &&= y > toY;
    }
    return ahead || behind || below || above;
  }
  function paint(targets, outline, color, lift = 0.012, side = 0) {
    if (wireframe) return;
    const shape = outline.map(([d, y]) => [d - half, y]);
    const turn = Math.sign(
      shape.reduce((sum, [z, y], i) => {
        const [zz, yy] = shape[(i + 1) % shape.length];
        return sum + z * yy - zz * y;
      }, 0),
    );
    const [fromZ, toZ] = range(shape, 0),
      [fromY, toY] = range(shape, 1);
    for (const face of targets) {
      if (apart(face, fromZ, toZ, fromY, toY)) continue;
      const across = face.p.reduce((sum, q) => sum + q[0], 0);
      if (side && Math.sign(across) !== side) continue;
      let ring = face.p.map((q, i) => {
        const n = face.normals[i],
          size = Math.hypot(...n) || 1;
        return [...q, ...n.map((v) => v / size)];
      });
      for (let i = 0; i < shape.length && ring.length; i++) {
        const [z, y] = shape[i],
          [zz, yy] = shape[(i + 1) % shape.length],
          inside = (q) => turn * ((zz - z) * (q[1] - y) - (yy - y) * (q[2] - z)),
          next = [];
        ring.forEach((q, k) => {
          const w = ring[(k + 1) % ring.length],
            from = inside(q),
            to = inside(w);
          if (from >= 0) next.push(q);
          if (from >= 0 !== to >= 0) {
            const t = from / (from - to);
            next.push(q.map((v, m) => v + (w[m] - v) * t));
          }
        });
        ring = next;
      }
      if (ring.length < 3) continue;
      part = { kind: 'paint', sign: Math.sign(across) || 1 };
      add(
        ring.map((q) => [0, 1, 2].map((i) => q[i] + q[i + 3] * lift)),
        color,
        false,
        ring.map((q) => q.slice(3)),
        face.material,
      );
      part = null;
    }
  }
  const circle = (d, y, radius) =>
    Array.from({ length: 40 }, (_, i) => [
      d + radius * Math.cos((i * Math.PI) / 20),
      y + radius * Math.sin((i * Math.PI) / 20),
    ]);
  // A round badge: a ring, its field and figures given ahead and up in units of the radius.
  function badge(targets, d, y, radius, ink, field, figures, lift = 0.02) {
    paint(targets, circle(d, y, radius), ink, lift);
    paint(targets, circle(d, y, radius * 0.93), field, lift + 0.01);
    for (const figure of figures)
      paint(
        targets,
        figure.map(([ahead, up]) => [d - ahead * radius, y + up * radius]),
        ink,
        lift + 0.02,
      );
  }
  const CRANE = [
      [
        [0.85, 0.2],
        [0.45, 0.13],
        [0.42, 0.03],
      ],
      [
        [0.45, 0.13],
        [0.1, -0.02],
        [0.02, -0.2],
        [0.42, 0.03],
      ],
      [
        [0.1, -0.02],
        [-0.25, -0.2],
        [-0.6, -0.36],
        [0.02, -0.2],
      ],
      [
        [0.1, -0.02],
        [-0.12, 0.25],
        [-0.5, 0.27],
        [-0.35, 0],
      ],
      [
        [-0.4, 0.27],
        [-0.86, 0.29],
        [-0.78, 0.2],
        [-0.38, 0.19],
      ],
      [
        [-0.38, 0.17],
        [-0.8, 0.17],
        [-0.7, 0.09],
        [-0.36, 0.1],
      ],
      [
        [-0.36, 0.07],
        [-0.72, 0.05],
        [-0.62, -0.02],
        [-0.33, 0],
      ],
    ],
    CONDOR = [
      [
        [-0.62, 0.42],
        [0.12, 0.42],
        [0.02, 0.1],
        [-0.36, 0.1],
      ],
      [
        [0.66, 0.16],
        [-0.3, 0.12],
        [-0.12, -0.08],
        [0.18, -0.06],
      ],
      [
        [-0.16, -0.02],
        [0.08, -0.04],
        [-0.22, -0.52],
        [-0.34, -0.52],
      ],
    ];
  /** Letters of a mark as quadrilaterals: across from 0 to 1, up from 0 to 1. */
  const letters = (name, marks = liveryMarks) => {
    const [width, height, runs] = marks[name];
    return runs.split(';').flatMap((run) => {
      let edge = [0, 0, 0];
      const edges = run.split(',').map((step) => {
        edge = step.split(' ').map((v, i) => edge[i] + Number(v));
        return edge;
      });
      return edges.slice(1).map(([bottom, low, high], i) => {
        const [top, left, right] = edges[i];
        return [
          [low / width, 1 - bottom / height],
          [high / width, 1 - bottom / height],
          [right / width, 1 - top / height],
          [left / width, 1 - top / height],
        ];
      });
    });
  };
  /** A line of single letters in units of their height, and its length (DA-FR-413). */
  function line(text) {
    let x = 0;
    const shapes = [];
    for (const char of text) {
      if (char === ' ') {
        x += 0.42;
        continue;
      }
      const width = letterMarks[char][0] / 100;
      for (const shape of letters(char, letterMarks))
        shapes.push(shape.map(([u, v]) => [x + u * width, v]));
      x += width + 0.14;
    }
    return { shapes, length: x - 0.14 };
  }
  const stations = (wireframe ? [0.1, 0.2] : [0.025, 0.06, 0.12, 0.21, 0.47, 0.8]).map(
    (d) => -half + d,
  );
  for (let d = 0; d <= spec.noseLength; d += wireframe ? 0.7 : 0.32) stations.push(-half + d);
  for (let z = -half + spec.noseLength; z < half; z += wireframe ? 2.7 : 1.35) stations.push(z);
  if (b737) for (const d of [1.05, 1.4, 1.8, 2.2, 2.6, 3.2, 3.6, 4.6]) stations.push(-half + d);
  const fineTo = b737 && !wireframe ? -half + 4.6 : -Infinity;
  if (b737 && !wireframe) for (let d = 0.8; d < 4.6; d += 0.09) stations.push(-half + d);
  if (!wireframe && ['A339', 'A35K'].includes(a.code))
    for (let d = 0.9; d < (a.code === 'A339' ? 3.6 : 4.5); d += 0.1) stations.push(-half + d);
  for (const [from, to] of stripes)
    for (const d of [from, to]) if (d > 0 && d < a.len) stations.push(-half + d);
  stations.push(half);
  stations.sort((x, y) => x - y);
  // The first ring is closed, or a hole shows at the very tip of the nose.
  if (!wireframe) {
    const tip = Array.from({ length: 16 }, (_, j) => surface((j * Math.PI) / 8, -half));
    add(
      tip,
      stripes.length ? GREEN : body,
      false,
      tip.map(() => [0, 0, -1]),
    );
  }
  // The painted boundary is part of the hull mesh (DA-FR-412). The navy starts under the belly at
  // the nose gear, runs low and sweeps up behind the wing to the crown at the foot of the fin.
  const smooth = (v) => {
    const u = Math.max(0, Math.min(1, v));
    return u * u * (3 - 2 * u);
  };
  if (airline === 'AEROFLOT' && !wireframe) {
    for (let d = 44; d < 61.5; d += 0.5) stations.push(d - half);
    stations.sort((x, y) => x - y);
    function paintAngle(z, range, fraction) {
      const d = z + half,
        lower =
          -Math.PI / 2 +
          0.68 * smooth((d - 5) / 9) +
          (Math.PI - 0.68) * smooth((d - 43) / 18) ** 1.25,
        upper = Math.min(
          Math.PI / 2,
          lower + 0.13 * smooth((d - 5) / 3) * (1 - smooth((d - 58) / 3)),
        ),
        cuts = [upper, Math.PI - upper, Math.PI - lower, Math.PI * 2 + lower, Math.PI * 2 + upper];
      return cuts[range] + (cuts[range + 1] - cuts[range]) * fraction;
    }
    const regions = [
      [24, body],
      [2, [231, 73, 34]],
      [24, [24, 51, 105]],
      [2, [231, 73, 34]],
    ];
    for (let k = 1; k < stations.length; k++)
      for (let region = 0; region < regions.length; region++) {
        const [segments, paint] = regions[region],
          left = stations[k - 1],
          right = stations[k];
        for (let j = 0; j < segments; j++) {
          const f0 = j / segments,
            f1 = (j + 1) / segments,
            p = [
              surface(paintAngle(left, region, f0), left),
              surface(paintAngle(right, region, f0), right),
              surface(paintAngle(right, region, f1), right),
              surface(paintAngle(left, region, f1), left),
            ];
          add(p, paint, true, p.map(surfaceNormal), right + half <= radome ? 0 : HULL);
        }
      }
  } else {
    // Four panels share a corner: a ring is calculated once and used on both of its sides.
    const ringAt = (z, fine) => {
      const count = N * fine,
        points = Array.from({ length: count + 1 }, (_, j) => surface((j / count) * Math.PI * 2, z));
      // The nose of the 737 has twice the panels; its last ring meets the coarser one without gaps.
      if (fine === 2 && z >= fineTo - 1e-9)
        for (let j = 1; j < count; j += 2)
          points[j] = points[j - 1].map((v, i) => (v + points[j + 1][i]) / 2);
      return { fine, points, normals: points.map(surfaceNormal) };
    };
    let ahead = null;
    for (let k = 1; k < stations.length; k++) {
      const fine = stations[k] <= fineTo + 1e-9 ? 2 : 1,
        from = ahead?.fine === fine ? ahead : ringAt(stations[k - 1], fine),
        to = ringAt(stations[k], fine);
      ahead = to;
      for (let j = 0; j < N * fine; j++) {
        const corners = (key) => [from[key][j], to[key][j], to[key][j + 1], from[key][j + 1]],
          p = corners('points').map((q) => [...q]);
        const d = (stations[k - 1] + stations[k]) / 2 + half,
          striped = stripes.some(([from, to]) => d > from && d < to);
        // The belly of S7 is darker than the sides, with a soft transition.
        const low =
            airline === 'S7'
              ? smooth((-Math.sin(((j + 0.5) / N / fine) * 2 * Math.PI) - 0.2) / 0.65) *
                smooth((d - 0.6) / 4)
              : 0,
          paint = striped
            ? GREEN
            : low
              ? body.map((v, i) => v + ([70, 150, 44][i] - v) * low)
              : body;
        // The radome is one piece without joints.
        add(p, paint, true, corners('normals'), d < radome ? 0 : HULL);
      }
    }
  }
  const hull = faces.slice();
  const doorways = [];
  if (airline === 'Lufthansa') {
    // A crane over the whole side, by photographs of D-AIFA and D-ABPU: two feathers ahead, the
    // body at the wing; the blue of the tail comes to a point between the figures.
    const white = [242, 244, 246];
    for (const shape of [
      [
        [6, 0.85],
        [6, 1.6],
        [11.5, 2],
        [22.5, 1.05],
        [24.5, -1.2],
        [20, -1.1],
      ],
      [
        [18.5, 1.6],
        [19.6, 1.95],
        [27, 1.3],
        [31, 0.9],
        [27, 0.5],
      ],
      [
        [40, 3],
        [53, 3],
        [44.5, 0.3],
        [26.5, 0.55],
      ],
      [
        [26.5, 0.56],
        [44.5, 0.31],
        [53, -3],
        [25, -3],
        [19.5, -0.7],
      ],
    ])
      paint(hull, shape, white);
  }
  if (airline === 'Alitalia') {
    for (const shape of [
      [
        [3.7, -0.42],
        [7.2, 0.35],
        [29, 0.4],
        [29, -0.5],
        [5, -0.5],
      ],
      [
        [28.3, 0.4],
        [29.6, 1.75],
        [35, 1.75],
        [34.8, 0.5],
        [32.6, -0.5],
        [28.3, -0.5],
      ],
    ])
      paint(hull, shape, finColor);
    paint(
      hull,
      [
        [34.2, 5.35],
        [33.9, 0.4],
        [32.7, -0.55],
        [29.6, -0.6],
      ],
      body,
      0.018,
    );
    paint(
      hull,
      [
        [33.6, 3.7],
        [33.2, 0.6],
        [32.4, -0.35],
        [30.3, -0.55],
      ],
      [205, 32, 44],
      0.024,
    );
  }
  if (airline === 'DELTA')
    for (const shape of [
      [
        [3, -1.4],
        [4.2, -1.14],
        [25.4, -1.14],
        [26.5, -1.4],
      ],
      [
        [13, -1.14],
        [17, -0.72],
        [20.5, -0.72],
        [24.5, -1.14],
      ],
    ])
      paint(hull, shape, airlineColor);
  if (airline === 'S7') paint(hull, circle(7.1, -0.32, 0.84), [206, 35, 48], 0.024);
  if (airline === 'American') {
    const bar = [
      [a.len - 11.8, 0.8],
      [a.len - 2.6, 0.8],
      [a.len - 2.6, 1.75],
      [a.len - 10.9, 1.75],
    ];
    paint(hull, bar, [192, 43, 50]);
    paint(hull, [bar[0], bar[1], [bar[1][0], 1.08], [a.len - 11.54, 1.08]], [166, 32, 42], 0.018);
  }
  function tube(x, y, sections, color = body, n = wireframe ? 18 : 36, round = false) {
    for (let k = 1; k < sections.length; k++)
      for (let j = 0; j < n; j++) {
        const at = (s, t) => {
            const sn = Math.sin(t),
              flat = !round && b737 && Math.abs(x) === spec.ex && y === spec.engineY,
              yy = flat && sn < -0.52 ? -0.52 + (sn + 0.52) * 0.56 : sn;
            return [
              x + Math.cos(t) * s[1] * (flat && sn < 0 ? 1 - sn * 0.045 : 1),
              y + yy * s[1],
              s[0],
            ];
          },
          p = [
            at(sections[k - 1], (j / n) * 2 * Math.PI),
            at(sections[k], (j / n) * 2 * Math.PI),
            at(sections[k], ((j + 1) / n) * 2 * Math.PI),
            at(sections[k - 1], ((j + 1) / n) * 2 * Math.PI),
          ],
          slope = (sections[k][1] - sections[k - 1][1]) / (sections[k][0] - sections[k - 1][0]);
        add(
          p,
          color,
          true,
          p.map((q) => {
            const rr = Math.hypot(q[0] - x, q[1] - y) || 1;
            return [(q[0] - x) / rr, (q[1] - y) / rr, -slope];
          }),
          0.35,
        );
      }
  }
  function wingFoil(stations, sign, color) {
    const geo = wingGeometry(a),
      fractions = wireframe ? [0, 0.075, 0.38, 0.56, 0.7, 0.72, 0.86, 1] : geo.fractions,
      doubleSlotted = Boolean(spec.narrow),
      leadingLast = spec.narrow || a.code === 'B77W' ? 3 : 4,
      at = (s, f, side = 1) => geo.point(s, f, sign, side),
      interpolate = (s, t, u) => s.map((v, i) => v + (t[i] - v) * u);
    const sectionAt = (x) => {
      let k = 1;
      while (k < stations.length - 1 && x > stations[k][0]) k++;
      const s = stations[k - 1],
        t = stations[k];
      return interpolate(s, t, (x - s[0]) / (t[0] - s[0]));
    };
    const devices = [],
      root = a.r * 1.025,
      engine = spec.ex,
      limit = stations[leadingLast][0] - 0.08,
      addDevices = (start, stop, count, device = 'slat') => {
        for (let i = 0; i < count; i++) {
          const gap = 0.018,
            x0 = start + ((stop - start) * i) / count + gap,
            x1 = start + ((stop - start) * (i + 1)) / count - gap,
            h = sectionAt(x0),
            e = sectionAt(x1),
            chord = (h[3] + e[3]) / 2,
            krueger = device === 'krueger',
            droop = device === 'droop';
          devices.push({
            kind: 'slat',
            device,
            sign,
            segment: devices.length,
            start: x0,
            stop: x1,
            hinge: h,
            end: e,
            chord: krueger ? 0.025 : 0.075,
            deflection: krueger ? 115 : droop ? -18 : -22,
            extension: krueger || droop ? 0 : -Math.min(0.68, chord * 0.105),
            drop: krueger || droop ? 0 : -Math.min(0.1, chord * 0.015),
          });
        }
      };
    if (b737) {
      addDevices(root, engine - 0.4, 2, 'krueger');
      addDevices(engine + 0.45, limit, 4);
    } else if (spec.rear) addDevices(root, limit, spec.slats);
    else {
      addDevices(root, engine - 0.5, 1, a.code === 'A35K' ? 'droop' : 'slat');
      addDevices(engine + 0.5, limit, spec.slats || (a.code === 'A321' ? 4 : 6));
    }
    function slatPoint(st, f, side = 1, device = 'slat') {
      const p = at(st, f, 1),
        lower = at(st, f, -1);
      if (device === 'droop') return at(st, f, side);
      // A real slat is a curved shell, with a rounded nose and a thin aft lip,
      // rather than the full thickness of a sliced wing-box segment.
      if (side < 0)
        p[1] -=
          (p[1] - lower[1]) * Math.pow(Math.max(0, 1 - f / 0.075), 0.72) + (0.012 * f) / 0.075;
      return p;
    }
    function leadingSpan(s, t) {
      const boundaries = [
          s[0],
          ...devices.flatMap((d) => [d.start, d.stop]).filter((x) => x > s[0] && x < t[0]),
          t[0],
        ].sort((a, b) => a - b),
        cuts = wireframe ? [0, 0.025, 0.075] : [0, 0.004, 0.012, 0.025, 0.045, 0.06, 0.075];
      for (let i = 1; i < boundaries.length; i++) {
        const x0 = boundaries[i - 1],
          x1 = boundaries[i],
          left = sectionAt(x0),
          right = sectionAt(x1),
          d = devices.find((d) => (x0 + x1) / 2 > d.start && (x0 + x1) / 2 < d.stop),
          movingNose = d && d.device !== 'krueger';
        // Fixed leading-edge structure is recessed below the shell. It becomes
        // visible through the slot during extension and closes the wing cove.
        const core = (st, f, side) => {
          const p = at(st, f, side);
          if (movingNose) {
            p[1] = st[1] + (p[1] - st[1]) * 0.7;
            p[2] += (0.075 - f) * st[3] * 0.42;
          }
          return p;
        };
        part = null;
        for (let j = 1; j < cuts.length; j++)
          for (const side of [-1, 1])
            add(
              [
                core(left, cuts[j - 1], side),
                core(right, cuts[j - 1], side),
                core(right, cuts[j], side),
                core(left, cuts[j], side),
              ],
              color.map((v) => v * (side > 0 ? 1 : 0.65)),
            );
        if (!d) continue;
        if (movingNose)
          add(
            [at(left, 0.075, 1), at(right, 0.075, 1), at(right, 0.075, -1), at(left, 0.075, -1)],
            [88, 109, 132],
          );
        part = d;
        if (d.device === 'krueger') {
          const f = wireframe ? [0.025, 0.14] : [0.025, 0.045, 0.075, 0.11, 0.14],
            point = (st, f, side) => {
              const p = at(st, f, -1);
              p[1] -= 0.018 + side * 0.009;
              return p;
            };
          for (let j = 1; j < f.length; j++)
            for (const side of [-1, 1])
              add(
                [
                  point(left, f[j - 1], side),
                  point(right, f[j - 1], side),
                  point(right, f[j], side),
                  point(left, f[j], side),
                ],
                [165, 183, 201],
              );
          for (const st of [left, right])
            for (let j = 1; j < f.length; j++)
              add(
                [
                  point(st, f[j - 1], 1),
                  point(st, f[j], 1),
                  point(st, f[j], -1),
                  point(st, f[j - 1], -1),
                ],
                [111, 132, 154],
              );
          for (const f of [0.025, 0.14])
            add(
              [point(left, f, 1), point(right, f, 1), point(right, f, -1), point(left, f, -1)],
              [111, 132, 154],
            );
        } else {
          const point = (st, f, side) => slatPoint(st, f, side, d.device);
          for (let j = 1; j < cuts.length; j++)
            for (const side of [-1, 1])
              add(
                [
                  point(left, cuts[j - 1], side),
                  point(right, cuts[j - 1], side),
                  point(right, cuts[j], side),
                  point(left, cuts[j], side),
                ],
                side > 0 ? [163, 183, 202] : [117, 139, 161],
                true,
                null,
                0.25,
              );
          for (const st of [left, right])
            for (let j = 1; j < cuts.length; j++)
              add(
                [
                  point(st, cuts[j - 1], 1),
                  point(st, cuts[j], 1),
                  point(st, cuts[j], -1),
                  point(st, cuts[j - 1], -1),
                ],
                [125, 145, 164],
              );
          add(
            [
              point(left, 0.075, 1),
              point(right, 0.075, 1),
              point(right, 0.075, -1),
              point(left, 0.075, -1),
            ],
            [119, 139, 158],
          );
        }
        part = null;
      }
    }
    for (let k = 1; k < stations.length; k++) {
      const s = stations[k - 1],
        t = stations[k],
        flap = k <= 2 ? { kind: 'flap', sign, hinge: s, end: t } : null,
        aileron = k === 3 ? { kind: 'aileron', sign, hinge: s, end: t, chord: 0.72 } : null,
        spoiler = k <= 2 ? { kind: 'spoiler', sign, hinge: s, end: t, chord: 0.56 } : null,
        aft =
          flap && doubleSlotted
            ? { ...flap, component: 'aft-element', chord: 0.86, deflection: 43, extension: 1.12 }
            : null,
        surfacePart = (f, side) =>
          side > 0 && spoiler && f >= 0.56 && f < 0.7
            ? spoiler
            : f >= 0.86 && aft
              ? aft
              : f >= 0.72
                ? flap || aileron
                : null;
      for (let j = 1; j < fractions.length; j++) {
        const lo = fractions[j - 1],
          hi = fractions[j];
        if (hi <= 0.075 && k <= leadingLast) continue;
        for (const side of [-1, 1]) {
          part = surfacePart((lo + hi) / 2, side);
          const points = [at(s, lo, side), at(t, lo, side), at(t, hi, side), at(s, hi, side)],
            normals = [s, t, t, s].map((station, i) => {
              const f = i < 2 ? lo : hi,
                left = at(station, Math.max(0, f - 0.001), side),
                right = at(station, Math.min(1, f + 0.001), side),
                chord = right.map((v, n) => v - left[n]),
                span = at(t, f, side).map((v, n) => v - at(s, f, side)[n]),
                n = [
                  span[1] * chord[2] - span[2] * chord[1],
                  span[2] * chord[0] - span[0] * chord[2],
                  span[0] * chord[1] - span[1] * chord[0],
                ],
                length = Math.hypot(...n) || 1;
              return n.map((v) => (v / length) * (n[1] * side < 0 ? -1 : 1));
            });
          add(
            points,
            (['S7', 'DELTA'].includes(airline) && k >= 6 ? finColor : color).map(
              (v) => v * (side > 0 ? 1 : 0.65),
            ),
            true,
            normals,
            0.22,
          );
        }
      }
      // Close both sides of every moving element. Their exposed cove is visible
      // during travel rather than showing through an open, paper-thin surface.
      for (const [lo, hi, moving] of [
        [0.72, aft ? 0.86 : 1, flap || aileron],
        ...(aft ? [[0.86, 1, aft]] : []),
      ]) {
        if (!moving) continue;
        part = moving;
        for (const station of [s, t]) {
          const middle = (lo + hi) / 2;
          for (const [f0, f1] of [
            [lo, middle],
            [middle, hi],
          ])
            add(
              [at(station, f0, 1), at(station, f1, 1), at(station, f1, -1), at(station, f0, -1)],
              [112, 133, 153],
            );
        }
        for (const f of [lo, hi])
          add([at(s, f, 1), at(t, f, 1), at(t, f, -1), at(s, f, -1)], [73, 94, 117]);
        part = null;
        const f = lo;
        if (f !== 0.86) add([at(s, f, 1), at(t, f, 1), at(t, f, -1), at(s, f, -1)], [37, 54, 72]);
      }
      if (wireframe) continue;
      const strip = (u0, u1, lo, hi, shade, attachment = null, lift = 0.012) => {
        part = attachment || { kind: 'decal', marking: 'wing-panel' };
        for (let j = 1; j < geo.fractions.length; j++) {
          const low = geo.fractions[j - 1],
            high = geo.fractions[j];
          if (lo >= high || hi <= low) continue;
          const bottom = (Math.max(lo, low) - low) / (high - low),
            top = (Math.min(hi, high) - low) / (high - low),
            corners = [at(s, low), at(t, low), at(t, high), at(s, high)],
            rectangle = [
              [u0, bottom],
              [u1, bottom],
              [u1, top],
              [u0, top],
            ];
          // Clip each panel to the exact diagonal used by the wing triangles.
          // Bilinear decals cut through a tapered, triangulated wing mid-panel.
          for (const side of [-1, 1]) {
            const polygon = [];
            for (let n = 0; n < rectangle.length; n++) {
              const p = rectangle[n],
                q = rectangle[(n + 1) % rectangle.length],
                dp = (p[1] - p[0]) * side,
                dq = (q[1] - q[0]) * side;
              if (dp >= 0) polygon.push(p);
              if (dp < 0 !== dq < 0) {
                const f = dp / (dp - dq);
                polygon.push(p.map((v, i) => v + (q[i] - v) * f));
              }
            }
            if (polygon.length < 3) continue;
            add(
              polygon.map(([u, v]) => {
                const weights = side < 0 ? [1 - u, u - v, v, 0] : [1 - v, 0, u, v - u];
                return [0, 1, 2].map(
                  (i) =>
                    corners.reduce((sum, p, n) => sum + p[i] * weights[n], 0) +
                    (i === 1 ? lift : 0),
                );
              }),
              shade,
              false,
            );
          }
        }
        part = null;
      };
      if (flap) {
        strip(0.012, 0.988, 0.721, 0.727, [68, 91, 115], flap);
        strip(0.012, 0.988, 0.982, 0.994, [190, 204, 217], aft || flap);
        for (const u of [0.02, 0.5, 0.98])
          strip(u, u + 0.004, 0.73, aft ? 0.855 : 0.99, [93, 116, 139], flap);
      } else if (k === 3) {
        strip(0.03, 0.97, 0.724, 0.735, [72, 95, 118]);
        strip(0.03, 0.038, 0.735, 0.985, [72, 95, 118]);
        strip(0.962, 0.97, 0.735, 0.985, [72, 95, 118]);
      }
      if (k <= leadingLast) leadingSpan(s, t);
    }
    for (const device of devices) {
      if (wireframe || device.device !== 'slat') continue;
      for (const u of [0.24, 0.76]) {
        const st = sectionAt(device.start + (device.stop - device.start) * u),
          root = slatPoint(st, 0.058, -1),
          length = Math.min(0.42, st[3] * 0.085);
        part = { ...device, component: 'slat-track' };
        let before = root;
        for (let j = 1; j <= 4; j++) {
          const v = j / 4,
            next = [
              root[0],
              root[1] - Math.sin((v * Math.PI) / 2) * length * 0.28,
              root[2] + v * length,
            ];
          beam(before, next, spec.narrow ? 0.012 : 0.019, [107, 122, 138]);
          before = next;
        }
        part = null;
      }
    }
    // Closed wingtip, rather than an exposed cut through the foil.
    const tip = stations.at(-1);
    part = null;
    for (let j = 1; j < fractions.length; j++)
      add(
        [
          at(tip, fractions[j - 1], 1),
          at(tip, fractions[j], 1),
          at(tip, fractions[j], -1),
          at(tip, fractions[j - 1], -1),
        ],
        [133, 157, 182],
      );
  }

  function foil(stations, sign, color, movable = false) {
    if (movable) return wingFoil(stations, sign, color);
    const fractions = [0, 0.055, 0.28, 0.68, 0.695, 1],
      at = (s, f, side) => [
        sign * s[0],
        s[1] +
          side *
            (2.969 * Math.sqrt(f) - 1.26 * f - 3.516 * f * f + 2.843 * f ** 3 - 1.036 * f ** 4) *
            s[4],
        s[2] + f * s[3],
      ];
    for (let k = 1; k < stations.length; k++) {
      const s = stations[k - 1],
        t = stations[k];
      const elevator = { kind: 'elevator', sign, hinge: s, end: t, chord: 0.695 };
      part = null;
      for (let j = 1; j < fractions.length; j++)
        for (const side of [-1, 1]) {
          part = fractions[j - 1] >= 0.695 ? elevator : null;
          const shade = j === 4 ? 0.56 : j === 5 ? 0.94 : 1;
          add(
            [
              at(s, fractions[j - 1], side),
              at(t, fractions[j - 1], side),
              at(t, fractions[j], side),
              at(s, fractions[j], side),
            ],
            color.map((v) => v * (side > 0 ? 1 : 0.65) * shade),
          );
        }
      part = elevator;
      add(
        [
          [sign * s[0], s[1], s[2] + s[3]],
          [sign * t[0], t[1], t[2] + t[3]],
          [sign * t[0], t[1] - 0.08, t[2] + t[3]],
          [sign * s[0], s[1] - 0.08, s[2] + s[3]],
        ],
        [63, 99, 140],
      );
      part = null;
    }
  }

  for (const sign of [-1, 1]) {
    const stations = wingGeometry(a).stations;
    foil(stations, sign, wingColor, true);
    if (a.code === 'A321') {
      // A321-211 N156UW: the fence sweeps aft and tapers, with a shorter
      // lower blade. Both sit at the aft edge of the outer wingtip.
      // Reference: https://commons.wikimedia.org/wiki/File:Airbus_A321_wingtip_fence.jpg
      const q = stations.at(-1),
        point = (side, y, z) => [
          sign * (q[0] + side * 0.018),
          q[1] + y,
          q[2] + q[3] + (z - (q[3] * 0.49 + q[3] - 0.02) / 2) * 2.7,
        ],
        blade = (name, sections) => {
          part = { kind: 'wingtip-fence', component: name, sign };
          for (let i = 1; i < sections.length; i++) {
            const [y0, leading0, trailing0] = sections[i - 1],
              [y1, leading1, trailing1] = sections[i];
            for (const side of [-1, 1]) {
              const vertices = [
                point(side, y0, leading0),
                point(side, y1, leading1),
                ...(leading1 === trailing1 ? [] : [point(side, y1, trailing1)]),
                point(side, y0, trailing0),
              ];
              add(side > 0 ? vertices : [...vertices].reverse(), [174, 193, 212], true, null, 0.16);
            }
            for (const [z0, z1] of [
              [leading0, leading1],
              [trailing0, trailing1],
            ])
              add(
                [point(-1, y0, z0), point(-1, y1, z1), point(1, y1, z1), point(1, y0, z0)],
                [112, 137, 159],
              );
          }
          const [y, leading, trailing] = sections.at(-1);
          if (leading !== trailing)
            add(
              [
                point(-1, y, leading),
                point(-1, y, trailing),
                point(1, y, trailing),
                point(1, y, leading),
              ],
              [112, 137, 159],
            );
          part = null;
        };
      blade('upper', [
        [0, q[3] * 0.48, q[3] - 0.02],
        [1.09, q[3] * 0.98, q[3] * 0.98],
      ]);
      blade('lower', [
        [0, q[3] * 0.5, q[3] - 0.02],
        [-0.77, q[3] * 0.98, q[3] * 0.98],
      ]);
      if (!wireframe) {
        part = { kind: 'wingtip-fence', component: 'static-wick', sign };
        for (const [y, z] of [
          [0.87, q[3] * 0.978],
          [0.42, q[3] * 0.976],
          [-0.21, q[3] * 0.976],
          [-0.59, q[3] * 0.978],
        ]) {
          const base = point(0, y, z);
          beam(base, [base[0], base[1], base[2] + 0.16], 0.006, [74, 94, 113]);
        }
        part = null;
      }
    }

    foil(
      spec.stabilizer.map((s) => [s[0], s[1], half - s[2], s[3], s[4]]),
      sign,
      [166, 185, 205],
    );
    const ex = sign * spec.ex,
      ey = spec.engineY || -3.25,
      er = spec.engine,
      z = spec.ez,
      es = spec.engineScale || 1;
    if (spec.narrow) {
      // CFM56-7B has a flattened intake and short asymmetric cowling; CFM56-5B
      // uses a larger round intake and a different fan-cowl / core profile.
      const b = b737,
        contour = b
          ? [
              [0, 0.87],
              [0.1, 0.93],
              [0.32, 0.99],
              [0.72, 1],
              [1.65, 0.97],
              [2.25, 0.86],
              [2.7, 0.7],
            ]
          : [
              [0, 0.91],
              [0.12, 0.98],
              [0.38, 1.025],
              [1.1, 1.02],
              [1.95, 0.97],
              [2.56, 0.85],
              [2.93, 0.72],
            ];
      tube(
        ex,
        ey,
        contour.map((q) => [z + q[0], er * q[1]]),
        engineColor || [181, 198, 217],
      );
      // Airline marks are attached to each engine cowling, not drawn in screen space.
      if (!wireframe && airline === 'spirit') {
        const enginePoint = (distance, dy, lift = 0.03) => {
          let k = 1;
          while (k < contour.length - 1 && distance > contour[k][0]) k++;
          const lo = contour[k - 1],
            hi = contour[k],
            t = (distance - lo[0]) / (hi[0] - lo[0]),
            radius = er * (lo[1] + (hi[1] - lo[1]) * t),
            outer = Math.sqrt(Math.max(0, radius * radius - dy * dy));
          return [ex + sign * (outer + lift), ey + dy, z + distance];
        };
        const normal = [sign, 0, 0];
        part = { kind: 'decal', marking: 'engine-livery', sign, normal };
        // «Home of the bare fare» in two lines, as on N657NK.
        for (const [text, size, bottom] of [
          ['HOME OF THE', 0.17, 0.24],
          ['BARE FARE', 0.34, -0.17],
        ]) {
          const { shapes } = line(text),
            begin = 1.5 - 1.05 * sign;
          for (const shape of shapes)
            add(
              shape.map(([x, y]) =>
                enginePoint(begin + sign * x * size * (2.1 / 2.35), bottom + y * size, 0.065),
              ),
              airlineColor,
              false,
              [normal, normal, normal, normal],
            );
        }
        part = null;
      }
      const fy = ey + (b ? 0.1 : 0),
        outer = er * (b ? 0.87 : 0.91),
        inner = er * (b ? 0.79 : 0.86),
        lipSegments = wireframe ? 18 : 36;
      // The 737 cowling has a flattened bottom, but its raised fan and duct are
      // circular. The closed lip joins those different cross sections.
      for (let j = 0; j < lipSegments; j++) {
        const at = (t, inside) => {
          const sn = Math.sin(t),
            yy = b && sn < -0.52 ? -0.52 + (sn + 0.52) * 0.56 : sn;
          return inside
            ? [ex + Math.cos(t) * inner, fy + sn * inner, z + 0.025]
            : [ex + Math.cos(t) * outer * (b && sn < 0 ? 1 - sn * 0.045 : 1), ey + yy * outer, z];
        };
        add(
          [
            at((j / lipSegments) * Math.PI * 2, false),
            at(((j + 1) / lipSegments) * Math.PI * 2, false),
            at(((j + 1) / lipSegments) * Math.PI * 2, true),
            at((j / lipSegments) * Math.PI * 2, true),
          ],
          [204, 216, 225],
        );
      }
      tube(
        ex,
        fy,
        [
          [z + 0.025, inner],
          [z + 0.47, er * (b ? 0.77 : 0.84)],
        ],
        [56, 77, 97],
        wireframe ? 18 : 36,
        true,
      );
      const fanZ = z + 0.48,
        fanR = er * (b ? 0.76 : 0.82);
      add(
        Array.from({ length: wireframe ? 16 : 32 }, (_, j) => [
          ex + Math.cos((j / (wireframe ? 16 : 32)) * Math.PI * 2) * fanR,
          fy + Math.sin((j / (wireframe ? 16 : 32)) * Math.PI * 2) * fanR,
          fanZ,
        ]),
        dark,
        false,
      );
      part = { kind: 'fan', x: ex, y: fy };
      const bladeCount = b ? 24 : 36,
        bladeStep = (Math.PI * 2) / bladeCount;
      if (!wireframe)
        for (let j = 0; j < bladeCount; j++) {
          const t = j * bladeStep;
          add(
            [
              [ex + Math.cos(t) * er * 0.19, fy + Math.sin(t) * er * 0.19, fanZ - 0.025],
              [
                ex + Math.cos(t + bladeStep * 0.45) * fanR,
                fy + Math.sin(t + bladeStep * 0.45) * fanR,
                fanZ - 0.025,
              ],
              [
                ex + Math.cos(t + bladeStep * 0.88) * fanR * 0.94,
                fy + Math.sin(t + bladeStep * 0.88) * fanR * 0.94,
                fanZ - 0.025,
              ],
            ],
            [83, 109, 129],
            false,
          );
        }
      tube(
        ex,
        fy,
        [
          [z + 0.16, 0.018],
          [fanZ, er * 0.22],
        ],
        [91, 111, 131],
        wireframe ? 12 : 24,
        true,
      );
      part = null;
      tube(
        ex,
        fy,
        [
          [z + 2.45, er * 0.52],
          [z + 3.18, er * 0.39],
          [z + 3.62, er * 0.26],
        ],
        [84, 99, 115],
        wireframe ? 18 : 36,
        true,
      );
      add(
        Array.from({ length: 24 }, (_, j) => [
          ex + Math.cos((j / 12) * Math.PI) * er * 0.25,
          fy + Math.sin((j / 12) * Math.PI) * er * 0.25,
          z + 3.63,
        ]),
        dark,
        false,
      );
      tube(
        ex,
        fy,
        [
          [z + 3.35, er * 0.19],
          [z + 3.95, 0.025],
        ],
        [132, 145, 156],
        wireframe ? 18 : 36,
        true,
      );
      // Thin cowl and thrust-reverser joints follow the actual outer radius.
      for (const k of [2, 4]) {
        const q = contour[k];
        tube(
          ex,
          ey,
          [
            [z + q[0], er * q[1] + 0.007],
            [z + q[0] + 0.018, er * q[1] + 0.007],
          ],
          [118, 135, 151],
        );
      }
      // CFM pylon top and nacelle strakes stay fixed to the engine assembly.
      if (!wireframe && !['E190', 'CRJ7'].includes(a.code))
        for (const side of [-1, 1])
          add(
            [
              [ex + side * er * 0.84, ey + er * 0.48, z + 0.65],
              [ex + side * er * 1.1, ey + er * 0.6, z + 1.28],
              [ex + side * er * 0.87, ey + er * 0.48, z + 1.8],
            ],
            [147, 168, 187],
          );
    } else {
      // Rounded intake lip, recessed fan, tapered exhaust and spinner.
      const before = faces.length;
      tube(
        ex,
        ey,
        [
          [z, er * 0.88],
          [z + 0.25, er],
          [z + 1 * es, er * 1.04],
          [z + 3.9 * es, er * 0.94],
          [z + 5.4 * es, er * 0.7],
        ],
        engineColor || [172, 192, 215],
      );
      if (airline === 'condor')
        badge(faces.slice(before), z + half + 2.9, ey + 0.35, 0.62, airlineColor, body, CONDOR);
      if (airline === 'AEROFLOT' && !wireframe)
        tube(
          ex,
          ey,
          [
            [z + 0.12, er * 0.94],
            [z + 0.2, er * 0.98],
          ],
          [232, 78, 35],
          36,
          true,
        );
      tube(
        ex,
        ey,
        [
          [z - 0.015 * es, er * 0.88],
          [z + 0.55, er * 0.76],
        ],
        [74, 100, 128],
      );
      const disc = Array.from({ length: 28 }, (_, j) => [
        ex + Math.cos((j / 28) * 2 * Math.PI) * er * 0.77,
        ey + Math.sin((j / 28) * 2 * Math.PI) * er * 0.77,
        z + 0.6,
      ]);
      add(disc, dark, false);
      part = { kind: 'fan', x: ex, y: ey };
      for (let j = 0; j < 20; j++) {
        const t = (j / 20) * 2 * Math.PI;
        add(
          [
            [ex + Math.cos(t) * er * 0.22, ey + Math.sin(t) * er * 0.22, z + 0.54],
            [ex + Math.cos(t + 0.16) * er * 0.73, ey + Math.sin(t + 0.16) * er * 0.73, z + 0.54],
            [ex + Math.cos(t + 0.27) * er * 0.67, ey + Math.sin(t + 0.27) * er * 0.67, z + 0.54],
          ],
          [79, 109, 139],
          false,
        );
      }
      tube(
        ex,
        ey,
        [
          [z + 0.04, 0.025],
          [z + 0.6, er * 0.24],
        ],
        [63, 81, 103],
        24,
      );
      // The spiral makes slow fan rotation readable without a high-frequency blur.
      for (let j = 0; j < 28; j++) {
        const spiral = (t) => {
            const radius = er * (0.025 + t * 0.17),
              angle = t * Math.PI * 2.5;
            return [
              ex + Math.cos(angle) * radius,
              ey + Math.sin(angle) * radius,
              z + 0.015 + (0.56 * es * radius) / (er * 0.24),
            ];
          },
          a = spiral(j / 28),
          b = spiral((j + 1) / 28),
          offset = 0.025;
        add(
          [
            [a[0] - offset, a[1], a[2]],
            [a[0] + offset, a[1], a[2]],
            [b[0] + offset, b[1], b[2]],
            [b[0] - offset, b[1], b[2]],
          ],
          [220, 234, 244],
          false,
        );
      }
      part = null;
      tube(
        ex,
        ey,
        [
          [z + 4.9 * es, er * 0.57],
          [z + 6.3 * es, er * 0.36],
        ],
        [58, 79, 101],
      );
      add(
        Array.from({ length: 24 }, (_, j) => [
          ex + Math.cos((j / 12) * Math.PI) * er * 0.36,
          ey + Math.sin((j / 12) * Math.PI) * er * 0.36,
          z + 6.31 * es,
        ]),
        dark,
        false,
      );
    }
    let engineWing = stations[0];
    {
      let k = 1;
      while (k < stations.length - 1 && spec.ex > stations[k][0]) k++;
      const p = stations[k - 1],
        q = stations[k],
        t = (spec.ex - p[0]) / (q[0] - p[0]);
      engineWing = p.map((v, i) => v + t * (q[i] - v));
    }
    // The pylon is a lofted body with a rounded nose and a thin tail. Under a wing it stands on the
    // cowling, at the tail of a fuselage it lies between the skin and the cowling (DA-FR-354).
    const width = spec.narrow ? 0.19 : 0.33,
      profile = [
        [0, 0],
        [0.03, 0.55],
        [0.12, 0.92],
        [0.35, 1],
        [0.7, 0.7],
        [1, 0.06],
      ],
      ribs = spec.rear
        ? [
            [0.85, z + 0.75, z + 3.1],
            [ex - er * 0.9, z + 0.95, z + 2.85],
          ].map(([x, from, to]) => (f, side) => [
            sign * x,
            ey + side * 0.13,
            from + (to - from) * f,
          ])
        : [
            [ey + er * 0.82, z + 0.75 * es, z + 4.6 * es + 0.6],
            [
              ey + er * 1.06,
              z + 1.15 * es,
              (z + 4.6 * es + 0.6 + engineWing[2] + engineWing[3] * 0.52) / 2,
            ],
            [
              engineWing[1] - engineWing[4] * 0.35,
              Math.max(z + 1.7 * es, engineWing[2] - 0.25),
              engineWing[2] + engineWing[3] * 0.52,
            ],
          ].map(([y, from, to]) => (f, side) => [ex + side * width, y, from + (to - from) * f]);
    const rib = (at, [f, w], side) => at(f, side * w);
    for (let k = 1; k < ribs.length; k++)
      for (let i = 1; i < profile.length; i++)
        for (const side of [-1, 1])
          add(
            [
              rib(ribs[k - 1], profile[i - 1], side),
              rib(ribs[k], profile[i - 1], side),
              rib(ribs[k], profile[i], side),
              rib(ribs[k - 1], profile[i], side),
            ],
            engineColor && airline !== 'AEROFLOT'
              ? engineColor.map((v) => v * 0.9)
              : [158, 177, 198],
          );
    // Narrow nacelle panel joints and flap-track fairings remain subtle at full scale.
    if (!spec.narrow)
      for (const dz of [1.05, 3.85])
        tube(
          ex,
          ey,
          [
            [z + dz * es, er * (dz < 2 ? 1.04 : 0.94) + 0.012],
            [z + (dz + 0.025) * es, er * (dz < 2 ? 1.04 : 0.94) + 0.012],
          ],
          [114, 135, 156],
        );
    for (const x of spec.narrow
      ? [a.span * 0.1, a.span * 0.2, a.span * 0.29]
      : [7.8, 13.5, Math.min(19.5, stations[2][0] - 0.65)]) {
      let i = 1;
      while (i < stations.length - 1 && x > stations[i][0]) i++;
      const p = stations[i - 1],
        q = stations[i],
        t = (x - p[0]) / (q[0] - p[0]),
        yy = p[1] + (q[1] - p[1]) * t - 0.3,
        trailing = p[2] + p[3] + (q[2] + q[3] - p[2] - p[3]) * t;
      // The aft fairing shares its flap's swept hinge and Fowler translation.
      part = { kind: 'flap', component: 'fairing', sign, hinge: p, end: q };
      tube(
        sign * x,
        yy,
        [
          [trailing - 2.1, 0.02],
          [trailing - 1.1, 0.16],
          [trailing + 0.5, 0.12],
          [trailing + 1.3, 0.015],
        ],
        [130, 150, 172],
        12,
      );
      part = null;
    }
    // Every marking follows the same loft as the skin. The depth buffer handles
    // occlusion by wings, the nose and the opposite side of the aircraft.
    function skinPoint(y, z, lift = 0.025) {
      const q = fuselageSection(a, z),
        t = Math.asin(Math.max(-0.99, Math.min(0.99, (y - q.center) / (q.radius * q.vertical))));
      return surface(sign > 0 ? t : Math.PI - t, z, lift);
    }
    let marking = 'panel';
    function skinPatch(outline, color, lift = 0.025, material = 0) {
      if (wireframe) return;
      const at = (q) => skinPoint(q[1], q[0], lift),
        center = outline.reduce(
          (p, q) => [p[0] + q[0] / outline.length, p[1] + q[1] / outline.length],
          [0, 0],
        );
      part = { kind: 'decal', marking, sign, normal: surfaceNormal(at(center)) };
      // A large triangle's corners can be outside the skin while its middle is
      // buried inside it. Split the worst curved edge until the entire panel
      // follows the surface within 3 mm, keeping nested door outlines separated.
      function triangle(chart, pts, depth = 0) {
        let edge = -1,
          error = 0,
          mid = null,
          midPoint = null;
        for (let i = 0; i < 3; i++) {
          const j = (i + 1) % 3,
            q = chart[i].map((v, k) => (v + chart[j][k]) / 2),
            p = at(q),
            deviation = Math.hypot(...p.map((v, k) => v - (pts[i][k] + pts[j][k]) / 2));
          if (deviation > error) {
            error = deviation;
            edge = i;
            mid = q;
            midPoint = p;
          }
        }
        if (error > 0.003 && depth < 9) {
          const j = (edge + 1) % 3,
            k = (edge + 2) % 3;
          triangle([chart[edge], mid, chart[k]], [pts[edge], midPoint, pts[k]], depth + 1);
          triangle([mid, chart[j], chart[k]], [midPoint, pts[j], pts[k]], depth + 1);
        } else add(pts, color, false, pts.map(surfaceNormal), material);
      }
      const rim = outline.map(at),
        middle = at(center);
      for (let i = 0; i < outline.length; i++) {
        const next = (i + 1) % outline.length;
        triangle([center, outline[i], outline[next]], [middle, rim[i], rim[next]]);
      }
      part = null;
    }
    function skinStroke(points, color, width = 0.025, lift = 0.043) {
      for (let i = 1; i < points.length; i++) {
        const [z, y] = points[i - 1],
          [zz, yy] = points[i],
          len = Math.hypot(zz - z, yy - y) || 1,
          dz = (((yy - y) / len) * width) / 2,
          dy = ((-(zz - z) / len) * width) / 2;
        skinPatch(
          [
            [z + dz, y + dy],
            [zz + dz, yy + dy],
            [zz - dz, yy - dy],
            [z - dz, y - dy],
          ],
          color,
          lift,
        );
      }
    }
    const rounded = (z, y, w, h, round = 0.15, steps = 1) =>
      [
        [1, -1, -Math.PI / 2],
        [1, 1, 0],
        [-1, 1, Math.PI / 2],
        [-1, -1, Math.PI],
      ].flatMap(([dz, dy, from]) =>
        Array.from({ length: steps + 1 }, (_, i) => {
          const t = from + ((i / steps) * Math.PI) / 2;
          return [
            z + dz * (w / 2 - round) + round * Math.cos(t),
            y + dy * (h / 2 - round) + round * Math.sin(t),
          ];
        }),
      );
    // Filled wordmarks are made from short surface patches, so they follow
    // the fuselage and are occluded correctly as the model rotates.
    if (!wireframe) {
      marking = 'livery';
      // Words on the side: mark, start and width along the hull, bottom, height and colour.
      const front = -half + spec.doors[0] + 2,
        left = sign > 0,
        words = {
          AEROFLOT: [
            [left ? 'АЭРОФЛОТ' : 'AEROFLOT', front, 12.4, 1.62, 0.9],
            [
              left ? 'Российские авиалинии' : 'Russian Airlines',
              front + (left ? 5.6 : 0),
              6.8,
              1.27,
              0.19,
            ],
          ],
          American: [['American', -half + 9.95, 12.6, -0.05, 1.95]],
          spirit: [['spirit', -half + 12.45, 12.3, -1.05, 3]],
          S7: [['S7', -half + 6.66, 0.88, -0.74, 0.58]],
          condor: [['condor', -half + 8.7, 7.4, -1.25, 1.75]],
          Lufthansa: [
            ['Lufthansa', -half + 6.3, 3.7, -0.5, 0.58],
            left
              ? ['100', -half + 41.6, 6, -1.15, 2.6, [128, 146, 166]]
              : ['1926 | 2026', -half + 37.4, 14.6, -0.75, 2.05, [140, 157, 176]],
          ],
          Alitalia: [['Alitalia', -half + 7.2, 3.45, 1.05, 0.54]],
          DELTA: [
            ['DELTA', -half + 6.8, 2.6, 0.63, 0.46],
            ['CONNECTION', -half + 8.2, 2.9, -0.24, 0.24, [92, 106, 130]],
          ],
        }[airline];
      for (const [name, start, titleWidth, bottom, height, ink = airlineColor] of words)
        for (const shape of letters(name))
          skinPatch(
            shape.map(([x, y]) => [start + (left ? x : 1 - x) * titleWidth, bottom + y * height]),
            ink,
            airline === 'S7' ? 0.034 : 0.021,
          );
      if (airline === 'DELTA')
        for (const shape of [
          [
            [0, 0.5],
            [0, 0.06],
            [-0.52, -0.16],
          ],
          [
            [0, 0.5],
            [0.52, -0.16],
            [0, 0.06],
          ],
          [
            [-0.6, -0.28],
            [0, -0.03],
            [0.6, -0.28],
            [0.6, -0.4],
            [-0.6, -0.4],
          ],
        ])
          skinPatch(
            shape.map(([x, y]) => [-half + 6.25 + x * 0.55, 0.87 + y * 0.58]),
            [200, 16, 46],
            0.021,
          );
      if (airline === 'American')
        // The flight symbol: a blue wing above, the head of an eagle between and a red wing below.
        for (const [shape, ink] of [
          ...[
            [0, [70, 160, 222]],
            [1, [44, 126, 200]],
            [2, [26, 92, 168]],
          ].map(([i, ink]) => {
            const from = i / 3,
              to = (i + 1) / 3;
            return [
              [
                [2.3 - 0.75 * from, 2.2 - 0.74 * from],
                [1.8 - 0.95 * from, 2.2 - 0.74 * from],
                [1.8 - 0.95 * to, 2.2 - 0.74 * to],
                [2.3 - 0.75 * to, 2.2 - 0.74 * to],
              ],
              ink,
            ];
          }),
          [
            [
              [1.55, 1.38],
              [0.95, 1.38],
              [0.2, 1.26],
              [0.12, 1.14],
              [0.62, 1.16],
              [1.42, 0.92],
            ],
            [236, 240, 244],
          ],
          [
            [
              [0.95, 1.38],
              [0.2, 1.26],
              [0.12, 1.14],
              [0.62, 1.25],
            ],
            [128, 139, 153],
          ],
          [
            [
              [1.12, 0.78],
              [0.62, 1.16],
              [0.32, 0.86],
              [0.88, 0.42],
            ],
            [214, 38, 48],
          ],
          [
            [
              [0.88, 0.42],
              [0.32, 0.86],
              [-0.36, 0],
              [0.48, 0],
              [0.68, 0.14],
            ],
            [178, 24, 36],
          ],
        ])
          skinPatch(
            shape.map(([z, y]) => [-half + 7.4 + z, y]),
            ink,
            0.021,
          );
      const inscribe = (text, start, bottom, size, ink, lift = 0.03) => {
        const { shapes, length } = line(text);
        for (const shape of shapes)
          skinPatch(
            shape.map(([x, y]) => [
              -half + start + (left ? x : length - x) * size,
              bottom + y * size,
            ]),
            ink,
            lift,
          );
      };
      if (airline === 'spirit')
        // The letters look scratched by hand: thin yellow strokes run through them.
        for (let i = 0; i < 46; i++) {
          const x = ((i * 0.618) % 1) * 11.6,
            y = ((i * 0.377) % 1) * 1.9 - 0.45,
            size = 0.22 + ((i * 0.53) % 1) * 0.3;
          skinStroke(
            [
              [-half + 12.7 + x, y],
              [-half + 12.7 + x + size * (left ? 0.75 : -0.75), y + size],
            ],
            body,
            0.026,
            0.028,
          );
        }
      if (airline === 'S7') {
        inscribe('www.s7.ru', 8.25, -0.62, 0.42, [206, 35, 48]);
        // Green figures of passengers stand and walk from the wing to the rear door.
        const people = [
          [23.4, 2.35, 0.1],
          [24.35, 2.5, 0.26],
          [25.2, 1.45, 0.12],
          [26.05, 2.4, 0.3],
          [27.05, 2.55, 0.08],
          [28, 2.3, 0.24],
          [28.95, 2.45, 0.12],
          [29.9, 2.25, 0.28],
          [30.8, 2.4, 0.1],
        ];
        for (const [at, tall, stride] of people)
          for (const shape of [
            Array.from({ length: 10 }, (_, i) => [
              0.055 * Math.cos((i * Math.PI) / 5),
              0.925 + 0.07 * Math.sin((i * Math.PI) / 5),
            ]),
            [
              [-0.1, 0.83],
              [0.1, 0.83],
              [0.075, 0.46],
              [-0.075, 0.46],
            ],
            [
              [-0.075, 0.5],
              [0.015, 0.5],
              [-stride / 2 + 0.03, 0],
              [-stride / 2 - 0.05, 0],
            ],
            [
              [-0.015, 0.5],
              [0.075, 0.5],
              [stride / 2 + 0.05, 0],
              [stride / 2 - 0.03, 0],
            ],
            [
              [-0.1, 0.83],
              [-0.06, 0.78],
              [-0.1 - stride * 0.35, 0.42],
              [-0.14 - stride * 0.35, 0.44],
            ],
            [
              [0.1, 0.83],
              [0.06, 0.78],
              [0.1 + stride * 0.3, 0.44],
              [0.14 + stride * 0.3, 0.47],
            ],
          ])
            skinPatch(
              shape.map(([x, y]) => [-half + at + x * tall, -1.32 + y * tall]),
              [116, 176, 40],
              0.02,
            );
      }
      if (airline === 'AEROFLOT')
        // The winged emblem under the first letters of the name.
        for (const shape of [
          ...[-1, 1].flatMap((way) =>
            [0, 1, 2].map((k) => [
              [way * 0.14, 0.05 - k * 0.05],
              [way * (0.95 - k * 0.24), 0.13 - k * 0.09],
              [way * (0.8 - k * 0.22), 0.07 - k * 0.09],
              [way * 0.14, 0.01 - k * 0.05],
            ]),
          ),
          Array.from({ length: 10 }, (_, i) => [
            0.11 * Math.cos((i * Math.PI) / 5),
            0.11 * Math.sin((i * Math.PI) / 5),
          ]),
        ])
          skinPatch(
            shape.map(([x, y]) => [front + (left ? 1.3 : 11.1) + x, 1.4 + y]),
            airlineColor,
            0.024,
          );
      const registration = registrations[a.code];
      if (registration) {
        const [text, start, bottom, size] = registration;
        marking = 'registration';
        inscribe(
          text,
          start,
          bottom,
          size,
          { Lufthansa: [240, 243, 246], S7: [40, 118, 44], DELTA: airlineColor }[airline] || [
            24, 30, 44,
          ],
        );
        marking = 'livery';
      }
      // The static ports behind the nose have a red ring that nothing may cover.
      marking = 'technical';
      for (const y of spec.narrow ? [-0.72] : [-1.05, -1.35]) {
        const d = spec.doors[0] + (spec.narrow ? 0.95 : 1.5),
          ring = (size) =>
            Array.from({ length: 14 }, (_, i) => [
              -half + d + size * Math.cos((i * Math.PI) / 7),
              y * (spec.rear ? 0.75 : 1) + size * Math.sin((i * Math.PI) / 7),
            ]);
        skinPatch(ring(0.115), [176, 48, 50], 0.03);
        skinPatch(ring(0.085), [186, 194, 202], 0.036);
        skinPatch(ring(0.025), [52, 62, 74], 0.042);
      }
      // Service panels: ground power behind the nose gear, water and waste ahead of the tail.
      for (const [d, y, w, h] of [
        [spec.rear ? spec.doors[0] + 1.6 : (spec.noseGearD || 8.6) + 1.5, -0.62, 0.5, 0.36],
        ...(left
          ? [
              [spec.doors.at(-1) - 3.2, -0.5, 0.62, 0.42],
              [spec.doors.at(-1) - 2.2, -0.5, 0.36, 0.42],
            ]
          : []),
      ]) {
        const edges = rounded(-half + d, y * a.r, w, h, 0.05);
        skinStroke([...edges, edges[0]], outlineColor, 0.018, 0.03);
      }
      marking = 'livery';
      const flagZ =
          airline === 'AEROFLOT'
            ? -half + spec.noseLength * 0.52
            : registration?.[4]
              ? -half + registration[4]
              : half - (spec.windowEnd ? spec.windowEnd - 0.4 : spec.narrow ? 6.8 : 11.5),
        flagW = spec.narrow ? 0.58 : 0.78,
        flagH = spec.narrow ? 0.3 : 0.4,
        yFlag = registration?.[5] ?? (spec.rear ? 0.3 : 0.54);
      const cols = {
        AEROFLOT: [
          [245, 245, 242],
          [43, 79, 160],
          [199, 42, 51],
        ],
        Lufthansa: [
          [26, 26, 28],
          [205, 36, 42],
          [244, 196, 48],
        ],
        condor: [
          [26, 26, 28],
          [205, 36, 42],
          [244, 196, 48],
        ],
      };
      cols.S7 = cols.AEROFLOT;
      if (cols[airline]) {
        for (let i = 0; i < 3; i++) {
          const top = yFlag + flagH / 2 - (i * flagH) / 3,
            bottom = top - flagH / 3;
          skinPatch(
            [
              [flagZ, bottom],
              [flagZ + flagW, bottom],
              [flagZ + flagW, top],
              [flagZ, top],
            ],
            cols[airline][i],
            0.065,
          );
        }
      } else if (airline !== 'Alitalia') {
        for (let i = 0; i < 6; i++) {
          const top = yFlag + flagH / 2 - (i * flagH) / 6,
            bottom = top - flagH / 6;
          skinPatch(
            [
              [flagZ, bottom],
              [flagZ + flagW, bottom],
              [flagZ + flagW, top],
              [flagZ, top],
            ],
            i % 2 ? [244, 244, 239] : [190, 42, 48],
            0.065,
          );
        }
        const sideStart = sign > 0 ? flagZ : flagZ + flagW * 0.56;
        skinPatch(
          [
            [sideStart, yFlag],
            [sideStart + flagW * 0.44, yFlag],
            [sideStart + flagW * 0.44, yFlag + flagH * 0.5],
            [sideStart, yFlag + flagH * 0.5],
          ],
          [35, 65, 121],
          0.075,
        );
      }
    }
    const windowY = spec.windowY ?? 1,
      windowStep = spec.windowStep || (spec.narrow ? 0.65 : a.code === 'A35K' ? 0.9 : 0.94),
      windowWidth = spec.narrow ? 0.28 : a.code === 'A35K' ? 0.42 : 0.36;
    marking = 'window';
    for (
      let wz = -half + spec.doors[0] + 1.6;
      wz < half - (spec.windowEnd || (spec.narrow ? (b737 ? 6.0 : 6.1) : 12));
      wz += windowStep
    ) {
      if (spec.doors.some((d) => Math.abs(wz - (-half + d)) < 0.9)) continue;
      const height = spec.narrow ? 0.42 : 0.48;
      skinPatch(
        rounded(wz, windowY, windowWidth, height, windowWidth * 0.46, 4),
        airline === 'Lufthansa' ? [196, 204, 212] : [61, 77, 94],
        0.032,
      );
      skinPatch(
        rounded(wz, windowY, windowWidth - 0.06, height - 0.07, windowWidth * 0.37, 4),
        [9, 29, 43],
        0.044,
        1,
      );
      skinStroke(
        [
          [wz - windowWidth * 0.2, windowY + 0.12],
          [wz + windowWidth * 0.18, windowY + 0.12],
        ],
        [80, 123, 147],
        0.023,
        0.056,
      );
    }
    function cockpitPatch(corners, color, lift, material = 1, outline = false) {
      if (wireframe) return;
      const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
        flat = b737
          ? corners.map(([t, d]) => surface(sign > 0 ? t : Math.PI - t, -half + d, lift))
          : null,
        physical = ['A339', 'A35K'].includes(a.code)
          ? corners.map(([t, d]) => [surface(t, -half + d)[1], d])
          : null,
        // A pane is flat glass with straight edges: the chart lies on its corners in space and is
        // then pressed onto the skin (DA-FR-411).
        glass = corners.map(([t, d]) => (outline ? null : surface(t, -half + d))),
        fromHeight = (y, d) => {
          const q = fuselageSection(a, -half + d),
            t = Math.asin(Math.max(-1, Math.min(1, (y - q.center) / (q.radius * q.vertical))));
          return surface(sign > 0 ? t : Math.PI - t, -half + d, lift);
        },
        at = (u, v) => {
          if (outline) return fromHeight(u, v);
          if (physical) {
            let [y, d] = mix(mix(physical[0], physical[1], u), mix(physical[3], physical[2], u), v);
            if (Math.abs(corners[0][0] - 1.54) < 0.001 && Math.abs(corners[3][0] - 1.54) < 0.001) {
              const dd = physical[0][1] * (1 - v) + physical[3][1] * v,
                actual = surface(1.54, -half + dd)[1],
                linear = physical[0][0] * (1 - v) + physical[3][0] * v;
              y += (actual - linear) * (1 - u);
            }
            return fromHeight(y, d);
          }
          if (flat)
            return flat[0].map((x, i) =>
              u >= v
                ? x * (1 - u) + flat[1][i] * (u - v) + flat[2][i] * v
                : x * (1 - v) + flat[2][i] * u + flat[3][i] * (v - u),
            );
          const [x, y, z] = mix(mix(glass[0], glass[1], u), mix(glass[3], glass[2], u), v),
            q = fuselageSection(a, z),
            t = Math.atan2((y - q.center) / q.vertical, x);
          return surface(sign > 0 ? t : Math.PI - t, z, lift);
        };
      function triangle(chart, pts = chart.map((q) => at(...q)), depth = 0) {
        let error = 0,
          edge = -1,
          mid = null,
          midPoint = null;
        for (let i = 0; i < 3; i++) {
          const j = (i + 1) % 3,
            q = chart[i].map((v, k) => (v + chart[j][k]) / 2),
            p = at(...q),
            e = Math.hypot(...p.map((v, k) => v - (pts[i][k] + pts[j][k]) / 2));
          if (e > error) {
            error = e;
            edge = i;
            mid = q;
            midPoint = p;
          }
        }
        if (physical && depth < 10) {
          const center = chart[0].map((v, i) => (v + chart[1][i] + chart[2][i]) / 3),
            sample = at(...center),
            deviation = Math.hypot(
              ...sample.map((v, i) => v - (pts[0][i] + pts[1][i] + pts[2][i]) / 3),
            );
          if (deviation > 0.002 && deviation > error) {
            for (let i = 0; i < 3; i++) {
              const j = (i + 1) % 3;
              triangle([chart[i], chart[j], center], [pts[i], pts[j], sample], depth + 1);
            }
            return;
          }
        }
        if (error > (physical ? 0.002 : 0.003) && depth < (physical ? 10 : 8)) {
          const j = (edge + 1) % 3,
            k = (edge + 2) % 3;
          triangle([chart[edge], mid, chart[k]], [pts[edge], midPoint, pts[k]], depth + 1);
          triangle([mid, chart[j], chart[k]], [midPoint, pts[j], pts[k]], depth + 1);
        } else {
          part = outline
            ? { kind: 'glazing', component: 'mask', normal: surfaceNormal(pts[0]) }
            : { kind: 'glazing', normal: surfaceNormal(pts[0]) };
          add(pts, color, false, pts.map(surfaceNormal), material);
        }
      }
      if (outline) {
        const center = corners.reduce(
          (m, p) => [m[0] + p[0] / corners.length, m[1] + p[1] / corners.length],
          [0, 0],
        );
        for (let i = 0; i < corners.length; i++)
          triangle([center, corners[i], corners[(i + 1) % corners.length]]);
        part = null;
        return;
      }
      for (let u = 0; u < 4; u++)
        for (let v = 0; v < 4; v++) {
          const p = [
            [u / 4, v / 4],
            [(u + 1) / 4, v / 4],
            [(u + 1) / 4, (v + 1) / 4],
            [u / 4, (v + 1) / 4],
          ];
          triangle([p[0], p[1], p[2]]);
          triangle([p[0], p[2], p[3]]);
        }
      part = null;
    }
    const boeing = a.code === 'B77W' || b737,
      xwb = a.code === 'A35K',
      stretch = xwb ? 1.08 : boeing ? 1 : 0.9;
    // Six distinct panes. The front windshield is swept back; side panes follow
    // the shoulder without turning into a continuous roof-wide glass band.
    // Define the window belt by its physical height, not by an angle that
    // drops along the widening fuselage. The lateral pane sills stay aligned.
    const paneCharts = spec.cockpit
      ? spec.cockpit
      : a.code === 'A321'
        ? [
            [
              [null, 2.0],
              [1.13, 2.35],
              [0.62, 1.76],
              [null, 1.32],
            ],
            [
              [1.15, 2.43],
              [1.15, 2.95],
              [0.55, 2.94],
              [0.62, 1.9],
            ],
            [
              [1.13, 3.03],
              [0.98, 3.42],
              [0.55, 3.54],
              [0.55, 3.02],
            ],
          ]
        : boeing
          ? [
              [
                [null, 2.25],
                [1.43, 2.55],
                [0.87, 2.3],
                [null, 1.42],
              ],
              [
                [1.45, 2.67],
                [1.45, 3.17],
                [0.76, 3.1],
                [0.86, 2.4],
              ],
              [
                [1.44, 3.28],
                [1.38, 3.76],
                [0.82, 3.84],
                [0.75, 3.21],
              ],
            ]
          : xwb
            ? [
                [
                  [null, 2.58],
                  [1.19, 2.72],
                  [0.55, 2.42],
                  [null, 1.98],
                ],
                [
                  [1.2, 2.82],
                  [1.19, 3.12],
                  [0.47, 3.1],
                  [0.53, 2.53],
                ],
                [
                  [1.18, 3.21],
                  [0.98, 3.58],
                  [0.57, 3.55],
                  [0.47, 3.19],
                ],
              ]
            : [
                [
                  [null, 1.93],
                  [1.22, 2.12],
                  [0.66, 1.74],
                  [null, 1.24],
                ],
                [
                  [1.23, 2.21],
                  [1.23, 2.47],
                  [0.64, 2.46],
                  [0.66, 1.85],
                ],
                [
                  [1.23, 2.56],
                  [1.12, 2.91],
                  [0.65, 3.02],
                  [0.64, 2.55],
                ],
              ];
    const cockpitChart = ([y, d]) => {
        const s = fuselageSection(a, -half + d);
        return [
          y === null
            ? 1.54
            : Math.asin(Math.max(-0.99, Math.min(0.99, (y - s.center) / (s.radius * s.vertical)))),
          d,
        ];
      },
      panes = paneCharts.map((p) => p.map(cockpitChart));
    const masked = xwb || a.code === 'A339';
    if (masked) {
      // Follow the entire glazing perimeter. The centreline reaches pi/2 so
      // the two halves form one continuous mask, without a white nose seam.
      const border = xwb
        ? [
            [null, 2.7],
            [1.3, 2.76],
            [1.3, 3.18],
            [1.18, 3.48],
            [0.95, 3.72],
            [0.7, 3.75],
            [0.47, 3.55],
            [0.36, 3.2],
            [0.38, 2.8],
            [0.46, 2.36],
            [null, 1.84],
          ]
        : [
            [null, 2.02],
            [1.33, 2.13],
            [1.35, 2.5],
            [1.29, 2.82],
            [1.12, 3.08],
            [0.86, 3.2],
            [0.64, 3.18],
            [0.54, 3.02],
            [0.53, 2.5],
            [0.55, 1.78],
            [null, 1.12],
          ];
      const mask = border.map(([y, d]) => [y === null ? surface(Math.PI / 2, -half + d)[1] : y, d]);
      for (let d = border.at(-1)[1] + 0.12; d < border[0][1]; d += 0.12)
        mask.push([surface(Math.PI / 2, -half + d)[1], d]);
      cockpitPatch(mask, [17, 24, 31], 0.036, 0, true);
      // A narrow centre mullion closes the joint between the mirrored halves.
      // It follows the actual crown curve at each station, not its end chord.
      for (let d = border.at(-1)[1]; d < border[0][1]; d += 0.08) {
        const end = Math.min(border[0][1], d + 0.08),
          at = (t, z) => surface(sign > 0 ? t : Math.PI - t, -half + z, 0.09),
          p = [
            at(Math.PI / 2 - 0.055, d),
            at(Math.PI / 2, d),
            at(Math.PI / 2, end),
            at(Math.PI / 2 - 0.055, end),
          ];
        for (const ids of [
          [0, 1, 2],
          [0, 2, 3],
        ]) {
          const q = ids.map((i) => p[i]);
          part = { kind: 'glazing', component: 'mask', normal: surfaceNormal(q[0]) };
          add(q, [17, 24, 31], false, q.map(surfaceNormal));
        }
        part = null;
      }
    }
    for (const pane of panes) {
      cockpitPatch(
        pane,
        masked ? [43, 52, 59] : b737 ? [173, 188, 202] : [102, 117, 131],
        masked ? 0.057 : 0.047,
        0,
      );
      const mid = pane.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4], [0, 0]);
      cockpitPatch(
        pane.map((p) => p.map((v, i) => mid[i] + (v - mid[i]) * (b737 ? 0.94 : 0.9))),
        [19, 41, 55],
        masked ? 0.083 : 0.073,
      );
    }
    const front = panes[0],
      mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
    // Narrow highlights are clipped to each pane. Raised wipers have a short
    // arm and blade below the pilot's direct line of sight.
    for (const pane of panes.slice(0, 2)) {
      const [p, q, r, s] = pane;
      cockpitPatch(
        [mix(p, s, 0.14), mix(q, r, 0.14), mix(q, r, 0.23), mix(p, s, 0.23)],
        [60, 94, 112],
        0.092,
      );
    }
    if (!wireframe) {
      const point = (q) => surface(sign > 0 ? q[0] : Math.PI - q[0], -half + q[1], 0.108),
        p = mix(front[3], front[2], 0.3),
        q = mix(front[3], front[2], 0.72),
        blade = mix(q, front[1], 0.22);
      beam(point(p), point(q), 0.018, [36, 43, 49]);
      beam(point(q), point(blade), 0.025, [26, 32, 39]);
    }
    // Passenger/crew exits: five pairs on the 777-300ER, four on each Airbus.
    marking = 'exit';
    for (const [i, d] of spec.doors.entries()) {
      const z = -half + d,
        small = Boolean(spec.exits?.includes(i)),
        w = small ? (spec.narrow ? 0.75 : 0.92) : spec.narrow ? 0.86 : 1.06,
        h = small ? (spec.narrow ? 0.92 : 1.65) : spec.narrow ? 1.8 : 1.96,
        cy = small && spec.narrow ? (spec.exitY ?? 0.85) : (spec.doorY ?? 0.53),
        glassY = small && spec.narrow ? cy + 0.17 : cy + 0.49,
        outline = rounded(z, cy, w, h, 0.16);
      // The smaller exits stay shut: they are only for an emergency.
      if (!small)
        doorways.push({
          outline,
          sign,
          at: skinPoint,
          depth: 1.1,
          move: spec.airstair && i === 0 && sign > 0 ? 'stairs' : 'slide',
          reach: w + 0.2,
        });
      skinStroke([...outline, outline[0]], outlineColor, 0.035, 0.052);
      skinPatch(rounded(z, glassY, 0.23, 0.33, 0.1, 3), [64, 83, 101], 0.071);
      skinPatch(rounded(z, glassY, 0.17, 0.26, 0.075, 3), [15, 39, 56], 0.085, 1);
      skinPatch(rounded(z + 0.18, cy - 0.16, 0.27, 0.12, 0.04), [88, 104, 119], 0.074);
      skinStroke(
        [
          [z + 0.09, cy - 0.16],
          [z + 0.26, cy - 0.16],
        ],
        [208, 99, 84],
        0.035,
        0.09,
      );
      // Exterior rescue outline and a red locator strip above the exit.
      skinStroke(
        [
          [z - 0.17, cy + h / 2 + 0.13],
          [z + 0.17, cy + h / 2 + 0.13],
        ],
        [160, 67, 62],
        0.055,
        0.063,
      );
      skinStroke(
        [
          [z - w * 0.34, cy - h / 2 + 0.08],
          [z + w * 0.34, cy - h / 2 + 0.08],
        ],
        [121, 139, 155],
        0.023,
        0.073,
      );
    }
    // Cargo doors are only on the right-hand side of the aircraft, which is at negative x.
    marking = 'cargo';
    if (sign < 0)
      for (const d of spec.cargo ||
        (spec.narrow ? (b737 ? [8.4, 22.5] : [9.1, 32]) : [spec.doors[1] - 4, a.len - 20])) {
        const z = -half + d,
          c = spec.rear ? 0.5 : spec.narrow ? 0.66 : 1;
        const outline = rounded(z, -1.25 * c, 2.8 * c, 1.55 * c, 0.15);
        doorways.push({
          outline,
          sign,
          at: skinPoint,
          depth: spec.narrow ? 1 : 1.6,
          move: b737 ? 'inward' : 'upward',
          cargo: true,
        });
        skinStroke([...outline, outline[0]], outlineColor, 0.035, 0.055);
        skinPatch(rounded(z + 0.75 * c, -1.16 * c, 0.28, 0.12, 0.03), [71, 87, 105], 0.065);
      }
    // Pitot probes sit below and behind the radome, clear of the windshield.
    const probe = skinPoint(0.05, -half + (b737 ? 1.65 : spec.narrow ? 2.6 : 3.6 * stretch), 0.04);
    beam(probe, [probe[0] + sign * 0.17, probe[1] - 0.04, probe[2] - 0.56], 0.025, [162, 181, 199]);
    {
      const gx = sign * spec.gearX,
        gz = spec.gearZ,
        wy = spec.ground + spec.tire;
      function wingBelly(x, z) {
        let i = 1;
        while (i < stations.length - 1 && x > stations[i][0]) i++;
        const h = stations[i - 1],
          e = stations[i],
          t = (x - h[0]) / (e[0] - h[0]),
          s = h.map((v, k) => v + (e[k] - v) * t),
          f = Math.max(0, Math.min(1, (z - s[2]) / s[3]));
        return s[1] - Math.sin(Math.PI * f) * s[4] - 0.025;
      }
      const mountY = wingBelly(spec.gearX, gz);
      part = { kind: 'mainGear', sign, pivot: [gx, mountY, gz] };
      // All exposed braces terminate at fittings beneath the wing. No endpoint is
      // placed inside the fuselage; internal sections are hidden by depth testing.
      beam([gx, mountY, gz], [gx, wy + 0.98, gz], 0.17, [133, 151, 170]);
      beam([gx, wy + 1.3, gz], [gx, wy + 0.12, gz], 0.095, [216, 226, 235]);
      beam(
        [gx, wy + 1.0, gz],
        [
          sign * (spec.narrow ? spec.gearX + 0.2 : 3.85),
          wingBelly(spec.narrow ? spec.gearX + 0.2 : 3.85, gz - 1.7),
          gz - 1.7,
        ],
        0.075,
        [149, 166, 185],
      );
      beam(
        [gx, wy + 1.5, gz],
        [
          sign * (spec.narrow ? spec.gearX + 0.4 : 4.15),
          wingBelly(spec.narrow ? spec.gearX + 0.4 : 4.15, gz + 1.35),
          gz + 1.35,
        ],
        0.07,
        [144, 161, 180],
      );
      beam(
        [gx + 0.13, wy + 0.65, gz - 0.15],
        [gx + 0.13, wy + 1.5, gz + 0.18],
        0.055,
        [104, 125, 148],
      );
      const spacing = spec.axles === 3 ? 1.36 : 1.4,
        start = gz - ((spec.axles - 1) * spacing) / 2;
      beam(
        [gx, wy, start - 0.26],
        [gx, wy, start + (spec.axles - 1) * spacing + 0.26],
        0.16,
        [98, 119, 142],
      );
      for (let k = 0; k < spec.axles; k++) {
        const z = start + k * spacing;
        beam([gx - 0.84, wy, z], [gx + 0.84, wy, z], 0.095, [168, 185, 202]);
        wheel(gx, wy, z, spec.tire);
      }
      part = null;
    }
  }
  // A swept, closed airfoil fin with a dorsal root fillet and separate rudder.
  // Curved thickness and vertex normals remove the old faceted triangular cap.
  const baseFinSections = spec.finSections.map((q) => [q[0], half - q[1], q[2], q[3]]),
    finSections = wireframe
      ? baseFinSections
      : (() => {
          const bottom = baseFinSections[0][0],
            top = baseFinSections.at(-1)[0],
            heights = [
              ...baseFinSections.map((q) => q[0]),
              ...Array.from({ length: 15 }, (_, i) => bottom + ((top - bottom) * i) / 14),
            ]
              .sort((x, y) => x - y)
              .filter((y, i, all) => i === 0 || y - all[i - 1] > 1e-5);
          return heights.map((y) => {
            let k = 1;
            while (k < baseFinSections.length - 1 && y > baseFinSections[k][0]) k++;
            const lo = baseFinSections[k - 1],
              hi = baseFinSections[k],
              t = (y - lo[0]) / (hi[0] - lo[0]);
            return lo.map((value, index) => value + (hi[index] - value) * t);
          });
        })(),
    fractions = wireframe ? [0, 0.12, 0.48, 0.73, 1] : Array.from({ length: 49 }, (_, i) => i / 48),
    finStart = faces.length;
  const finPoint = (q, f, side) => [
    side *
      q[3] *
      (2.969 * Math.sqrt(f) - 1.26 * f - 3.516 * f * f + 2.843 * f * f * f - 1.036 * f * f * f * f),
    q[0],
    q[1] + q[2] * f,
  ];
  for (let k = 1; k < finSections.length; k++)
    for (const side of [-1, 1])
      for (let j = 1; j < fractions.length; j++) {
        const u = fractions[j - 1],
          v = fractions[j],
          lo = finSections[k - 1],
          hi = finSections[k],
          p = [
            finPoint(lo, u, side),
            finPoint(hi, u, side),
            finPoint(hi, v, side),
            finPoint(lo, v, side),
          ],
          rudder = u >= 0.744,
          groove = u >= 0.73 && v <= 0.744;
        const normals = p.map((point, i) => {
          const f = i < 2 ? u : v,
            q = i === 1 || i === 2 ? hi : lo,
            e = 0.002,
            a1 = finPoint(q, Math.max(0, f - e), side),
            b1 = finPoint(q, Math.min(1, f + e), side),
            chord = b1.map((x, k) => x - a1[k]),
            span = finPoint(hi, f, side).map((x, k) => x - finPoint(lo, f, side)[k]);
          return [
            side * Math.abs(span[1] * chord[2]),
            -side * (span[0] * chord[2] - span[2] * chord[0]),
            -side * span[1] * chord[0],
          ];
        });
        add(p, finColor, true, normals, 0.12);
      }
  const finFaces = faces.slice(finStart);
  if (airline === 'condor') {
    for (const shape of [
      [
        [53.8, 1],
        [55.8, 1],
        [55.8, 13],
        [53.8, 13],
      ],
      [
        [57.7, 1],
        [59.6, 1],
        [59.6, 13],
        [57.7, 13],
      ],
      [
        [61.5, 11.6],
        [64, 11.6],
        [64, 4],
        [63, 4],
      ],
    ])
      paint(finFaces, shape, GREEN);
    badge(finFaces, 60.8, 8.8, 0.85, airlineColor, body, CONDOR);
  }
  if (airline === 'Lufthansa') badge(finFaces, 68.6, 5.1, 1.75, [246, 248, 250], finColor, CRANE);
  if (airline === 'Alitalia') {
    paint(
      finFaces,
      [
        [34.2, 5.35],
        [33.9, 0.4],
        [32.7, -0.55],
        [29.6, -0.6],
      ],
      body,
    );
    paint(
      finFaces,
      [
        [33.6, 3.7],
        [33.2, 0.6],
        [32.4, -0.35],
        [30.3, -0.55],
      ],
      [205, 32, 44],
      0.018,
    );
  }
  if (airline === 'DELTA')
    for (const [shape, color, lift] of [
      [
        [
          [26.4, 1.2],
          [29.9, 1.2],
          [30.9, 3.6],
          [28, 3.6],
        ],
        [200, 32, 52],
        0.012,
      ],
      [
        [
          [27.7, 1.2],
          [28.9, 1.2],
          [29.1, 2.6],
          [28.4, 3.6],
          [28, 3.6],
        ],
        [150, 22, 52],
        0.018,
      ],
      [
        [
          [28.7, 3.6],
          [29.3, 3.6],
          [30, 1.2],
          [29.5, 1.2],
        ],
        finColor,
        0.024,
      ],
    ])
      paint(finFaces, shape, color, lift);
  if (airline === 'American') {
    // Red bars over the whole chord; ahead of a slanted line the upper ones are blue.
    const bottom = baseFinSections[0][0],
      rise = baseFinSections.at(-1)[0] - bottom,
      edge = (share, chord) => {
        const y = bottom + rise * share;
        let k = 1;
        while (k < baseFinSections.length - 1 && y > baseFinSections[k][0]) k++;
        const lo = baseFinSections[k - 1],
          hi = baseFinSections[k],
          t = (y - lo[0]) / (hi[0] - lo[0]),
          [, start, length] = lo.map((v, i) => v + (hi[i] - v) * t);
        return [half + start + length * chord, y];
      },
      bar = (from, to, first, last) => [
        edge(from, first),
        edge(to, first),
        edge(to, last),
        edge(from, last),
      ];
    for (const [from, to] of [
      [0, 0.12],
      [0.23, 0.34],
      [0.45, 0.57],
      [0.68, 0.8],
      [0.91, 1],
    ]) {
      paint(finFaces, bar(from, to, 0.03, 1.1), [192, 43, 50]);
      paint(finFaces, bar(from, from + 0.045, 0.03, 1.1), [166, 32, 42], 0.018);
      if (to < 1) paint(finFaces, bar(to, to + 0.03, 0.48, 1.1), [201, 208, 216], 0.018);
    }
    paint(finFaces, bar(0.23, 1, 0.03, 0.48), finColor, 0.024);
    for (let i = 0; i < 7; i++) {
      const from = 0.23 + i * 0.11;
      paint(finFaces, bar(from, from + 0.09, 0.03, 0.48), [26, 66, 126], 0.03);
      paint(finFaces, bar(from + 0.045, from + 0.09, 0.03, 0.48), [44, 100, 168], 0.036);
    }
  }
  // Paint and markings follow the airfoil on each side of the fin.
  const finAt = (height, fraction, side, lift = 0.045) => {
    const y = baseFinSections[0][0] + height * (baseFinSections.at(-1)[0] - baseFinSections[0][0]);
    let k = 1;
    while (k < baseFinSections.length - 1 && y > baseFinSections[k][0]) k++;
    const lo = baseFinSections[k - 1],
      hi = baseFinSections[k],
      t = (y - lo[0]) / (hi[0] - lo[0]);
    const section = lo.map((v, i) => v + (hi[i] - v) * t);
    const point = finPoint(section, fraction, side);
    point[0] += side * lift;
    return point;
  };
  if (!wireframe && airline === 'AEROFLOT') {
    for (const side of [-1, 1]) {
      const normal = [side, 0, 0];
      part = { kind: 'decal', marking: 'aeroflot-tail-stripe', sign: side, normal };
      // The ribbon of the flag waves (DA-FR-412): narrow at the foot of the leading edge, it folds
      // at the rudder and goes on wider to the trailing edge.
      const FOLD = 0.68,
        ribbon = (f, behind) => {
          if (behind) return [0.41 + 0.1 * ((f - FOLD) / (1 - FOLD)), 0.31];
          const u = f / FOLD;
          return [0.05 + 0.3 * u + 0.07 * Math.sin(Math.PI * u), 0.1 + 0.17 * u];
        },
        colours = [
          [201, 36, 50],
          [46, 94, 171],
          [240, 242, 240],
        ],
        steps = 44;
      for (let i = 0; i < steps; i++) {
        const behind = i >= 30,
          at = (k) =>
            behind ? FOLD + ((k - 30) / 14) * (0.985 - FOLD) : 0.03 + (k / 30) * (FOLD - 0.03),
          f0 = at(i),
          f1 = at(i + 1),
          // The cloth darkens as it goes into the fold.
          shade = behind ? 1 : 1 - 0.28 * smooth((f1 - FOLD + 0.16) / 0.16);
        colours.forEach((colour, k) => {
          const [low0, wide0] = ribbon(f0, behind),
            [low1, wide1] = ribbon(f1, behind);
          add(
            [
              finAt(low0 + (wide0 * k) / 3, f0, side, 0.065),
              finAt(low1 + (wide1 * k) / 3, f1, side, 0.065),
              finAt(low1 + (wide1 * (k + 1)) / 3, f1, side, 0.065),
              finAt(low0 + (wide0 * (k + 1)) / 3, f0, side, 0.065),
            ],
            colour.map((v) => v * shade),
            false,
            [normal, normal, normal, normal],
          );
        });
      }
      part = null;
    }
  }
  // Airline logos are attached to each side of the vertical stabilizer.
  if (!wireframe && airline === 'spirit')
    for (const side of [-1, 1]) {
      // The word climbs along the fin; on the right-hand side it reads from the top down.
      const first = faces.length,
        ahead = [0.489, 0.872],
        up = [-0.872, 0.489];
      for (const shape of letters('spirit'))
        paint(
          finFaces,
          shape.map(([x, y]) => {
            const along = (side > 0 ? x : 1 - x) * 5.5;
            return [0, 1].map(
              (k) => [40.75, 1.95][k] + ahead[k] * along + up[k] * (y * 1.75 - 0.38),
            );
          }),
          airlineColor,
          0.03,
          side,
        );
      for (const face of faces.slice(first))
        face.part = { kind: 'decal', marking: 'tail-livery', sign: side, normal: [side, 0, 0] };
    }
  if (!wireframe && airline === 'S7')
    for (const side of [-1, 1]) {
      const first = faces.length,
        [d, y, size] = [a.len - 2.45, 5.75, 1.62];
      paint(finFaces, circle(d, y, size), [206, 35, 48], 0.02, side);
      for (const shape of letters('S7'))
        paint(
          finFaces,
          shape.map(([x, up]) => [
            d + side * (x - 0.5) * size * 1.42,
            y + (up - 0.5) * size * 0.95,
          ]),
          airlineColor,
          0.03,
          side,
        );
      for (const face of faces.slice(first))
        face.part = { kind: 'decal', marking: 'tail-livery', sign: side, normal: [side, 0, 0] };
    }
  const cap = finSections.at(-1);
  for (let j = 1; j < fractions.length; j++)
    add(
      [
        finPoint(cap, fractions[j - 1], -1),
        finPoint(cap, fractions[j - 1], 1),
        finPoint(cap, fractions[j], 1),
        finPoint(cap, fractions[j], -1),
      ],
      finColor,
    );
  // The APU outlet belongs to the raised tail cone, not to the body centreline.
  const aft = fuselageSection(a, half),
    apuPoint = (z, rr, t) => [Math.cos(t) * rr, aft.center + Math.sin(t) * rr * aft.vertical, z],
    apuN = wireframe ? 12 : 24;
  for (let j = 0; j < apuN; j++) {
    const t = (j / apuN) * Math.PI * 2,
      u = ((j + 1) / apuN) * Math.PI * 2;
    add(
      [
        apuPoint(half - 0.18, aft.radius * 1.1, t),
        apuPoint(half + 0.1, aft.radius * 0.94, t),
        apuPoint(half + 0.1, aft.radius * 0.94, u),
        apuPoint(half - 0.18, aft.radius * 1.1, u),
      ],
      [105, 122, 139],
      false,
      null,
      0.5,
    );
  }
  add(
    Array.from({ length: apuN }, (_, j) =>
      apuPoint(half + 0.105, aft.radius * 0.85, (j / apuN) * Math.PI * 2),
    ),
    [14, 22, 30],
    false,
  );
  function beam(a, b, radius, color) {
    const axis = b.map((v, i) => v - a[i]),
      len = Math.hypot(...axis),
      n = axis.map((v) => v / len),
      ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0],
      cross = (u, v) => [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ],
      raw = cross(n, ref),
      size = Math.hypot(...raw),
      u = raw.map((v) => v / size),
      v = cross(n, u),
      point = (p, t) => p.map((x, i) => x + radius * (u[i] * Math.cos(t) + v[i] * Math.sin(t)));
    for (let j = 0; j < 8; j++)
      add(
        [
          point(a, (j * Math.PI) / 4),
          point(b, (j * Math.PI) / 4),
          point(b, ((j + 1) * Math.PI) / 4),
          point(a, ((j + 1) * Math.PI) / 4),
        ],
        color,
      );
  }
  function wheel(x, y, z, rad, track = spec.narrow ? 0.46 : 0.65) {
    for (const side of [-1, 1]) {
      const xx = x + side * track,
        N = 24,
        sections = spec.narrow
          ? [
              [-0.19, 0.83],
              [-0.12, 1],
              [0.12, 1],
              [0.19, 0.83],
            ]
          : [
              [-0.27, 0.83],
              [-0.16, 1],
              [0.16, 1],
              [0.27, 0.83],
            ],
        at = (q, t) => [xx + q[0], y + Math.cos(t) * rad * q[1], z + Math.sin(t) * rad * q[1]];
      for (let k = 1; k < sections.length; k++)
        for (let j = 0; j < N; j++)
          add(
            [
              at(sections[k - 1], (j / N) * 2 * Math.PI),
              at(sections[k], (j / N) * 2 * Math.PI),
              at(sections[k], ((j + 1) / N) * 2 * Math.PI),
              at(sections[k - 1], ((j + 1) / N) * 2 * Math.PI),
            ],
            [20, 27, 36],
            false,
          );
      for (const [r, col] of [
        [0.81, [10, 16, 23]],
        [0.48, [151, 174, 196]],
        [0.2, [67, 90, 114]],
      ])
        add(
          Array.from({ length: N }, (_, j) => [
            xx + side * ((spec.narrow ? 0.195 : 0.275) + (1 - r) * 0.015),
            y + Math.cos((j / N) * 2 * Math.PI) * rad * r,
            z + Math.sin((j / N) * 2 * Math.PI) * rad * r,
          ]),
          col,
          false,
        );
    }
  }
  {
    const z = -half + (spec.noseGearD || 8.6),
      section = fuselageSection(a, z),
      rootY = section.center - section.radius * section.vertical - 0.035,
      brace = spec.rear ? 1.15 : 1.55,
      braceSection = fuselageSection(a, z + brace),
      braceY = braceSection.center - braceSection.radius * braceSection.vertical - 0.12,
      wy = spec.ground + (spec.noseTire || 0.47);
    // The visible assembly ends below the actual belly, not at a hard-coded
    // point inside the pressure hull. Use the same fitting as its rotation pivot.
    part = { kind: 'noseGear', pivot: [0, rootY, z] };
    const stroke = spec.narrow ? Math.max(0.18, rootY - wy) * 0.65 : 0.65;
    beam([0, rootY, z], [0, wy + stroke, z], 0.13, [149, 168, 189]);
    beam([0, wy + (spec.narrow ? stroke + 0.12 : 0.87), z], [0, wy, z], 0.075, [224, 233, 242]);
    beam([0, wy + 0.62, z], [0, braceY, z + brace], 0.065, [151, 169, 187]);
    const axle = spec.rear ? 0.27 : 0.46;
    beam([-axle, wy, z], [axle, wy, z], 0.075, [166, 186, 207]);
    wheel(0, wy, z, spec.noseTire || 0.47, spec.rear ? 0.16 : spec.narrow ? 0.24 : 0.35);
    part = null;
  }
  // Radome seam and small dorsal antennas.
  for (const d of [radome, a.len - 5.8])
    for (let j = 0; j < N; j++) {
      const t = (j / N) * Math.PI * 2,
        tt = ((j + 1) / N) * Math.PI * 2,
        z = -half + d,
        at = (angle, delta) =>
          surface(angle, z + delta - (b737 && d === radome ? 0.42 * Math.sin(angle) : 0), 0.018);
      const p = [at(t, -0.012), at(tt, -0.012), at(tt, 0.012), at(t, 0.012)];
      add(p, [116, 136, 154], false, p.map(surfaceNormal));
    }
  if (b737 && !wireframe) {
    // Short lightning diverter strips on the radome; all vertices sit on
    // the same nose surface, so they cannot float in front of the cowling.
    for (const theta of [0.28, 0.82, 1.34, 1.8, 2.32, 2.86])
      for (let k = 0; k < 5; k++) {
        const d = 0.28 + k * 0.12,
          z = -half + d,
          w = 0.012,
          p = [
            surface(theta - w, z, 0.023),
            surface(theta + w, z, 0.023),
            surface(theta + w, z + 0.105, 0.023),
            surface(theta - w, z + 0.105, 0.023),
          ];
        add(p, [183, 198, 213], false, p.map(surfaceNormal));
      }
  }
  const { blades, hump } = antennas[a.code],
    crown = (d) => {
      const q = fuselageSection(a, d - half);
      return q.center + q.radius * q.vertical;
    };
  for (const d of blades) {
    // A swept blade: a leading edge, a trailing edge and a small tip.
    const size = spec.narrow ? 0.36 : 0.46,
      at = (x, up, along) => [x, crown(d + along) - 0.03 + up * size, d - half + along];
    for (const side of [-1, 1])
      add(
        [
          at(0, 0, 0),
          at(side * 0.045, 0, size * 0.55),
          at(side * 0.022, 1, size * 1.15),
          at(0, 1, size * 0.85),
        ],
        [186, 196, 206],
        false,
      );
    for (const side of [-1, 1])
      add(
        [
          at(side * 0.045, 0, size * 0.55),
          at(0, 0, size * 1.15),
          at(0, 1, size * 1.4),
          at(side * 0.022, 1, size * 1.15),
        ],
        [168, 180, 192],
        false,
      );
  }

  if (!wireframe && hump !== null) {
    // Low silhouette satcom radome of the satellite link; it is omitted
    // from the lightweight wire mesh.
    const z = -half + hump,
      q = fuselageSection(a, z),
      y = q.center + q.radius * q.vertical - 0.04;
    for (let k = 0; k < 5; k++)
      for (let j = 0; j < 16; j++) {
        const point = (u, t) => {
          const f = ((u / 5) * Math.PI) / 2;
          return [
            Math.cos(t) * (spec.narrow ? 0.4 : 0.64) * Math.cos(f),
            y + (spec.narrow ? 0.23 : 0.4) * Math.sin(f),
            z + Math.sin(t) * (spec.narrow ? 1.1 : 1.65) * Math.cos(f),
          ];
        };
        add(
          [
            point(k, (j / 8) * Math.PI),
            point(k + 1, (j / 8) * Math.PI),
            point(k + 1, ((j + 1) / 8) * Math.PI),
            point(k, ((j + 1) / 8) * Math.PI),
          ],
          [186, 203, 220],
          false,
        );
      }
  }
  if (!wireframe) {
    for (const sign of [-1, 1])
      for (const st of [
        wingGeometry(a).stations.slice(-3, -1),
        spec.stabilizer.slice(-2).map((q) => [q[0], q[1], half - q[2], q[3], q[4]]),
      ])
        for (const q of st) {
          const p = [sign * (q[0] - 0.2), q[1], q[2] + q[3]];
          beam(p, [p[0], p[1] - 0.025, p[2] + 0.36], 0.014, [71, 84, 97]);
        }
    for (const light of aircraftLightLayout(a)) {
      part = light.part;
      const n = light.housingNormal || light.normal,
        len = Math.hypot(...n),
        axis = n.map((v) => v / len),
        ref = Math.abs(axis[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0],
        u = [
          axis[1] * ref[2] - axis[2] * ref[1],
          axis[2] * ref[0] - axis[0] * ref[2],
          axis[0] * ref[1] - axis[1] * ref[0],
        ],
        un = Math.hypot(...u),
        v = [
          axis[1] * u[2] - axis[2] * u[1],
          axis[2] * u[0] - axis[0] * u[2],
          axis[0] * u[1] - axis[1] * u[0],
        ],
        projector = ['landing', 'taxi'].includes(light.group),
        beacon = light.group === 'beacon' || light.group === 'lowerBeacon',
        radius =
          (projector ? 0.14 : beacon ? 0.105 : light.group === 'strobe' ? 0.065 : 0.075) *
          (spec.narrow ? 0.8 : 1),
        depth = beacon ? 0.11 : projector ? 0.028 : 0.035,
        rgb = light.color.match(/[a-f\d]{2}/gi).map((v) => parseInt(v, 16));
      const disc = (rr, lift) =>
        Array.from({ length: 10 }, (_, j) =>
          light.point.map(
            (x, i) =>
              x +
              axis[i] * lift +
              (rr * (u[i] * Math.cos((j * Math.PI) / 5) + v[i] * Math.sin((j * Math.PI) / 5))) / un,
          ),
        );
      const rings = [
        disc(radius * 1.3, -0.014),
        disc(radius * 1.18, 0),
        disc(radius, 0.008),
        disc(radius * 0.82, depth),
      ];
      for (let k = 1; k < rings.length; k++)
        for (let j = 0; j < 10; j++)
          add(
            [rings[k - 1][j], rings[k - 1][(j + 1) % 10], rings[k][(j + 1) % 10], rings[k][j]],
            k === 1
              ? [65, 78, 93]
              : k === 2
                ? [169, 187, 203]
                : rgb.map((v) => v * (beacon ? 0.58 : 0.78)),
            false,
            null,
            k === 2 ? 0.85 : 0.55,
          );
      add(
        rings.at(-1),
        rgb.map((v) => v * 0.85),
        false,
        null,
        0.8,
      );
      if (projector) {
        const centre = light.point.map((v, i) => v + axis[i] * (depth + 0.002));
        add(disc(radius * 0.34, depth + 0.003), [224, 229, 225], false, null, 0.7);
        beam(
          centre.map((v, i) => v - (u[i] * radius * 0.75) / un),
          centre.map((v, i) => v + (u[i] * radius * 0.75) / un),
          0.007,
          [105, 121, 135],
        );
      }
      part = null;
    }
  }

  // Doors (DA-FR-381): the skin inside the outline of a door, with its paint, letters and glass,
  // becomes a leaf that moves. Behind it is a doorway, hidden as long as the leaf is shut.
  const skin = new Set(hull);
  for (const { outline, sign, at, depth, move, reach, cargo } of doorways) {
    const zs = outline.map((q) => q[0]),
      ys = outline.map((q) => q[1]),
      [z0, z1, y0, y1] = [Math.min(...zs), Math.max(...zs), Math.min(...ys), Math.max(...ys)],
      hinge = move === 'stairs' ? y0 : y1,
      leaf = {
        kind: 'door',
        sign,
        move,
        reach,
        pivot: [at(hinge, (z0 + z1) / 2, 0)[0], hinge],
      };
    if (!wireframe) {
      const turn = Math.sign(
          outline.reduce((sum, [z, y], i) => {
            const [zz, yy] = outline[(i + 1) % outline.length];
            return sum + z * yy - zz * y;
          }, 0),
        ),
        leaves = new Map(),
        kept = [];
      for (const face of faces) {
        const { p, normals, color, edge, material } = face;
        if (
          p[0][0] * sign < 0 ||
          apart(face, z0, z1, y0, y1) ||
          !(skin.has(face) || ['paint', 'decal'].includes(face.part?.kind))
        ) {
          kept.push(face);
          continue;
        }
        const piece = (ring, owner) => {
          const next = {
            p: ring.map((q) => q.slice(0, 3)),
            color,
            edge,
            part: owner,
            normals: normals && ring.map((q) => q.slice(3)),
            material,
          };
          if (skin.has(face)) skin.add(next);
          kept.push(next);
        };
        let ring = p.map((q, i) => [...q, ...(normals?.[i] ?? [])]);
        const outside = [];
        for (let i = 0; i < outline.length && ring.length > 2; i++) {
          const [z, y] = outline[i],
            [zz, yy] = outline[(i + 1) % outline.length],
            side = (q) => turn * ((zz - z) * (q[1] - y) - (yy - y) * (q[2] - z)),
            within = [],
            beyond = [];
          ring.forEach((q, k) => {
            const w = ring[(k + 1) % ring.length],
              from = side(q),
              to = side(w);
            (from >= 0 ? within : beyond).push(q);
            if (from >= 0 !== to >= 0) {
              const cut = q.map((v, m) => v + ((w[m] - v) * from) / (from - to));
              within.push(cut);
              beyond.push(cut);
            }
          });
          if (beyond.length > 2) outside.push(beyond);
          ring = within;
        }
        if (ring.length < 3) {
          kept.push(face);
          continue;
        }
        for (const rest of outside) piece(rest, face.part);
        const marking = face.part?.marking;
        if (!leaves.has(marking)) leaves.set(marking, { ...leaf, marking });
        piece(ring, leaves.get(marking));
      }
      faces.length = 0;
      for (const face of kept) faces.push(face);
    }
    // Long edges are divided, so that the rim and the lining follow the round hull.
    const rim = outline.flatMap((q, i) => {
        const w = outline[(i + 1) % outline.length],
          steps = Math.ceil(Math.abs(w[1] - q[1]) / 0.3) || 1;
        return Array.from({ length: steps }, (_, k) =>
          q.map((v, m) => v + ((w[m] - v) * k) / steps),
        );
      }),
      THICK = 0.12,
      lining = cargo ? [150, 156, 160] : [214, 211, 203];
    const around = (from, to, color) => {
      for (let i = 0; i < rim.length; i++) {
        const q = rim[i],
          w = rim[(i + 1) % rim.length];
        add([from(q), from(w), to(w), to(q)], color(q, w), false);
      }
    };
    // Level strips over the whole outline.
    const levels = [...new Set(rim.map((q) => q[1].toFixed(4)))].map(Number).sort((a, b) => a - b),
      width = (y) => {
        const cuts = outline.flatMap((q, i) => {
          const w = outline[(i + 1) % outline.length];
          if ((q[1] - y) * (w[1] - y) > 1e-9 || Math.abs(w[1] - q[1]) < 1e-9) return [];
          return [q[0] + ((w[0] - q[0]) * (y - q[1])) / (w[1] - q[1])];
        });
        return cuts.length ? [Math.min(...cuts), Math.max(...cuts)] : [z0 + 0.16, z1 - 0.16];
      };
    const sheet = (point, color) => {
      for (let i = 1; i < levels.length; i++) {
        const [low, high] = [levels[i - 1], levels[i]],
          [a0, a1] = width(low),
          [b0, b1] = width(high);
        if (high - low < 1e-3) continue;
        add(
          [point([a0, low]), point([a1, low]), point([b1, high]), point([b0, high])],
          color(i),
          false,
        );
      }
    };
    const outer = ([z, y]) => at(y, z, 0),
      inner = ([z, y]) => at(y, z, -THICK);
    part = leaf;
    around(outer, inner, () => [168, 172, 174]);
    if (!wireframe) {
      sheet(inner, (i) => (move === 'stairs' && i % 2 ? [92, 98, 106] : lining));
      part = null;
      const far = Math.max(...rim.map((q) => Math.abs(outer(q)[0]))) - depth,
        back = ([z, y]) => [sign * far, y, z];
      around(outer, back, (q, w) => {
        const flat = Math.abs(w[1] - q[1]) < 0.02 && q[1] < (y0 + y1) / 2;
        return flat ? [92, 99, 108] : cargo ? [118, 124, 128] : [190, 186, 176];
      });
      sheet(back, () => (cargo ? [44, 49, 55] : [70, 76, 86]));
    }
    part = null;
  }

  return faces;
}

export function smoothStep(t) {
  return t * t * (3 - 2 * t);
}

/** Fixed views for comparing a model with a reference: the nose points left, or at the viewer. */
export const aircraftViews = {
  side: { angle: Math.PI / 2, pitch: 0, across: 2, up: 1 },
  top: { angle: Math.PI / 2, pitch: Math.PI / 2, across: 2, up: 0 },
  front: { angle: 0, pitch: 0, across: 0, up: 1 },
};
/** Direction, centre and zoom that show the whole aircraft in a fixed view (DA-FR-315). */
export function aircraftView(name, faces) {
  const { angle, pitch, across, up } = aircraftViews[name];
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const { p } of faces)
    for (const point of p)
      for (let i = 0; i < 3; i++) {
        low[i] = Math.min(low[i], point[i]);
        high[i] = Math.max(high[i], point[i]);
      }
  // At zoom 1 the drawing shows at least 94 by 51 metres; the margin leaves room around it.
  const zoom = Math.min(80 / (high[across] - low[across]), 42 / (high[up] - low[up]));
  return {
    angle,
    pitch,
    zoom,
    focus: low.map((v, i) => (v + high[i]) / 2),
    size: [high[across] - low[across], high[up] - low[up]],
  };
}

/** Close views of one part. Focus and zoom come from the size of the aircraft (DA-FR-317). */
export function aircraftDetail(name, a) {
  const spec = airframe(a),
    { stations } = wingGeometry(a),
    tip = stations.at(-1);
  // At zoom 1 the drawing shows at least 94 by 51 metres.
  const zoom = (width, height) => Math.min(94 / width, 51 / height);
  switch (name) {
    case 'cockpit':
      return {
        angle: 32,
        pitch: 0.22,
        focus: [0, 0.1 * a.r, -a.len / 2 + 1.5 * a.r],
        zoom: zoom(6 * a.r, 3.6 * a.r),
      };
    case 'wing':
      return {
        angle: 24,
        pitch: 0.62,
        focus: [tip[0] * 0.56, tip[1] * 0.5, (stations[0][2] + tip[2] + tip[3]) / 2],
        zoom: zoom(tip[0] * 1.3, tip[0] * 0.8),
      };
    case 'engines':
      return {
        angle: 34,
        pitch: 0.12,
        focus: [spec.ex, spec.engineY || -3.25, spec.ez + 1.6 * spec.engine],
        zoom: zoom(8 * spec.engine, 4.6 * spec.engine),
      };
    case 'gear':
      return {
        angle: 35,
        pitch: -0.2,
        focus: [0, spec.ground * 0.72, spec.gearZ],
        zoom: zoom(spec.gearX * 4.4, spec.gearX * 2.6),
      };
    default:
      return { angle: 26, pitch: 0.25, focus: [0, 0, 0], zoom: spec.narrow ? 1.45 : 1 };
  }
}

/**
 * Two aircraft on one stage in the same scale (DA-FR-382). `sizes` holds the width and the height
 * in metres that each of them needs in the chosen view. The stage is divided across or along,
 * whichever shows them larger; a centre is given in shares of the stage.
 */
export function comparisonLayout({ width, height, sizes }) {
  const across = Math.max(...sizes.map((q) => q[0])),
    up = Math.max(...sizes.map((q) => q[1])),
    scale = (columns, rows) =>
      Math.min((width / columns) * (0.88 / across), (height / rows) * (0.76 / up)),
    beside = scale(2, 1),
    above = scale(1, 2);
  return beside >= above
    ? {
        stacked: false,
        scale: beside,
        centres: [
          [0.25, 0.5],
          [0.75, 0.5],
        ],
      }
    : {
        stacked: true,
        scale: above,
        centres: [
          [0.5, 0.27],
          [0.5, 0.75],
        ],
      };
}
