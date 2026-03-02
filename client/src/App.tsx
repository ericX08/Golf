import { FormEvent, MouseEvent, useEffect, useMemo, useState } from "react";
import {
  createSimulation,
  getHole,
  getHoles,
  getResult,
  Hole,
  HoleSummary,
  MissBias,
  MissType,
  Point,
  ResultResponse,
  SimulationInput
} from "./api";

type ClickMode = "start" | "target";
const SAMPLE_COUNT = 1000;

type ClubProfile = {
  carryYards: number;
};

const CLUB_OPTIONS = [
  "Driver",
  "3 Wood",
  "5 Wood",
  "7 Wood",
  "9 Wood",
  "2 Hybrid",
  "3 Hybrid",
  "4 Hybrid",
  "5 Hybrid",
  "6 Hybrid",
  "3 Iron",
  "4 Iron",
  "5 Iron",
  "6 Iron",
  "7 Iron",
  "8 Iron",
  "9 Iron",
  "Pitching Wedge",
  "Gap Wedge",
  "Approach Wedge",
  "Sand Wedge",
  "Lob Wedge"
] as const;

const CLUB_PROFILES: Record<(typeof CLUB_OPTIONS)[number], ClubProfile> = {
  Driver: { carryYards: 240 },
  "3 Wood": { carryYards: 220 },
  "5 Wood": { carryYards: 205 },
  "7 Wood": { carryYards: 190 },
  "9 Wood": { carryYards: 178 },
  "2 Hybrid": { carryYards: 210 },
  "3 Hybrid": { carryYards: 198 },
  "4 Hybrid": { carryYards: 186 },
  "5 Hybrid": { carryYards: 176 },
  "6 Hybrid": { carryYards: 168 },
  "3 Iron": { carryYards: 200 },
  "4 Iron": { carryYards: 188 },
  "5 Iron": { carryYards: 177 },
  "6 Iron": { carryYards: 167 },
  "7 Iron": { carryYards: 157 },
  "8 Iron": { carryYards: 147 },
  "9 Iron": { carryYards: 136 },
  "Pitching Wedge": { carryYards: 125 },
  "Gap Wedge": { carryYards: 112 },
  "Approach Wedge": { carryYards: 105 },
  "Sand Wedge": { carryYards: 94 },
  "Lob Wedge": { carryYards: 82 }
};

const MISS_TYPES: Array<{ key: MissType; label: string }> = [
  { key: "hook", label: "Hook" },
  { key: "slice", label: "Slice" },
  { key: "shank", label: "Shank" },
  { key: "pull", label: "Pull" },
  { key: "push", label: "Push" },
  { key: "chunk", label: "Chunk" },
  { key: "top", label: "Top" }
];

const defaultMissBias: MissBias = {
  hook: false,
  slice: false,
  shank: false,
  pull: false,
  push: false,
  chunk: false,
  top: false
};

const defaultClub = "7 Iron";
const defaultClubProfile = CLUB_PROFILES[defaultClub];

const defaultForm: Omit<SimulationInput, "holeId" | "start" | "target" | "samples"> = {
  club: defaultClub,
  carryYards: defaultClubProfile.carryYards,
  currentStroke: 1,
  lie: "fairway",
  sidehillLie: "level",
  handedness: "right",
  handicap: 15,
  missBias: defaultMissBias,
  windSpeedMph: 8,
  windDirectionDeg: 180
};

function toPath(polygon: Point[]): string {
  return polygon.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ") + " Z";
}

function getPolygonCenter(polygon: Point[]): Point {
  const total = polygon.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }),
    { x: 0, y: 0 }
  );
  return {
    x: total.x / polygon.length,
    y: total.y / polygon.length
  };
}

function estimateMissChance(handicap: number): number {
  const normalized = Math.min(1, Math.max(0, (handicap + 10) / 64));
  const chance = 0.015 + normalized * 0.605;
  return chance * 100;
}

export default function App() {
  const [holes, setHoles] = useState<HoleSummary[]>([]);
  const [selectedHoleId, setSelectedHoleId] = useState<string>("");
  const [hole, setHole] = useState<Hole | null>(null);
  const [form, setForm] = useState(defaultForm);
  const [start, setStart] = useState<Point | null>(null);
  const [target, setTarget] = useState<Point | null>(null);
  const [clickMode, setClickMode] = useState<ClickMode>("start");
  const [jobId, setJobId] = useState<string>("");
  const [result, setResult] = useState<ResultResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    void (async () => {
      try {
        const loaded = await getHoles();
        setHoles(loaded);
        if (loaded.length > 0) {
          setSelectedHoleId(loaded[0].id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load holes");
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedHoleId) return;
    void (async () => {
      try {
        const loaded = await getHole(selectedHoleId);
        setHole(loaded);
        setStart(loaded.tee);
        const greenCenter = getPolygonCenter(loaded.green);
        setTarget(greenCenter);
        setJobId("");
        setResult(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load selected hole");
      }
    })();
  }, [selectedHoleId]);

  const canSubmit = useMemo(() => {
    return Boolean(
      hole &&
        start &&
        target &&
        form.currentStroke >= 1 &&
        form.currentStroke <= 20 &&
        form.handicap >= -10 &&
        form.handicap <= 54
    );
  }, [hole, start, target, form.currentStroke, form.handicap]);

  const shotDistanceYards = useMemo(() => {
    if (!hole || !start || !target) return null;

    const greenCenter = getPolygonCenter(hole.green);
    const baselineUnits = Math.hypot(greenCenter.x - hole.tee.x, greenCenter.y - hole.tee.y) || 1;
    const yardsPerUnit = hole.lengthYards / baselineUnits;
    const selectedUnits = Math.hypot(target.x - start.x, target.y - start.y);
    return selectedUnits * yardsPerUnit;
  }, [hole, start, target]);

  const handicapMissPct = useMemo(() => estimateMissChance(form.handicap), [form.handicap]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit || !hole || !start || !target) return;

    setError("");
    setLoading(true);
    try {
      const created = await createSimulation({
        holeId: hole.id,
        start,
        target,
        ...form,
        samples: SAMPLE_COUNT
      });
      setJobId(created.jobId);
      setResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  async function onPollResult() {
    if (!jobId) return;
    setError("");
    setLoading(true);
    try {
      const fetched = await getResult(jobId);
      setResult(fetched);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  function onMapClick(event: MouseEvent<SVGSVGElement>) {
    if (!hole) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * hole.bounds.width;
    const y = ((event.clientY - rect.top) / rect.height) * hole.bounds.height;

    const clicked = { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    if (clickMode === "start") {
      setStart(clicked);
    } else {
      setTarget(clicked);
    }
  }

  function onClubChange(club: (typeof CLUB_OPTIONS)[number]) {
    const profile = CLUB_PROFILES[club];
    setForm({
      ...form,
      club,
      carryYards: profile.carryYards
    });
  }

  function onMissChange(miss: MissType, checked: boolean) {
    setForm({
      ...form,
      missBias: {
        ...form.missBias,
        [miss]: checked
      }
    });
  }

  const selectedSummary = holes.find((item) => item.id === selectedHoleId);

  return (
    <main>
      <header className="hero">
        <h1>Golf Decision MVP</h1>
        <p>Shot planning with lie, wind, handicap, miss bias, and strokes-gained estimates.</p>
      </header>

      <section className="course-card">
        <div className="course-head">
          <div>
            <h2>
              {hole ? `${hole.name} | Par ${hole.par} | ${hole.lengthYards} yds` : "Loading hole..."}
            </h2>
            <p className="meta-line">
              Source: {selectedSummary?.source.title ?? "-"} ({selectedSummary?.source.license ?? "-"})
            </p>
          </div>
          <label className="hole-select">
            Hole
            <select value={selectedHoleId} onChange={(e) => setSelectedHoleId(e.target.value)}>
              {holes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} (Par {item.par})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mode-toggle">
          <button
            type="button"
            className={clickMode === "start" ? "active" : ""}
            onClick={() => setClickMode("start")}
          >
            Set From
          </button>
          <button
            type="button"
            className={clickMode === "target" ? "active" : ""}
            onClick={() => setClickMode("target")}
          >
            Set Target
          </button>
        </div>

        {hole && (
          <svg
            viewBox={`0 0 ${hole.bounds.width} ${hole.bounds.height}`}
            className="hole-map"
            onClick={onMapClick}
            role="img"
            aria-label="Hole map"
          >
            <rect x={0} y={0} width={hole.bounds.width} height={hole.bounds.height} fill="#173d2b" />
            <path d={toPath(hole.fairway)} fill="#7aba74" />
            <path d={toPath(hole.green)} fill="#aee8aa" />
            {hole.hazards.map((hazard) => (
              <path
                key={hazard.id}
                d={toPath(hazard.polygon)}
                fill={hazard.type === "water" ? "#3585e0" : hazard.type === "bunker" ? "#e0c98f" : "#3f6238"}
                opacity={0.95}
              />
            ))}

            {start && <circle cx={start.x} cy={start.y} r={10} fill="#2354d8" stroke="#ffffff" strokeWidth={3} />}
            {target && <circle cx={target.x} cy={target.y} r={10} fill="#ef4444" stroke="#ffffff" strokeWidth={3} />}

            {start && target && (
              <line
                x1={start.x}
                y1={start.y}
                x2={target.x}
                y2={target.y}
                stroke="#ffffff"
                strokeWidth={2.6}
                strokeDasharray="8 10"
              />
            )}

            {result?.result?.landingsPreview.map((landing, index) => (
              <circle
                key={`${landing.x}-${landing.y}-${index}`}
                cx={landing.x}
                cy={landing.y}
                r={2.5}
                fill={
                  landing.surface === "water"
                    ? "#2563eb"
                    : landing.surface === "bunker"
                      ? "#f59e0b"
                      : landing.surface === "trees"
                        ? "#14532d"
                        : landing.surface === "green"
                          ? "#86efac"
                          : landing.surface === "fairway"
                            ? "#bbf7d0"
                            : "#f3f4f6"
                }
                opacity={0.68}
              />
            ))}
          </svg>
        )}

        <p className="coord-row">Shot distance: {shotDistanceYards ? `${shotDistanceYards.toFixed(1)} yds` : "unset"}</p>
      </section>

      <form onSubmit={onSubmit} className="control-grid">
        <label>
          Club
          <select value={form.club} onChange={(e) => onClubChange(e.target.value as (typeof CLUB_OPTIONS)[number])}>
            {CLUB_OPTIONS.map((club) => (
              <option key={club} value={club}>
                {club}
              </option>
            ))}
          </select>
        </label>

        <label>
          Carry (yards)
          <input
            type="number"
            min={1}
            max={350}
            value={form.carryYards}
            onChange={(e) => setForm({ ...form, carryYards: Number(e.target.value) })}
          />
        </label>

        <label>
          Current Stroke
          <input
            type="number"
            min={1}
            max={20}
            value={form.currentStroke}
            onChange={(e) => setForm({ ...form, currentStroke: Number(e.target.value) })}
          />
        </label>

        <label>
          Lie
          <select value={form.lie} onChange={(e) => setForm({ ...form, lie: e.target.value as SimulationInput["lie"] })}>
            <option value="tee">Tee</option>
            <option value="fairway">Fairway</option>
            <option value="rough">Rough</option>
            <option value="bunker">Bunker</option>
            <option value="recovery">Recovery</option>
          </select>
        </label>

        <label>
          Handedness
          <select
            value={form.handedness}
            onChange={(e) => setForm({ ...form, handedness: e.target.value as SimulationInput["handedness"] })}
          >
            <option value="right">Right-handed</option>
            <option value="left">Left-handed</option>
          </select>
        </label>

        <label>
          Ball Position
          <select
            value={form.sidehillLie}
            onChange={(e) => setForm({ ...form, sidehillLie: e.target.value as SimulationInput["sidehillLie"] })}
          >
            <option value="level">Level lie</option>
            <option value="ball_above_feet">Ball above feet (tends left)</option>
            <option value="ball_below_feet">Ball below feet (tends right)</option>
          </select>
        </label>

        <label>
          Handicap (-10 to 54)
          <input
            type="number"
            step="0.1"
            value={form.handicap}
            onChange={(e) => setForm({ ...form, handicap: Number(e.target.value) })}
          />
        </label>

        <label>
          Wind Speed (mph)
          <input
            type="number"
            value={form.windSpeedMph}
            onChange={(e) => setForm({ ...form, windSpeedMph: Number(e.target.value) })}
          />
        </label>

        <label>
          Wind Direction (deg; 0 tailwind, 180 headwind)
          <input
            type="number"
            value={form.windDirectionDeg}
            onChange={(e) => setForm({ ...form, windDirectionDeg: Number(e.target.value) })}
          />
        </label>

        <div className="form-note">
          Monte Carlo samples: {SAMPLE_COUNT} (fixed) | Estimated miss chance from handicap: {handicapMissPct.toFixed(1)}% |
          For plus handicap like +6.7, enter -6.7
        </div>
        <div className="form-note">Sidehill direction and shot-shape direction are mirrored by handedness.</div>

        <fieldset className="misses-group">
          <legend>Typical Misses</legend>
          <div className="misses-grid">
            {MISS_TYPES.map((item) => (
              <label key={item.key} className="miss-item">
                <input
                  type="checkbox"
                  checked={form.missBias[item.key]}
                  onChange={(e) => onMissChange(item.key, e.target.checked)}
                />
                {item.label}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" disabled={!canSubmit || loading}>
          Evaluate Shot
        </button>
      </form>

      <section>
        <h2>Job</h2>
        <code>{jobId || "No job yet"}</code>
        <div>
          <button type="button" onClick={onPollResult} disabled={!jobId || loading}>
            Get Result
          </button>
        </div>
      </section>

      {result?.result && (
        <section>
          <h2>Result</h2>
          <div className="metric-grid">
            <article className="metric-card">
              <p className="metric-label">Recommendation</p>
              <p className="metric-value">{result.result.recommendation.replace("_", " ")}</p>
            </article>
            <article className="metric-card">
              <p className="metric-label">Strokes Gained</p>
              <p className="metric-value">
                {result.result.strokesGained > 0 ? "+" : ""}
                {result.result.strokesGained.toFixed(3)}
              </p>
            </article>
            <article className="metric-card">
              <p className="metric-label">Expected Finish</p>
              <p className="metric-value">{result.result.expectedFinishAfter.toFixed(2)}</p>
            </article>
            <article className="metric-card">
              <p className="metric-label">Green / Fairway</p>
              <p className="metric-value">
                {result.result.greenHitPct.toFixed(1)}% / {result.result.fairwayHitPct.toFixed(1)}%
              </p>
            </article>
          </div>

          <p className="meta-line">
            Expected finish before this shot: {result.result.expectedFinishBefore.toFixed(2)} | Miss rate:{" "}
            {result.result.expectedMissPct.toFixed(1)}%
          </p>
          <p className="meta-line">
            SG relation: {result.result.expectedFinishBefore.toFixed(2)} -{" "}
            {result.result.strokesGained > 0 ? "+" : ""}
            {result.result.strokesGained.toFixed(3)} = {result.result.expectedFinishAfter.toFixed(2)}
          </p>
          <p className="meta-line">
            Carry profile: avg {result.result.avgCarryYards.toFixed(1)} yds, p10 {result.result.p10CarryYards.toFixed(1)} yds, p90{" "}
            {result.result.p90CarryYards.toFixed(1)} yds
          </p>
          <p className="meta-line">
            Total profile (carry + rollout): avg {result.result.avgTotalYards.toFixed(1)} yds, p10{" "}
            {result.result.p10TotalYards.toFixed(1)} yds, p90 {result.result.p90TotalYards.toFixed(1)} yds, avg rollout{" "}
            {result.result.avgRolloutYards.toFixed(1)} yds
          </p>
          <p className="meta-line">
            Hazard {result.result.hazardPct.toFixed(1)}% | Rough {result.result.roughPct.toFixed(1)}% | Dist-to-target avg {result.result.avgDistanceToTargetYards.toFixed(1)} yds
          </p>
        </section>
      )}

      {error && <p className="error">{error}</p>}
    </main>
  );
}
