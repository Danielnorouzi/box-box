# Motion

Read before adding any animation. The still page or screen must already work; motion cannot rescue a
weak layout. Curves and durations are in `assets/tokens.css`. Code is in `motion-recipes.md`.

## 1. Two different jobs

Most contradictions in motion advice come from mixing these up.

- **Interface motion** answers the user. It happens constantly, so it is fast, small and interruptible.
  Under 300ms, usually 150 to 250.
- **Page motion** sets the pace of a story seen once. A headline rising or a picture opening can take
  600 to 1300ms, because nobody is waiting on it and it runs once.

A 900ms dropdown is broken. A 900ms headline reveal is normal. Ask which job this is first.

## 2. Four questions, in order

**Should it animate at all?** Frequency decides.

| How often seen | Decision |
| --- | --- |
| 100+ a day: keyboard shortcuts, command palette | No animation, ever |
| Tens a day: hover, list navigation | Remove, or barely there |
| Occasional: drawers, menus, dialogs | Standard |
| Rare: first run, celebration, hero | May take its time |

Anything started from the keyboard stays instant: animation there reads as lag.

**What is it for?** Valid: showing where something came from, indicating state, confirming an action,
preventing a jarring change, explaining how something works, or the page's one signature moment.
"It looks nice" counts only for the signature.

**Which curve?** Entering or leaving: strong ease-out, so it moves the instant the eye arrives. Moving
between two places on screen: ease-in-out. Hover colour or opacity: plain `ease`. Constant travel and
anything tied to scroll: `linear`, because the scroll is the easing. Touchable things: a spring.

`ease-in` starts slowly, which delays the exact moment someone is watching, so it makes interfaces
feel sluggish. The one exception is something leaving for good, kept short, before a slow arrival.
The browser's keyword curves are too weak to read as intentional; use the tokens.

**How long?**

| Thing | Duration |
| --- | --- |
| Press feedback | 100-160ms |
| Tooltip, small popover | 125-200ms |
| Hover colour | 150-200ms |
| Hover that moves something | 300-400ms |
| Dropdown, select, menu | 150-250ms |
| Dialog, drawer | 200-450ms |
| Section reveal, line rise | 600-900ms |
| Picture opening, wipe | 1100-1300ms |
| Page transition | under 480ms |

Exits run at 60 to 75% of the entrance. Slow where someone is deciding, fast where the system
responds: a hold-to-delete fills over 2s linearly and snaps back in 200ms.

## 3. Tokens

| Token | Curve | For |
| --- | --- | --- |
| `--ease-out` | `cubic-bezier(.22, 1, .36, 1)` | Entrances and UI under 600ms |
| `--ease-expo` | `cubic-bezier(.16, 1, .3, 1)` | Reveals of 800ms and longer, line rises |
| `--ease-in-out` | `cubic-bezier(.76, 0, .24, 1)` | Wipes, panels, things travelling on screen |
| `--ease-drawer` | `cubic-bezier(.32, .72, 0, 1)` | iOS-feel sheets and drawers |
| `--ease-soft` | `cubic-bezier(.33, 1, .68, 1)` | Slow drift and scale on photographs |
| `--ease-exit` | `cubic-bezier(.55, .055, .675, .19)` | Leaving for good, short |

In the latest Awwwards sites, expo and quint outs are the curves that actually run; `.4,0,.2,1` is
just a framework default. GSAP equivalents: `expo.out`, `power4.out`, `power3.inOut`.

## 4. Springs

A spring has no fixed duration, carries velocity, and retargets from wherever it is, so it is the
right tool for anything a person can touch. Apple replaced mass, stiffness and damping with two
numbers worth thinking in:

- **Damping ratio:** 1.0 means no overshoot. Below 1 overshoots; lower is bouncier.
- **Response:** seconds to reach the target. Lower is snappier. Not a duration.

| Interaction | Damping | Response |
| --- | --- | --- |
| Default UI | 1.0 | 0.3-0.4 |
| Move or reposition | 1.0 | 0.4 |
| Drawer or sheet | 0.8 | 0.3 |
| Rotation | 0.8 | 0.4 |

**Bounce must be earned.** Start at damping 1.0. Use about 0.8 only when the gesture itself carried
momentum: overshoot on a card you flicked feels right, overshoot on a menu that faded in feels wrong.
In Motion: `{type: "spring", bounce: 0, duration: .4}`, and `bounce: .2` for a flick.

Without a library, `motion.js` has `createSpring`, and `linearSpring` samples a real spring into a
CSS `linear()` easing, which is widely available. Two are in `tokens.css`: `--spring-soft`, `--spring-flick`.

## 5. Fluid gestures

What separates fluid from fine, from Apple's *Designing Fluid Interfaces*:

- **Respond on pointer-down,** not on release. Audit debounces and artificial waits on the input path.
- **Track 1:1,** respecting the offset from where they grabbed. Use `setPointerCapture`. Keep a short
  history of position and time, because you need velocity on release.
- **Interrupt at any moment.** Never lock input during a transition. On interrupt read the live
  on-screen value and start from there, never from the logical target, or it jumps.
- **Hand velocity across the seam.** When the drag ends, the spring starts at the finger's speed.
- **Project momentum.** Do not snap to the nearest stop from the release point. Project where it was
  going, and snap to the stop nearest that:
  `projected = position + (v/1000) * d/(1-d)`, with d about 0.998 (0.99 snappier).
- **Decide with velocity,** not only distance. Dismiss if distance passes the threshold or speed
  exceeds about 0.11px/ms. A flick should be enough. Use velocity's sign to choose reverse or commit.
- **Rubber-band at edges:** `(x*dim*c)/(dim+c*|x|)`, c about 0.55. A hard stop reads as frozen.
- **Hysteresis:** about 10px of movement before committing to a direction, then track 1:1.
- **Ignore extra touch points** once a drag begins. Move x and y on independent springs.
- **Enter and exit along the same path.** What slides in from the right leaves to the right.

## 6. Choreography

- **Stagger:** lines 80-110ms, list items 50-90ms, characters 20-40ms and only in a heading of one to
  three words. Four steps at most in a sequence. Never block interaction while it plays.
- **Origin-aware:** popovers grow from their trigger; modals stay centred.
- **Never from `scale(0)`.** Start at .95 to .98 with opacity. Nothing real appears from nothing.
- **Press:** `scale(.97)`. Keep it between .95 and .98.
- **Continuity:** the same element should travel between states rather than two elements swapping.
- **A crossfade that shows two ghosts** is cured by 2 to 5px of blur during the transition, which
  merges them into one perceived change.
- **Icon swaps:** cross-fade scale .25 to 1, opacity, blur 4px to 0.
- **Transitions over keyframes for UI:** transitions retarget mid-flight; keyframes restart from zero.
- **Skip entrance animation on first render** of app UI that already belongs on screen.

## 7. The page budget

For Persuade and Experience pages. A page that does not move reads as a mock-up, and a page where
everything moves the same reads as generated. Uniform motion says nobody decided anything;
choreographed motion with one protected moment says somebody did.

1. **One signature moment,** the thing someone would describe an hour later. Only this may be loud.
2. **Entrances that vary with the content:** a list arrives row by row, a picture opens from a mask, a
   statement rises line by line, in reading order, once, as the section enters.
3. **Feedback under the hand** on every control.
4. **One moving picture:** a muted loop with a poster, a slow drift, a scroll-linked move.
5. **Up to two scroll scenes** when the idea wants them, with a quiet section between. See
   `scroll-gsap.md`.

For Operate screens, 3 and a few of 2. For Read, almost nothing.

**Rules that keep it honest.** Everything is painted on the first frame; the load sequence is settled
by 1.2s and touches four things at most. Reveals fire once, when the top of the element is 85 to 90%
down the viewport, and rise 12 to 32px or from a line mask. Nothing in view stays hidden over 900ms.
Parallax travels under 8%. Dims go no lower than 40%. Nothing moves across text being read.

## 8. What was measured

99 Awwwards Sites of the Day, July to October 2026:

- 67 use a smooth-scroll library, 60% ship Three.js, GSAP on 56. CSS scroll timelines on only 3.
- Median of everything that ran: 420ms.
- 14 of 18 scrubbing sites lock motion straight to the scrollbar.
- **Preloaders:** 60 of 99 had one, and half were still unreadable 2.5s after load, on pages that had
  mostly loaded already. Readers' design marks did not improve; usability fell. No preloader.
- **Scroll hijacking:** usability 6.01 against 6.50. Native scroll, sticky stages that end.
- **Custom cursors:** 28 of 99, and they cost usability. System cursor.
- **Pinning:** pinned pages run twice as long with fewer words per screen. About one screen per step,
  three screens per stage.
- **Reduced motion:** only 35 of 99 have any rule. Do it anyway.

## 9. Performance

60fps is 16.7ms a frame; a 120Hz screen gives 8ms. Design for the smaller number on a mid-range
phone, because a fast laptop hides nearly everything here.

| Cost tier | Properties |
| --- | --- |
| Composite only | `transform`, `opacity`; increasingly `filter`, `clip-path`, `background-color` |
| Paint | `box-shadow`, `border-radius`, `color` |
| Layout | `width`, `height`, `padding`, `margin`, `top`, `left` |

Swaps: width or height to `scale()`, top or left to `translate()`, display to opacity, animated
`box-shadow` to `filter: drop-shadow()`. Accordions through `grid-template-rows: 0fr` to `1fr` are the
accepted exception.

**Where it runs.** JS and rAF are always on the main thread, including GSAP. CSS and Web Animations
can run off it. So motion that plays while the page is busy (page transitions, tab indicators during
navigation) belongs in CSS or WAAPI. Motion's `x`, `y` and `scale` shorthands use CSS variables and
are not accelerated; pass a full `transform` string when the main thread is busy. Choosing a JS
library is fine when you need real springs, layout animation or gestures.

**Traps that look correct:**

- `setState` per frame. Write to `ref.current.style`, or a motion value.
- An inherited CSS variable changed on a parent recalculates every child. Set `transform` on the
  element itself. This is why a drag gets laggy as a list grows.
- Animated `blur()` over 20px, especially in Safari. 2 to 5px is enough.
- `will-change` everywhere. Add it only when you see a 1px shift or measure dropped frames, on the
  element that moves, small.
- Layout thrash: read everything first, then write.

Diagnose in this order: which properties, does jank coincide with busy moments, re-renders per frame,
does it worsen with more content, animated CSS variables, large blur, and only then `will-change`.
Name the cause before changing code.

## 10. Reduced motion

It means gentler, not none. Keep opacity and colour changes that aid comprehension; drop travel,
scale, parallax, overshoot and autoplay. Write hidden states inside
`@media (prefers-reduced-motion: no-preference)` so the reduced page is simply the finished page.
Under reduce, loops stop and spring slides become short cross-fades. Also avoid full-viewport moving
backgrounds and slow oscillation near one cycle in five seconds, which provoke vestibular trouble.
Treat it as a parallel design, not a disable flag.

## 11. Reviewing motion

Slow it to 10 to 20% in the Animations panel or by multiplying durations. Check that colours cross
cleanly, the origin is right, coordinated properties stay in sync, and the end does not stop dead.
Review with fresh eyes the next day if you can. Test gestures on a real device.

## 12. Vocabulary

Exact words get exact results, and let you name what the user describes.

**Entrances:** fade, slide, scale in, pop in (overshoot), reveal (clip or mask). **Sequencing:**
stagger, orchestration, keyframes, fill mode, stepped. **Transforms:** translate, scale, rotate, skew,
3D tilt, perspective, transform origin, origin-aware. **Between states:** crossfade, continuity
transition, morph, shared element, layout animation, accordion, direction-aware. **Scroll:** scroll
reveal, scroll-driven, parallax, page transition, view transition, pin, scrub. **Feedback:** press,
hold to confirm, drag, drag to reorder, swipe to dismiss, rubber-banding, shake, ripple. **Physics:**
spring, damping, stiffness, mass, bounce, momentum, velocity, interruptible, perceptual duration.
**Ambient:** marquee, loop, yoyo, orbit, pulse, float, idle. **Polish:** clip-path, mask, before/after
slider, line drawing, text morph, skeleton, number ticker, tabular numbers. **Principles:** anticipation,
follow-through, squash and stretch, spatial consistency, perceived performance, frequency of use.
