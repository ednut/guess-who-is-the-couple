#!/usr/bin/env python3
"""Scan the photo folders and emit manifest.json for the Guess Who's Couple app."""
import json
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
PHOTO_DIR = os.path.join(ROOT, "family life couples")
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}


def clean_name(folder: str) -> str:
    name = folder.strip()
    name = name.rstrip(".")
    return name


def sort_key(filename: str):
    """Prefer the 'main' photo (one whose name starts with 'the') first,
    then by trailing-underscore count, then alphabetically."""
    lower = filename.lower()
    starts_the = 0 if lower.startswith("the") else 1
    underscores = len(re.findall(r"_", os.path.splitext(filename)[0]))
    return (starts_the, underscores, lower)


def main():
    couples = []
    for folder in sorted(os.listdir(PHOTO_DIR)):
        full = os.path.join(PHOTO_DIR, folder)
        if not os.path.isdir(full):
            continue
        images = [
            f for f in os.listdir(full)
            if os.path.splitext(f)[1].lower() in IMAGE_EXTS
            and not f.startswith(".")
        ]
        if not images:
            continue
        images.sort(key=sort_key)
        rel = [os.path.join("family life couples", folder, img) for img in images]
        couples.append({
            "name": clean_name(folder),
            "images": rel,
        })

    manifest = {
        "title": "Guess Who is the Couple",
        "subtitle": "The Elevation Church Manchester",
        "couples": couples,
    }
    out = os.path.join(ROOT, "manifest.json")
    with open(out, "w") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)
    print(f"Wrote {len(couples)} couples to {out}")
    for c in couples:
        print(f"  - {c['name']}: {len(c['images'])} photo(s)")


if __name__ == "__main__":
    main()
