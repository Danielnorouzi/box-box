#!/usr/bin/env python3
"""See a page the way a visitor does, in real headless Edge or Chrome. Stdlib plus Pillow only.

  look.py check <file-or-url> [--out DIR] [--widths 1440,768,390] [--app]
      Opens the page at each width, scrolls it, measures it, then repeats with reduced motion.
      Prints FAIL and WARN lines and writes screenshots and contact sheets to DIR.

  look.py render <file-or-url> --out hero.png [--size 2400x1500] [--scale 1] [--selector CSS]
                 [--transparent] [--wait 2] [--at 0.5] [--eval JS]
      Renders a page or one element to a PNG. This is how images get made from HTML, SVG and WebGL.

Exit code is 1 when any FAIL is reported.
"""
import argparse
import base64
import functools
import http.server
import json
import os
import pathlib
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request

try:
    from PIL import Image, ImageStat
except ImportError:
    Image = None

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BROWSERS = [
    os.environ.get("CRAFT_BROWSER", ""),
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
]
# Linux browsers live on PATH, or in Playwright's cache in sandboxes that have it.
ON_PATH = ["msedge", "microsoft-edge", "google-chrome", "google-chrome-stable", "chromium",
           "chromium-browser", "chrome"]


def find_browser():
    for path in BROWSERS:
        if path and os.path.exists(path):
            return path
    for name in ON_PATH:
        if shutil.which(name):
            return shutil.which(name)
    cache = pathlib.Path(os.environ.get("PLAYWRIGHT_BROWSERS_PATH") or pathlib.Path.home() / ".cache/ms-playwright")
    found = sorted(cache.glob("chromium-*/chrome-linux*/chrome"), reverse=True)
    return str(found[0]) if found else None


class WebSocket:
    """Just enough of RFC 6455 to talk to the DevTools endpoint."""

    def __init__(self, url):
        parts = urllib.parse.urlparse(url)
        self.sock = socket.create_connection((parts.hostname, parts.port), timeout=120)
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall((
            f"GET {parts.path} HTTP/1.1\r\nHost: {parts.hostname}:{parts.port}\r\n"
            f"Upgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n\r\n").encode())
        head = b""
        while b"\r\n\r\n" not in head:
            head += self.sock.recv(1)
        if b" 101 " not in head.split(b"\r\n")[0]:
            raise RuntimeError(f"websocket handshake failed: {head[:80]!r}")

    def send(self, text):
        data, mask = text.encode(), os.urandom(4)
        n = len(data)
        if n < 126:
            head = bytes([0x81, 0x80 | n])
        elif n < 65536:
            head = bytes([0x81, 0x80 | 126]) + struct.pack(">H", n)
        else:
            head = bytes([0x81, 0x80 | 127]) + struct.pack(">Q", n)
        self.sock.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def _read(self, n):
        out = bytearray()
        while len(out) < n:
            chunk = self.sock.recv(min(1 << 20, n - len(out)))
            if not chunk:
                raise ConnectionError("browser closed the connection")
            out += chunk
        return bytes(out)

    def recv(self):
        message = bytearray()
        while True:
            a, b = self._read(2)
            fin, opcode, length = a & 0x80, a & 0x0F, b & 0x7F
            if length == 126:
                length = struct.unpack(">H", self._read(2))[0]
            elif length == 127:
                length = struct.unpack(">Q", self._read(8))[0]
            payload = self._read(length)
            if opcode == 8:
                raise ConnectionError("browser closed the connection")
            if opcode == 9:
                continue
            message += payload
            if fin:
                return message.decode("utf-8", "replace")


class Browser:
    def __init__(self):
        exe = find_browser()
        if not exe:
            sys.exit("No Edge, Chrome or Chromium found. Set CRAFT_BROWSER to the executable.")
        self.profile = tempfile.mkdtemp(prefix="craft-look-")
        flags = [
            "--headless=new", "--remote-debugging-port=0", f"--user-data-dir={self.profile}",
            "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--mute-audio",
            "--hide-scrollbars", "--disable-background-timer-throttling",
            "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
            "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"]
        if sys.platform.startswith("linux"):
            # Containers have a tiny /dev/shm, and Chrome refuses its sandbox when run as root.
            flags.append("--disable-dev-shm-usage")
            if os.geteuid() == 0:
                flags.append("--no-sandbox")
        self.proc = subprocess.Popen([exe, *flags, "about:blank"],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        port_file = pathlib.Path(self.profile) / "DevToolsActivePort"
        for _ in range(300):
            if port_file.exists() and port_file.read_text().strip():
                break
            time.sleep(.1)
        else:
            self.close()
            sys.exit("The browser did not open a debugging port.")
        port = port_file.read_text().split()[0]
        targets = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=20))
        page = next(t for t in targets if t["type"] == "page")
        self.ws = WebSocket(page["webSocketDebuggerUrl"])
        self.seq, self.events = 0, []
        for domain in ("Page", "Runtime", "Network", "Log"):
            self.call(f"{domain}.enable")

    def call(self, method, **params):
        self.seq += 1
        me = self.seq
        self.ws.send(json.dumps({"id": me, "method": method, "params": params}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get("id") == me:
                if "error" in msg:
                    raise RuntimeError(f"{method}: {msg['error'].get('message')}")
                return msg.get("result", {})
            if "method" in msg:
                self.events.append(msg)

    def js(self, code, wait=True):
        res = self.call("Runtime.evaluate", expression=code, awaitPromise=wait, returnByValue=True)
        if "exceptionDetails" in res:
            raise RuntimeError(res["exceptionDetails"].get("exception", {}).get("description", "script failed"))
        return res.get("result", {}).get("value")

    def open(self, url, settle=1.6):
        self.events.clear()
        self.call("Page.navigate", url=url)
        deadline = time.time() + 45
        self.ws.sock.settimeout(45)
        while time.time() < deadline:
            msg = json.loads(self.ws.recv())
            if msg.get("method") == "Page.loadEventFired":
                break
            if "method" in msg:
                self.events.append(msg)
        try:
            self.js("Promise.race([document.fonts.ready.then(()=>1), new Promise(r=>setTimeout(r,4000))])")
        except RuntimeError:
            pass
        time.sleep(settle)

    def shot(self, path, fmt="png", clip=None, quality=None):
        params = {"format": fmt, "fromSurface": True}
        if clip:
            params["clip"] = clip
        if quality:
            params["quality"] = quality
        data = self.call("Page.captureScreenshot", **params)["data"]
        pathlib.Path(path).write_bytes(base64.b64decode(data))

    def size(self, width, height, scale=1, mobile=False):
        self.call("Emulation.setDeviceMetricsOverride", width=width, height=height,
                  deviceScaleFactor=scale, mobile=mobile)
        self.call("Emulation.setTouchEmulationEnabled", enabled=mobile)

    def media(self, reduced):
        self.call("Emulation.setEmulatedMedia", features=[
            {"name": "prefers-reduced-motion", "value": "reduce" if reduced else "no-preference"}])

    def close(self):
        try:
            self.proc.terminate()
            self.proc.wait(timeout=5)
        except Exception:
            pass
        shutil.rmtree(self.profile, ignore_errors=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def serve(target):
    """Files go through a local server so modules, fonts and import maps behave as on the web."""
    if target.startswith(("http://", "https://")):
        return target, None
    target, _, query = target.partition("?")
    path = pathlib.Path(target).resolve()
    if path.is_dir():
        path = path / "index.html"
    if not path.exists():
        sys.exit(f"Not found: {path}")
    handler = functools.partial(Quiet, directory=str(path.parent))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    tail = f"?{query}" if query else ""
    return f"http://127.0.0.1:{server.server_port}/{urllib.parse.quote(path.name)}{tail}", server


PROBE = r"""
(() => {
  const out = {vw: innerWidth, vh: innerHeight};
  const de = document.documentElement;
  out.overflowX = Math.max(de.scrollWidth, document.body.scrollWidth) - innerWidth;
  out.height = de.scrollHeight;
  const visible = el => { const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== 'none' && r.width > 0 && r.height > 0; };
  const opacityOf = el => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    const s = getComputedStyle(n); o *= parseFloat(s.opacity); if (s.visibility === 'hidden') return 0; } return o; };
  // any CSS colour, oklch and color-mix included, resolved to sRGB by the browser itself
  const ink = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
  const cache = {};
  const parse = c => { if (c in cache) return cache[c];
    ink.clearRect(0, 0, 1, 1); ink.fillStyle = '#000'; ink.fillStyle = c; ink.fillRect(0, 0, 1, 1);
    const d = ink.getImageData(0, 0, 1, 1).data;
    return cache[c] = {r: d[0], g: d[1], b: d[2], a: d[3] / 255}; };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
    return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const ground = el => { for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n);
      if (s.backgroundImage !== 'none' || (s.backdropFilter && s.backdropFilter !== 'none')) return null;
      const c = parse(s.backgroundColor); if (c && c.a >= .98) return c; if (c && c.a > .02) return null; }
    return document.querySelector('canvas,video') ? null : {r: 255, g: 255, b: 255, a: 1}; };

  const texts = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const t = walk.currentNode, p = t.parentElement;
    if (!t.textContent.trim() || !p || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(p.tagName)) continue;
    if (visible(p)) texts.push(p); }
  const seen = new Set(), uniq = texts.filter(p => seen.has(p) ? false : seen.add(p));

  const label = el => (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 48);
  out.headings = [...document.querySelectorAll('h1,h2,h3')].filter(visible).map(h => {
    const s = getComputedStyle(h), fs = parseFloat(s.fontSize), lh = parseFloat(s.lineHeight) || fs * 1.2;
    return {tag: h.tagName, size: fs, lines: Math.round(h.getBoundingClientRect().height / lh), text: label(h)}; });

  const sizes = {};
  out.tiny = []; out.contrast = []; out.hidden = [];
  uniq.forEach(p => { const s = getComputedStyle(p), fs = parseFloat(s.fontSize), n = p.textContent.trim().length;
    const key = Math.round(fs); if (!p.closest('[data-ui]')) sizes[key] = (sizes[key] || 0) + n;  // real UI fragments keep their own sizes
    if (opacityOf(p) < .05) { if (out.hidden.length < 12) out.hidden.push(label(p)); return; }
    if (fs < 12.5 && out.tiny.length < 8) out.tiny.push(`${fs}px: ${label(p)}`);
    const bg = ground(p), fg = parse(s.color);
    if (bg && fg && fg.a > .4) { const a = lum(fg), b = lum(bg), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      const large = fs >= 24 || (fs >= 18.6 && +s.fontWeight >= 700);
      if (r < (large ? 3 : 4.5) && out.contrast.length < 10) out.contrast.push(`${r.toFixed(2)}:1 ${label(p)}`); } });
  out.sizes = sizes;
  out.distinctSizes = Object.keys(sizes).length;

  out.families = [...new Set(uniq.map(p => getComputedStyle(p).fontFamily.split(',')[0].replace(/["']/g, '').trim()))].slice(0, 8);
  const generic = /^(serif|sans-serif|monospace|system-ui|-apple-system|inherit)$/i;
  out.missingFonts = out.families.filter(f => !generic.test(f) && !document.fonts.check(`16px "${f}"`));

  out.targets = [...document.querySelectorAll('a[href],button,input,select,textarea,[role=button]')]
    .filter(visible).filter(el => { const r = el.getBoundingClientRect(); return r.height < 40 || r.width < 40; })
    .slice(0, 10).map(el => { const r = el.getBoundingClientRect();
      return `${Math.round(r.width)}x${Math.round(r.height)} ${label(el) || el.getAttribute('aria-label') || el.tagName}`; });
  out.unnamed = [...document.querySelectorAll('a,button')].filter(visible)
    .filter(el => !label(el) && !el.getAttribute('aria-label') && !el.querySelector('img[alt]:not([alt=""])')).length;

  out.images = [...document.images].map(i => ({src: (i.currentSrc || i.src).slice(-60), alt: i.getAttribute('alt'),
    broken: i.complete && !i.naturalWidth, w: i.getAttribute('width')}));
  out.canvases = [...document.querySelectorAll('canvas')].filter(visible).map(c => {
    const r = c.getBoundingClientRect(); return {x: r.x, y: r.y + scrollY, w: r.width, h: r.height}; });
  out.h1 = document.querySelectorAll('h1').length;
  out.title = document.title;
  out.lang = de.getAttribute('lang');
  out.charset = document.characterSet;
  out.animations = document.getAnimations ? document.getAnimations().length : 0;

  const lefts = {}, blocks = [...document.querySelectorAll('h1,h2,h3,p,li')].filter(visible);
  let minL = 1e9, minR = 1e9;
  blocks.forEach(b => { const r = b.getBoundingClientRect(); if (r.width < 40) return;
    const k = Math.round(r.left / 4) * 4; lefts[k] = (lefts[k] || 0) + 1;
    minL = Math.min(minL, r.left); minR = Math.min(minR, innerWidth - r.right); });
  out.leftEdges = Object.values(lefts).filter(n => n > 1).length;
  out.margins = [Math.round(minL), Math.round(minR)];
  return out;
})()
"""


def steps(height, vh):
    last = max(0, height - vh)
    points, y = [], 0
    while y < last:
        points.append(y)
        y += int(vh * .8)
    return points + [last]


def sheet(frames, path, across=5, thumb=360):
    if Image is None or not frames:
        return
    ims = [Image.open(f).convert("RGB") for f in frames]
    w = thumb
    h = round(ims[0].height * w / ims[0].width)
    rows = (len(ims) + across - 1) // across
    canvas = Image.new("RGB", (across * (w + 8) + 8, rows * (h + 8) + 8), (44, 44, 48))
    for i, im in enumerate(ims):
        canvas.paste(im.resize((w, h), Image.LANCZOS), (8 + (i % across) * (w + 8), 8 + (i // across) * (h + 8)))
    canvas.save(path, quality=86)


def blank(path, box=None):
    im = Image.open(path).convert("L")
    if box:
        im = im.crop(box)
    return ImageStat.Stat(im).stddev[0]


def walk_page(b, name, out, vh):
    b.shot(out / f"{name}-fold.png")
    height = b.js("document.documentElement.scrollHeight")
    frames, quiet = [], []
    for i, y in enumerate(steps(height, vh)[:40]):
        b.js(f"window.scrollTo({{top:{y},behavior:'instant'}})")
        time.sleep(.45)
        frame = out / f"_{name}-{i:02d}.jpg"
        b.shot(frame, fmt="jpeg", quality=74)
        frames.append(frame)
        if Image and blank(frame) < 3:
            quiet.append(i)
    time.sleep(.5)
    sheet(frames, out / f"{name}-scroll.jpg")
    probe = b.js(PROBE)
    b.js("window.scrollTo({top:0,behavior:'instant'})")
    for f in frames:
        f.unlink(missing_ok=True)
    return probe, quiet


def judge(name, p, quiet, is_app, say):
    if p["overflowX"] > 1:
        say("FAIL", name, f"sideways scroll, {p['overflowX']}px past the screen")
    if p["h1"] != 1:
        say("WARN", name, f"{p['h1']} h1 elements; a page wants exactly one")
    for h in p["headings"]:
        if h["size"] >= 28 and h["lines"] > 2 and not is_app:
            say("WARN", name, f"headline runs {h['lines']} lines at {h['size']:.0f}px: {h['text']}")
    if p["hidden"]:
        say("FAIL", name, f"{len(p['hidden'])}+ text blocks still invisible after scrolling: {p['hidden'][:3]}")
    for t in p["contrast"]:
        say("FAIL", name, f"low contrast {t}")
    for t in p["tiny"]:
        say("WARN", name, f"tiny text {t}")
    for f in p["missingFonts"]:
        say("FAIL", name, f"font did not load: {f}")
    if p["distinctSizes"] > 9:
        say("WARN", name, f"{p['distinctSizes']} text sizes in use; five is the ceiling")
    if p["vw"] < 500:
        for t in p["targets"]:
            say("WARN", name, f"small touch target {t}")
    if p["unnamed"]:
        say("FAIL", name, f"{p['unnamed']} links or buttons have no accessible name")
    for im in p["images"]:
        if im["broken"]:
            say("FAIL", name, f"broken image ...{im['src']}")
        if im["alt"] is None:
            say("FAIL", name, f"image without alt ...{im['src']}")
        if not im["w"]:
            say("WARN", name, f"image without width and height ...{im['src']}")
    if abs(p["margins"][0] - p["margins"][1]) > 48 and p["vw"] < 500:
        say("WARN", name, f"unequal phone margins {p['margins']}")
    if p["leftEdges"] > 6 and not is_app:
        say("WARN", name, f"{p['leftEdges']} distinct left edges; two or three reads as composed")
    if len(quiet) >= 2 and not is_app:
        say("WARN", name, f"{len(quiet)} nearly empty screens while scrolling, at frames {quiet}")
    if not p["title"]:
        say("WARN", name, "no <title>")
    if not p["lang"]:
        say("WARN", name, "no lang on <html>")
    if p["charset"].lower() != "utf-8":
        say("FAIL", name, f"page decoded as {p['charset']}; add <meta charset=\"utf-8\">")


def console_errors(events):
    out = []
    for e in events:
        m, par = e.get("method"), e.get("params", {})
        if m == "Runtime.exceptionThrown":
            d = par["exceptionDetails"]
            out.append(d.get("exception", {}).get("description", d.get("text", "script error")).splitlines()[0])
        elif m == "Log.entryAdded" and par["entry"].get("level") == "error":
            if "favicon" not in par["entry"].get("url", ""):
                out.append(f"{par['entry'].get('text', '')[:90]} {par['entry'].get('url', '')[-50:]}")
        elif m == "Network.loadingFailed" and not par.get("canceled"):
            out.append(f"network failure: {par.get('errorText')}")
    return sorted(set(out))[:10]


def check(args):
    url, server = serve(args.target)
    stem = pathlib.Path(urllib.parse.urlparse(url).path).stem or "page"
    out = pathlib.Path(args.out or tempfile.mkdtemp(prefix=f"look-{stem}-"))
    out.mkdir(parents=True, exist_ok=True)
    findings = []

    def say(level, where, text):
        findings.append((level, where, text))

    b = Browser()
    try:
        widths = [int(w) for w in args.widths.split(",")]
        for w in widths:
            h = 900 if w >= 1000 else 1024 if w >= 600 else 844
            name = {True: "desktop", False: "tablet" if w >= 600 else "phone"}[w >= 1000]
            b.media(False)
            b.size(w, h, 1, mobile=w < 600)
            b.open(url)
            early = console_errors(b.events)
            load_anims = b.js("document.getAnimations ? document.getAnimations().length : 0")
            probe, quiet = walk_page(b, name, out, h)
            judge(name, probe, quiet, args.app, say)
            for e in sorted(set(early + console_errors(b.events))):
                say("FAIL", name, f"console: {e}")
            if w == widths[0]:
                say("INFO", name, f"page is {probe['height'] / h:.1f} screens tall, "
                                  f"{load_anims} animations running at load, "
                                  f"{probe['distinctSizes']} text sizes, fonts {probe['families']}")
                if Image and probe["canvases"]:
                    c = probe["canvases"][0]
                    box = (int(max(0, c["x"])), int(max(0, c["y"])), int(min(w, c["x"] + c["w"])),
                           int(min(h, c["y"] + c["h"])))
                    if box[3] > box[1] + 8 and blank(out / f"{name}-fold.png", box) < 1.5:
                        say("WARN", name, "canvas looks blank in the capture; check it in a real browser")
                if load_anims == 0 and not args.app:
                    say("WARN", name, "nothing is animating at load")

        w = widths[0]
        b.media(True)
        b.size(w, 900)
        b.open(url, settle=.8)
        probe, _ = walk_page(b, "reduced", out, 900)
        if probe["hidden"]:
            say("FAIL", "reduced", f"content hidden under reduced motion: {probe['hidden'][:3]}")
        if probe["animations"] > 2:
            say("WARN", "reduced", f"{probe['animations']} animations still running under reduced motion")
    finally:
        b.close()
        if server:
            server.shutdown()

    order = {"FAIL": 0, "WARN": 1, "INFO": 2}
    seen = set()
    for level, where, text in sorted(findings, key=lambda f: order[f[0]]):
        key = (level, text)
        if key in seen:
            continue
        seen.add(key)
        print(f"{level:4} {where:8} {text}")
    fails = sum(1 for f in findings if f[0] == "FAIL")
    warns = sum(1 for f in findings if f[0] == "WARN")
    print(f"\n{fails} FAIL, {warns} WARN. Screenshots in {out}")
    for f in sorted(out.iterdir()):
        print(f"  {f}")
    print("Open every one and critique it. Passing means nothing banned was measured, not that it is good.")
    return 1 if fails else 0


def render(args):
    url, server = serve(args.target)
    w, h = (int(v) for v in args.size.lower().split("x"))
    b = Browser()
    try:
        b.size(w, h, args.scale)
        b.media(False)
        if args.transparent:
            b.call("Emulation.setDefaultBackgroundColorOverride", color={"r": 0, "g": 0, "b": 0, "a": 0})
        b.open(url, settle=args.wait)
        if args.at is not None:
            b.js(f"window.scrollTo({{top:(document.documentElement.scrollHeight-innerHeight)*{args.at},behavior:'instant'}})")
            time.sleep(max(.6, args.wait / 2))
        if args.eval:
            b.js(args.eval)
            time.sleep(max(.3, args.wait / 2))
        clip = None
        if args.selector:
            r = b.js(f"(()=>{{const e=document.querySelector({json.dumps(args.selector)});"
                     "if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();"
                     "return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height}})()")
            if not r:
                sys.exit(f"Nothing matches {args.selector}")
            clip = {**r, "scale": 1}
        pathlib.Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        b.shot(args.out, clip=clip)
        errors = console_errors(b.events)
    finally:
        b.close()
        if server:
            server.shutdown()
    for e in errors:
        print(f"console: {e}")
    if Image:
        im = Image.open(args.out)
        print(f"{args.out}  {im.width}x{im.height}")
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check")
    c.add_argument("target")
    c.add_argument("--out")
    c.add_argument("--widths", default="1440,768,390")
    c.add_argument("--app", action="store_true", help="an app screen: skip page-composition checks")
    r = sub.add_parser("render")
    r.add_argument("target")
    r.add_argument("--out", required=True)
    r.add_argument("--size", default="1600x1000")
    r.add_argument("--scale", type=float, default=1)
    r.add_argument("--selector")
    r.add_argument("--transparent", action="store_true")
    r.add_argument("--wait", type=float, default=2)
    r.add_argument("--at", type=float, help="scroll position from 0 to 1 before capturing")
    r.add_argument("--eval", help="JavaScript to run before capturing")
    args = ap.parse_args()
    sys.exit(check(args) if args.cmd == "check" else render(args))


main()
