# Clear glass

The user's home material. These values come from their Spotify Glass Widget
(`C:\Users\danyn\Downloads\spotify_glass_widget.pyw` on their Windows PC), read from the source. When
that file is reachable, re-read it if something looks off or if they have changed it; anywhere else,
these values are the reference.

## The measured material

| Part | Value |
| --- | --- |
| Card radius | 24px, padding 16px, 22px margin reserved for the shadow |
| **Clear** | blur 20, saturation 1.35, white tint at 12% (alpha 30) |
| **Frosted** | blur 40, saturation 1.25, white tint at 27% (alpha 70) |
| **Dark** | blur 34, saturation 1.20, `rgb(18 18 22)` tint at 47% (alpha 120) |
| Sheen | top to bottom: white 16% (alpha 40), white 2% at 45% of the height, then nothing |
| Edge | 1px inside, white at 33% (alpha 85) |
| Shadow | soft, about 6px down, blur about 18px in CSS terms, black at 37%, inset 2px at the sides |
| Light text on glass | white at 96%, secondary at 65%, track at 13% |
| Dark text on glass | black at 88%, secondary at 55%, track at 9% |
| Text choice | dark text when mean luminance of the tinted backdrop is above 0.66 |
| Type | Segoe UI Variable Display, title 15px DemiBold, secondary 13px |
| Menus | `rgb(30 30 34 / .94)`, radius 10, item radius 6, 1px white at 15% |
| Fields | radius 15 (fully round), 1px edge |

The blur runs on a 4x downscaled copy, which is faster and smoother than blurring full size. Text
colour is chosen from the real pixels behind the glass. That detail is most of why it feels alive.

## What makes glass read as glass

Apple's rules, and the reasons behind them:

1. **Glass needs something behind it.** With nothing to blur it is a grey box. The first design
   question is what sits behind: a wallpaper, album art, a photograph, a moving scene.
2. **It is a functional layer, not content.** Navigation, toolbars, sheets, players, floating cards.
   Content scrolls underneath. A full page of glass cards is the reflex this skill warns about.
3. **Never glass on glass.** Two translucent layers ruin legibility and depth. One layer.
4. **Weight encodes hierarchy.** Larger surfaces read thicker: more blur, deeper shadow. Heavier or
   darker material for structure, lighter for controls.
5. **Colour goes behind or on a solid layer**, not on the translucent foreground. Tint sparingly,
   mainly the primary action.
6. **Over busy content, add a dimming layer or switch to Frosted.** Legibility beats transparency.
7. **Scroll edges fade rather than rule off.** A small blur or mask where content meets floating
   chrome, instead of a 1px border under a sticky header.
8. **Materialise, do not just fade.** Animate blur and scale together on enter so the surface arrives
   as a material.

Text on glass: slightly heavier weight and a small tracking bump, because flat grey disappears over a
moving backdrop.

## CSS

`assets/glass.css` has this ready. Three materials as tokens, adaptive text, fallbacks.

```css
.glass {
  --g-blur: 20px; --g-sat: 1.35; --g-tint: rgb(255 255 255 / .12);
  position: relative; border-radius: 24px; color: rgb(255 255 255 / .96);
  background:
    linear-gradient(180deg, rgb(255 255 255 / .16), rgb(255 255 255 / .02) 45%, transparent),
    var(--g-tint);
  -webkit-backdrop-filter: blur(var(--g-blur)) saturate(var(--g-sat));
  backdrop-filter: blur(var(--g-blur)) saturate(var(--g-sat));
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / .33), 0 6px 18px rgb(0 0 0 / .37);
}
```

Always provide all three escapes. They are what stop glass being an accessibility problem:

```css
@supports not (backdrop-filter: blur(1px)) { .glass { background: rgb(42 42 48 / .92); } }
@media (prefers-reduced-transparency: reduce) { .glass { background: rgb(42 42 48); backdrop-filter: none; } }
@media (prefers-contrast: more) { .glass { background: rgb(20 20 24 / .96); box-shadow: inset 0 0 0 1px #fff; } }
```

Adaptive text on the web: sample the picture behind the glass. For an image you control, draw it to a
small canvas (needs CORS or same origin), take mean luminance, set `data-ink="dark"` above 0.66. For a
fixed page pick the ink once from `plate.py palette`.

## Liquid refraction

SVG displacement can bend the backdrop like Apple's Liquid Glass. Facts worth knowing before reaching
for it:

- `backdrop-filter: url(#filter)` with `feDisplacementMap` works only in Chromium. Safari and Firefox
  need the plain blur, so detect it and treat refraction as an upgrade.
- Displacement is expensive. Keep it to a few small floating controls, never large surfaces or lists.
- The map must match the element's size, so one map per size. Build it from a rounded-rect distance
  field: neutral grey in the flat centre, offsets only near the rim, red for x and green for y.
- Keep the SVG in the DOM at zero size, not `display: none`, which can break the reference.
- Refraction sits only inside the element's box. The edge-spanning effect of the native material
  cannot be reproduced fully.

Heads-up: the plain material above is what the user fell for. Use refraction only as a small upgrade
on a signature control.

## In 3D

For a true glass object use `MeshPhysicalMaterial` with `transmission`, `ior`, `thickness` and
`dispersion`. See `threed.md`. It needs a lit environment and something behind it, for the same
reason as rule 1.

## Motion for glass surfaces

- Enter: opacity and `scale(.97)` to 1 over 240ms on the strong ease-out, plus blur from 0.
- Press: `scale(.97)` in 100 to 160ms.
- Stick to one moving glass surface at a time; `backdrop-filter` under motion is costly.
- Under reduced motion: opacity only. Under reduced transparency: solid.

## Common failures

| Failure | Fix |
| --- | --- |
| Grey translucent box on a flat page | Put something real behind it |
| Unreadable text on a bright patch | Adaptive ink, or Frosted, or a dimming layer |
| Glass cards in a grid | One floating layer; content stays opaque |
| Rainbow or purple tint on the glass | Neutral tint; colour comes from what is behind |
| Thick visible border | 1px at a third opacity, inside the edge |
| Heavy drop shadow | One soft shadow, because it floats |
| Jank while scrolling | Fewer blurred surfaces, smaller, no animating blur past 20px |
