# Box Box UI research brief

Written with the `ui-research` skill. Add new sections here as screens get reworked.

## Context

- **Building:** a phone-first study timer where a study session is a Grand Prix.
- **Platform:** PWA, used mostly on a phone, also on desktop.
- **Feeling:** a real race weekend: tickets, paddock, timing screens. Calm while studying.
- **Constraints:** existing tokens in `src/styles/app.css`; procedural 3D; no official F1 marks.

## Real products looked at (Dec 2026)

### 1. FocusFlight and Fly Focus (focus timers built on a flight)
- https://apps.apple.com/us/app/focusflight-deepfocus-timer/id6648771147
- https://apps.apple.com/app/id6752654498
- **What works:** each session starts with a boarding-pass ritual and ends with a landing; you watch progress on a
  map during the session; every flight is saved to a log (cities visited, distance, total focus time).
- **Box Box already has:** the ticket ritual, the race map and the race log world map. This is the closest category.
- **Lesson:** this category is now crowded with near-identical flight apps. The race is what makes Box Box different,
  so lean on what only racing has: grid slots, pit stops as breaks, tyres, rivals, championship points.

### 2. Official F1 app, live timing
- https://www.autosport.com/f1/news/f1-to-make-improving-app-live-timing-a-priority-after-complaints-5288881/5288881/
- https://www.formula1.com/en/latest/article/you-speak-we-listen-the-latest-f1-live-timing-improvements.G9HzG04abEZ7wSosVjUfg
- **What happened:** a redesign that showed fewer drivers per screen drew a wave of complaints; F1 later removed an
  animation after users called it visual overload.
- **Lesson for the pit-wall drawer and timing tower:** keep them dense and still. Fans read timing at a glance;
  don't trade rows for decoration, and don't animate data that updates every second.

### 3. Box Box Club (F1 companion app)
- https://apps.apple.com/app/id1621241916
- **What works:** home-screen and lock-screen widgets, Live Activities for timing.
- **Heads-up:** this is an established F1 app with the same name. Fine for a personal app, but rename before
  publishing anything publicly.
- **Idea to borrow later:** a Live Activity-style countdown would suit the race screen if this ever becomes native.

## Patterns to keep

- One job per screen; the Garage has one main action (Get your ticket).
- Real objects drive the visuals: tickets with guilloche and perforation, track outlines from real circuit geometry,
  technical drawings for car parts.
- Dark, quiet surfaces so the 3D car and the track carry the colour.

## Audit of the current build (design-craft lint + look, phone and desktop)

Fixed in this round:
- Garage: the spinning car ran through the title text. The title now sits above the turntable.
- Garage: the hero line repeated hours and credits already shown in the header and stat strip. Now just number and name.
- Garage: a new player saw a grid of four zeros. The season strip now appears after the first race.
- Garage: race facts were one long `·`-joined string that wrapped with a stray dot. Now three short lines.
- Album: the "Ticket album" tab wrapped onto two lines. Renamed "Tickets".
- Helmet colour swatches were 34px touch targets. Now 44px.
- Switching screens kept the previous scroll position (the Garage opened scrolled halfway down). Screens now open at the top.

Still open (bigger jobs, best done one per session):
- **Driver figure** (`src/three/DriverFigure.tsx`): reworked Dec 2026, see "UI research: driver figure" below. A seated pose is still open.
- **Section eyebrows** like "AERODYNAMICS" on the Car screen: Daniel lists "a tiny label above every header" as a tell.
  Try a heading or a divider with the group's real drawing instead.
- **Raw colours:** lint counts about 100 hex values outside tokens. Move them into tokens in `app.css`.
- **Middle-dot meta lines** on Driver, Season, Race log and Ticket: same fix as the Garage.

## UI research: the car and its parts (Dec 2026)

### Context
The garage turntable, pit stop and Car R&D screen need a car that reads as a real 2026 Formula 1 car, with
generic invented liveries, and part pictures that look like real components and improve with each level.

### What the 2026 rules change (the shape to aim for)
- Smaller, more nimble cars: wheelbase down 200 mm to 3,400 mm, width down 100 mm to 1,900 mm, lighter
  ([formula1.com](https://www.formula1.com/en/latest/article/everything-you-need-to-know-about-the-new-f1-rules-for-2026.48bv0VTxhIlhrQXmxercXk),
  [FIA](https://api.fia.com/news/f1s-new-era-everything-you-need-know-about-how-fia-making-formula-1-more-competitive-more)).
- Active aero: both front and rear wings have moving flaps, a corner mode and a straight mode
  ([Red Bull guide](https://www.redbullracing.com/int-en/projects/bulls-guide-to-the-f1-2026-regulations/technical-regulations),
  [The Race](https://www.the-race.com/formula-1/f1-2026-new-car-rules-explained/)). So: a simpler front wing with two
  moving flaps, and a rear wing of main plane plus a big top flap.
- Narrower tyres on 18-inch wheels (unchanged rim size), so low-profile tyres with a big rim.
- From photos of the 2026 launch cars (no team's car is copied): a long narrow nose to a low front wing, high narrow
  sidepod inlets with a deep undercut, sidepods ramping down to the floor, tight coke-bottle rear, a small shark fin,
  halo with its fairing, mirrors on stalks, T-camera on the airbox, a rain light under the crash structure.

### Real-time 3D practice (marketplace models looked at)
Game-ready F1 models on CGTrader and TurboSquid
([low-poly F1](https://www.cgtrader.com/3d-models/car/racing-car/low-poly-f1-car),
[generic F1](https://www.cgtrader.com/3d-models/car/racing-car/formula-1-generic-racing-car)) sit between 5k and 30k faces.
What makes them read as real is not polygon count but: thin sharp wing elements, aerofoil-section suspension arms
(not round rods), a visible plank and floor edge, carbon weave on the unpainted parts, and paint with clearcoat.
Phones: merge static parts per material to keep draw calls low.

### Direction
- **Car:** procedural (lofted body, extruded aerofoils), built to the 2026 dimensions above; materials: clearcoat
  paint in team colours, carbon weave on floor, wings, halo fairing and suspension, matte rubber, metal on wheel nuts.
  Generic livery: team colour body, second colour on the nose tip, sidepod flash and wing flaps; number on the nose
  and engine cover. Phone tier: fewer segments, merged geometry.
- **Parts on Car R&D:** studio renders of each component made from the same geometry (rendered once to an image,
  so the list doesn't run nine WebGL canvases), with the part getting visibly more developed per level: more wing
  elements and slots, floor edge wings and fences, bigger brake discs with more cooling holes, and so on.

## UI research: driver figure (Dec 2026)

### Context

- **Building:** the stylised 3D racing driver in `src/three/DriverFigure.tsx`, seen on driver select, the grid
  browser, your profile, the podium and in the pit-stop scene.
- **Platform:** WebGL in the PWA, often 200–400 px tall on a phone; procedural geometry only, no downloaded models.
- **Constraints:** no faces or likenesses (helmet always on); same build for every driver, only colours and numbers
  change; the phone quality tier (`src/three/quality.ts`) must keep working.

### Inspiration

1. **New Star GP** (shipped, retro F1 racer with 45 distinct drivers).
   https://www.pocketgamer.com/new-star-gp-mobile/out-now
   - **Adopt:** drivers told apart by colour and number, not by detail. That's our model too.
2. **Disney Speedstorm** (shipped, hero-based racer).
   https://apps.apple.com/bs/app/id6449708682?l=en-gb
   - **Adopt:** the racing suit is the customisable part of a driver. Suit trim (cuffs, collar, epaulettes) is where
     the second team colour goes.
3. **KartRider Rush+ and Blocky Racer** (shipped, chibi or blocky drivers).
   https://www.nme.com/reviews/kartrider-rush-review-incredibly-good-fun-thats-bang-for-your-buck-2680797 ·
   https://apps.apple.com/bf/app/id1120695201
   - **Avoid:** chibi (2–4 heads). It reads as a kart toy, not an F1 driver, and fights our quiet pit-wall tone.
4. **Game-ready driver models** on CGTrader, TurboSquid and Polycount.
   https://www.cgtrader.com/3d-models/character/man/racing-driver-gameready ·
   https://www.turbosquid.com/3d-models/generic-racing-driver-3d-model-1905423 ·
   https://polycount.com/discussion/comment/1759068
   - **Pattern:** two directions keep appearing: a slightly enlarged head for character, or broader shoulders for a
     "heroic form". We take a little of both.
5. **Low-poly character craft.** https://www.gamedeveloper.com/design/low-poly-style-what-makes-game-characters-unique- ·
   https://rocketbrush.com/blog/the-ultimate-character-art-style-guide-for-artists-and-developers ·
   https://itch.io/post/620057
   - **Pattern:** with low poly, shape and proportion carry the character; at small sizes, slightly bigger heads and
     torsos read better than realistic proportions; exaggerated silhouettes make characters readable.
6. **Real racewear** (Alpinestars, OMP, FIA 8856-2018).
   https://gb.alpinestars.com/blogs/blog-post/behind-the-wheel-what-alpinestars-f1-drivers-wear-on-race-day ·
   https://www.alpinestars.com/products/tech-1-zx-v4-gloves-blue-navy-white ·
   https://www.ompracing.com/en_gb/race-kart-mechanic-wear/gloves/one-evo-x-gloves-my2024.html ·
   https://competitionmotorsport.com/blog/post/fia-8856-2018-information/
   - **Details to model:** gloves with thin leather palms, silicone grip patches where the hand meets the wheel,
     pre-curved fingers and a gauntlet cuff; suit grip zones on shoulders for the HANS; boots certified to the same
     standard (no source found for sole thickness; slim low-profile boots are our call).

Limits: no published art breakdown was found for F1 Manager, F1 Clash or Motorsport Manager drivers, so no head
counts are claimed from them. The Alpinestars, 80.lv and Game Developer articles couldn't be opened from the build
environment; their points above come from search summaries.

### Update after the new rule (PR #2)

`CLAUDE.md` now asks for drivers that look like real human beings, not stick or capsule figures. The capsule
rebuild below doesn't reach that bar, so the figure moves to a real human body:

- **Source:** MakeHuman's base mesh and shape targets through the MPFB2 Blender add-on (assets CC0,
  https://github.com/makehumancommunity/mpfb2). Only the macro sliders are used (an average athletic adult, mixed
  ethnicity), so the body is nobody in particular, and the helmet always covers the head.
- **Rig:** MPFB2's game-engine skeleton (53 bones, including fingers), so poses (standing, arms up, spraying) and a
  real glove grip are bone rotations in the app.
- **Materials:** split by bone weights into suit, gloves, boots and balaclava; the app tints them from the
  driver's colours, so customisation keeps working.
- **Phone tier:** a simplified copy of the same mesh, compressed with meshopt, loaded lazily.

The direction notes below still hold for kit details (glove cuff, boot collar, grip patches).

### Second pass after Daniel's critique ("mannequins in painted bodysuits")

What made the first MakeHuman pass read as a mannequin, and what changed:

- **Skin-tight suit.** Real race suits are loose Nomex and hang straight from the chest. The build now smooths the
  chest and groin hard, fills the waist in to a straight line between chest and hip width, and inflates the suit
  1.3 cm. A bump map adds folds at the elbows, knees, waist and hip crease.
- **No kit details.** Added a high collar with a HANS yoke, a front zip with pull tab, a belt line, shoulder straps
  (the epaulettes used to pull a driver out of a car) and glove gauntlets with a wrist strap over the sleeve.
- **Flat visor.** Now a curved, glossy shell with clearcoat, a strong environment reflection and a thin iridescent
  sheen, like a tinted visor.
- **One pose for everyone.** P1 raises both fists (bottle in the right), P2 claps, P3 waves one hand. Fingers are
  closed up from MakeHuman's splayed rest pose and only lightly curled, so hands read relaxed, not as claws.
- **Long, thin arms.** Shorter forearms and upper arms, thicker neck and wider shoulders through MakeHuman targets.
- **Floating figures.** A soft contact shadow under each driver's feet.
- **Champagne.** Small translucent droplets stretched along their speed plus a short-lived foam puff at the
  bottle, instead of a solid stream.

Third pass: one body for all three podium drivers (poses are now aimed in each figure's own frame, so the
figures turned toward the camera no longer get distorted arms); a relaxed contrapposto stance (weight on one leg,
soft knees, feet wider, hips and shoulders turned against each other); P2 claps with palms facing and apart;
helmets 10% smaller with a bright slanted reflection streak on the visor; a fine twill bump on the suit fabric;
a steep rim light from behind; contact shadows on by default, one under each boot, kept on the floor after posing.

Fourth pass ("they look fat"): the body was being inflated to fake a loose suit. Now the body is slim and
athletic (MakeHuman weight 0.32: drivers are light), with real proportions: crotch at about half height, shoulders
clearly wider than hips, no bottom or crotch shape, nipples flattened. The suit is its own mesh layered over it,
cut as a garment: sleeves and trouser legs are straight tubes pushed out from the limbs (never pulled in), the
torso is a box from chest to hip, and the trouser hems sit over the boot tops with a little bunching. Boots are
made from the bare leg so the hem covers them. Helmets are slightly taller than wide and sit lower over the chin.
I couldn't download a real podium photo to overlay (image hosts are blocked in this sandbox), so the proportions
were checked against standard figure-drawing measurements instead.

Still weak: faces are always hidden (fine for racers), the build is still an athletic mannequin underneath, and the
champagne spray is hard to judge in a headless browser running at a few frames a second.

### Design direction (capsule version, superseded)

- **Must have:** about 5½ helmets tall (between chibi and realistic ~7.5); shoulders clearly wider than hips; a
  readable silhouette at 200 px: helmet, HANS collar, shoulders, gloves, boots.
- **Gloves:** one dark mitten (back of hand + curled fingers overlapping), thumb along the front, darker grip patch
  on the palm, flared cuff in the trim colour.
- **Boots:** slim and low, thin dark sole the same footprint as the upper (not a plate under it), tall ankle collar
  in the trim colour.
- **Avoid:** visible joint balls at knees (reads as a robot or mannequin), a chin piece under the helmet (reads as
  a second head), gaps between limb segments.
- **Phone tier:** identical silhouette; only segment counts and rounded-box smoothness drop. Small details (grip
  patch, sole) are flat shapes, not extra geometry.

## UI research: whole-app pass and engineer suggestions (Dec 2026)

### What was looked at
- **Focus-timer apps in 2026** (App Store listings of Focus Rewards, FocusQuest, Tomodo, Focus Timer - Construct, Focus Hero):
  - https://apps.apple.com/pl/app/focus-rewards-study-timer/id6755358108
  - https://apps.apple.com/ph/app/focusquest-timer/id6754793578
  - https://apps.apple.com/us/app/-/id6756241443
  - https://apps.apple.com/app/6760352271
  - https://apps.apple.com/app/id6465700009
  - **Pattern:** XP, streaks and a growing collection, with Live Activities for the running session.
  - **Lesson:** a reward only lands when it stands for real work ("every achievement represents genuine productivity"),
    so show a number once it means something rather than a grid of zeros.
- **Race strategy as engineers call it** (undercut, overcut, pit window):
  - https://www.gpfans.com/us/f1-news/1016513/f1-undercut-overcut-explained/
  - https://www.formula1.com/en/latest/article/undercut-vs-overcut-why-tyre-strategy-was-so-finely-poised-in-monaco-and-why.1YYMDkEBnFols8bDWtSXiz
  - **Undercut:** pit before the car ahead and use fresh tyres to come out in front.
  - **Overcut:** stay out in clean air while they stop.
  - **Pit window:** the lap range a stop works in, estimated from tyre life.
- **F1 game career modes** (F1 24 and F1 25 career and My Team):
  - https://www.ea.com/news/f124-career-mode-deep-dive
  - https://www.techradar.com/gaming/f1-25-my-team-hands-on-preview
  - **Pattern:** R&D is grouped into Aero, Chassis, Powertrain and Durability.
  - **Fan complaint:** a tree that just "spits out stats". Box Box already groups parts the same way and shows each part's real effect.

### Audit (screenshots of every screen at 390 px and 1280 px, with a played-in save)
- **Garage:** the season strip showed "0 wins / 0 points" for a new player, and the hero car was clipped at some spin angles.
- **Ticket:** the wallet seal was a glossy purple orb, because Miami's printing ink was purple. That reads as the purple gradient look.
- **Car R&D:** small tracked-capital labels ("AERODYNAMICS") above each section.
- **Settings:** developer instructions in the sync copy, and a cramped quality picker ("Battery saver" wrapping).
- **Driver and Weekend:** long middle-dot meta lines.
- **Race engine:** the engineer only called the stop once the tyres were gone. Nothing told a new player why they started last
  or what to do next.

### Changes
- **Garage strip:** wins and points appear once there are some. Until then it shows best finish and races run.
- **Garage car:** the camera fits the spinning car to the canvas's real aspect ratio.
- **Ticket inks:** purple and pink are out of the palette. The seal is a flat printed sticker on a plain envelope.
- **Car section titles:** real headings with a hairline rule.
- **Settings:** plain-language sync copy. The quality picker reads Auto / High / Light.
- **Meta lines:** short sentences instead of dot chains (the printed ticket keeps its dots).
- **Engineer:**
  - a pit-window warning two laps before the tyres go
  - an undercut call when the car ahead is about to stop
  - an overcut call when it has just stopped
  - a defend call when someone is under a second behind
- **Race card:** an "Engineer's pick" starting tyre with the reason.
- **Result screen:** a debrief with up to three concrete next steps, each with a button to the screen that does it:
  - qualify
  - fewer strikes
  - the best-value part for the next circuit
  - the weakest skill and the training that builds it
- **Training:** Run replaces Swim (same slot: Wet weather). Old saves and synced entries convert automatically.

## Race day events and material pass (Dec 2026)

### Race engine
- **Safety car:** 25% of races, set from the race seed. The field bunches up and a stop under it costs half.
- **Showers:** in dry races at circuits that see rain. Slicks lose grip; intermediates are offered in the pit.
- **Cold tyres:** the first lap after a stop is slower.
- **Rookie help:** a new player's team pace gap starts at 55% and grows to its full size over eight races.
  A first race with qualifying now averages P16, where before it was always P21–P23.
- **Car setup:** chosen in practice. Running practice tells you what the circuit rewards.
- **Checks:** `npm run events:check` verifies each effect. `balance:check` now follows the engineer's calls.
  - A safety car in 35% of races with 30% of gaps kept slowed the title race by about 25%.
  - 25% of races with half of each gap kept keeps podium and win timings within about 2 h of before.

### Material pass (design-craft, Operate mode, existing system)
- **Glass:** only on layers with something moving behind them: the tab bar, race HUD telemetry, radio and switches.
  It uses the measured recipe (blur 20, saturation 1.35, top sheen, edge at 20%, soft shadow), with fallbacks for no
  backdrop-filter and for reduced transparency.
- **Hierarchy:** the card holding a screen's main action (Grand Prix card, race setup, debrief) sits one step above
  the rest.
- **Garage hero:** a garage bay (back wall, overhead strip light, epoxy floor lit in team colour) instead of an
  empty dark box.
- **Overtake button:** energy blue instead of lilac. Purple stays for fastest sectors, its meaning in F1.
- **Race dock on phones:** a grid, so "Box, box" never wraps.

### Race day arrival (RaceIntro)
- **When it plays:** between "Go to the grid" and the start lights, once per race. Reloading on the grid doesn't replay it. Skip with the button, Escape or Enter.
- **Scenes** (about ten seconds in all):
  1. The turnstile scans your stub, with a beep and "Admitted, gate and grandstand".
  2. The circuit outline draws itself under the Grand Prix name, with the day's conditions.
  3. The grid fills from pole to your slot, and the engineer does a radio check.
- **Sound:** a synthesised crowd murmur builds through the intro, stays under the grid, roars at lights out, then fades. All Web Audio, no files.
- **Conditions:** air temperature, track temperature and wind come from the race seed, within the weather the race already has.
- **Reduced motion:** a single still card (grid, conditions) with a "To the grid" button.
