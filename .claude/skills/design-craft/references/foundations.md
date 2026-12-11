# Foundations

Type, colour, space, surfaces, composition, words, states. Numbers are measured from studied gallery
sites unless marked as house style.

## 1. Type

**Size contrast is the main lever.** One very large, one small, nothing much between. Median
headline-to-body ratio is 4.3, and the best sites pull harder. Five sizes is the ceiling; two or three
do the visible work. Nine near-equal sizes read as mush.

```css
:root {
  --step-small:   clamp(.8125rem, .79rem + .1vw, .875rem);  /* 13-14 */
  --step-body:    clamp(1.0625rem, 1rem + .25vw, 1.1875rem);/* 17-19 */
  --step-lead:    clamp(1.25rem, 1.1rem + .7vw, 1.625rem);  /* 20-26 */
  --step-head:    clamp(2rem, 1.3rem + 3.2vw, 4rem);        /* 32-64 */
  --step-display: clamp(3rem, 1rem + 9vw, 9rem);
}
```

- **Display:** tracking -0.02 to -0.05em, tighter as it grows; leading 0.85 to 1.05; set the measure
  in `ch` so lines break where you choose; `text-wrap: balance`; author the break so no phrase splits.
  Above 40px, pull round and diagonal first letters left about -0.05em so they align optically with
  the text beneath. All caps want 0 to +0.03em tracking.
- **Weight is not the lever.** Half of strong heroes are regular weight. Everything bold means
  nothing is.
- **Text:** 16 to 20px, leading 1.45 to 1.6, measure 45 to 75 characters, `text-wrap: pretty`. Left
  aligned by default, one centred moment at most. Serif body takes slightly more leading.
- **Headlines:** two lines or fewer at every width. About 32 characters is safe at a confident size;
  median gallery hero is 5 words.
- **Families:** one is normal, two is the limit, each with one job. Do not mix two faces in a headline.
- **Weights:** request only those you use, two or three.
- **Dark grounds:** light text looks heavier. Drop a weight step, add a little tracking and leading.
- **Details that separate set type from typed text:** curly quotes, real dashes, `…`, non-breaking
  space in `10 MB`; `tabular-nums` for anything that compares or changes; underline offset 0.18em and
  thickness 0.07em; `font-synthesis: none`; `hyphens: none` on headings; space above a heading at
  least twice the space below.

**System font on purpose.** For Operate surfaces and the user's own apps, the platform font is the
right choice: `"Segoe UI Variable Display", "Segoe UI Variable Text", "Segoe UI", -apple-system,
"SF Pro Display", system-ui, sans-serif`. It ships optical sizing and hinting. On Persuade pages a
system-only stack reads as undecided, so take the dealt faces.

**Loading:** `preconnect`, `font-display: swap`, preload the display face, a fallback of the same
build. A face that fails to load means every screenshot you judge is a lie, which `look.py` catches.

## 2. Colour

Work in OKLCH. Perceptual lightness makes tone steps predictable and hue shifts honest.

```css
:root {
  --bg: …;         /* the ground, most of the surface */
  --surface: …;    /* one tone step from the ground */
  --ink: …;        /* main text, strongest marks */
  --muted: …;      /* secondary text, still passes on --bg */
  --accent: …;     /* the one accent */
  --accent-ink: …; /* text on the accent */
}
```

- **Proportion:** ground 70 to 90%, accent under 5% of any screen, on the action and at most one other
  recurring thing. Once it is in five places it stops meaning "here". A headline is ink, not accent.
- **Postures:** *Restrained* (above); *Committed* (one colour carries 30 to 60%); *Full palette*
  (three or four named roles with jobs); *Drenched* (the surface is the colour). Declare one.
- **Tint the neutrals** toward the anchor hue, chroma 0.005 to 0.015. Pure grey is the unchosen grey.
- **Full fields** are the strongest colour move, replacing dividers and cards at once: sections meet
  edge to edge, each field has its own ink, neighbours differ in lightness not only hue.
- **Dark:** set `color-scheme: dark`. A deep tinted ground and a soft light ink, not `#fff` on `#000`.
  Depth comes from a lighter surface step, never glow. Check `--muted`, where dark pages fail.
- **Photographs:** when they carry the colour, keep the interface neutral and take ink from their
  darkest tone. Sample a field from a picture with `plate.py palette` so a section sits with it.
- **Warmth** comes from a low-chroma stone or bone ground, a deep green, brown or oxblood ink, a
  photograph, or a flat mustard, tomato or pink used with conviction.
- **Contrast:** body 4.5:1 (aim 7:1), large 3:1. Do not soften text with opacity unchecked. Hover and
  focus raise contrast, never lower it. Never red and green as the only signal.

## 3. Space and frame

- A spacing scale: 2, 4, 8, 12, 16, 24, 40, 64, 96, 144. `gap` for siblings.
- One pair of equal outer margins at every width. Asymmetry lives inside the grid, never in the frame.
  A void is placed only when something closes it on the far side.
- Text blocks share two or three left edges across the page. Six means things were placed one at a
  time.
- The gap between sections is clearly larger than any gap inside one: 120 to 240px on desktop.
- No stretch taller than half a screen holds nothing. One deliberate rest per page.
- `overflow-x: clip` on `html` and `body`, never `hidden` (it breaks sticky), never `100vw` widths.
- Grid tracks holding images use `minmax(0, 1fr)`; flex children that must shrink get `min-width: 0`.
- Cap the container at 1920 so gutters grow, not the measure.

## 4. Surfaces

Climb the ladder only as far as needed: whitespace, then a tone step, then a hairline, then a card.
Never a card in a card, never a border and a wide shadow together.

- **Radii:** concentric. `outer = inner + padding`. One radius on everything flattens hierarchy, and
  the 9 to 16px "soft" radius is the weak-site default. Decide square or fully round for buttons once.
  Past 24px of padding, treat layers as separate surfaces.
- **Shadows:** on things that truly float. Depth shadows are layered and transparent so they adapt to
  any background:

```css
--shadow-ring:
  0 0 0 1px oklch(0 0 0 / .06),
  0 1px 2px -1px oklch(0 0 0 / .06),
  0 2px 4px oklch(0 0 0 / .04);
/* dark: a single ring */
--shadow-ring-dark: 0 0 0 1px oklch(1 0 0 / .08);
```

- **Image outlines** in product UI: `outline: 1px solid oklch(0 0 0 / .1); outline-offset: -1px`
  (pure white at .1 on dark). A tinted outline reads as dirt on the edge.
- **Optical alignment:** an icon-and-text button takes about 2px less padding on the icon side. Shift
  a play triangle right about 2px. Fix asymmetry in the SVG when you can.
- **Icons:** one set per surface, `currentColor`, states through CSS, stroke matched to the weight of
  the text beside it (1.5 beside regular, 2 beside semibold). Outline by default and fill for active,
  except in the user's glass apps, which use filled glyphs. Never in a tinted chip.
- **Hit areas:** 44px on touch, 40px in dense desktop UI, extended with a pseudo-element.
- **Browser surfaces** are the cheapest sign something was built, not assembled: theme `::selection`,
  `caret-color`, scrollbars, `:focus-visible`, underline offset.

## 5. Composition

Every screen is a poster: one dominant thing and what it carries. Top sites fill a screen with a
picture or leave it to type; few sit at a timid 30%.

- Name each section's layout in a word (split, list, full-bleed, statement, index, mosaic). The same
  word twice in a row is the template showing.
- Off-centre beats centred: measured per section, pictures sit left or right three times as often.
- Page shapes to reach for: long document, marquee hero, workbench of real captures, manifesto,
  photographic, index-first, narrative timeline, split studio, feature stack, one big diagram, a
  letter. Design the page, then name it.
- The footer is a designed close: on strong sites the name often returns at full width.
- The phone is its own composition, with its own crop and line breaks, not the desktop squeezed.
- Navigation: wordmark, three to five plain links, one action.

## 6. Words

Words appear to make something easier to understand and use.

- Write as the owner would say it across a counter: their nouns, a real place, a number they gave.
- A headline fits this product and no other: "Invoices that chase themselves", not "Software that
  works for you".
- One supporting sentence directly under the headline, saying plainly what it is, in twelve words or
  so. It is shown with the headline, never held back by an animation.
- Section heads say what the visitor will see or get, not a category label like "Features".
- Buttons name the action and keep the same verb through the flow: Publish, then Published.
- Errors say what happened and what to do, in the interface's voice, with no apology and no
  exclamation mark. An empty screen is an invitation to act.
- Sentence case. Plain verbs. One job per element. Second person, active voice.
- Sample details are fine where the brief leaves gaps, listed in the report. Proof is never invented.

## 7. States and robustness

- Eight states on a control: default, hover, focus-visible, active, disabled, loading, error, success.
- Forms: real labels, right `type` and `autocomplete`, inline errors next to the field, focus the first
  error, submit stays enabled until the request starts, never block paste.
- Long content: `min-width: 0`, truncate or wrap, and try the longest realistic name, an empty list,
  one item, ten thousand items.
- Destructive actions get undo, or a confirmation only when truly irreversible.
- Loading: a spinner after 150 to 300ms, shown at least 300ms. A fast spinner feels like a faster app.
- Images have `width`, `height`, `alt`; hero gets `fetchpriority="high"`, others `loading="lazy"`.
- Accessibility: semantic elements before ARIA, skip link, heading levels in order, `aria-live` for
  async updates, zoom never disabled, every gesture has a click and keyboard alternative.
- Touch: `touch-action: manipulation`, `overscroll-behavior: contain` in sheets, safe-area insets,
  gate hover behind `@media (hover: hover) and (pointer: fine)`.
- Windows: native `<select>` needs explicit background and colour in dark mode.
