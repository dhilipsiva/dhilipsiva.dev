"""Copy the offline game's dist/ into this website using the song page's media URLs."""
import argparse
from html import escape
from pathlib import Path
import shutil
import tomllib
from urllib.parse import urlencode


ROOT = Path(__file__).resolve().parents[1]
SONG = "music/i-will-stay-standing/"
FILES = (
    "style.css", "game.js", "captions.js", "standing-captions.js", "table.js", "table-3d.js", "camera.js",
    "lucy-room/room.js", "lucy-room/NOTICES.txt", "vendor/rapier.js", "vendor/RAPIER-LICENSE.txt",
    "while-the-rice-is-warm.mp3", "while-the-rice-is-warm.mp4",
)


def package(dist):
    page = (ROOT / "content" / SONG / "index.md").read_text(encoding="utf-8")
    media = tomllib.loads(page.split("+++", 2)[1])["extra"]
    revision = urlencode({"v": media["visual_revision"]})
    site_urls = {
        "i-will-stay-standing.mp3": media["audio"],
        "i-will-stay-standing.mp4": media["film"],
        "pass-the-bowl-chorus.mp3": "pass-the-bowl-chorus.mp3",
        "pass-the-bowl-chorus.mp4": "pass-the-bowl-chorus.mp4",
    }
    html = (dist / "index.html").read_text(encoding="utf-8")
    attrs = {'data-default-track="rice"': 'data-default-track="standing"'}
    for local, published in site_urls.items():
        attrs[f'"{local}"'] = '"' + escape(f"/{SONG}{published}?{revision}", quote=True) + '"'
    attrs['"https://dhilipsiva.dev/music/i-will-stay-standing/"'] = f'"/{SONG}"'
    for old, new in attrs.items():
        if html.count(old) != 1:
            raise ValueError(f"Expected one {old} in the source game page.")
        html = html.replace(old, new)
    out = ROOT / "static/music/pass-the-bowl"
    for name in FILES:
        destination = out / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(dist / name, destination)
    (out / "index.html").write_text(html, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game_dist", type=Path, help="Path to the Pass the Bowl game's dist directory")
    package(parser.parse_args().game_dist)
