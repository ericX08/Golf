import type { Hole, Point, Polygon } from "../course.js";

export type Lie = "tee" | "fairway" | "rough" | "bunker" | "recovery";
export type SidehillLie = "level" | "ball_above_feet" | "ball_below_feet";
export type Handedness = "right" | "left";

export type MissType = "hook" | "slice" | "shank" | "pull" | "push" | "chunk" | "top";

type Surface = "fairway" | "green" | "rough" | "water" | "bunker" | "trees";
type ClubGroup = "driver" | "wood" | "hybrid" | "long_iron" | "mid_iron" | "short_iron" | "wedge";

type MissOutcome = {
  carryYards: number;
  lateralYards: number;
  flightFactor: number;
};

export type SimulationInput = {
  holeId: string;
  start: Point;
  target: Point;
  club: string;
  carryYards: number;
  currentStroke: number;
  lie: Lie;
  sidehillLie: SidehillLie;
  handedness: Handedness;
  handicap: number;
  missBias: Record<MissType, boolean>;
  windSpeedMph: number;
  windDirectionDeg: number;
  samples: number;
};

export type LandingPoint = {
  x: number;
  y: number;
  surface: Surface;
};

export type SimulationResult = {
  club: string;
  samples: number;
  handicap: number;
  expectedMissPct: number;
  expectedStrokesBefore: number;
  expectedStrokesAfter: number;
  expectedFinishBefore: number;
  expectedFinishAfter: number;
  strokesGained: number;
  avgCarryYards: number;
  p10CarryYards: number;
  p90CarryYards: number;
  avgTotalYards: number;
  p10TotalYards: number;
  p90TotalYards: number;
  avgRolloutYards: number;
  avgDistanceToTargetYards: number;
  fairwayHitPct: number;
  greenHitPct: number;
  hazardPct: number;
  roughPct: number;
  recommendation: "smart_choice" | "neutral" | "risky";
  missBreakdownPct: Record<MissType, number>;
  landingsPreview: LandingPoint[];
};

function randomNormal() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pointInPolygon(point: Point, polygon: Polygon): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersects =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + Number.EPSILON) + xi;

    if (intersects) inside = !inside;
  }
  return inside;
}

function getPolygonCenter(polygon: Polygon): Point {
  const total = polygon.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }),
    { x: 0, y: 0 }
  );
  return {
    x: total.x / polygon.length,
    y: total.y / polygon.length
  };
}

function getYardsPerUnit(hole: Hole): number {
  const greenCenter = getPolygonCenter(hole.green);
  const baselineUnits = Math.hypot(greenCenter.x - hole.tee.x, greenCenter.y - hole.tee.y) || 1;
  return hole.lengthYards / baselineUnits;
}

function surfaceAtPoint(point: Point, hole: Hole): Surface {
  for (const hazard of hole.hazards) {
    if (pointInPolygon(point, hazard.polygon)) {
      return hazard.type;
    }
  }

  if (pointInPolygon(point, hole.green)) {
    return "green";
  }

  if (pointInPolygon(point, hole.fairway)) {
    return "fairway";
  }

  return "rough";
}

function lieMultiplier(lie: Lie): number {
  switch (lie) {
    case "tee":
      return 1;
    case "fairway":
      return 0.97;
    case "rough":
      return 0.9;
    case "bunker":
      return 0.76;
    case "recovery":
      return 0.7;
    default:
      return 1;
  }
}

function handicapMissChance(handicap: number): number {
  const normalized = Math.min(1, Math.max(0, (handicap + 10) / 64));
  return 0.015 + normalized * 0.605;
}

function weightedPick(items: Array<{ miss: MissType; weight: number }>): MissType {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) {
      return item.miss;
    }
  }
  return items[items.length - 1].miss;
}

function clubGroup(club: string): ClubGroup {
  const c = club.toLowerCase();
  if (c.includes("driver")) return "driver";
  if (c.includes("wood")) return "wood";
  if (c.includes("hybrid")) return "hybrid";
  if (c.includes("wedge")) return "wedge";

  const match = c.match(/(\d)\s*iron/);
  const ironNum = match ? Number(match[1]) : null;
  if (ironNum !== null && ironNum <= 4) return "long_iron";
  if (ironNum !== null && ironNum <= 7) return "mid_iron";
  return "short_iron";
}

function liePenalty(lie: Lie): number {
  if (lie === "tee") return 0;
  if (lie === "fairway") return 0.04;
  if (lie === "rough") return 0.12;
  if (lie === "bunker") return 0.22;
  return 0.28;
}

function missYardageBand(group: ClubGroup): { min: number; max: number } {
  switch (group) {
    case "driver":
      return { min: 8, max: 65 };
    case "wood":
      return { min: 7, max: 58 };
    case "hybrid":
      return { min: 6, max: 52 };
    case "long_iron":
      return { min: 5, max: 45 };
    case "mid_iron":
      return { min: 4, max: 38 };
    case "short_iron":
      return { min: 3, max: 30 };
    case "wedge":
      return { min: 2, max: 24 };
    default:
      return { min: 4, max: 35 };
  }
}

function baseLateralSigmaYards(group: ClubGroup, handicap: number, lie: Lie, carryYards: number): number {
  const byClub: Record<ClubGroup, number> = {
    driver: 14,
    wood: 12,
    hybrid: 10,
    long_iron: 9,
    mid_iron: 8,
    short_iron: 7,
    wedge: 6
  };

  const lieAdj = lie === "tee" ? 0 : lie === "fairway" ? 0.5 : lie === "rough" ? 2.6 : lie === "bunker" ? 4.5 : 5.5;
  const distanceScale = Math.min(1.15, Math.max(0.35, Math.pow(carryYards / 180, 0.72)));
  return Math.max(2.2, Math.min(34, (byClub[group] + handicap * 0.08 + lieAdj) * distanceScale));
}

function baseDistanceSigmaYards(group: ClubGroup, handicap: number, lie: Lie, carryYards: number): number {
  const byClub: Record<ClubGroup, number> = {
    driver: 12,
    wood: 10,
    hybrid: 9,
    long_iron: 8,
    mid_iron: 7,
    short_iron: 6,
    wedge: 5
  };

  const lieAdj = liePenalty(lie) * 11;
  const distanceScale = Math.min(1.18, Math.max(0.38, Math.pow(carryYards / 180, 0.78)));
  return Math.max(1.8, Math.min(24, (byClub[group] + handicap * 0.06 + lieAdj) * distanceScale));
}

function directionalPattern(
  missBias: Record<MissType, boolean>,
  handicap: number,
  group: ClubGroup,
  carryYards: number,
  handedness: Handedness
): { centerLateralYards: number; oppositeLeakFactor: number } {
  const rightBias = handedness === "right" ? missBias.slice || missBias.push : missBias.hook || missBias.pull;
  const leftBias = handedness === "right" ? missBias.hook || missBias.pull : missBias.slice || missBias.push;

  const base: Record<ClubGroup, number> = {
    driver: 12,
    wood: 10,
    hybrid: 8,
    long_iron: 7,
    mid_iron: 6,
    short_iron: 5,
    wedge: 4
  };
  const distanceScale = Math.min(1.2, Math.max(0.3, Math.pow(carryYards / 180, 0.75)));
  const magnitude = (base[group] + handicap * 0.08) * distanceScale;

  if (rightBias && !leftBias) {
    return { centerLateralYards: magnitude, oppositeLeakFactor: 0.12 };
  }
  if (leftBias && !rightBias) {
    return { centerLateralYards: -magnitude, oppositeLeakFactor: 0.12 };
  }
  return { centerLateralYards: 0, oppositeLeakFactor: 0.35 };
}

function sidehillAdjustment(
  sidehillLie: SidehillLie,
  carryYards: number,
  handedness: Handedness
): { lateralBiasYards: number; sigmaMultiplier: number; hookPullBoost: number; pushSliceBoost: number } {
  const distanceScale = Math.min(1.1, Math.max(0.35, Math.pow(carryYards / 180, 0.72)));
  const handSign = handedness === "right" ? 1 : -1;
  const baseBias = 9 * distanceScale * handSign;
  if (sidehillLie === "ball_above_feet") {
    return {
      lateralBiasYards: -baseBias,
      sigmaMultiplier: 1.07,
      hookPullBoost: 1.35,
      pushSliceBoost: 0.78
    };
  }
  if (sidehillLie === "ball_below_feet") {
    return {
      lateralBiasYards: baseBias,
      sigmaMultiplier: 1.07,
      hookPullBoost: 0.78,
      pushSliceBoost: 1.35
    };
  }
  return {
    lateralBiasYards: 0,
    sigmaMultiplier: 1,
    hookPullBoost: 1,
    pushSliceBoost: 1
  };
}

function applyMiss(
  miss: MissType,
  carryYards: number,
  lateralYards: number,
  handicap: number,
  lie: Lie,
  group: ClubGroup,
  handedness: Handedness
): MissOutcome {
  const handicapFactor = handicap / 54;
  const badStrikeBoost = liePenalty(lie) + handicapFactor * 0.25;
  const handSign = handedness === "right" ? 1 : -1;

  switch (miss) {
    case "hook":
      return {
        carryYards: carryYards * randomBetween(0.86, 0.97),
        lateralYards: lateralYards - handSign * (16 + Math.abs(randomNormal()) * 12),
        flightFactor: 0.95
      };
    case "slice":
      return {
        carryYards: carryYards * randomBetween(0.86, 0.97),
        lateralYards: lateralYards + handSign * (16 + Math.abs(randomNormal()) * 12),
        flightFactor: 0.95
      };
    case "pull":
      return {
        carryYards: carryYards * randomBetween(0.9, 1),
        lateralYards: lateralYards - handSign * (8 + Math.abs(randomNormal()) * 7),
        flightFactor: 0.95
      };
    case "push":
      return {
        carryYards: carryYards * randomBetween(0.9, 1),
        lateralYards: lateralYards + handSign * (8 + Math.abs(randomNormal()) * 7),
        flightFactor: 0.95
      };
    case "shank": {
      const band = missYardageBand(group);
      const severeChance = Math.min(0.82, 0.25 + badStrikeBoost);
      const severe = Math.random() < severeChance;
      const shankCarry = severe
        ? randomBetween(band.min, band.max)
        : carryYards * randomBetween(0.45, 0.7);
      return {
        carryYards: shankCarry,
        lateralYards: lateralYards + handSign * (24 + Math.abs(randomNormal()) * 18) * (Math.random() > 0.5 ? 1 : -1),
        flightFactor: severe ? 0.3 : 0.5
      };
    }
    case "chunk": {
      const band = missYardageBand(group);
      const severeChance = Math.min(0.88, 0.18 + badStrikeBoost + (group === "wedge" ? 0.1 : 0));
      const severe = Math.random() < severeChance;
      const chunkCarry = severe
        ? randomBetween(band.min, band.max)
        : carryYards * randomBetween(0.45, 0.78);
      return {
        carryYards: chunkCarry,
        lateralYards: lateralYards + randomNormal() * 5,
        flightFactor: severe ? 0.2 : 0.45
      };
    }
    case "top": {
      const band = missYardageBand(group);
      const severeChance = Math.min(0.9, 0.22 + badStrikeBoost + (group === "driver" || group === "wood" ? 0.08 : 0));
      const severe = Math.random() < severeChance;
      const topCarry = severe
        ? randomBetween(band.min, band.max)
        : carryYards * randomBetween(0.35, 0.65);
      return {
        carryYards: topCarry,
        lateralYards: lateralYards + randomNormal() * 6,
        flightFactor: severe ? 0.15 : 0.35
      };
    }
    default:
      return { carryYards, lateralYards, flightFactor: 1 };
  }
}

function rolloutBaseByClub(group: ClubGroup): number {
  switch (group) {
    case "driver":
      return 22;
    case "wood":
      return 16;
    case "hybrid":
      return 11;
    case "long_iron":
      return 8;
    case "mid_iron":
      return 6;
    case "short_iron":
      return 4;
    case "wedge":
      return 2;
    default:
      return 6;
  }
}

function rolloutSurfaceFactor(surface: Surface): number {
  switch (surface) {
    case "fairway":
      return 1;
    case "rough":
      return 0.4;
    case "green":
      return 0.2;
    case "bunker":
    case "water":
      return 0;
    case "trees":
      return 0.1;
    default:
      return 0.5;
  }
}

function rolloutLieFactor(lie: Lie): number {
  switch (lie) {
    case "tee":
      return 1.05;
    case "fairway":
      return 1;
    case "rough":
      return 0.85;
    case "bunker":
      return 0.45;
    case "recovery":
      return 0.75;
    default:
      return 1;
  }
}

function expectedStrokes(distanceYards: number, lieOrSurface: Lie | Surface, handicap: number): number {
  const d = Math.max(0, distanceYards);
  const skillFactor = Math.min(1, Math.max(0, (handicap + 10) / 64));

  if (lieOrSurface === "green") {
    return 1.02 + d * 0.05 + skillFactor * 0.15;
  }

  if (lieOrSurface === "tee") {
    return 1.35 + d / 130 + skillFactor * 0.45;
  }

  if (lieOrSurface === "fairway") {
    return 1.25 + d / 115 + skillFactor * 0.55;
  }

  if (lieOrSurface === "rough") {
    return 1.45 + d / 105 + skillFactor * 0.65;
  }

  if (lieOrSurface === "bunker") {
    return 1.85 + d / 90 + skillFactor * 0.7;
  }

  if (lieOrSurface === "water") {
    return 2.6 + d / 100 + skillFactor * 0.75;
  }

  return 2.05 + d / 95 + skillFactor * 0.8;
}

export function runMonteCarlo(input: SimulationInput, hole: Hole): SimulationResult {
  const dx = input.target.x - input.start.x;
  const dy = input.target.y - input.start.y;
  const targetDistanceUnits = Math.hypot(dx, dy) || 1;

  const ux = dx / targetDistanceUnits;
  const uy = dy / targetDistanceUnits;
  const px = -uy;
  const py = ux;

  const greenCenter = getPolygonCenter(hole.green);
  const yardsPerUnit = getYardsPerUnit(hole);
  const unitsPerYard = 1 / yardsPerUnit;
  const targetDistanceYards = targetDistanceUnits * yardsPerUnit;
  const group = clubGroup(input.club);
  const sidehill = sidehillAdjustment(input.sidehillLie, input.carryYards, input.handedness);
  const lateralSigmaYards =
    baseLateralSigmaYards(group, input.handicap, input.lie, input.carryYards) * sidehill.sigmaMultiplier;
  const distanceSigmaYards = baseDistanceSigmaYards(group, input.handicap, input.lie, input.carryYards);
  const pattern = directionalPattern(input.missBias, input.handicap, group, input.carryYards, input.handedness);

  const windRadians = (input.windDirectionDeg * Math.PI) / 180;
  const windAlongShotMph = Math.cos(windRadians) * input.windSpeedMph;
  const windCrossShotMph = Math.sin(windRadians) * input.windSpeedMph;

  const missWeights: Array<{ miss: MissType; weight: number }> = [
    {
      miss: "hook",
      weight:
        (input.missBias.hook ? 2.5 : pattern.centerLateralYards > 0 ? pattern.oppositeLeakFactor : 1) *
        sidehill.hookPullBoost
    },
    {
      miss: "slice",
      weight:
        (input.missBias.slice ? 2.5 : pattern.centerLateralYards < 0 ? pattern.oppositeLeakFactor : 1) *
        sidehill.pushSliceBoost
    },
    { miss: "shank", weight: input.missBias.shank ? 2.2 : 0.55 },
    {
      miss: "pull",
      weight:
        (input.missBias.pull ? 2.0 : pattern.centerLateralYards > 0 ? pattern.oppositeLeakFactor : 1) *
        sidehill.hookPullBoost
    },
    {
      miss: "push",
      weight:
        (input.missBias.push ? 2.0 : pattern.centerLateralYards < 0 ? pattern.oppositeLeakFactor : 1) *
        sidehill.pushSliceBoost
    },
    { miss: "chunk", weight: input.missBias.chunk ? 2.2 : 0.85 },
    { miss: "top", weight: input.missBias.top ? 2.2 : 0.85 }
  ];

  const missCounts: Record<MissType, number> = {
    hook: 0,
    slice: 0,
    shank: 0,
    pull: 0,
    push: 0,
    chunk: 0,
    top: 0
  };

  const expectedMissChance = handicapMissChance(input.handicap);

  let fairwayCount = 0;
  let greenCount = 0;
  let roughCount = 0;
  let hazardCount = 0;
  let totalDistanceToTargetUnits = 0;
  let totalMisses = 0;
  let totalExpectedAfter = 0;
  let totalRolloutYards = 0;

  const carryYardsSamples: number[] = [];
  const totalYardsSamples: number[] = [];
  const preview: LandingPoint[] = [];

  for (let i = 0; i < input.samples; i += 1) {
    const carryBase = input.carryYards * lieMultiplier(input.lie);
    const distanceVarianceYards = randomNormal() * distanceSigmaYards;
    const lateralVarianceYards =
      randomNormal() * lateralSigmaYards + pattern.centerLateralYards + sidehill.lateralBiasYards;

    let simulatedCarryYards = carryBase + distanceVarianceYards;
    let lateralOffsetYards = lateralVarianceYards;
    let flightFactor = 1;

    if (Math.random() < expectedMissChance) {
      const miss = weightedPick(missWeights);
      const adjusted = applyMiss(
        miss,
        simulatedCarryYards,
        lateralOffsetYards,
        input.handicap,
        input.lie,
        group,
        input.handedness
      );
      simulatedCarryYards = adjusted.carryYards;
      lateralOffsetYards = adjusted.lateralYards;
      flightFactor = adjusted.flightFactor;
      missCounts[miss] += 1;
      totalMisses += 1;
    }

    // Wind effect scales down for low-flight mishits (top/chunk/shank).
    simulatedCarryYards += windAlongShotMph * 0.9 * flightFactor;
    lateralOffsetYards += windCrossShotMph * 0.55 * flightFactor;
    simulatedCarryYards = Math.max(1, simulatedCarryYards);

    const simulatedCarryUnits = simulatedCarryYards * unitsPerYard;
    const lateralOffsetUnits = lateralOffsetYards * unitsPerYard;

    const carryLanding: Point = {
      x: input.start.x + ux * simulatedCarryUnits + px * lateralOffsetUnits,
      y: input.start.y + uy * simulatedCarryUnits + py * lateralOffsetUnits
    };
    const carrySurface = surfaceAtPoint(carryLanding, hole);

    const baseRollout = rolloutBaseByClub(group);
    const windRolloutAdj = windAlongShotMph >= 0 ? windAlongShotMph * 0.35 : windAlongShotMph * 0.55;
    const rolloutYards = Math.max(
      0,
      baseRollout * rolloutSurfaceFactor(carrySurface) * rolloutLieFactor(input.lie) * (1 + (1 - flightFactor) * 0.8) +
        windRolloutAdj
    );
    const rolloutUnits = rolloutYards * unitsPerYard;

    const landing: Point = {
      x: carryLanding.x + ux * rolloutUnits,
      y: carryLanding.y + uy * rolloutUnits
    };

    const surface = surfaceAtPoint(landing, hole);

    if (surface === "fairway") fairwayCount += 1;
    if (surface === "green") greenCount += 1;
    if (surface === "rough") roughCount += 1;
    if (surface === "water" || surface === "bunker" || surface === "trees") hazardCount += 1;

    totalDistanceToTargetUnits += Math.hypot(input.target.x - landing.x, input.target.y - landing.y);
    carryYardsSamples.push(simulatedCarryYards);
    totalYardsSamples.push(simulatedCarryYards + rolloutYards);
    totalRolloutYards += rolloutYards;

    const remainingUnitsToHole = Math.hypot(greenCenter.x - landing.x, greenCenter.y - landing.y);
    const remainingYardsToHole = remainingUnitsToHole * yardsPerUnit;
    totalExpectedAfter += expectedStrokes(remainingYardsToHole, surface, input.handicap);

    if (preview.length < 200) {
      preview.push({
        x: Number(landing.x.toFixed(1)),
        y: Number(landing.y.toFixed(1)),
        surface
      });
    }
  }

  const fairwayHitPct = (fairwayCount / input.samples) * 100;
  const greenHitPct = (greenCount / input.samples) * 100;
  const hazardPct = (hazardCount / input.samples) * 100;
  const roughPct = (roughCount / input.samples) * 100;
  const avgDistanceToTargetYards = (totalDistanceToTargetUnits / input.samples) * yardsPerUnit;

  carryYardsSamples.sort((a, b) => a - b);
  totalYardsSamples.sort((a, b) => a - b);
  const p10Idx = Math.floor(carryYardsSamples.length * 0.1);
  const p90Idx = Math.floor(carryYardsSamples.length * 0.9);
  const avgCarryYards = carryYardsSamples.reduce((sum, v) => sum + v, 0) / carryYardsSamples.length;
  const avgTotalYards = totalYardsSamples.reduce((sum, v) => sum + v, 0) / totalYardsSamples.length;

  const startYardsToHole = Math.hypot(greenCenter.x - input.start.x, greenCenter.y - input.start.y) * yardsPerUnit;
  const expectedStrokesBefore = expectedStrokes(startYardsToHole, input.lie, input.handicap);
  const expectedStrokesAfter = totalExpectedAfter / input.samples;
  const strokesGained = expectedStrokesBefore - (1 + expectedStrokesAfter);
  const expectedFinishBefore = (input.currentStroke - 1) + expectedStrokesBefore;
  const expectedFinishAfter = input.currentStroke + expectedStrokesAfter;

  let recommendation: SimulationResult["recommendation"] = "neutral";
  if (strokesGained >= 0.18 && (greenHitPct >= 30 || fairwayHitPct >= 55) && hazardPct < 20) {
    recommendation = "smart_choice";
  } else if (
    strokesGained <= -0.18 ||
    hazardPct >= 25 ||
    (hazardPct >= 18 && fairwayHitPct < 35 && greenHitPct < 20) ||
    avgDistanceToTargetYards > targetDistanceYards * 0.95
  ) {
    recommendation = "risky";
  }

  return {
    club: input.club,
    samples: input.samples,
    handicap: input.handicap,
    expectedMissPct: Number(((totalMisses / input.samples) * 100).toFixed(1)),
    expectedStrokesBefore: Number(expectedStrokesBefore.toFixed(3)),
    expectedStrokesAfter: Number(expectedStrokesAfter.toFixed(3)),
    expectedFinishBefore: Number(expectedFinishBefore.toFixed(3)),
    expectedFinishAfter: Number(expectedFinishAfter.toFixed(3)),
    strokesGained: Number(strokesGained.toFixed(3)),
    avgCarryYards: Number(avgCarryYards.toFixed(1)),
    p10CarryYards: Number(carryYardsSamples[Math.max(0, p10Idx)].toFixed(1)),
    p90CarryYards: Number(carryYardsSamples[Math.min(carryYardsSamples.length - 1, p90Idx)].toFixed(1)),
    avgTotalYards: Number(avgTotalYards.toFixed(1)),
    p10TotalYards: Number(totalYardsSamples[Math.max(0, p10Idx)].toFixed(1)),
    p90TotalYards: Number(totalYardsSamples[Math.min(totalYardsSamples.length - 1, p90Idx)].toFixed(1)),
    avgRolloutYards: Number((totalRolloutYards / input.samples).toFixed(1)),
    avgDistanceToTargetYards: Number(avgDistanceToTargetYards.toFixed(1)),
    fairwayHitPct: Number(fairwayHitPct.toFixed(1)),
    greenHitPct: Number(greenHitPct.toFixed(1)),
    hazardPct: Number(hazardPct.toFixed(1)),
    roughPct: Number(roughPct.toFixed(1)),
    recommendation,
    missBreakdownPct: {
      hook: Number(((missCounts.hook / input.samples) * 100).toFixed(1)),
      slice: Number(((missCounts.slice / input.samples) * 100).toFixed(1)),
      shank: Number(((missCounts.shank / input.samples) * 100).toFixed(1)),
      pull: Number(((missCounts.pull / input.samples) * 100).toFixed(1)),
      push: Number(((missCounts.push / input.samples) * 100).toFixed(1)),
      chunk: Number(((missCounts.chunk / input.samples) * 100).toFixed(1)),
      top: Number(((missCounts.top / input.samples) * 100).toFixed(1))
    },
    landingsPreview: preview
  };
}
