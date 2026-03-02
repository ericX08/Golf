export type Point = {
  x: number;
  y: number;
};

export type Polygon = Point[];

export type Hazard = {
  id: string;
  label: string;
  type: "water" | "bunker" | "trees";
  polygon: Polygon;
};

export type Hole = {
  id: string;
  name: string;
  par: number;
  lengthYards: number;
  bounds: { width: number; height: number };
  tee: Point;
  fairway: Polygon;
  green: Polygon;
  hazards: Hazard[];
  source: {
    title: string;
    license: string;
  };
};

export type HoleSummary = {
  id: string;
  name: string;
  par: number;
  lengthYards: number;
  source: {
    title: string;
    license: string;
  };
};

const holes: Hole[] = [
  {
    id: "demo-1",
    name: "Harbor Pines #1",
    par: 4,
    lengthYards: 430,
    bounds: { width: 1000, height: 560 },
    tee: { x: 120, y: 280 },
    fairway: [
      { x: 120, y: 240 },
      { x: 280, y: 210 },
      { x: 450, y: 220 },
      { x: 620, y: 250 },
      { x: 760, y: 235 },
      { x: 890, y: 245 },
      { x: 900, y: 315 },
      { x: 760, y: 330 },
      { x: 610, y: 320 },
      { x: 430, y: 340 },
      { x: 250, y: 330 },
      { x: 120, y: 320 }
    ],
    green: [
      { x: 900, y: 245 },
      { x: 965, y: 250 },
      { x: 985, y: 285 },
      { x: 965, y: 320 },
      { x: 900, y: 325 },
      { x: 870, y: 285 }
    ],
    hazards: [
      {
        id: "hz-water-right",
        label: "Creek",
        type: "water",
        polygon: [
          { x: 530, y: 190 },
          { x: 590, y: 180 },
          { x: 670, y: 200 },
          { x: 710, y: 240 },
          { x: 700, y: 270 },
          { x: 620, y: 255 },
          { x: 560, y: 240 }
        ]
      },
      {
        id: "hz-bunker-front",
        label: "Front Bunker",
        type: "bunker",
        polygon: [
          { x: 840, y: 265 },
          { x: 865, y: 250 },
          { x: 895, y: 260 },
          { x: 900, y: 285 },
          { x: 875, y: 300 },
          { x: 845, y: 292 }
        ]
      },
      {
        id: "hz-trees-left",
        label: "Trees",
        type: "trees",
        polygon: [
          { x: 430, y: 345 },
          { x: 500, y: 355 },
          { x: 560, y: 385 },
          { x: 530, y: 430 },
          { x: 460, y: 420 },
          { x: 410, y: 390 }
        ]
      }
    ],
    source: {
      title: "Golf Decision MVP course pack",
      license: "CC0-1.0"
    }
  },
  {
    id: "demo-2",
    name: "Red Rock Valley #7",
    par: 5,
    lengthYards: 548,
    bounds: { width: 1000, height: 560 },
    tee: { x: 90, y: 420 },
    fairway: [
      { x: 90, y: 455 },
      { x: 190, y: 400 },
      { x: 300, y: 350 },
      { x: 430, y: 315 },
      { x: 570, y: 265 },
      { x: 700, y: 230 },
      { x: 840, y: 210 },
      { x: 930, y: 190 },
      { x: 950, y: 260 },
      { x: 860, y: 285 },
      { x: 720, y: 300 },
      { x: 590, y: 335 },
      { x: 470, y: 380 },
      { x: 350, y: 430 },
      { x: 250, y: 480 },
      { x: 120, y: 505 }
    ],
    green: [
      { x: 912, y: 176 },
      { x: 972, y: 185 },
      { x: 988, y: 220 },
      { x: 964, y: 255 },
      { x: 900, y: 250 },
      { x: 882, y: 213 }
    ],
    hazards: [
      {
        id: "hz-water-long-left",
        label: "Pond",
        type: "water",
        polygon: [
          { x: 600, y: 185 },
          { x: 675, y: 160 },
          { x: 760, y: 175 },
          { x: 740, y: 240 },
          { x: 655, y: 232 }
        ]
      },
      {
        id: "hz-bunker-green",
        label: "Side Bunker",
        type: "bunker",
        polygon: [
          { x: 862, y: 202 },
          { x: 890, y: 188 },
          { x: 914, y: 204 },
          { x: 905, y: 230 },
          { x: 875, y: 230 }
        ]
      },
      {
        id: "hz-trees-right",
        label: "Trees",
        type: "trees",
        polygon: [
          { x: 300, y: 470 },
          { x: 370, y: 445 },
          { x: 450, y: 470 },
          { x: 425, y: 530 },
          { x: 335, y: 525 }
        ]
      }
    ],
    source: {
      title: "Golf Decision MVP course pack",
      license: "CC0-1.0"
    }
  },
  {
    id: "demo-3",
    name: "Lakeshore Links #12",
    par: 3,
    lengthYards: 196,
    bounds: { width: 1000, height: 560 },
    tee: { x: 150, y: 310 },
    fairway: [
      { x: 140, y: 290 },
      { x: 270, y: 255 },
      { x: 420, y: 235 },
      { x: 575, y: 220 },
      { x: 730, y: 220 },
      { x: 830, y: 235 },
      { x: 845, y: 305 },
      { x: 735, y: 330 },
      { x: 565, y: 345 },
      { x: 400, y: 350 },
      { x: 250, y: 342 },
      { x: 140, y: 320 }
    ],
    green: [
      { x: 790, y: 235 },
      { x: 860, y: 245 },
      { x: 880, y: 288 },
      { x: 850, y: 330 },
      { x: 780, y: 328 },
      { x: 755, y: 280 }
    ],
    hazards: [
      {
        id: "hz-water-front",
        label: "Lake",
        type: "water",
        polygon: [
          { x: 430, y: 185 },
          { x: 575, y: 170 },
          { x: 745, y: 178 },
          { x: 760, y: 255 },
          { x: 590, y: 260 },
          { x: 430, y: 245 }
        ]
      },
      {
        id: "hz-bunker-left",
        label: "Front Left Bunker",
        type: "bunker",
        polygon: [
          { x: 742, y: 290 },
          { x: 770, y: 278 },
          { x: 790, y: 300 },
          { x: 770, y: 322 },
          { x: 740, y: 313 }
        ]
      },
      {
        id: "hz-trees-back",
        label: "Back Trees",
        type: "trees",
        polygon: [
          { x: 860, y: 330 },
          { x: 930, y: 350 },
          { x: 960, y: 400 },
          { x: 880, y: 420 },
          { x: 840, y: 370 }
        ]
      }
    ],
    source: {
      title: "Golf Decision MVP course pack",
      license: "CC0-1.0"
    }
  }
];

const holesById: Record<string, Hole> = Object.fromEntries(holes.map((hole) => [hole.id, hole]));

export function getHole(holeId: string): Hole | null {
  return holesById[holeId] ?? null;
}

export function getHoles(): HoleSummary[] {
  return holes.map((hole) => ({
    id: hole.id,
    name: hole.name,
    par: hole.par,
    lengthYards: hole.lengthYards,
    source: hole.source
  }));
}
