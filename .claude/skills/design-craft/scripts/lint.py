#!/usr/bin/env python3
"""Scan source for what reads as generated, and for floor failures. Stdlib only.

  lint.py <files or folders> [--allow rule,rule] [--quiet-warn]

A file can excuse itself with a comment anywhere: craft-allow: rule-id
Prints file:line for each hit. Exit code is 1 when any FAIL is found.
"""
import argparse
import pathlib
import re
import sys

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

WEB = {".html", ".htm", ".css", ".scss", ".js", ".jsx", ".mjs", ".ts", ".tsx", ".vue", ".svelte", ".astro"}
MARKUP = {".html", ".htm", ".jsx", ".tsx", ".vue", ".svelte", ".astro"}
STYLE = {".css", ".scss", ".html", ".htm", ".vue", ".svelte", ".astro"}
SKIP = re.compile(r"(node_modules|[\\/]dist[\\/]|[\\/]build[\\/]|[\\/]vendor[\\/]|\.min\.)")

COPY_WORDS = (r"unlock|supercharge|seamless(?:ly)?|elevate your|effortless(?:ly)?|cutting[- ]edge|all[- ]in[- ]one|"
              r"reimagine|game[- ]changer|revolutioni[sz]e|next[- ]generation|best[- ]in[- ]class|unleash|"
              r"take .{1,20} to the next level|say goodbye to|whether you're")

# rule id, severity, regex, message, file types
LINE_RULES = [
    ("transition-all", "FAIL", r"transition(?:-property)?\s*:\s*all\b|\btransition-all\b",
     "list exact properties; `all` animates things nobody meant to", WEB),
    ("scale-zero", "FAIL", r"scale\(\s*0\s*\)|\bscale:\s*0\s*[,}]",
     "nothing appears from nothing; start at .95 with opacity", WEB),
    ("gradient-text", "FAIL", r"background-clip\s*:\s*text|\bbg-clip-text\b",
     "gradient text; use solid ink", WEB),
    ("violet-gradient", "FAIL",
     r"gradient\([^;\n]*(?:#6366f1|#8b5cf6|#7c3aed|#a855f7|#4f46e5|indigo|violet|purple)|\bfrom-(?:indigo|violet|purple)-\d",
     "the indigo-violet gradient, the oldest tell there is", WEB),
    ("assistant-palette", "FAIL", r"#d97757|#f4f1ea", "the cream and terracotta assistant palette", WEB),
    ("lorem", "FAIL", r"lorem ipsum|dolor sit amet", "placeholder text", WEB),
    ("zoom-locked", "FAIL", r"user-scalable\s*=\s*no|maximum-scale\s*=\s*1\b", "never disable zoom", WEB),
    ("will-change-all", "FAIL", r"\*\s*\{[^}]*will-change|will-change\s*:\s*all",
     "will-change belongs on the one element that moves", WEB),
    ("cdn-latest", "FAIL", r"@latest/|@latest[\"']", "pin an exact version", WEB),
    ("img-alt", "FAIL", r"<img\b(?![^>]*\balt=)[^>]*>", "image without alt", MARKUP),
    ("div-button", "FAIL", r"<(?:div|span)\b[^>]*\bonClick=", "use a real button or link", MARKUP),
    ("eyebrow-tw", "WARN", r"\buppercase\b[^\"'\n]*\btracking-(?:wide|wider|widest)|\btracking-(?:wide|wider|widest)\b[^\"'\n]*\buppercase\b",
     "eyebrow label: tracked capitals", MARKUP),
    ("ease-in", "WARN", r"transition[^;\n]*\bease-in\b(?!-out)|animation[^;\n]*\bease-in\b(?!-out)",
     "ease-in feels sluggish; ease-out, unless it leaves for good and is short", WEB),
    ("bounce", "WARN", r"animate-bounce|easeOutBack|easeOutElastic|elastic\.out|back\.out|bounce\.out",
     "overshoot on interface motion; bounce must be earned by a gesture", WEB),
    ("loop-noise", "WARN", r"animate-(?:pulse|ping|spin-slow)\b", "a loop that means nothing?", WEB),
    ("stock-shadow", "WARN", r"box-shadow[^;\n]*rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0?\.1\s*\)|\bshadow-(?:lg|xl|2xl)\b[^\"'\n]*\brounded-(?:xl|2xl|3xl)\b|\brounded-(?:xl|2xl|3xl)\b[^\"'\n]*\bshadow-(?:lg|xl|2xl)\b",
     "the stock soft card; let elevation express hierarchy", WEB),
    ("border-stripe", "WARN", r"border-(?:left|top)\s*:\s*[2-9]px\s+solid|\bborder-l-[2-9]\b",
     "coloured stripe card", WEB),
    ("full-vw", "WARN", r"width\s*:\s*100vw", "100vw overflows when a scrollbar exists; use 100%", WEB),
    ("overflow-hidden-x", "WARN", r"overflow-x\s*:\s*hidden", "overflow-x: clip keeps sticky working", WEB),
    ("layout-transition", "WARN", r"transition[^;\n]*\b(?:width|height|top|left|margin|padding)\b",
     "animating layout; use transform", STYLE),
    ("traffic-lights", "WARN", r"#ff5f57|#febc2e|#28c840|#ff5f56|#ffbd2e|#27c93f", "fake window chrome", WEB),
    ("stock-font", "WARN", r"font-family[^;\n]*[\"'](?:Inter|Space Grotesk|Geist|Syne|Sora|Fraunces|Instrument Serif|DM Sans|Poppins|Outfit|Plus Jakarta Sans)[\"']|family=(?:Inter|Space\+Grotesk|Geist|Syne|Sora|Fraunces|Instrument\+Serif|DM\+Sans|Poppins|Outfit|Plus\+Jakarta\+Sans)\b",
     "a reflex font; deal one or justify it", WEB),
    ("pixel-ratio", "WARN", r"setPixelRatio\(\s*(?:window\.)?devicePixelRatio\s*\)", "cap pixel ratio at 2", WEB),
    ("generic-cta", "WARN", r">\s*(?:Get started|Learn more|Submit|Click here|Read more)\s*(?:→|&rarr;)?\s*<",
     "name what the button does", MARKUP),
    ("arrow-glued", "WARN", r"(?:→|↗|&rarr;)\s*</(?:a|button)>", "arrow glued to label", MARKUP),
    ("index-number", "WARN", r">\s*\(?0[1-9]\)?\s*<|>\s*0[1-9]\s*/\s*0?[1-9]\s*<", "01 / 02 markers; is it truly a sequence?", MARKUP),
    ("middle-dots", "WARN", r">[^<>]{1,40}\s·\s[^<>]{1,40}\s·\s[^<>]{1,40}<", "A · B · C meta string", MARKUP),
    ("stock-copy", "WARN", r">[^<>]*\b(?:" + COPY_WORDS + r")\b[^<>]*<", "genre word; say what it does", MARKUP),
    ("emoji-ui", "WARN", r"<(?:h[1-6]|button|a|li)\b[^>]*>\s*[\U0001F300-\U0001FAFF✨⚡]",
     "emoji as an icon", MARKUP),
    ("img-size", "WARN", r"<img\b(?![^>]*\bwidth=)[^>]*>", "image without width and height shifts layout", MARKUP),
    ("stat-strip", "WARN", r">\s*\d{1,3}(?:,\d{3})*\+\s*<|99\.9+%", "round-number proof; is it true?", MARKUP),
]

BLOCK = re.compile(r"([^{}]+)\{([^{}]*)\}")


def style_rules(path, text, report):
    """Rules that need a whole CSS block to judge."""
    for m in BLOCK.finditer(text):
        sel, body = m.group(1).strip(), m.group(2).lower()
        line = text.count("\n", 0, m.start(2)) + 1
        spacing = re.search(r"letter-spacing\s*:\s*(0?\.\d+|\d)(em|rem|px)", body)
        if "text-transform" in body and "uppercase" in body and spacing:
            value = float(spacing.group(1)) * (1 if spacing.group(2) != "px" else .08)
            if value >= .04:
                report("eyebrow", "WARN", path, line, f"tracked capitals on `{sel[-40:]}`, the eyebrow look")
        if "font-family" in body and "mono" in body and not re.search(r"\b(pre|code|kbd|samp|--)", sel + body.split("font-family")[0][-8:]):
            if not sel.startswith(":root"):
                report("mono-label", "WARN", path, line, f"monospace on `{sel[-40:]}`; keep mono for code")


def scan(paths, allow, quiet):
    files = []
    for p in map(pathlib.Path, paths):
        if p.is_dir():
            files += [f for f in p.rglob("*") if f.suffix.lower() in WEB and not SKIP.search(str(f))]
        elif p.exists():
            files.append(p)
        else:
            print(f"Not found: {p}")
    if not files:
        print("Nothing to scan.")
        return 0

    hits = []

    def report(rule, level, path, line, msg):
        hits.append((level, rule, path, line, msg))

    joined, hexes, moves, focus, interactive = "", 0, None, False, False
    for f in files:
        text = f.read_text("utf-8", "replace")
        local = set(re.findall(r"craft-allow:\s*([\w-]+)", text)) | allow
        suffix = f.suffix.lower()
        code = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group().count("\n"), text, flags=re.S)
        for rule, level, pattern, msg, types in LINE_RULES:
            if suffix not in types or rule in local:
                continue
            for m in re.finditer(pattern, code, re.I):
                report(rule, level, f, code.count("\n", 0, m.start()) + 1, msg)
        if suffix in STYLE:
            before = len(hits)
            style_rules(f, code, report)
            hits[before:] = [h for h in hits[before:] if h[1] not in local]
        if re.search(r"outline\s*:\s*(?:none|0)\b", code) and ":focus-visible" not in code and "outline" not in local:
            report("outline-none", "FAIL", f, 1, "focus outline removed with no :focus-visible replacement")
        joined += code
        outside = re.sub(r":root[^{]*\{[^}]*\}|\[data-theme[^{]*\{[^}]*\}|@media[^{]*\{\s*:root[^{]*\{[^}]*\}\s*\}", "", code)
        hexes += len(re.findall(r"#[0-9a-f]{6}\b", outside, re.I)) if suffix in STYLE else 0
        if re.search(r"@keyframes|animation\s*:|\.animate\(|gsap\.|transition\s*:", code):
            moves = f
        focus = focus or ":focus-visible" in code or "focus-visible:" in code
        interactive = interactive or bool(re.search(r"<(?:a|button|input)\b", code))

    if moves and "prefers-reduced-motion" not in joined and "useReducedMotion" not in joined and "reduced-motion" not in allow:
        report("reduced-motion", "FAIL", moves, 1, "things move but nothing handles prefers-reduced-motion")
    if interactive and not focus and "focus" not in allow:
        report("focus-visible", "WARN", files[0], 1, "no :focus-visible style anywhere")
    if hexes > 12:
        report("raw-colours", "WARN", files[0], 1, f"{hexes} raw hex colours outside tokens; a second palette is starting")

    order = {"FAIL": 0, "WARN": 1}
    hits = sorted(set(hits), key=lambda h: (order[h[0]], str(h[2]), h[3]))
    for level, rule, path, line, msg in hits:
        if quiet and level == "WARN":
            continue
        print(f"{level:4} {path.name}:{line}  [{rule}] {msg}")
    fails = sum(1 for h in hits if h[0] == "FAIL")
    warns = sum(1 for h in hits if h[0] == "WARN")
    print(f"\n{len(files)} files, {fails} FAIL, {warns} WARN." + (" Clean." if not hits else ""))
    print("A WARN you can defend in one sentence may stay: add `craft-allow: rule-id` in a comment.")
    return 1 if fails else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--allow", default="")
    ap.add_argument("--quiet-warn", action="store_true")
    a = ap.parse_args()
    sys.exit(scan(a.paths, {r for r in a.allow.split(",") if r}, a.quiet_warn))


main()
