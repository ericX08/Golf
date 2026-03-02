# Golf Decision MVP (React + TypeScript)

MVP for shot-decision support using a multi-hole map pack, player shot inputs, lie, and wind.

## Included in this MVP

- React frontend with clickable hole map and hole selector
- Express API with async-style job endpoints
- Monte Carlo shot dispersion simulation
- Strokes gained estimate (expected strokes before vs after shot)
- Carry and total distance modeling (includes rollout estimate)
- Inputs for:
  - club (woods, hybrids, irons, wedges)
  - carry
  - current stroke number
  - handedness (left/right; flips directional shot-shape behavior)
  - lie (`tee`, `fairway`, `rough`, `bunker`, `recovery`)
  - sidehill lie (`level`, `ball above feet`, `ball below feet`)
  - handicap (`-10` to `54`, drives baseline miss likelihood)
  - typical misses (`hook`, `slice`, `shank`, `pull`, `push`, `chunk`, `top`)
  - wind speed + wind direction
  - selected origin + target points on the hole

Dispersion is derived automatically from club, lie, handicap, and selected miss tendencies.
Shorter carry shots produce tighter default dispersion, while rough/bunker/recovery and sidehill lies increase directional uncertainty.
Monte Carlo sample count is fixed at `1000` for consistency.

## Endpoints

- `GET /api/health`
- `GET /api/holes`
- `GET /api/hole/demo-1`
- `POST /api/simulate`
- `GET /api/result/:id`

## Local run

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:8080`

## How to use

1. Click **Set From** and click map.
2. Click **Set Target** and click map.
3. Enter club, lie, wind, and shot profile.
4. Click **Evaluate Shot**.
5. Click **Get Result** to view recommendation, SG, and expected finish score.

## Course Data License

Bundled hole pack in this repo is released as `CC0-1.0` for MVP use.
You can replace/extend with external free datasets (for example OSM-derived sources with proper attribution) when running on your local machine with network access.

## Note

This is intentionally a simplified MVP model for decision support. It is not launch-monitor-grade physics.
