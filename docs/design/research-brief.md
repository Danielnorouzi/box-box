# Box Box research brief

Running notes from design research. Each finding says where it came from; lines marked
**Decision** are our own calls, not sourced facts.

## Stylised racing-driver figures (December 2026)

Used for the rebuild of `src/three/DriverFigure.tsx` (driver select, profile, grid browser, podium,
pit stop).

### What we looked at

- **Marketplace driver models** (CGTrader, TurboSquid, Unity Asset Store). Game-ready racing drivers
  are sold low-poly and rigged for racing animation. A printable driver sculpt uses "an enlarged head
  for a caricatural effect", and a Polycount artist pushed a driver's proportions "a little to give him
  a bit more of a heroic form". The same two directions keep appearing: a bigger head for character,
  or broader shoulders for heroism.
  - https://www.cgtrader.com/3d-models/character/man/racing-driver-gameready
  - https://www.turbosquid.com/3d-models/generic-racing-driver-3d-model-1905423
  - https://polycount.com/discussion/comment/1759068
  - https://makerworld.com/en/models/2436456
- **Low-poly character craft.** A Game Developer article says that with low poly "it's most important
  to get the shapes and proportions of the characters correct". A style guide says stylised characters
  use "exaggerated proportions and silhouettes for readability". A pixel-art discussion notes that
  at small sizes cartoon proportions (bigger head and torso) read better than realistic ones.
  - https://www.gamedeveloper.com/design/low-poly-style-what-makes-game-characters-unique-
  - https://rocketbrush.com/blog/the-ultimate-character-art-style-guide-for-artists-and-developers
  - https://itch.io/post/620057
- **Real F1 racewear.** Alpinestars' race-day article and product pages: suits, gloves and boots are
  certified to FIA 8856-2018; glove palms are thin leather "for maximum steering feel" with silicone
  grip patterning where the hand meets the wheel; fingers are pre-curved with external seams; suits
  have silicone grip zones on the shoulders and lower back for the HANS device and seat.
  - https://gb.alpinestars.com/blogs/blog-post/behind-the-wheel-what-alpinestars-f1-drivers-wear-on-race-day
  - https://www.alpinestars.com/products/tech-1-zx-v4-gloves-blue-navy-white
  - https://www.ompracing.com/en_gb/race-kart-mechanic-wear/gloves/one-evo-x-gloves-my2024.html
  - https://competitionmotorsport.com/blog/post/fia-8856-2018-information/

### Limits

- The search found no published art breakdown of how F1 Manager, Motorsport Manager or similar games
  proportion their drivers, so no head-count figures from those games are claimed here.
- The full articles (80.lv, Game Developer, Alpinestars) could not be opened from the build
  environment; the quotes above are from search-result summaries. No sources confirmed boot sole
  thickness.

### What we take from it

1. **Silhouette first.** Our figure is seen at 200–400 px tall, often from three-quarter view. It
   has to read as "racing driver" in outline: helmet, HANS collar, shoulders, gloves, boots.
2. **Decision: about 5½ heads tall**, between realistic (~7.5) and toy. The helmet is the face of the
   character in a no-likeness design, so it gets a little extra size. Shoulders are broader than the
   hips; waist tapers; legs are about half the height.
3. **Gloves read as gloves, not balls:** a flared gauntlet cuff, a flat palm with a darker grip patch,
   pre-curved fingers as one block and a separate thumb.
4. **Boots read as racing boots, not trainers:** slim, low-profile, a thin dark sole, a tall ankle
   collar in the suit's second colour, rounded toe.
5. **Suit details that cost almost nothing:** a waist belt band, shoulder epaulettes (the real ones are
   rescue handles), a darker HANS collar.
6. **Phone tier:** same silhouette, fewer segments. Detail that only shows up close (finger split,
   grip patches, sole edge) uses flat shapes, not extra geometry.
