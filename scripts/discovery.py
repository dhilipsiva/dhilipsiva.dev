"""Build the public search index, Updates feed and canonical sitemap after Zola."""
import argparse
import json
import subprocess
import tomllib
import xml.etree.ElementTree as ET
from datetime import UTC, datetime
from email.utils import format_datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]
BASE = tomllib.loads((ROOT / "config.toml").read_text())["base_url"]
BOOK = "/rights-nobody-has-to-earn/"
APPS = {
    "/nibli-playground/": ("Nibli playground", "Try the reasoning engine in your browser."),
    "/lucy/room/": ("Lucy’s room", "Visit Lucy’s interactive room."),
    "/music/pass-the-bowl/": ("Pass the Bowl", "Play along with Nell at the supper table."),
    "/fanva/": ("Fanva", "Translate English to Lojban."),
    "/voksa/": ("Voksa", "Open the Voksa console."),
    "/silicon-eras/": ("Silicon Eras", "Explore fifty years of computing hardware."),
    BOOK: ("The Rights Nobody Has to Earn", "Read Nell’s story and explore the cases behind the book."),
}


class Document(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.meta, self.links, self.canonical, self.body = {}, [], [], []
        self.ids = set()
        self.in_main = False
        self.skip = 0
        self.schema = None
        self.feed(path.read_text())
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.add(a["id"])
        if tag == "meta":
            self.meta[a.get("property", a.get("name"))] = a.get("content", "")
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a["href"])
        for key in ("href", "src", "poster"):
            if a.get(key):
                self.links.append(a[key])
        if tag == "script" and a.get("type") == "application/ld+json":
            self.schema = ""
        if tag == "main":
            self.in_main = True
        if tag in ("nav", "script", "style", "aside", "button", "noscript", "svg", "footer"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag == "main":
            self.in_main = False
        if tag in ("nav", "script", "style", "aside", "button", "noscript", "svg", "footer"):
            self.skip -= 1
        if tag == "script" and self.schema is not None:
            json.loads(self.schema)
            self.schema = None

    def handle_data(self, text):
        if self.in_main and not self.skip:
            self.body.append(text)
        if self.schema is not None:
            self.schema += text


def updates():
    items = tomllib.loads((ROOT / "data/updates.toml").read_text())["items"]
    if sorted(items, key=lambda i: i["date"], reverse=True) != items:
        raise ValueError("Updates must be newest first")
    return items


def digest(month):
    label = datetime.strptime(month, "%Y-%m").strftime("%B %Y")
    items = [item for item in updates() if item["date"].startswith(month + "-")]
    if not items:
        raise SystemExit("No updates in " + label)
    print(f"# {label} · From dhilipsiva’s desk\n")
    for item in items:
        print(f"## [{item['title']}]({BASE}{item['url']})\n\n{item['summary']}\n")
    print(f"[All updates]({BASE}/updates/) · [Follow other ways]({BASE}/subscribe/)")


def feed(root, paths):
    rss = ET.Element("rss", version="2.0")
    channel = ET.SubElement(rss, "channel")
    ET.SubElement(channel, "title").text = "dhilipsiva · What’s new"
    ET.SubElement(channel, "link").text = BASE + "/updates/"
    ET.SubElement(channel, "description").text = "Software, books, essays, lessons and music."
    ET.SubElement(channel, "language").text = "en"
    for item in updates():
        if item["url"] not in paths:
            raise ValueError(f"Missing update target {item['url']}")
        node = ET.SubElement(channel, "item")
        url = BASE + item["url"]
        date = datetime.fromisoformat(item["date"]).replace(tzinfo=UTC)
        ET.SubElement(node, "title").text = item["title"]
        ET.SubElement(node, "link").text = url
        ET.SubElement(node, "guid", isPermaLink="false").text = url + "#" + item["date"]
        ET.SubElement(node, "pubDate").text = format_datetime(date, usegmt=True)
        ET.SubElement(node, "category").text = item["kind"]
        ET.SubElement(node, "description").text = item["summary"]
    ET.indent(rss)
    ET.ElementTree(rss).write(root / "updates/rss.xml", encoding="utf-8", xml_declaration=True)


def sitemap(root):
    namespace = "http://www.sitemaps.org/schemas/sitemap/0.9"
    ET.register_namespace("", namespace)
    file = root / "sitemap.xml"
    tree = ET.parse(file)
    paths = []
    for node in list(tree.getroot()):
        url = node.findtext("{*}loc")
        if not url.startswith(BASE + "/"):
            raise ValueError(f"Unexpected sitemap URL {url}")
        path = url[len(BASE):]
        if path == "/musings/page/1/":
            tree.getroot().remove(node)
        else:
            paths.append(path)
    tree.write(file, encoding="utf-8", xml_declaration=True)
    return paths


def file_for(root, path):
    target = root / unquote(path).lstrip("/")
    return target / "index.html" if target.is_dir() else target


def build(root, partial, skip_cards):
    paths = sitemap(root)
    feed(root, paths)
    records, cards, errors = [], [], set()
    pages = {p: Document(file_for(root, p)) for p in paths}
    for path, page in pages.items():
        meta = page.meta
        if page.canonical != [BASE + path] or meta.get("og:url") != BASE + path:
            errors.add(f"{path} canonical {page.canonical} OG {meta.get('og:url')}")
        if path in ("/chat/", "/nibli/") and any("/assets/counts.js" in u for u in page.links):
            errors.add(f"Private demo must not load counters: {path}")
        title = meta.get("og:title", "").removesuffix(" — dhilipsiva")
        desc = meta.get("description", "")
        if not (title and desc):
            errors.add(f"{path} missing title or description")
        image = meta.get("og:image", "")
        if image == BASE + path + "share.png":
            cards.append({"path": path, "title": title})
        elif not file_for(root, urlsplit(image).path).is_file():
            errors.add(f"{path} missing preview {image}")
        if path not in ("/search/", "/all/") and not path.startswith(("/tags/", "/musings/page/")):
            body = "" if path in ("/chat/", "/nibli/") else " ".join(" ".join(page.body).split())
            records.append(dict(path=path, title=title, description=desc, body=body[:24000]))
        for link in page.links:
            url = urlsplit(urljoin(BASE + path, link))
            if url.netloc != urlsplit(BASE).netloc:
                continue
            if partial and any(url.path.startswith(app) and not file_for(root, app).is_file()
                               for app in (*APPS, "/lucy/nell/")):
                continue
            if not file_for(root, url.path).is_file():
                errors.add(f"{path} links to missing {url.path}")
            if url.fragment and url.path in pages and unquote(url.fragment) not in pages[url.path].ids:
                errors.add(f"{path} links to missing {url.path}#{url.fragment}")
    for path, (title, desc) in APPS.items():
        if file_for(root, path).is_file():
            records.append(dict(path=path, title=title, description=desc, body=""))
        elif not partial:
            errors.add(f"Missing app {path}")
    # Only public book chapter titles and descriptions, never app or hydration data.
    for file in sorted((root / BOOK.strip("/") / "read").glob("*/index.html")):
        page = Document(file)
        path = "/" + str(file.parent.relative_to(root)) + "/"
        if page.meta.get("og:title") and "noindex" not in page.meta.get("robots", ""):
            records.append(dict(path=path, title=page.meta["og:title"],
                                description=page.meta.get("description", ""), body=""))
    if errors:
        raise SystemExit("\n".join(sorted(errors)))
    (root / "search-index.json").write_text(json.dumps(records, ensure_ascii=False, separators=(",", ":")))
    for xml in [root / "rss.xml", root / "musings/rss.xml", root / "updates/rss.xml", *root.glob("tags/*/rss.xml")]:
        ET.parse(xml)
    print(f"Checked {len(paths)} canonical pages. Indexed {len(records)} pages. {len(cards)} previews.")
    if not skip_cards:
        subprocess.run(["node", ROOT / "scripts/cards.cjs", root], input=json.dumps(cards), text=True, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT / "public")
    parser.add_argument("--partial", action="store_true", help="Allow CI-only apps to be absent locally")
    parser.add_argument("--skip-cards", action="store_true", help="Skip the Chrome render for local text checks")
    parser.add_argument("--digest", metavar="YYYY-MM", help="Print a monthly draft only")
    args = parser.parse_args()
    if args.digest:
        digest(args.digest)
    else:
        build(args.root.resolve(), args.partial, args.skip_cards)
