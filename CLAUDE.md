# Box Box — notes for Claude

F1-themed study app: React 19 + Vite + TypeScript, 3D with React Three Fiber (`src/three/`), state in Zustand, PWA.
Rules and data model: `PROPOSAL.md`. Tuning numbers: `src/config/balance.ts`.

## Design workflow (do this for any visual work)

Project skills live in `.claude/skills/`. Use them in this order:

1. **Research first: `ui-research`.** Before designing a new screen or reworking one, look at how shipped apps
   solve it (web search). Write the findings into `docs/design/research-brief.md` (add a section, don't start a new file).
   Small fixes to an existing component can skip this.
2. **Build and check: `design-craft`.** Daniel's own design rules. It decides when skills disagree.
   - This is an Operate-mode app with an existing system: keep the tokens in `src/styles/app.css`, Saira Semi Condensed
     for display, Segoe UI Variable for text. Don't deal a new direction.
   - Before finishing, run `python .claude/skills/design-craft/scripts/lint.py src` and, with `npm run build && npx vite preview`
     running, `python .claude/skills/design-craft/scripts/look.py check http://localhost:4173/`. Open the screenshots and look.
3. **Taste check: `frontend-design`.** Use it for ideas on type, colour and motion, but `design-craft` and the existing
   system win where they conflict.
4. **3D: `react-three-fiber`.** For anything in `src/three/`. Keep the phone quality tier in `src/three/quality.ts` working.
   - Drivers should look like real human beings (realistic body, proportions, race suit), not stick or capsule figures.
     Procedural models are fine where they reach that bar; otherwise use a .glb model (Meshy text/image-to-3D,
     MakeHuman export, or a CC0/CC-BY model), compressed with Draco or meshopt and lazy-loaded, with credits in README.
   - Keep helmet and suit colours customisable (tint the suit and helmet materials from the driver's colours).

## Things Daniel has said read as AI-made (avoid)

- Cursor-following glow on hover
- A tiny label above every header; subtext under every label that repeats it
- Too much text in headers, labels everywhere, formulaic copy, em dashes
- Purple-pink gradients, neon sci-fi HUDs, pop-ups and toasts (report errors inline)
- Stat tiles full of zeros: hide a block until it has something to say

Tracked capitals are fine where the real object uses them (printed tickets, timing screens, pit boards), not as
section eyebrows.

## Constraints

- No official F1 logos or team logos; team names only.
- Drivers are generic, invented people: realistic is good, but no driver may look like a real F1 driver.
- Every screen works at 360px wide; touch targets at least 44px.
- `npm run build` and `npm run lint` must pass.
