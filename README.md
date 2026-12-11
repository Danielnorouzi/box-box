# Box Box

A personal F1-themed study app. Study is the car, the rest of your life is the driver.
Mobile-first PWA, also on desktop. Data model and rules: `PROPOSAL.md`. Every tuning number: `src/config/balance.ts`.

## Run

```bash
npm install
npm run dev             # http://localhost:5173 (also on your LAN for phone testing)
npm run build           # production build + service worker (installable, offline)
npm run build:artifact  # single-file preview build, no service worker
npm run balance:check   # simulates a typical player; prints hours to each milestone
node server/server.mjs  # optional sync server (PORT=8787, DATA_DIR=./server-data)
```
Add `?preview#car` (or `#driver`, `#trophy`, `#podium`, `#cabinet`) in dev to inspect 3D models alone.

## The loop

1. **Garage**: pick a 2026 Grand Prix and a lap count. Study minutes per lap = real lap seconds ÷ 30 (Spa ≈ 3.6 min, Monaco ≈ 2.5 min); total time shows before you start.
2. **Ticket**: arrives in a sealed race-day wallet. Open it and the ticket slides out: security printing (guilloche, microtext, a foil strip that shifts with device tilt), the circuit's real grandstand names, a seat map, QR and barcode. Drag down the perforation to tear (paper sound, haptics); the stub flies into the album and the gate stamps the ticket ADMITTED.
3. **Practice** (optional, 5 min): write the session plan; it appears on the race screen.
4. **Qualifying** (optional, 5 min focus): sets your grid slot from car, driver and a clean lap. Leaving the app deletes the lap.
5. **Race**: a full-screen cockpit in the spirit of Focus Flight: the map follows your car (or shows the whole circuit), a big countdown to the chequered flag, speed / gear / RPM from a speed trace built from each circuit's corner radii, a progress bar with the pit window, and a pit-wall drawer with the timing tower and telemetry. Optional race sound: **Onboard** (synthesised V6 that follows your RPM, turbo whine, gear-shift cuts) or **Trackside** (crowd, cars passing with Doppler). 22 rivals plus you, team radio with sound and haptics.
   - **Tyres**: Soft/Medium/Hard set stint length and a credits multiplier; past the stint the pace falls off a cliff. 10+ lap dry races need one stop.
   - **Pit stop = break**, shown in 3D: the car rolls in on the limiter, jacks lift it and the guns take the old wheels off; it waits on the jacks while you rest with your chosen compound ready. Release fits the wheels, gunners signal, jacks drop, the light goes green and it launches (timed on real stop timings, wheel gun and engine sounds). The field waits 5 minutes; longer and they race on. Pit loss scales with race length and rivals stop under the same rules, so a stop costs a few places, not the race; the HUD shows where you'll be once everyone has stopped.
   - **Leaving the app**: yellow flag; over 15 s is a strike; 3 strikes or 3 minutes away is a DNF (smoke, car coasts to a stop, DNF on the tower). Retire is two taps.
   - **Overtake Mode**: one charge per 3 clean laps, max 3 uses.
   - **Weather**: per-circuit rain chance; wet races are chaotic, use intermediates and pay +25% credits.
6. **Result**: classification, 25-18-15-12-10-8-6-4-2-1, credits breakdown; top three gets a 3D podium with champagne.

## Progression

- **Credits** (~1 per focused minute, plus finish, points, clean-race, wet and streak bonuses) fund **Car R&D** on nine real parts, each with a technical drawing: front wing, floor, rear wing, ICE, ERS, suspension, brakes, gearbox, cooling. Power parts help more at fast circuits, downforce parts at twisty ones; the screen shows the lean of the next Grand Prix. Rising costs, diminishing returns, 9,000-credit season cap.
- **Upgrades belong to the team.** Sign for another team and you start on their car; your old upgrades stay behind.
- **Driver** skills grow from studying itself (every race minute adds XP), and faster from logged activities: gym → Fitness, sleep → Consistency, reading → Racecraft, sport → Reflexes, swimming and wet races → Wet weather. One-tap presets for common activities.
- **Contracts**: start at fictional Kestrel Racing; offers arrive from Cadillac, Haas, Alpine, Racing Bulls, Williams, Aston Martin, Audi, Mercedes, Red Bull, Ferrari and McLaren as hours and form improve. Team names only, no logos.
- **No fixed pecking order.** Each team has a power or downforce lean, seeded development that differs every season, and race-to-race form, so who is quick changes by circuit and through the year.
- Balance (simulated, 45-min races): first points ~3 h, first podium ~38 h, first win ~67 h, title fight ~150 h.

## Album

Ticket stubs, VIP passes (lanyard swing, hologram follows device tilt, unlocked by milestones), a 3D trophy cabinet (a shape per Grand Prix; tap to spin and see the race), stats, an 18-week heatmap and a **race log map**: every circuit you've raced on a world map, joined by routes in the order you raced them, with km travelled.

## 3D

Procedural models built in code (`src/three/`): lofted car body, aerofoil wings, lathe tyres with compound bands, halo, livery and number decals; stylised drivers with helmet and suit textures and race numbers, no faces or likenesses; lathe-turned trophies; studio lighting with no downloads. Phones get a lighter tier (fewer segments, no shadow maps, capped pixel ratio); Settings can force either.

## Credits and notes

Circuit geometry: [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT). QR codes: qrcode-generator (MIT). World outline: Natural Earth 110m (public domain) via world-atlas (ISC).
Driver body: MakeHuman base mesh and shape targets (CC0) via the [MPFB2](https://github.com/makehumancommunity/mpfb2) Blender add-on, built by `scripts/driver/build_driver.py` into `src/assets/models/driver.glb` (and `driver-lite.glb` for phones), compressed with [gltfpack](https://github.com/zeux/meshoptimizer) (meshopt). MPFB2's code is GPL and is only used as a build tool; it is not shipped.
2026 car numbers and grandstand names are from memory and may need checking. Not affiliated with Formula 1; no official marks are used.

## Deploying on Render

Use the Blueprint in `render.yaml` (New → Blueprint), or set a Static Site by hand:
Build Command `npm ci && npm run build`, **Publish Directory `dist`**, Root Directory empty,
and a rewrite `/*` → `/index.html`. Publishing the repo root serves raw source and shows a blank page.
