#!/usr/bin/env python3
"""Graft the shared site navigation onto the Dioxus-built app pages.

The playground apps (nibli-ui → /nibli-playground/, voksa-console-demo →
/voksa/) are fetched and compiled from external crates (scripts/build_*.sh) —
they cannot extend base.html, so the shared navbar (templates/partials/nav.html)
is spliced in here after `zola build`. Donor: public/404.html, which renders the
header with no aria-current (a 404 has no current_path).

Run AFTER `zola build` (it rewrites the build output, public/). Stdlib only.
Idempotent; skips any app that was not built (local dev without the artifacts).
"""
import hashlib
from pathlib import Path
import re
import sys

from rights_book import PREFIX, compare_artifact, export_edge, original_html, read_json, site_block, validate

ROOT = Path(__file__).resolve().parent.parent
DONOR = ROOT / "public" / "404.html"
SKIP_LINK = '<a class="skip-link" href="#main">Skip to content</a>'

# Each Dioxus app grafted post-build: output dir under public/, its <title>, the
# nav link to light with aria-current, and any app-specific head CSS.
APPS = [
    # Book 1's 38 SSR documents use inject_book below, preserving their metadata
    # and hydration trees and sharing both the site header and footer.
    {
        "dir": "nibli-playground",
        "title": "nibli playground — dhilipsiva",
        "active": "/things-i-built/",
        # App fills a fixed-height shell; make room for the 64px + 1px header.
        # !important because the app injects its own styles from wasm, last.
        "extra_css": "<style>#main>.app-shell,#main>.app{height:calc(100vh - 65px)!important}</style>",
    },
    {
        "dir": "voksa",
        "title": "voksa — the tuning console — dhilipsiva",
        # No longer a top-nav item — lives in Things I Built, so light that.
        "active": "/things-i-built/",
        # The console is a normal scrolling document (non-sticky title row) that
        # flows below the sticky header — no height clamp.
        "extra_css": "",
    },
    {
        "dir": "fanva",
        "title": "fanva — English→Lojban translator — dhilipsiva",
        # Not a top-nav item — lives in Things I Built, so light that.
        "active": "/things-i-built/",
        # fanva-ui is a fixed-height app-shell (.app-shell/.app are height:100vh);
        # clamp to leave room for the 64px + 1px site header (like nibli-playground).
        "extra_css": "<style>#main>.app-shell,#main>.app{height:calc(100vh - 65px)!important}</style>",
    },
    {
        "dir": "silicon-eras",
        "title": "silicon·eras — hardware history, 1975–2026 — dhilipsiva",
        # Not a top-nav item — reached from a musing, so light "Musings" (mirrors
        # nibli-playground lighting /nibli/). No /silicon-eras/ nav link exists.
        "active": "/musings/",
        # The explorable's root is min-height:100vh — a normal scrolling document
        # that flows below the sticky header (like voksa) — no height clamp.
        "extra_css": "",
    },
]


def grab(pattern, donor, what):
    m = re.search(pattern, donor, re.S)
    if not m:
        sys.exit(f"error: could not find {what} in {DONOR}")
    return m.group(0)


def relativize(tag):
    # get_url(cachebust=true) renders absolute URLs; root-relative ones work
    # on any origin (including local `zola build --base-url ...` checks).
    return re.sub(r'(href|src)="https?://[^/"]+/', r'\1="/', tag)


def inject(app, header, head_bits):
    target = ROOT / "public" / app["dir"] / "index.html"
    if not target.exists():
        print(f"skip: {target.relative_to(ROOT)} not present ({app['dir']} not built)")
        return
    page = target.read_text(encoding="utf-8")
    if "site-nav:start" in page:
        print(f"skip: site nav already injected in {app['dir']}")
        return

    # light the same nav marker the app's live surface gets
    hdr = header.replace(
        f'href="{app["active"]}"', f'href="{app["active"]}" aria-current="page"', 1
    )
    bits = head_bits + ([app["extra_css"]] if app["extra_css"] else [])

    page = re.sub(r"<title>.*?</title>", f"<title>{app['title']}</title>", page, count=1, flags=re.S)
    page = page.replace("</head>", "\n".join(bits) + "\n</head>", 1)
    body = re.search(r"<body[^>]*>", page)
    if not body:
        sys.exit(f"error: no <body> in {target}")
    at = body.end()
    page = page[:at] + "\n" + SKIP_LINK + "\n" + hdr + page[at:]
    target.write_text(page, encoding="utf-8")
    print(f"injected site nav into {target.relative_to(ROOT)}")


FLOOR = {
    "food": "Food",
    "shelter": "Shelter",
    "care": "Care",
    "learning": "Learning",
    "bodily-safety": "Bodily safety",
    "material-security": "Material security",
    "expression": "Freedom of expression",
    "belief": "Freedom of belief",
    "company": "The company of others",
}
DISCUSSIONS = {
    "00-opening-note": tuple(FLOOR),
    "03-what-you-are-owed": tuple(FLOOR),
    "08-what-nobody-has-to-ask-permission-for": ("learning", "expression", "belief"),
    "09-work-pay-and-contribution": ("food",),
    "15-arriving-and-belonging": ("care",),
    "25-a-prisoner-is-a-person": ("bodily-safety",),
    "27-the-one-thing-taken": ("company",),
}


def discussion_links(path):
    if len(path.parts) != 3 or path.parts[0] != "read" or path.name != "index.html":
        return ""
    rights = DISCUSSIONS.get(path.parent.name)
    if not rights:
        return ""
    links = "".join(
        f'<a href="https://casnu.dhilipsiva.dev/floor/{slug}/">{FLOOR[slug]}</a>'
        for slug in rights
    )
    prompt = ("Is this a fundamental human right?" if len(rights) == 1
              else "Which rights should everyone have, without having to earn them?")
    return (
        '<aside class="book-discussions" aria-label="Discuss The Floor on Casnu">'
        '<h2>Discuss The Floor on Casnu</h2>'
        f'<p>{prompt} '
        'Weigh the arguments and see how a vote changes the result.</p>'
        f'<div>{links}</div></aside>\n'
    )


def book_page(page, header, footer, css, sitejs, hostcss, hostjs):
    """Keep the complete Dioxus root intact; site chrome is its sibling."""
    if original_html(page) != page:
        raise ValueError("Expected original book HTML")
    for tag in ["<head>", "</head>", "<body>", "</body>"]:
        if page.count(tag) != 1:
            raise ValueError(f"Expected one {tag} in book document")
    # Site styles come first so the supplied reading styles retain precedence.
    page = page.replace("<head>", "<head>" + site_block("head-start", css), 1)
    page = page.replace("</head>", site_block("head-end", "\n".join([hostcss, hostjs, sitejs])) + "</head>", 1)
    header = header.replace('href="/books/"', 'href="/books/" aria-current="page"', 1)
    skip = '<a class="site-skip-link" href="#main-content">Skip to content</a>'
    page = page.replace("<body>", "<body>" + site_block("header", skip + "\n" + header), 1)
    return page.replace("</body>", site_block("footer", footer) + "</body>", 1)


def inject_book(header, footer, css, sitejs):
    source = ROOT / "static" / PREFIX.strip("/")
    assembled = ROOT / "public" / PREFIX.strip("/")
    if not assembled.exists():
        print("skip: Book 1 not built")
        return
    validate(source)
    compare_artifact(source, assembled)

    def asset(name):
        digest = hashlib.sha256((ROOT / "public/assets" / name).read_bytes()).hexdigest()[:16]
        return f"/assets/{name}?v={digest}"

    hostcss = f'<link rel="stylesheet" href="{asset("rights-book-host.css")}">'
    # Synchronous, before hydration, so a site theme can be adopted safely.
    hostjs = f'<script src="{asset("rights-book-host.js")}"></script>'
    pages = [(assembled / path.relative_to(source), book_page(
        path.read_bytes().decode("utf-8"), header, discussion_links(path.relative_to(source)) + footer,
        css, sitejs, hostcss, hostjs,
    )) for path in sorted(source.rglob("*.html"))]
    for path, page in pages:
        path.write_bytes(page.encode("utf-8"))
    compare_artifact(source, assembled)
    # Always compute policy from the final HTML, including future shell scripts.
    output = ROOT / ".tools/rights-book/edge"
    metadata = output / "artifact.json"
    revision = read_json(metadata)["book_revision"] if metadata.exists() else "local-artifact-unverified"
    export_edge(assembled, output, revision)
    print(f"injected shared header and footer into {len(pages)} book documents")


def main():
    donor = DONOR.read_text(encoding="utf-8")
    header = grab(r"<!-- site-nav:start -->.*?<!-- site-nav:end -->", donor, "site-nav markers")
    css = grab(r'<link rel="stylesheet" href="[^"]*/assets/quine\.css[^"]*">', donor, "quine.css link")
    theme = grab(r"<script>try\{if\(localStorage\.getItem\('dsiva-theme'\).*?</script>", donor, "theme pre-paint script")
    sitejs = grab(r'<script defer src="[^"]*/assets/site\.js[^"]*"></script>', donor, "site.js tag")
    head_bits = [relativize(css), theme, relativize(sitejs)]
    for app in APPS:
        inject(app, header, head_bits)
    footer = grab(r"<!-- site-footer:start -->.*?<!-- site-footer:end -->", donor, "site-footer markers")
    inject_book(header, footer, relativize(css), relativize(sitejs))
    return 0


if __name__ == "__main__":
    sys.exit(main())
