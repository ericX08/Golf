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

export type Lie = "tee" | "fairway" | "rough" | "bunker" | "recovery";
export type SidehillLie = "level" | "ball_above_feet" | "ball_below_feet";
export type Handedness = "right" | "left";

export type MissType = "hook" | "slice" | "shank" | "pull" | "push" | "chunk" | "top";

export type MissBias = Record<MissType, boolean>;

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
  missBias: MissBias;
  windSpeedMph: number;
  windDirectionDeg: number;
  samples: number;
};

export type CreateSimulationResponse = {
  jobId: string;
  status: "queued" | "processing" | "completed" | "failed";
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
  landingsPreview: Array<{
    x: number;
    y: number;
    surface: "fairway" | "green" | "rough" | "water" | "bunker" | "trees";
  }>;
};

export type ResultResponse = {
  jobId: string;
  status: "queued" | "processing" | "completed" | "failed";
  result?: SimulationResult;
  error?: string;
};

export async function getHoles(): Promise<HoleSummary[]> {
  const response = await fetch("/api/holes");
  if (!response.ok) {
    throw new Error(`Failed to load holes: ${response.status}`);
  }
  const payload = (await response.json()) as { holes: HoleSummary[] };
  return payload.holes;
}

export async function getHole(holeId: string): Promise<Hole> {
  const response = await fetch(`/api/hole/${holeId}`);
  if (!response.ok) {
    throw new Error(`Failed to load hole: ${response.status}`);
  }
  return response.json();
}

export async function createSimulation(input: SimulationInput): Promise<CreateSimulationResponse> {
  const response = await fetch("/api/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input)
  });

  if (!response.ok) {
    throw new Error(`Failed to create simulation: ${response.status}`);
  }

  return response.json();
}

export async function getResult(jobId: string): Promise<ResultResponse> {
  const response = await fetch(`/api/result/${jobId}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch result: ${response.status}`);
  }
  return response.json();
}
