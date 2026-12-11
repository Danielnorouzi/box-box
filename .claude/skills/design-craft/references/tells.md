# Tells: what makes work read as generated

A tell is a default nobody chose. Most began as good ideas on good sites and became tells by being
produced everywhere without a reason. Read every entry as "no one decided this", and every fix as
"decide".

How to use this file:

- **Judge combinations, not single hits.** One accented word on an otherwise authored page is a nit.
  Cream, serif, eyebrow labels, 01/02/03 and arrows together are a template.
- **The brief wins.** If the user asks for a centred hero or a cream page, build it well.
- **Never swap one list for another.** "Use X instead of Inter" becomes the next wave of tells within
  months. Replacements here are procedures: deal it, or derive it from the subject.
- **Removal is half the job.** The tells were filling a gap where an idea should have been. Removing
  them leaves a thin page unless the idea, the content and the pictures go in.

## Why models converge

A model trained on a decade of Tailwind tutorials and starter kits regresses to their median. It does
not choose indigo; indigo is the average, because Tailwind UI defaulted buttons to `indigo-500` and
that spread everywhere. Inter is the default in nearly every tool. And when told to avoid the first
median, models all flee to the same second one, which is why the "tasteful" fix became a look of its
own.

## The waves

Severity: **L** a layperson notices, **D** a designer notices.

### First wave, 2023-24

| Tell | Sev | Instead |
| --- | --- | --- |
| Indigo or violet to blue gradient on hero, buttons, glows | L | One anchor colour chosen from the subject, flat |
| Gradient-filled headline text | L | Solid ink; size and weight carry emphasis |
| Inter or a system stack as the only gesture | L | Dealt type. Exception: system font on purpose in the user's apps |
| Three identical icon-topped feature cards | L | Different composition per section |
| Centred pill, H1, subhead, two buttons, screenshot below | L | The idea, in a form with one dominant thing |
| Untouched shadcn: zinc base, default radius, stock primary | L | Theme it before anything else |
| `rounded-2xl shadow-lg` on every surface, grey `rgba(0,0,0,.1)` shadow | D | Radius and elevation express hierarchy; concentric radii |
| Coloured left or top border stripe on cards | D | Weight, position, background |
| Coloured glow shadows | D | Shadow is for elevation only |
| Emoji as icons or bullets | D | One real icon set, or words |

### Second wave, 2025

| Tell | Sev | Instead |
| --- | --- | --- |
| Eyebrow: tiny tracked uppercase label above every heading | D | Delete it, or fold it into the heading |
| Pill badge above the hero headline, sparkle chip | D | Say it in the supporting sentence |
| One word of the headline in italic serif, colour or highlight | D | Stress through a line break or a second line |
| Near-black ground, one neon accent, a glow | D | A real dark palette chosen for the product |
| Bento grid as the reflex feature section | D | Tiles only when sizes encode real importance |
| Fake dashboard of grey bars and donut charts | L | The real interface, built properly, or nothing |
| Fake macOS window with traffic lights around a mock | D | The product's own interface, no chrome |
| Decorative pulsing status dot | D | Remove |
| Fade-and-rise on every section | D | One signature, entrances that vary |
| Stock effect components: spotlight, beams, meteors, shimmer button, number ticker | D | Build one effect from the product's own data, or cut it |

### Third wave, 2025-26: the cure became the look

| Tell | Sev | Instead |
| --- | --- | --- |
| Cream ground `#F4F1EA` with terracotta or clay `#D97757` | D | Colours from the subject. Warmth from a stone ground, deep ink, or a full warm field |
| High-contrast serif as the shortcut to "premium" | D | Dealt type, whatever class it is |
| Broadsheet cosplay: hairlines, zero radius, dense columns | D | Editorial structure only for editorial content |
| Emerald or teal as the fallback accent | D | A colour with a job |
| The next reflex fonts: Space Grotesk, Geist, Syne, Sora, Fraunces, Instrument Serif, DM Sans | D | Never ship what the last three projects shipped |
| Performative labels: "Field notes", "On our desks", "Quietly trusted by" | D | Plain names |
| Handmade grain and scrapbook collage to look human | D | Only when the subject earns it |

### Gallery fashion that now reads as costume

These appear on award sites, which is why generators imitate them. They carry no information.

| Tell | Instead |
| --- | --- |
| Monospace micro-labels as a "technical" voice | Text face; tabular figures for data; mono only for code |
| Index numbers 01 / 02 / 03, (001), "Step 02" on non-sequences | Order by position or scale; a real `<ol>` when it is a sequence |
| Hairline grids, crosshairs, crop marks, dashed guides | Space, tone steps, filled shapes |
| Agency micro-meta: local time, coordinates, version stamps, `A · B · C` strings | Remove |
| `WORD — fragment` labels, `→` glued to link text | Plain words; a real icon only where it adds meaning |

Hairlines are fine when they do structural work, and the bright edge on glass is a material, not a
decoration.

## Structural tells

- Stock order: hero, logos, features, how it works, testimonials, stats, pricing, FAQ, CTA. Order
  sections by what this audience needs to decide. Colour and font fixes never touch this, which is
  why a reskinned page still reads as generated.
- Every section the same layout, or one `max-w-7xl mx-auto` shell forever. Vary width by role.
- A distinctive first screen followed by stock blocks: the commonest failure even on good sites.
- Three-tier pricing with a "Most Popular" ring regardless of the real offer.
- Four-column footer with a newsletter box whether or not those links exist.
- Round-number stat strip: "10,000+ users, 99.9% uptime, 4.9 stars". Use a true number or none.
- Nine nearly equal font sizes. Everything centred. Cards inside cards.
- Two pages of one product that do not share a design system. Keep one token contract.
- Dark mode nobody asked for. Choose light or dark from the use scene: who, where, what ambient light.

## Copy tells

Genre words: unlock, supercharge, seamless, elevate, effortless, cutting-edge, all-in-one, reimagine,
game-changer, journey, powerful. The correction "not just X, it's Y". "Whether you're X or Y". Tricolon
slogans. "Get started", "Learn more" and "Submit" as labels. Title Case Everywhere. Headlines that fit
any product: "Build the future of work". Test each line: can the reader picture it, could it be proved
false, could only this business say it.

## Motion tells

- The same fade-up on every block, or a dozen staggered entrances in the hero.
- Hover lift or zoom on every card and image.
- Bounce or elastic easing on interface elements.
- Loops that mean nothing: pulsing dots, floating shapes, shimmering text, rotating badges.
- Count-up numbers on a hollow stat strip.
- A reveal that never fires and leaves a blank band.
- Preloaders and counters, custom cursors, scroll hijacking, scramble text in reading copy. See the
  measured costs in `motion.md`.

## Imagery tells

- A grey box, an icon in a square, or an abstract blob where a picture belongs.
- Glossy 3D blobs, isometric clip art, Corporate Memphis people, diverse team at a laptop.
- Stock photos that could be any company. Generated faces as testimonials. Pravatar avatars.
- Mixed light and grade across a set of pictures. Random crop ratios.
- Fixed grain over the whole page, duotone washes, tilted polaroids with shadows.
- Full-screen rainbow or spectrum. Colour as light stays a band in a calm room; filling the frame
  with it looked garish in testing. Pastel pink-to-lilac spectra read as candy: real light is deep at
  the red end and dims toward violet.
- Text set straight on a busy picture.

## What the numbers say

Use these when deciding, not as law.

- **247 gallery sites scored by a panel** (top 7.5+ against weak under 6.5): icon feature cards 1%
  against 28%; pill badges 14% against 34%; gradient fills 22% against 52%; resting shadows 24%
  against 48%; tiny tracked caps 16% against 57%; gradient text 2% against 13%. Top sites set larger
  type (largest type 8.4vw against 5.0vw) and show far more imagery (median 37 images against 5).
- **About 1,400 Show HN sites, heuristic scan**: centred title 23.5%, untouched shadcn 23.5%, three
  icon cards about 20%, glass about 17%, coloured border cards about 13%, stat strip about 12%.
- **3.2M Reddit posts about AI-built sites**: people actually name shadcn and Tailwind defaults and
  the indigo gradient first. Glass, bento and aurora backgrounds rank near the bottom.

## What not to over-flag

- Glass, bento and mesh backgrounds are over-blamed. Flag them only as reflexes.
- One gradient tied to a brand or a physical effect is not slop. A sheen on glass is a material.
- A confident minimal design is a decision, not timidity.
- Spacing rhythm is a soft signal. Do not lead a review with it.
- "It's just Tailwind" is true and beside the point. Fix defaults whoever shipped them. Never accuse.
