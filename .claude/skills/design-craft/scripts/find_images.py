#!/usr/bin/env python3
"""Find real pictures in open collections, download them, and keep the credits. Stdlib only.

  find_images.py "azulejo tiles" [--source openverse,commons,museums] [--limit 12]
                 [--min-width 1000] [--orientation landscape|portrait]
  find_images.py --get commons:36649959,cma:94979 --out assets/ [--width 1920]
  find_images.py --credits assets/

Only licences that allow commercial use are returned. Look at every file before using it.
A found picture shows the subject's world and is never presented as the client's own.
"""
import argparse
import html
import json
import pathlib
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.stdout.reconfigure(encoding="utf-8", errors="replace")
UA = {"User-Agent": "design-craft/1.0 (personal design tool; python urllib)"}
OK = re.compile(r"^(cc0|pdm|public domain|by|by-sa|cc by(?:-sa)?|cc[- ]by(?:-sa)?)", re.I)


def get(url, raw=False):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60 if raw else 15) as r:
        data = r.read()
    return data if raw else json.loads(data)


def clean(text):
    return html.unescape(re.sub(r"<[^>]+>", "", text or "")).strip()


def openverse(q, n):
    url = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode(
        {"q": q, "license_type": "commercial", "page_size": min(n, 20), "mature": "false"})
    out = []
    for r in get(url).get("results", []):
        out.append({"ref": f"openverse:{r['id']}", "title": r.get("title") or "Untitled", "creator": r.get("creator") or "unknown",
                    "licence": f"{r.get('license', '').upper()} {r.get('license_version') or ''}".strip(),
                    "licence_url": r.get("license_url"), "page": r.get("foreign_landing_url"), "url": r.get("url"),
                    "width": r.get("width") or 0, "height": r.get("height") or 0, "source": r.get("source")})
    return out


def commons_fields(p):
    ii = (p.get("imageinfo") or [{}])[0]
    meta = ii.get("extmetadata", {})
    field = lambda k: clean(meta.get(k, {}).get("value", ""))
    return {"ref": f"commons:{p['pageid']}", "title": p.get("title", "").replace("File:", "").rsplit(".", 1)[0],
            "creator": field("Artist") or "unknown", "licence": field("LicenseShortName"),
            "licence_url": field("LicenseUrl"), "page": ii.get("descriptionurl"), "url": ii.get("url"),
            "thumb": ii.get("thumburl"), "width": ii.get("width", 0), "height": ii.get("height", 0), "source": "commons"}


def commons(q, n, width=1920):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6,
        "gsrsearch": f"{q} filetype:bitmap", "gsrlimit": min(n, 30), "prop": "imageinfo",
        "iiprop": "url|size|extmetadata", "iiurlwidth": width})
    pages = get(url).get("query", {}).get("pages", {})
    return [commons_fields(p) for p in pages.values() if p.get("imageinfo")]


def aic(q, n):
    url = "https://api.artic.edu/api/v1/artworks/search?" + urllib.parse.urlencode({
        "q": q, "limit": min(n, 20), "fields": "id,title,artist_display,image_id,thumbnail,date_display",
        "query[term][is_public_domain]": "true"})
    out = []
    for r in get(url).get("data", []):
        if not r.get("image_id"):
            continue
        t = r.get("thumbnail") or {}
        out.append({"ref": f"aic:{r['id']}", "title": f"{r.get('title')} ({r.get('date_display')})",
                    "creator": clean(r.get("artist_display", "")).split("\n")[0] or "unknown", "licence": "Public domain",
                    "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
                    "page": f"https://www.artic.edu/artworks/{r['id']}",
                    "url": f"https://www.artic.edu/iiif/2/{r['image_id']}/full/1686,/0/default.jpg",
                    "width": t.get("width", 0), "height": t.get("height", 0), "source": "Art Institute of Chicago"})
    return out


def cleveland_row(r):
    web = (r.get("images") or {}).get("print") or (r.get("images") or {}).get("web") or {}
    if not web.get("url"):
        return None
    who = ", ".join(c.get("description", "") for c in (r.get("creators") or [])) or r.get("culture", ["unknown"])[0]
    return {"ref": f"cma:{r['id']}", "title": f"{r.get('title')} ({r.get('creation_date')})", "creator": who or "unknown",
            "licence": "CC0 1.0", "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
            "page": r.get("url"), "url": web["url"], "width": int(web.get("width") or 0), "height": int(web.get("height") or 0),
            "source": "Cleveland Museum of Art"}


def cleveland(q, n):
    url = "https://openaccess-api.clevelandart.org/api/artworks/?" + urllib.parse.urlencode(
        {"q": q, "has_image": 1, "cc0": 1, "limit": min(n, 20)})
    return [row for row in map(cleveland_row, get(url).get("data", [])) if row]


SOURCES = {"openverse": openverse, "commons": commons, "aic": aic, "cma": cleveland}


def resolve(ref, width):
    kind, _, key = ref.partition(":")
    if kind == "commons":
        url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query", "format": "json", "pageids": key, "prop": "imageinfo",
            "iiprop": "url|size|extmetadata", "iiurlwidth": width})
        r = commons_fields(next(iter(get(url)["query"]["pages"].values())))
        r["url"] = r.get("thumb") or r["url"]
        return r
    if kind == "cma":
        return cleveland_row(get(f"https://openaccess-api.clevelandart.org/api/artworks/{key}")["data"])
    if kind == "aic":
        r = get(f"https://api.artic.edu/api/v1/artworks/{key}?fields=id,title,artist_display,image_id,date_display")["data"]
        return {"ref": ref, "title": f"{r.get('title')} ({r.get('date_display')})", "creator": clean(r.get("artist_display", "")),
                "licence": "Public domain", "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
                "page": f"https://www.artic.edu/artworks/{key}",
                "url": f"https://www.artic.edu/iiif/2/{r['image_id']}/full/{min(width, 1686)},/0/default.jpg",
                "source": "Art Institute of Chicago"}
    if kind == "openverse":
        r = get(f"https://api.openverse.org/v1/images/{key}/")
        return {"ref": ref, "title": r.get("title"), "creator": r.get("creator") or "unknown",
                "licence": f"{r.get('license', '').upper()} {r.get('license_version') or ''}".strip(),
                "licence_url": r.get("license_url"), "page": r.get("foreign_landing_url"), "url": r.get("url"),
                "source": r.get("source")}
    sys.exit(f"Unknown ref {ref}")


def download(refs, out, width):
    out = pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    book_path = out / "credits.json"
    book = json.loads(book_path.read_text("utf-8")) if book_path.exists() else []
    for ref in refs:
        r = resolve(ref, width)
        if not r:
            print(f"{ref}: no image")
            continue
        ext = pathlib.Path(urllib.parse.urlparse(r["url"]).path).suffix.lower() or ".jpg"
        slug = re.sub(r"[^a-z0-9]+", "-", (r.get("title") or ref).lower())[:48].strip("-") or "picture"
        path = out / f"{slug}{ext if ext in ('.jpg', '.jpeg', '.png', '.webp') else '.jpg'}"
        path.write_bytes(get(r["url"], raw=True))
        r["file"] = path.name
        book = [b for b in book if b.get("ref") != ref] + [r]
        print(f"{path}  {path.stat().st_size // 1024} KB  {r['licence']}  by {r['creator'][:50]}")
    book_path.write_text(json.dumps(book, indent=1, ensure_ascii=False), "utf-8")
    print("Open each file and look at it before using it.")


def credits(folder):
    book = json.loads((pathlib.Path(folder) / "credits.json").read_text("utf-8"))
    print('<p class="credits">Pictures: ' + "; ".join(
        f'<a href="{html.escape(b["page"] or "")}">{html.escape(b["title"] or "Untitled")}</a> by {html.escape(b["creator"][:60])}, '
        f'<a href="{html.escape(b.get("licence_url") or "")}">{html.escape(b["licence"])}</a>' for b in book) + ".</p>\n")
    for b in book:
        print(f"- {b['file']}: {b['title']}, {b['creator'][:60]}, {b['licence']}, {b['page']}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("query", nargs="?")
    ap.add_argument("--source", default="openverse,commons,museums")
    ap.add_argument("--limit", type=int, default=12)
    ap.add_argument("--min-width", type=int, default=1000)
    ap.add_argument("--orientation", choices=["landscape", "portrait"])
    ap.add_argument("--get")
    ap.add_argument("--out", default="assets")
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--credits")
    a = ap.parse_args()
    if a.credits:
        return credits(a.credits)
    if a.get:
        return download([r.strip() for r in a.get.split(",")], a.out, a.width)
    if not a.query:
        ap.error("give a search, --get or --credits")
    names = a.source.replace("museums", "aic,cma").split(",")
    with ThreadPoolExecutor(4) as ex:
        results = list(ex.map(lambda s: (s, _try(SOURCES[s.strip()], a.query, a.limit)), names))
    shown = 0
    for name, rows in results:
        if isinstance(rows, str):
            print(f"[{name}] unreachable: {rows}")
            continue
        for r in rows:
            if not OK.match((r.get("licence") or "").strip()):
                continue
            if r["width"] and r["width"] < a.min_width:
                continue
            if a.orientation and r["width"] and (r["width"] > r["height"]) != (a.orientation == "landscape"):
                continue
            size = f"{r['width']}x{r['height']}" if r["width"] else "size unknown"
            print(f"{r['ref']}\n  {str(r['title'])[:80]}\n  {str(r['creator'])[:60]} | {r['licence']} | {size} | {r['source']}\n  {r['page']}")
            shown += 1
    print(f"\n{shown} results. Download with --get <ref>,<ref> --out assets/ and look at them.")


def _try(fn, q, n):
    try:
        return fn(q, n)
    except Exception as e:
        return str(e)[:100]


main()
