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
- **Driver figure** (`src/three/DriverFigure.tsx`): reads as blocky capsules. Research stylised low-poly racing figures
  and give it proportion, gloves, boots and a seated pose option.
- **Section eyebrows** like "AERODYNAMICS" on the Car screen: Daniel lists "a tiny label above every header" as a tell.
  Try a heading or a divider with the group's real drawing instead.
- **Raw colours:** lint counts about 100 hex values outside tokens. Move them into tokens in `app.css`.
- **Middle-dot meta lines** on Driver, Season, Race log and Ticket: same fix as the Garage.
