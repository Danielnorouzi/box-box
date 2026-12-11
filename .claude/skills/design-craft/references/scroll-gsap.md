# Scroll scenes, GSAP, Lenis

A scene is a stretch of scroll where the page stops being a column of sections: the stage holds still
while a timeline scrubs. Scenes are what people remember from award sites. They are also where sites
lose usability, so they follow rules.

Pinned versions, checked on jsDelivr 2026-11-01. Never use `@latest`.

```html
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/ScrollTrigger.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/lenis@1.3.26/dist/lenis.min.js"></script>
```

GSAP and its plugins are free. In a desktop app, vendor these files so the page works offline.

## Choosing the tool

| Need | Use |
| --- | --- |
| State change, hover, menu | CSS transitions |
| Small scroll-linked drift, progress | CSS scroll timelines, in `@supports` |
| One-shot programmatic move | Web Animations API |
| Timelines, sequences, seek, reverse | GSAP |
| Scenes, pins, scrub across browsers | GSAP ScrollTrigger |
| Gesture physics, layout animation in React | Motion |
| Shader-driven effects | GSAP tweening one number, read by a shader |

## Rules for scenes

1. **Two per page at most,** from different kinds, with a quiet section between so each lands.
2. **Each holds one to four screens,** about one screen per beat. A hold with nothing new is cut.
3. **Native scroll only.** No wheel capture. The scrollbar always tells the truth and the scene ends.
4. **Readable at rest points.** One statement on screen at a time, 4 to 12 words.
5. **Filled from the subject.** A fly-through of unrelated pictures is a screensaver.
6. **Pictures of one family,** decoded before they move.
7. **The finished composition is designed first.** It is what reduced motion, no script, a failed CDN
   and some phones get. Build it in plain CSS, then layer the live version under `.is-live`.
8. **Build scenes with the page,** because they decide how long it is and what each screen shows.

Structure: a section `hold + 1` screens tall with a sticky stage inside, scrubbed from 0 to 1. Sticky
keeps layout honest; prefer it over GSAP `pin` unless you need pin spacing tricks.

```html
<section class="scene" style="--hold:3" aria-label="How the prism splits a library">
  <div class="scene-stage">…finished composition…</div>
</section>
```

```css
.js .scene.is-live { height: calc((var(--hold) + 1) * 100svh); }
.js .scene.is-live .scene-stage { position: sticky; top: 0; height: 100svh; overflow: clip; }
```

```js
gsap.registerPlugin(ScrollTrigger);

const mm = gsap.matchMedia();
mm.add({ desk: '(min-width: 900px) and (prefers-reduced-motion: no-preference)' }, () => {
  document.querySelectorAll('.scene').forEach(scene => {
    scene.classList.add('is-live');
    const tl = gsap.timeline({ defaults: { ease: 'none' },
      scrollTrigger: { trigger: scene, start: 'top top', end: 'bottom bottom', scrub: true } });
    build(tl, scene);                                  // positions are fractions of the scene
    return () => scene.classList.remove('is-live');
  });
});
```

`gsap.matchMedia` reverts everything when the condition stops matching, which handles both resize and
reduced motion in one place. Under the query not matching, the finished composition shows.

## Smooth scroll

Lenis adds weight but also delay between hand and page. Keep it optional: lerp 0.1 to 0.14, off for
touch and reduced motion. Drive it from GSAP's ticker so there is one clock.

```js
if (!matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches) {
  const lenis = new Lenis({ lerp: .12 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
```

Keep Lenis in a singleton that outlives routes, because scroll belongs to the document, not the page.
With Lenis, use `scrub: true` so it does not smooth twice. Without it, 0.4 to 0.8 reads as weight.

## ScrollTrigger essentials

- `gsap.registerPlugin(ScrollTrigger)` once.
- `start`/`end` are `"triggerPos viewportPos"`: `"top 85%"`, `"bottom top"`, `"+=1000"`.
- `scrub` for progress, `toggleActions` for play and reverse; never both on one trigger.
- Put ScrollTrigger on a timeline or a top-level tween, never a child tween inside a timeline.
- Create triggers top to bottom, or set `refreshPriority`.
- `ScrollTrigger.refresh()` after anything that changes layout: fonts, images, injected content.
  Resize is handled.
- Do not animate the pinned element; animate its children.
- Fake horizontal scroll: the horizontal tween must be `ease: "none"`, and nested triggers use
  `containerAnimation`. Only for rows under three screens, with keyboard support.
- `ScrollTrigger.batch('.item', { onEnter: els => gsap.to(els, {...}) })` staggers whatever enters
  together.
- `markers: true` while building, removed before shipping.

## GSAP essentials

- Transform aliases `x`, `y`, `xPercent`, `scale`, `rotation`, and `autoAlpha` rather than `opacity`,
  which also removes the element from hit testing at 0.
- Prefer timelines to chained delays.
- `gsap.quickTo` for anything updated every frame, such as a value following the pointer.
- `immediateRender: false` on later `from()` tweens stacking the same property.
- `clearProps` when CSS should take over afterwards.
- `gsap.defaults({ ease: 'power3.out', duration: .6 })` to set a house feel in one place.
- In React: `useGSAP` with a `scope`, `contextSafe` for handlers, nothing during SSR.

## Patterns worth stealing

From Codrops case studies of award-level portfolios.

**One uniform as the bridge.** Every effect, however rich, is driven by a single 0 to 1 number. GSAP
owns the curve and tweens the number; each frame copies it to the shader. The shader stays stateless,
and you can swap eases or chain timelines without touching GLSL. Once this clicks, the rest is choosing
eases.

**The same animation, two drivers.** A scene written against one progress value can run from scroll
or from a tween, so clicking a section plays the same thing the scroll would.

**Write to the DOM directly.** In `onUpdate` set `el.style.transform` and `textContent`, never React
state. At 120Hz a render is about 8ms you do not have.

**A state machine for scroll-triggered actions.** People flick past, land mid-page, and change their
mind. An auto-navigate at 100% needs idle, triggered and navigating states, a "has seen low progress"
guard, a velocity ceiling (skip above 2000), and rollback before commit.

**Preload races the fadeout.** On click, start the route chunk and hero image at the same moment as
the exit, then wait for both. Preload fonts immediately, the hero on hover, the rest later.

**Mount once, swap content.** One persistent canvas and context at the root, swapping textures.
Mounting a WebGL context per item leaks GPU memory and stutters by the fourth hover.

**Idle guards.** Stop the rAF loop after about 90 frames with no input, resume on the next event. An
effect should cost nothing when nobody is using it.

**Build-time image metadata.** Dimensions for zero layout shift and inline base64 blur-ups for loading.

**Make the grid real.** Ship the layout grid as CSS with a keyboard toggle (Ctrl+G) so content sits on
it rather than near it.

**Hover mask that travels.** One indicator moves and resizes between nav items, a shared element
instead of per-item hover states.

**Reduced motion as a parallel design:** a real version that keeps the intent, built alongside.

## Failure modes to check

- Safari keeps `clip-path` cached during view transitions: after a transition, force a reflow.
- Horizontal overflow from `x` offsets: `overflow-x: clip` on the wrapper.
- A scene that scrolls past before images decode: `img.decode()` first.
- Sticky inside `overflow: hidden`: use `clip`.
- `100vh` jumps on phones: use `svh`.
- Fonts arriving after triggers are measured: refresh on `document.fonts.ready`.
- Text split into spans is invisible to screen readers: keep the real text in `aria-label` or restore
  it after the reveal.
