#!/usr/bin/env python3
"""Deal an art direction so consecutive builds stop converging. Stdlib only.

  deal.py --mode persuade --brief "one line about the subject" [--options 3]
          [--tone quiet|bold|warm|technical|playful|luxury|editorial]
          [--hue 210] [--have photography,product-ui,video] [--pick <id>] [--seed N] [--no-log]
  deal.py --list

Prints three directions. Choose the one that can carry the idea, then run again with --pick <id>
to print its full sheet: composition, type, a contrast-checked OKLCH palette, motion and layouts.
Recent deals are remembered so the same fonts, hues and directions do not come back.
"""
import argparse
import json
import math
import pathlib
import random
import sys
import time

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
LOG = pathlib.Path(__file__).resolve().parent.parent / ".deal-log.json"
# An uploaded skill can sit in a read-only folder, so the log falls back to home.
LOG_FALLBACK = pathlib.Path.home() / ".design-craft-deal-log.json"
MEMORY = 14

# id, name, modes, tones, needs, what it is, how the hero works, signature move
D = [
    ("monument-name", "The name as architecture", "pe", "bold luxury", "",
     "The name is the headline, set so large it stops being text and becomes structure.",
     "Name at 16-24vw, cropped by an edge or wall-to-wall; one line and one action beneath.",
     "The name scales a few percent as the hero leaves."),
    ("poster-sentence", "One sentence is the layout", "pr", "bold editorial", "",
     "A short sentence at poster scale is the whole composition.",
     "Five to eight words filling the screen, broken by hand; supporting line small and close.",
     "Lines rise from behind their own baselines."),
    ("held-stage", "Something stays, everything else changes", "pe", "quiet editorial", "",
     "One title or object holds its place while the content changes around it.",
     "A held object or title with the first change already begun beside it.",
     "A sticky stage whose captions light up as they pass."),
    ("colour-chapters", "Colour chapters", "pr", "bold playful", "",
     "Each section is a chapter in one flat colour, floor to ceiling, like posters in a row.",
     "A full field of the strongest colour with the headline in its ink.",
     "Hard cuts between chapters; the header ink follows."),
    ("the-place", "The place carries it", "pe", "warm quiet", "photography",
     "For somewhere you could stand, the picture is the argument.",
     "A full-bleed picture of where you would be, text docked on its calm part.",
     "A slow drift on the picture, under 8%."),
    ("artefact", "The page is the object", "pre", "playful editorial", "",
     "Build the page as the printed thing of its world: ticket, label, timetable, receipt, manual.",
     "The artefact itself, at large scale, with real details from the inventory.",
     "The object unfolds or tears along a line."),
    ("one-motif", "One motif runs everything", "pe", "technical bold", "",
     "One shape taken from the subject sets the grid, the crops, the bullets and the footer.",
     "The motif enormous and cropped, type set against it.",
     "The motif scales from window to full screen on scroll."),
    ("product-working", "The product performs", "po", "technical quiet", "product-ui",
     "Small, true, working pieces of the product instead of descriptions of it.",
     "A real fragment at true size doing its job, one thing already happening.",
     "A real action plays out in the fragment, then hands to the visitor."),
    ("quiet-instrument", "The quiet instrument", "por", "quiet technical luxury", "",
     "Radical understatement. Where competitors shout, this almost whispers, and precision is the show.",
     "A headline barely above body size, immense calm, one exact detail.",
     "Almost none; a single value changing with perfect timing."),
    ("object-huge", "The object, large", "pe", "bold luxury", "",
     "Show the thing bigger than seems reasonable.",
     "One object fills the first screen, running off an edge, type behind or beside it.",
     "A picture shutter, or the object rotating with weight."),
    ("field-guide", "The field guide", "pr", "editorial playful", "",
     "Everything on offer presented like a naturalist's plates: alone, same scale, same angle.",
     "One specimen with its true data, and the next edge visible.",
     "An index where the picture follows the row."),
    ("borrowed-clothes", "Dressed as something else", "p", "bold playful", "",
     "Art-direct the subject as a different, more vivid category: a money app sold like a street drop.",
     "The borrowed category's strongest convention, played straight.",
     "Whatever that category does best."),
    ("contact-sheet", "The contact sheet", "pe", "editorial technical", "photography",
     "Show everything at once, small and in order, like a photographer's sheet.",
     "A dense grid of real work, one frame enlarged.",
     "A frame opens from its cell into the full page."),
    ("annual-report", "The printed annual", "pr", "editorial luxury", "",
     "Laid out like a superb printed report: a tight oversized title, columns where they earn it.",
     "A masthead picture with a strict title block.",
     "Figures that roll once to their value."),
    ("street-poster", "Loud and flat", "p", "bold playful", "",
     "The directness of a street poster: flat saturated colour, the heaviest type, blunt statements.",
     "One colour, one word-wall, one action.",
     "A hard wipe between fields."),
    ("split-stage", "The split stage", "pe", "quiet editorial", "photography",
     "Half the screen never moves. The other half scrolls past it.",
     "A held picture on one side touching the edge, text on the 50% line.",
     "The held picture swaps as each item crosses the middle."),
    ("tile-board", "The well-kept board", "po", "technical playful", "",
     "A board of tiles fitted edge to edge, each a filled piece of real content in strict sizes.",
     "Tiles whose sizes encode real importance, one doing something.",
     "One tile expands into the page."),
    ("gallery-wall", "Prints on a gallery wall", "pe", "quiet luxury", "photography",
     "Pictures at uneven sizes, offset like prints on a wall, with text set among them.",
     "One large print and one small, generous ground.",
     "Pictures settle from a slight scale."),
    ("dark-gallery", "The dark room", "pe", "luxury quiet", "",
     "One dark field top to bottom, with lit things appearing like exhibits.",
     "One object lit from the side on near black.",
     "Light moves across the object with the scroll."),
    ("type-only", "Type and nothing else", "pr", "editorial quiet", "",
     "The first screen is only words, colour and space, good enough that nobody misses a picture.",
     "A statement at 10-14vw with one exact fact.",
     "A statement that fills from part ink to full ink."),
    ("clear-glass", "Clear glass over something real", "poe", "quiet luxury technical", "",
     "A floating glass layer over a living backdrop: the user's home material, one layer, done properly.",
     "Something real moving behind one glass surface that carries the words or the control.",
     "The backdrop responds while the glass stays calm and adapts its text."),
    ("lit-object", "A real object in a studio", "pe", "luxury technical quiet", "",
     "A physically lit 3D object from the subject's world, with the interface receding around it.",
     "The object with bevels, a long lens and a key and rim light; HTML headline first.",
     "The visitor turns it, and it carries momentum."),
    ("living-diagram", "One big diagram", "pre", "technical playful", "",
     "A single large diagram organises the page: a route, a system, a floor plan, drawn from real data.",
     "The diagram at full width with the first path lit.",
     "A line draws itself along the real route."),
    ("letter", "A letter", "r", "quiet warm", "",
     "First person, written, intimate. It reads as a note from whoever made the thing.",
     "A greeting and the first paragraph, set beautifully, no hero at all.",
     "None. The typesetting is the signature."),
]

VOICES = {
    "quiet": ["Hanken Grotesk", "Schibsted Grotesk", "Albert Sans", "Instrument Sans", "Host Grotesk",
              "Funnel Display", "Rethink Sans", "Onest", "Gantari", "Reddit Sans", "Golos Text"],
    "characterful": ["Familjen Grotesk", "Wix Madefor Display", "Radio Canada Big", "Afacad", "Geologica",
                     "Red Hat Display", "Mona Sans", "Hubot Sans", "Darker Grotesque", "Bricolage Grotesque"],
    "condensed": ["Big Shoulders Display", "Sofia Sans Extra Condensed", "Antonio", "League Gothic", "Anton",
                  "Alumni Sans", "Barlow Condensed", "Saira Extra Condensed"],
    "wide": ["Unbounded", "Anybody", "Archivo", "Dela Gothic One", "Chivo"],
    "book-serif": ["Newsreader", "Literata", "Spectral", "Source Serif 4", "Petrona", "Piazzolla", "Besley",
                   "Brygada 1918", "Gelasio", "Crimson Pro", "EB Garamond"],
    "display-serif": ["Young Serif", "Gloock", "Bodoni Moda", "Libre Caslon Display", "Caprasimo", "Abril Fatface",
                      "Rozha One"],
    "slab": ["Zilla Slab", "Hepta Slab", "Aleo", "Rokkitt", "Bitter", "Alfa Slab One"],
}
BODY = ["quiet", "book-serif"]
SYSTEMS = [("quiet", None), ("quiet", "book-serif"), ("characterful", None), ("characterful", "book-serif"),
           ("condensed", "quiet"), ("condensed", "book-serif"), ("wide", "quiet"), ("book-serif", None),
           ("display-serif", "quiet"), ("display-serif", "book-serif"), ("slab", "quiet"), ("slab", None)]

LAYOUTS = ["split with the picture touching the edge", "held picture while text scrolls", "statement alone",
           "uneven mosaic", "full-bleed band", "index with preview", "long list set large", "cut-out on a flat field",
           "table as the spine", "inset frame that grows", "one diagram", "field of colour with one fact"]


def to_rgb(L, c, h):
    a, b = c * math.cos(math.radians(h)), c * math.sin(math.radians(h))
    l_, m_, s_ = L + .3963377774 * a + .2158037573 * b, L - .1055613458 * a - .0638541728 * b, L - .0894841775 * a - 1.2914855480 * b
    l3, m3, s3 = l_ ** 3, m_ ** 3, s_ ** 3
    lin = (4.0767416621 * l3 - 3.3077115913 * m3 + .2309699292 * s3,
           -1.2684380046 * l3 + 2.6097574011 * m3 - .3413193965 * s3,
           -.0041960863 * l3 - .7034186147 * m3 + 1.7076147010 * s3)
    return tuple(min(1, max(0, v)) for v in lin)


def lum(lin):
    return .2126 * lin[0] + .7152 * lin[1] + .0722 * lin[2]


def contrast(a, b):
    la, lb = lum(to_rgb(*a)), lum(to_rgb(*b))
    return (max(la, lb) + .05) / (min(la, lb) + .05)


def css(c):
    return f"oklch({c[0]:.3f} {c[1]:.3f} {c[2]:.0f})"


def palette(rng, hue, dark, posture):
    if hue is None:
        bands = [(0, 28), (62, 128), (150, 262), (322, 360)]   # skips clay orange and violet
        lo, hi = rng.choice(bands)
        hue = rng.uniform(lo, hi)
    second = (hue + rng.choice([-150, -110, 120, 165, 180])) % 360
    if 262 < second < 322:
        second = (second + 70) % 360
    if dark:
        bg, surface, ink = (.17, .012, hue), (.225, .014, hue), (.94, .012, hue)
        muted = (.74, .018, hue)
        accent = (.76, .15, second)
    else:
        bg, surface, ink = (.968, .008, hue), (.93, .012, hue), (.22, .022, hue)
        muted = (.47, .02, hue)
        accent = (.58, .17, second)
    if posture == "Committed":
        bg = (bg[0] - (.03 if not dark else -.03), .03, hue)
    if posture == "Drenched":
        bg = (.62 if not dark else .34, .13, hue)
        ink = (.16, .03, hue) if not dark else (.96, .02, hue)
        surface = (bg[0] + (.06 if not dark else .07), .11, hue)
        muted = (ink[0] + (.1 if not dark else -.12), .03, hue)
    step = .015 if lum(to_rgb(*bg)) > .18 else -.015
    while contrast(muted, bg) < 4.6 and 0 < muted[0] < 1:
        muted = (muted[0] - (step if not dark else -abs(step)), muted[1], muted[2])
    while contrast(accent, bg) < 3.2 and 0 < accent[0] < 1:
        accent = (accent[0] - (step if not dark else -abs(step)), accent[1], accent[2])
    white, black = (.99, .002, hue), (.14, .01, hue)
    accent_ink = white if contrast(white, accent) >= contrast(black, accent) else black
    return hue, {"bg": bg, "surface": surface, "ink": ink, "muted": muted, "accent": accent,
                 "accent-ink": accent_ink}


def load():
    for path in (LOG, LOG_FALLBACK):
        try:
            return json.loads(path.read_text("utf-8"))
        except Exception:
            pass
    return []


def pick_face(rng, group, used):
    pool = [f for f in VOICES[group] if f not in used] or VOICES[group]
    return rng.choice(pool)


def type_system(rng, tone, used):
    pool = SYSTEMS[:]
    if tone in ("quiet", "technical"):
        pool = [s for s in pool if s[0] in ("quiet", "characterful", "book-serif", "condensed")]
    if tone in ("bold", "playful"):
        pool = [s for s in pool if s[0] in ("condensed", "wide", "characterful", "display-serif", "slab")]
    if tone in ("luxury", "editorial"):
        pool = [s for s in pool if s[0] in ("book-serif", "display-serif", "quiet", "condensed")]
    first, second = rng.choice(pool or SYSTEMS)
    if tone in ("quiet", "luxury") and first == "condensed":
        first = "quiet"                      # poster faces shout, whatever their width
    display = pick_face(rng, first, used)
    body = pick_face(rng, second, used | {display}) if second else display
    return display, body


def fonts_link(display, body):
    names = [display] if display == body else [display, body]
    q = "&".join("family=" + n.replace(" ", "+") for n in names)
    return f"https://fonts.googleapis.com/css2?{q}&display=swap"


def eligible(args, recent):
    letter = args.mode[0]
    have = {h.strip() for h in args.have.split(",") if h.strip()}
    out = []
    for c in D:
        if letter not in c[2]:
            continue
        if c[4] and c[4] not in have:
            continue
        if args.tone and args.tone not in c[3]:
            continue
        out.append(c)
    fresh = [c for c in out if c[0] not in recent]
    return fresh if len(fresh) >= args.options else (out or [c for c in D if letter in c[2]])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--mode", default="persuade", choices=["persuade", "operate", "read", "experience"])
    ap.add_argument("--brief", default="")
    ap.add_argument("--tone", choices=["quiet", "bold", "warm", "technical", "playful", "luxury", "editorial"])
    ap.add_argument("--hue", type=float, help="the subject's own hue, 0-360")
    ap.add_argument("--have", default="", help="comma list: photography, product-ui, video")
    ap.add_argument("--options", type=int, default=3)
    ap.add_argument("--pick", help="direction id to print in full")
    ap.add_argument("--seed", type=int)
    ap.add_argument("--no-log", action="store_true")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()

    if a.list:
        for c in D:
            print(f"{c[0]:18} {c[1]}: {c[5]}")
        return
    log = load()[-MEMORY:]
    seed = a.seed if a.seed is not None else int(time.time() * 1000) % 1_000_000
    rng = random.Random(seed)

    if not a.pick:
        recent = {e.get("direction") for e in log}
        hand = rng.sample(eligible(a, recent), k=min(a.options, len(eligible(a, recent))))
        print(f"Dealt for: {a.brief or '(no brief)'}  [{a.mode}, seed {seed}]\n")
        for c in hand:
            print(f"  {c[0]}\n    {c[1]}. {c[5]}\n    Hero: {c[6]}\n")
        print("Hold each against your inventory: which can carry something only this client has?")
        print(f"Choose that one, then:  deal.py --mode {a.mode} --brief \"...\" --pick <id>")
        return

    card = next((c for c in D if c[0] == a.pick), None)
    if not card:
        sys.exit(f"Unknown direction {a.pick}. See --list.")
    used = {f for e in log for f in e.get("fonts", [])}
    display, body = type_system(rng, a.tone, used)
    recent_hues = [e.get("hue") for e in log[-5:] if e.get("hue") is not None]
    hue = a.hue
    dark = rng.random() < (.75 if card[0] in ("dark-gallery", "lit-object") else .3)
    postures = ["Restrained", "Restrained", "Committed", "Full palette", "Drenched"]
    if a.tone in ("quiet", "luxury", "technical"):
        postures = ["Restrained", "Restrained", "Committed"]
    posture = rng.choice(postures)
    for _ in range(30):
        h, roles = palette(rng, hue, dark, posture)
        if hue is not None or all(min(abs(h - r), 360 - abs(h - r)) > 32 for r in recent_hues):
            break
    layouts = rng.sample(LAYOUTS, 4)

    print(f"DIRECTION  {card[1]} ({card[0]})  seed {seed}")
    print(f"  {card[5]}\n  Hero: {card[6]}\n  Signature: {card[7]}\n")
    print(f"TYPE  display: {display}" + ("" if body == display else f"  /  text: {body}"))
    print(f"  {fonts_link(display, body)}")
    print("  Check it suits the subject; redeal if it fights it.\n")
    print(f"PALETTE  {posture}, {'dark' if dark else 'light'}, anchor hue {h:.0f}")
    print("  :root {")
    for k, v in roles.items():
        print(f"    --{k}: {css(v)};")
    print("  }")
    print(f"  ink on ground {contrast(roles['ink'], roles['bg']):.1f}:1, muted {contrast(roles['muted'], roles['bg']):.1f}:1, "
          f"accent {contrast(roles['accent'], roles['bg']):.1f}:1")
    print("  If the subject owns its colours, keep these proportions and use its hues (--hue).\n")
    print("LAYOUTS to reach for, none twice in a row:")
    for l in layouts:
        print(f"  - {l}")
    print("\nNow write the idea sentence and run the competitor test before building.")

    if not a.no_log:
        log.append({"direction": card[0], "fonts": [display, body], "hue": round(h), "brief": a.brief[:80]})
        data = json.dumps(log[-MEMORY:], indent=1)
        try:
            LOG.write_text(data, "utf-8")
        except OSError:
            LOG_FALLBACK.write_text(data, "utf-8")


main()
