set positional-arguments
set shell := ["bash", "-euo", "pipefail", "-c"]

default:
    @just --list

# Prefer this checkout's Zola if installed.
export PATH := source_directory() / ".tools" + ":" + env("PATH")

check:
    zola check

test:
    python3 -B -m unittest discover -s tests

# Build the external book before compiling the site.
book:
    bash scripts/build_rights_book.sh

# Use the current static assets for local iteration.
build:
    zola build
    python3 -B scripts/gen_llms_txt.py
    python3 -B scripts/inject_nav.py

serve:
    zola build --base-url http://127.0.0.1:8790
    python3 -B scripts/gen_llms_txt.py
    python3 -B scripts/inject_nav.py
    python3 -B scripts/preview_site.py
