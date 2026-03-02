import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { getHole, getHoles } from "./course.js";
import { z } from "zod";
import { runMonteCarlo } from "./sim/monteCarlo.js";

type JobStatus = "queued" | "processing" | "completed" | "failed";

type Job = {
  id: string;
  status: JobStatus;
  result?: ReturnType<typeof runMonteCarlo>;
  error?: string;
};

const pointSchema = z.object({
  x: z.number().min(0).max(1000),
  y: z.number().min(0).max(560)
});

const missBiasSchema = z.object({
  hook: z.boolean(),
  slice: z.boolean(),
  shank: z.boolean(),
  pull: z.boolean(),
  push: z.boolean(),
  chunk: z.boolean(),
  top: z.boolean()
});

const simulationSchema = z.object({
  holeId: z.string().min(1),
  start: pointSchema,
  target: pointSchema,
  club: z.string().min(1).max(30),
  carryYards: z.number().min(1).max(350),
  currentStroke: z.number().int().min(1).max(20),
  lie: z.enum(["tee", "fairway", "rough", "bunker", "recovery"]),
  sidehillLie: z.enum(["level", "ball_above_feet", "ball_below_feet"]),
  handedness: z.enum(["right", "left"]),
  handicap: z.number().min(-10).max(54),
  missBias: missBiasSchema,
  windSpeedMph: z.number().min(0).max(50),
  windDirectionDeg: z.number().min(-180).max(180),
  samples: z.literal(1000)
});

const jobs = new Map<string, Job>();

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/holes", (_req, res) => {
  res.json({ holes: getHoles() });
});

app.get("/api/hole/:id", (req, res) => {
  const hole = getHole(req.params.id);
  if (!hole) {
    return res.status(404).json({ error: "Hole not found" });
  }

  return res.json(hole);
});

app.post("/api/simulate", async (req, res) => {
  const parsed = simulationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues });
  }

  const hole = getHole(parsed.data.holeId);
  if (!hole) {
    return res.status(404).json({ error: "Hole not found" });
  }

  const jobId = randomUUID();
  jobs.set(jobId, { id: jobId, status: "queued" });

  void Promise.resolve().then(() => {
    const current = jobs.get(jobId);
    if (!current) return;

    current.status = "processing";
    try {
      current.result = runMonteCarlo(parsed.data, hole);
      current.status = "completed";
    } catch (err) {
      current.status = "failed";
      current.error = err instanceof Error ? err.message : "Unknown worker error";
    }
  });

  return res.status(202).json({ jobId, status: "queued" });
});

app.get("/api/result/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    return res.status(404).json({ error: "Job not found" });
  }

  return res.json({
    jobId: job.id,
    status: job.status,
    result: job.result,
    error: job.error
  });
});

const port = Number(process.env.PORT ?? 8080);
app.listen(port, () => {
  console.log(`api listening on ${port}`);
});
