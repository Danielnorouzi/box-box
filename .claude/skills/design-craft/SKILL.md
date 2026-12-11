---
name: design-craft
description: Stops anything visual looking AI-made. Use whenever you build, restyle or review a site, app, screen, glass UI, animation, 3D scene or image, even if design is never mentioned.
---

# Design craft

A model left alone produces the average of everything it has seen: a centred headline, a small label
above it, three icon cards, a soft gradient, the same four fonts. Nothing in that is wrong and nothing
in it was decided. This skill replaces defaults with decisions and then checks the result by looking
at it.

Three things separate made from generated, in this order:

1. **An idea taken from the subject.** In blind tests the page that won was built from something only
   that client has. Style never beat an idea.
2. **Substance.** Real pictures, full content, type set large. Stripping ornaments alone leaves an
   empty page with good manners, and readers prefer a busy page to a thin one.
3. **Looking.** Code shows your intentions. A screenshot shows what is there.

## The user's taste comes first

Check memory for anything newer, then hold to this. Precedence: the user's words in this request,
then the project's existing design system, then this taste, then everything else in this skill.

- **Loves:** minimal Apple-style clear glass, as in their Spotify Glass Widget: blurred backdrop,
  hairline edge, soft top sheen, large radii, Segoe UI Variable, text that adapts to what is behind
  it, filled glyph icons, tasteful animation. `references/glass.md` has its measured values.
- **Rejected:** neon sci-fi HUDs, purple-pink gradient logos, anything that "looks like ai slop",
  busy screens, pop-ups.
- **Wants:** simple apps that do one job. Errors reported inline. No modals or toasts unless asked.

Several sources behind this skill ban glass. That is their house style, and their reason (glass by
reflex, on everything, with nothing behind it) is the real point: here glass is the home material,
built properly.

## Name the mode before anything else

Ambition looks different by surface. Choose from the surface, not the product: a tool's landing page
is Persuade, its settings screen is Operate.

| Mode | The person is trying to | Ambition shows as | Motion |
| --- | --- | --- | --- |
| **Operate** | finish a task (apps, tools, dashboards, widgets) | precision, speed, one job per screen, glass | fast, felt, rarely seen |
| **Persuade** | decide and act (landing, product, pricing) | an idea, big type, real pictures | one signature, scenes, choreographed entrances |
| **Read** | understand (docs, articles) | measure, rhythm, hierarchy | almost none |
| **Experience** | be inside the work (portfolio, showcase, 3D) | the work leads, the interface recedes | the work may be the motion |

## The run

For a full page or app, do these in order. Each step depends on the one before; skipping ahead to
code is how the average gets built. For one component or a small fix, skip to step 5, match what
surrounds it, keep the floor, and still look at the result.

**1. Find what is real.** Read the project: existing tokens, fonts, components, stack. List eight to
twelve things that belong to this subject and no competitor: its name and what the name means, its
numbers, its constraint, its materials, its rituals, the printed things of its world. List what
pictures truly exist. Note what does not exist: never invent a customer, quote, logo, rating or
metric. If the request is vague, decide, and state your reading in one line rather than asking.

**2. Find the idea.** Finish this sentence before designing:

> On this page, **[something that belongs to the subject]** becomes **[the device]**.

Put the nearest competitor's name in it. If it still works, the idea belongs to the category; find
another. "Clean and modern" is not an idea. For Persuade and Experience, add **one live thing**: one
action the visitor can take, or one thing that differs per visit, made from the subject's real
content. It works on a phone, has a plain fallback, and never blocks reading. On a software page the
strongest picture is the product itself working.

**3. Deal a direction.** Asked to invent a look, you will pick the same one every time, so let chance
break the habit and keep the judgement for yourself:

```bash
python ${CLAUDE_SKILL_DIR}/scripts/deal.py --mode persuade --brief "one line"
```

It deals three compositions plus type, palette and motion that avoid your recent builds. Choose the
one that carries the idea, and say why in one line. Skip the deal for Operate screens in the user's
own apps (they use glass) and for projects with an existing system. If the subject has its own
unmistakable colours, keep the dealt proportions and take the colours from the subject: `--hue <deg>`.

**4. Write the words first.** Copy shapes layout, and invented layouts around placeholder text fall
apart on real content. Plain text, whole page, before markup: the argument as claims with proof, one
line per section, deleting any section with no claim. Headlines are short and specific. Buttons name
what happens. Every section delivers its full content. See `references/foundations.md` §6.

**5. Build it still.** Tokens first, everything references tokens. Hero next, exactly the size it
should be, at desktop and phone width. Then each section, with no two neighbours sharing a layout,
carrying the idea all the way through pricing, FAQ and footer. A page that needs animation to look
finished is not finished. `assets/tokens.css` and `assets/glass.css` are neutral starting points.

**6. Put real imagery in.** This is where generated pages give up. Work down the ladder in
`references/imagery.md`: the project's own, captures of the real product, renders you make (HTML,
SVG, WebGL rendered to PNG through `scripts/look.py render`), real pictures from open collections
(`scripts/find_images.py`), then type and colour alone, on purpose.

**7. Add motion last, on purpose.** Answer the four questions in `references/motion.md`: should it
move, why, which curve, how long. One signature moment; entrances that vary with the content rather
than one fade stamped everywhere; feedback under the hand. Recipes in
`references/motion-recipes.md`, scroll in `references/scroll-gsap.md`, 3D in `references/threed.md`.

**8. Gate it.** Rules checked by a machine are rules that hold:

```bash
python ${CLAUDE_SKILL_DIR}/scripts/lint.py <files or folder>
python ${CLAUDE_SKILL_DIR}/scripts/look.py check <path/to/index.html or url>
```

`lint` scans source for tells. `look` opens the page in real headless Edge or Chrome at 1440, 768 and 390,
scrolls it, measures it, also runs reduced motion, and saves screenshots. Fix every FAIL. Treat each
WARN as wrong unless you can defend it in one sentence.

**9. Look, then fix.** Passing the gate means nothing banned was measured, not that the page is good.
Open every screenshot with Read and critique them with `references/critique.md`: write the score,
fix the top three problems, look again. Three rounds at most, and if it is still weak, say so. For
motion you cannot judge from stills, drive it in a browser tool if you have one. If its pane is hidden,
animation frames are throttled, so timing there means nothing; `threed.md` has a way to measure anyway.

**10. Report honestly.** State the idea, the direction and why, what is sample content, which pictures
need replacing, and any check you could not run. Do not claim what you did not verify.

## The floor

These hold on every build. Each one is cheap to do and obvious when missing.

- Every colour and font comes from a token. A raw hex in a component is a second palette starting.
- Responsive to 360px with no sideways scroll. Text is 16px or more for reading, 13px at the very
  least for anything.
- Contrast: 4.5:1 for text, 3:1 for large text and icons, measured on the real background.
- Every control has hover, active, focus-visible and disabled states, and a real `<button>` or `<a>`.
  Empty, loading and error states exist and say what to do next.
- Animate transform and opacity by default, list exact properties, never `transition: all`.
- `prefers-reduced-motion` gets a designed version, and content is visible with scripting off.
- Nothing above the fold waits for a script, a preloader or a scroll.
- One dominant thing per screen. Two or three sizes do the visible work.

## Which file to read

Read only what the task needs. They are written to be read whole when you get there.

| File | Read it when |
| --- | --- |
| `references/tells.md` | Reviewing anything, or before finishing, to catch what reads as generated |
| `references/foundations.md` | Setting type, colour, spacing, surfaces, layout, copy, states |
| `references/glass.md` | Any glass surface, and any of the user's own apps |
| `references/qt-desktop.md` | PySide6, Qt, desktop widgets, QtWebEngine pages |
| `references/motion.md` | Before any animation: decisions, curves, durations, springs, gestures, performance, vocabulary |
| `references/motion-recipes.md` | Copyable CSS and JS for common moves |
| `references/scroll-gsap.md` | Scroll scenes, pinning, GSAP, Lenis, page transitions |
| `references/threed.md` | 3D sites: when to use it, stack, lighting, glass materials, shaders, performance |
| `references/imagery.md` | Pictures: where they come from, making them from code, placement, image prompts |
| `references/critique.md` | Step 9, and whenever asked to review a design |
| `SOURCES.md` | Where this came from, and what was rejected |

## Scripts

All need only stdlib Python and Pillow, no Node. `look.py` also needs Edge, Chrome or Chromium, and
`find_images.py` and any page that loads fonts or libraries from a CDN need internet. In a sandbox
without them, run what works and say which check could not run.

`${CLAUDE_SKILL_DIR}` is this skill's folder. Claude Code fills it in; anywhere else, use the folder
this file was read from. Use `python3` where `python` is missing.

| Script | Does |
| --- | --- |
| `scripts/deal.py` | Deals directions, type and an OKLCH palette, avoiding recent builds |
| `scripts/lint.py` | Static scan for tells and floor failures |
| `scripts/look.py check` | Real-browser measurements and screenshots at three widths |
| `scripts/look.py render` | Renders any HTML, SVG or WebGL page or element to a PNG |
| `scripts/find_images.py` | Searches open collections and records credits |
| `scripts/plate.py` | Backdrops for glass, grain, and palettes sampled from a picture |
