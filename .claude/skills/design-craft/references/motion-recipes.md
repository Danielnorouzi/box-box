# Motion recipes

All use `assets/tokens.css`. Content stays visible without script: hidden states apply only under
`html.js`, set by one inline line before any stylesheet paints:

```html
<script>document.documentElement.classList.add('js')</script>
```

## Under the hand

```css
.btn { transition: transform var(--t-press) var(--ease-out), background-color var(--t-hover) ease; }
.btn:active { transform: scale(.97); }
@media (hover: hover) and (pointer: fine) { .btn:hover { background-color: var(--accent-strong); } }
```

Hover goes behind the media query because touch fires hover on tap and leaves it stuck. Never change
font weight on hover; the line reflows.

**Link underline that draws in**

```css
.link { text-decoration: underline; text-decoration-color: transparent; text-underline-offset: .18em;
  text-decoration-thickness: .07em; transition: text-decoration-color var(--t-hover) ease; }
@media (hover: hover) and (pointer: fine) { .link:hover { text-decoration-color: currentColor; } }
```

## Things that open

**Popover from its trigger, with no JS for entry**

```css
.pop { transform-origin: var(--origin, top right); transition: opacity var(--t-ui) var(--ease-out),
  transform var(--t-ui) var(--ease-out), display var(--t-ui) allow-discrete, overlay var(--t-ui) allow-discrete; }
.pop:popover-open { opacity: 1; transform: none;
  @starting-style { opacity: 0; transform: scale(.97) translateY(-6px); } }
.pop:not(:popover-open) { opacity: 0; transform: scale(.97) translateY(-6px); }
```

**Accordion to real content height**

```css
.acc-body { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 320ms var(--ease-out); }
.acc-body > div { overflow: hidden; }
[open] > .acc-body, .is-open > .acc-body { grid-template-rows: 1fr; }
```

**Tabs with a perfect colour change.** Duplicate the tab row, style the copy as active, clip the copy
to the active tab, and animate the clip. Timing separate colour transitions never looks this clean.

```css
.tabs-active { position: absolute; inset: 0; pointer-events: none;
  clip-path: inset(0 var(--r) 0 var(--l) round 999px);
  transition: clip-path 260ms var(--ease-out); }
```

**Hold to confirm**

```css
.hold .fill { clip-path: inset(0 100% 0 0); transition: clip-path 200ms var(--ease-out); }
.hold:active .fill { clip-path: inset(0); transition: clip-path 2s linear; }
```

**Sheet you can throw** (uses `assets/motion.js`)

```js
import { createSpring, velocityTracker, project, rubberband } from './motion.js';
const stops = [0, sheetHeight];                 // open, closed
let y = 0, grab = 0;
const track = velocityTracker();
const spring = createSpring({ value: 0, response: .3, damping: .8,
  onUpdate: v => { y = v; sheet.style.transform = `translateY(${v}px)`; } });

sheet.addEventListener('pointerdown', e => {
  sheet.setPointerCapture(e.pointerId);
  spring.stop();                                // interrupt from the live value
  grab = e.clientY - y; track.reset(); track.add(e.clientY);
});
sheet.addEventListener('pointermove', e => {
  if (!sheet.hasPointerCapture(e.pointerId)) return;
  const raw = e.clientY - grab;
  y = raw < 0 ? rubberband(raw, sheetHeight) : raw;
  sheet.style.transform = `translateY(${y}px)`;
  track.add(e.clientY);
});
sheet.addEventListener('pointerup', e => {
  const v = track.velocity();                   // px per second
  const landing = y + project(v);
  const target = stops.reduce((a, b) => Math.abs(b - landing) < Math.abs(a - landing) ? b : a);
  spring.set(y); spring.to(target, { velocity: v });
});
```

## Page load, settled by 1.2s

Everything is in the HTML and painted on the first frame. The sequence only adds arrival, and nothing
waits for the load event.

```html
<h1 class="lines">
  <span class="line"><span style="--i:0">Stools for</span></span>
  <span class="line"><span style="--i:1">small kitchens</span></span>
</h1>
```

```css
.line { display: block; overflow: clip; padding-bottom: .1em; margin-bottom: -.1em; } /* keeps descenders */
.line > span { display: block; }
@media (prefers-reduced-motion: no-preference) {
  .js .line > span { transform: translateY(105%);
    animation: rise 900ms var(--ease-expo) forwards;
    animation-delay: calc(120ms + var(--i) * var(--stagger-line)); }
  .js [data-load] { opacity: 0; transform: translateY(12px);
    animation: rise-soft 500ms var(--ease-out) var(--d, 450ms) forwards; }
}
@keyframes rise { to { transform: none; } }
@keyframes rise-soft { to { opacity: 1; transform: none; } }
```

Preload the display font so lines rise in the real face.

## On scroll, once

`reveal()` in `motion.js` adds `.is-in` once, at 12% above the bottom edge.

```css
@media (prefers-reduced-motion: no-preference) {
  .js [data-reveal] { opacity: 0; transform: translateY(24px);
    transition: opacity 700ms var(--ease-out), transform 900ms var(--ease-expo);
    transition-delay: calc(var(--i, 0) * var(--stagger-item)); }
  .js [data-reveal].is-in { opacity: 1; transform: none; }
}
```

For two or three sections that deserve it, not every block. Vary by content.

**Picture shutter**

```css
.shutter { overflow: clip; }
@media (prefers-reduced-motion: no-preference) {
  .js .shutter { clip-path: inset(0 0 100% 0); transition: clip-path 1100ms var(--ease-in-out); }
  .js .shutter img { transform: scale(1.12); transition: transform 1500ms var(--ease-soft); }
  .js .shutter.is-in { clip-path: inset(0); }
  .js .shutter.is-in img { transform: none; }
}
```

## Scroll-linked, no library

Scroll timelines are not yet in every browser, so wrap them in `@supports`; the page without them is
simply still. `overflow: hidden` makes a scroll container and silently kills `view()`, so frames use
`overflow: clip`. The `animation` shorthand resets the timeline, so declare timeline and range after
it. Scroll-linked motion uses `linear`.

**Slow drift on a picture**

```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .drift { animation: drift linear both; animation-timeline: view(); animation-range: cover; }
    @keyframes drift { from { transform: translateY(-4%) scale(1.08); } to { transform: translateY(4%) scale(1.08); } }
  }
}
```

**Opening window: a picture grows to full-bleed**

```css
.open-sec { height: 200svh; view-timeline-name: --open; }
.open-stage { position: sticky; top: 0; height: 100svh; overflow: clip; }
.open-stage img { width: 100%; height: 100%; object-fit: cover; }
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .open-stage { animation: window linear both; animation-timeline: --open; animation-range: contain 0% contain 75%; }
    @keyframes window { from { clip-path: inset(20% 28% round 24px); } to { clip-path: inset(0 round 0); } }
  }
}
```

The section is two screens tall so the stage holds for one, resting open for the last quarter. Use
once per page.

**Receding hero**

```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .hero { view-timeline-name: --hero; }
    .hero-picture { animation: sink linear both; animation-timeline: --hero; animation-range: exit 0% exit 100%; }
    .hero-copy { animation: lift linear both; animation-timeline: --hero; animation-range: exit 0% exit 70%; }
    @keyframes sink { to { transform: translateY(8%) scale(1.06); } }
    @keyframes lift { to { transform: translateY(-6%); opacity: 0; } }
  }
}
```

**Pinned chapter:** a tall track owns a named timeline; the stuck pane's steps consume slices of it.
Elements inside a stuck pane cannot drive their own `view()`, because they are not moving.

```css
.track { min-height: 280vh; view-timeline: --ch block; }
.pin { position: sticky; top: 18vh; }
.pin li { animation: step linear both; animation-timeline: --ch; }
.pin li:nth-child(1) { animation-range: contain 5% contain 30%; }
.pin li:nth-child(2) { animation-range: contain 30% contain 55%; }
.pin li:nth-child(3) { animation-range: contain 55% contain 80%; }
@keyframes step { from { opacity: .4; transform: translateY(8px); } to { opacity: 1; transform: none; } }
```

## Between pages and states

**Cross-page view transitions.** Both pages opt in. Each name appears once per page.

```css
@view-transition { navigation: auto; }
@media (prefers-reduced-motion: reduce) { @view-transition { navigation: none; } }
::view-transition-old(root) { animation: 200ms var(--ease-exit) both vt-out; }
::view-transition-new(root) { animation: 380ms var(--ease-out) 60ms both vt-in; }
::view-transition-group(*) { animation-duration: 480ms; animation-timing-function: var(--ease-in-out); }
@keyframes vt-out { to { opacity: 0; } }
@keyframes vt-in { from { opacity: 0; transform: translateY(16px); } }
```

```html
<img src="thumb.jpg" alt="…" style="view-transition-name: cover-12"> <!-- on the list -->
<img src="large.jpg" alt="…" style="view-transition-name: cover-12"> <!-- on the detail page -->
```

**Same document:**

```js
const go = () => update();
document.startViewTransition ? document.startViewTransition(go) : go();
```

In React wrap the state change in `flushSync` inside that callback. React commits asynchronously, so
otherwise the transition captures the old page twice and shows nothing.

## Ambient

**Marquee:** duplicate the content, translate to -50%, linear, 60 to 120s for pictures, pause on hover
and focus, stop under reduced motion. Anything past 5 seconds needs a way to stop it.

**Slow crossfade:** stacked pictures, 5 to 6s each, opacity only, pause when the tab is hidden.

**Pause what you cannot see:** `document.hidden` and an IntersectionObserver on every loop.
