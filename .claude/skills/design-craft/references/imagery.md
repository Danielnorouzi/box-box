# Imagery

Pictures are where generated work most obviously gives up. Top sites carry a median of 37 images and
weak sites 5: strong sites show, weak ones tell.

**What this environment can do.** There is no AI image generator here unless the session provides one
(check the available tools). So the routes are: real material, rendering from code, open collections.
Rendering from code is far more capable than it sounds, because a browser is a full graphics stack.

## The ladder

Work down it, and stop at the first that fits.

1. **The project's own:** its photographs, its screenshots, its recordings. Ordinary pictures of the
   real thing beat beautiful pictures of something else.
2. **Captures of the real product.** If it can run, capture it. A real screen beats any picture of
   one. For Qt apps use `widget.grab()`; for web, `look.py render`.
3. **The product built in HTML** at true size with real labels and numbers that add up, when it does
   not exist yet. Cropped to the part that makes the point. No device frames, no traffic lights.
   Mark the fragment's root `data-ui`, so `look.py` lets it keep the product's own small type sizes.
4. **Generated images,** only if a tool exists and it suits the subject. See Prompts below.
5. **Rendered from code:** 3D stills, generative plates, posters, drawn objects. See below.
6. **Real pictures of the subject's world** from open collections: `find_images.py`. Never presented
   as the client's own product, room, person or team.
7. **Type and colour alone,** done on purpose. Only 7 of 247 studied sites used no imagery, and they
   held their own. Make the type the image: one statement at 10 to 14vw, colour at full-field scale.

## Rendering images from code

```bash
python scripts/look.py render plate.html --size 2400x1500 --out hero.png
python scripts/look.py render page.html --selector "#card" --scale 2 --transparent --out card.png
```

Build a plate as an ordinary page and save it. This gives real 3D renders, real type, SVG filters and
shaders as PNGs for any use: hero stills, OG images, app icons, album-style covers, posters,
backgrounds for glass. Software rendering is slow but stills do not care, so give a heavy plate
`--wait` seconds to settle. Keep the source next to the output so it can be re-rendered.

**3D stills.** A rendered object is often the best hero available. Follow `threed.md`: bevels, long
lens, environment plus key plus rim, one material done well, a real ground. Then composite or use it
straight. A cut-out object on a flat field taken from its own colours had the highest mean score of
any placement measured.

**Generative plates.** Seeded so the result is reproducible. What separates art from noise:

- A rule from the subject. Flow lines drawn from real data, a sound wave from a real track, the
  hours of an opening timetable. If you cannot say what it depicts, it is decoration.
- Layered noise at several scales: broad shapes, then middle structure, then fine detail.
- A restrained palette sampled from something real, chosen before the algorithm.
- Composition: a focal area, calm zones, density that varies. Even in chaos there is hierarchy.
- Many iterations of parameters, keeping the best seed.

**Backdrops for glass.** `plate.py glass` builds a soft colour field from a picture or a palette, with
grain so it never bands.

**Texture.** SVG `feTurbulence` as a data URI, one family per page, opacity 0.08 or under, never
animated, and only when the subject earns it. Grain over everything is a tic.

**Drawing the subject** in SVG, when no honest picture exists:

- Draw its own things, not decoration: the stool's three legs, the enamel sign, the invoice the tool
  produces. If you cannot name what it depicts, cut it.
- One graphic language: flat shapes, one stroke weight, one curve vocabulary, real palette colours.
- Three levels of detail: big shapes that read at a glance, middle shapes that describe it, small
  details that reward a second look. Light through flat tone steps. Simple drawings read as "basic".
- Draw large. Scattered small doodles read as filler.
- Never: glossy blobs, isometric clip art, generic line people, floating abstract shapes.

## Open collections

```bash
python scripts/find_images.py "azulejo tiles" --limit 12
python scripts/find_images.py "fig engraving" --source museums
python scripts/find_images.py --get commons:36649959 --out assets/
python scripts/find_images.py --credits assets/
```

Searches Wikimedia Commons, the Art Institute of Chicago and the Cleveland Museum of Art, plus Openverse
when it answers, keeping licences that allow commercial use. Search the inventory, not the category: "bakery" finds other people's bakeries.
Search for the street in old postcards, the neighbourhood's old map, the material up close, the trade
in engravings, a botanical plate, a star chart. Use the place's own words and add a medium or decade.

Good finds belong to this subject, read at the crop, are twice their display width, have no watermark
or scanner edge, and belong to one family with the others. Download rather than hotlink. CC BY and BY-SA
need a credit with title, creator, licence and source. Look at each file before using it: a title is
not a picture.

Use them as material: an archival photograph full-bleed, an engraving enlarged until its line becomes
texture, a map multiplied onto a colour field (`mix-blend-mode: multiply`).

Do not hotlink stock sites; Unsplash, Pexels and Pixabay terms restrict AI-driven selection.

## Prompts, when an image model is available

Write a photographer's brief, not adjectives. Words like "perfect", "hyper-detailed", "stunning" and
"8k" push toward the artificial look.

**Subject + surface + light + lens + finish.**

> A stoneware mug on raw oak, side light from a north window, soft shadow falling right, 50mm at f/2.8,
> shallow depth of field, slight glaze imperfections, muted natural colour, no text.

- Name the light source and where its shadow falls; impossible light is the commonest giveaway.
- Include imperfections: dust, wear, uneven glaze, a stray crumb.
- Avoid perfect symmetry. Keep backgrounds simple, because complex ones expose flaws.
- State the crop ratio and where the negative space goes, so copy has somewhere to sit.
- "No text" always. Compose type in HTML.
- Generate the hero first, then make the rest match its light. Use a reference image when consistency
  matters. A real phone photo as reference keeps a product's true shape and label.
- Check hands, labels, reflections and shadow direction before using anything.

## Placing pictures

Measured on 91 Awwwards sites, 2026. Scores cluster closely, so read these as leanings.

- **All or nothing.** 42% of screens hold no picture and 19% are 90% picture. A picture leads its
  screen at 60% or more, or stays under 10%. Avoid screen after screen at 30%.
- **About a third of the page,** with at least one screen in four carrying none.
- **Six to twelve pictures,** never fewer than four on a Persuade page. Three to five different
  placements, no two neighbours alike.
- **Square corners on 94%** in galleries. In glass apps album art keeps its radius.
- **Two ratios for three-quarters of the pictures.** 4:5 for portraits, 16:9 or 3:2 for landscapes.
- **Serve twice the CSS width,** capped around 2400.

Placements found on top pages and rarely on the lowest: split with the picture at 42 to 50% of the
width at full section height, touching the viewport edge; a picture held while text scrolls; an uneven
mosaic; an inset frame that grows; a cut-out on a flat field; pictures set with the type. Avoid 3D
galleries. Horizontal galleries lift nothing and suit only browsing.

One moving picture per screen: 5 to 15s clips, muted, looped, inline, with a poster, paused out of
view, under 10MB for a hero. In the study only 31% had a poster and the rest showed a grey box.

## Treatment and text

One treatment for the whole page: untouched (the default), greyscale for all, or multiply on a field.
Not treatments: colour washes, duotone by reflex, blur, vignettes, tilted polaroids.

Text on a picture: display text, one line and one action at most, on its calm part, measured at 4.5:1
(3:1 from 24px) at the text's position. If it fails, move it to a calmer part, use a solid card, or a
neutral scrim over the text area only. Body text goes beside or under pictures, never on them.

Crop with `object-fit: cover` and `object-position` chosen per picture. Let pictures touch edges; one
floating with equal margins on all sides reads as placed by default.

## Markup

Always `width` and `height`. Hero `fetchpriority="high"`, others `loading="lazy" decoding="async"`.
`alt` says what the picture shows. A ground-coloured background on the container while it loads, or a
base64 blur-up. Credits in the footer, one line, at a readable size.
