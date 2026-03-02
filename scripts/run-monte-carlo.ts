import { runMonteCarlo } from "../server/src/sim/monteCarlo.js";
import { getHole } from "../server/src/course.js";

const hole = getHole("demo-1");

if (!hole) {
  throw new Error("demo hole not found");
}

const result = runMonteCarlo({
  holeId: "demo-1",
  start: hole.tee,
  target: { x: hole.tee.x + 165, y: hole.tee.y },
  club: "7 Iron",
  carryYards: 165,
  currentStroke: 1,
  lie: "fairway",
  sidehillLie: "level",
  handedness: "right",
  handicap: 14,
  missBias: {
    hook: false,
    slice: true,
    shank: false,
    pull: false,
    push: true,
    chunk: false,
    top: false
  },
  windSpeedMph: 7,
  windDirectionDeg: 170,
  samples: 1000
}, hole);

console.log("Monte Carlo simulation result:");
console.log(JSON.stringify(result, null, 2));
