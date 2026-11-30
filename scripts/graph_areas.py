#!/usr/bin/env python3
"""Group the graphify graph into a dozen named areas of the repo and draw the picture for the README.

Why: graphify's own clustering gives dozens of small clusters named after files. A newcomer needs areas they
can place on a folder tree ("Hike page", "Data pipeline", "3D walks"). This script reads graphify-out/graph.json,
assigns every node to an area (by the folder of its source file; for concept nodes taken from the docs, by
keywords in its label), rewrites the communities and labels, and draws docs/img/repo-graph.svg (areas as
bubbles, lines = how many links cross between two areas).

Run (after `/graphify . --update`, needs networkx, which graphify installs):
    python3 scripts/graph_areas.py
then `graphify export html` to refresh graphify-out/graph.html with the same areas.
"""
from __future__ import annotations

import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path

import networkx as nx

ROOT = Path(__file__).resolve().parent.parent
GRAPH = ROOT / "graphify-out" / "graph.json"
OUT_SVG = ROOT / "docs" / "img" / "repo-graph.svg"
OUT_MD = ROOT / "docs" / "img" / "repo-areas.md"

# (area, what it is, folders) in match order: first matching prefix wins
AREAS = [
    ("Explore screen", "The map, filters, ranked list, hike tile, 3D view", ["app/src/screens/Explore"]),
    ("Hike page", "One hike: answer, when, advice, trail profile, cost, similar hikes", ["app/src/screens/Hike", "app/src/components/charts"]),
    ("About and states", "Sources, honest limits, loading and error pages", ["app/src/screens/About"]),
    ("Models", "Match %, trip cost, trail times, similar hikes", ["app/src/models"]),
    ("Data contract", "Zod shapes and loaders for the data files", ["app/src/data"]),
    ("Shared logic", "Helpers: filters in the URL, units, themes, chart maths", ["app/src/lib"]),
    ("Shared UI", "Components, styles and design tokens", ["app/src/components", "app/src/styles", "app/src/test", "app/src"]),
    ("3D walks and clips", "Trail walks, the cloud transition, hero clips", ["pipeline/walks", "walks", "docs/WALKS.md", "docs/WALK_CLIPS.md"]),
    ("Hike catalogue and photos", "Hike list, NPS facts, Commons photos", ["pipeline/catalogue", "pipeline/hikes.py", "pipeline/nps_facts.py"]),
    ("Pipeline checks", "Tests that keep the data honest", ["pipeline/checks", "pipeline/test_"]),
    ("Data pipeline", "Weather, crowds, air, travel, cost, advice, build", ["pipeline"]),
    ("Browser tests", "Playwright: smoke, axe, keyboard, layout", ["app/e2e"]),
    ("Build, CI and checks", "Scripts, workflows, config, budgets", ["scripts", ".github", "Makefile", "package.json", "app/vite.config.ts", "app/package.json", "app/index.html"]),
    ("Round 2 plans", "What is left and who does it", ["docs/work"]),
    ("Decisions and setup", "Why things are the way they are, how to run", ["docs/DECISIONS.md", "docs/ERRORS.md", "docs/SETUP.md", "README.md", "AGENTS.md", "app/src/styles/README.md"]),
    ("Product rules", "What the product is and the rules every screen follows (CLAUDE.md)", ["CLAUDE.md"]),
]
KEYWORDS = [  # for concept nodes written from CLAUDE.md or DECISIONS.md: label keyword -> area
    (r"explore|guided|rail|filter|map|marker|wheel|3d view|empty state|list|share", "Explore screen"),
    (r"hike page|advice|profile|cost|sticky|twin|similar|elevation|daylight|stacked|when", "Hike page"),
    (r"about page|honest limits|states", "About and states"),
    (r"model|tobler|match|checkpoint|headline|cost", "Models"),
    (r"schema|contract|zod|loader|data file|\.json", "Data contract"),
    (r"walk|clip|cloud|trail kit", "3D walks and clips"),
    (r"pipeline|noaa|ghcn|epa|nps|irma|dot |gsa|eia|openroute|weather|crowd|air quality|daylight|travel", "Data pipeline"),
    (r"playwright|axe|e2e|keyboard", "Browser tests"),
    (r"ci|deploy|pages|check|budget|guard|hook|npm", "Build, CI and checks"),
    (r"token|theme|design|icon|font|accessib", "Shared UI"),
]
COLOURS = ["#cc785c", "#7aa6c2", "#c9a24b", "#8f7ad1", "#5fae9a", "#d98aa0", "#9aa56a", "#6f8fd6", "#c58b5a", "#79b0b5", "#b08fc9", "#8aa0a8", "#d6a86f", "#7ca37c", "#a9a7a0"]


def rel(path: str) -> str:
    p = path.replace("\\", "/")
    root = str(ROOT).replace("\\", "/") + "/"
    return p[len(root):] if p.startswith(root) else p


def area_of(node: dict) -> str | None:
    src = rel(node.get("source_file") or "")
    if not src:
        return None
    for name, _what, prefixes in AREAS:
        if any(src == p or src.startswith(p + "/") or (p.endswith("_") and src.startswith(p)) for p in prefixes):
            if name in ("Product rules", "Decisions and setup") and node.get("file_type") in ("concept", "rationale", "document"):
                label = (node.get("label") or "").lower()
                for pat, area in KEYWORDS:
                    if re.search(pat, label):
                        return area
            return name
    return None


def main() -> None:
    data = json.loads(GRAPH.read_text(encoding="utf-8"))
    nodes = data["nodes"]
    links = data.get("links") or data.get("edges") or []
    area = {}
    for n in nodes:
        a = area_of(n)
        if a:
            area[n["id"]] = a
    # drop nodes with no area (external imports and the like) from the picture
    names = [a[0] for a in AREAS if a[0] in set(area.values())]
    idx = {name: i for i, name in enumerate(names)}
    for n in nodes:
        a = area.get(n["id"])
        n["community"] = idx[a] if a else -1
        n["community_name"] = a or "Other"
    GRAPH.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    (ROOT / "graphify-out" / ".graphify_labels.json").write_text(json.dumps({str(i): n for n, i in idx.items()}, ensure_ascii=False), encoding="utf-8")

    count = Counter(area.values())
    cross: Counter = Counter()
    for e in links:
        a, b = area.get(e["source"]), area.get(e["target"])
        if a and b and a != b:
            cross[tuple(sorted((a, b)))] += 1

    # fixed layout that reads left to right: data in, data and logic, the app; docs on top, tests and build below
    pos = {
        "Product rules": (200, 80), "Decisions and setup": (550, 80), "Round 2 plans": (900, 80),
        "Hike catalogue and photos": (170, 250), "Data pipeline": (170, 400), "Pipeline checks": (170, 550),
        "Data contract": (450, 250), "Models": (450, 400), "Shared logic": (450, 550),
        "Explore screen": (730, 250), "Hike page": (730, 400), "About and states": (730, 550),
        "3D walks and clips": (980, 300), "Shared UI": (980, 480),
        "Browser tests": (330, 710), "Build, CI and checks": (730, 710),
    }
    for i, name in enumerate(n for n in names if n not in pos):  # a new area still gets a place
        pos[name] = (120 + 160 * i, 800)
    W, H = 1100, 830
    xy = pos
    radius = {k: 14 + 3.4 * math.sqrt(count[k]) for k in names}
    maxw = max(cross.values() or [1])

    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="Peak Finder repo areas and how they connect">',
             "<title>Peak Finder: areas of the repo and how they connect</title>",
             '<style>text{font-family:Inter,Helvetica,Arial,sans-serif;fill:#faf9f5}.d{font-size:13px;fill:#d6d2c9}.n{font-size:16px;font-weight:700}.c{font-size:12px;fill:#a09d96}</style>',
             f'<rect width="{W}" height="{H}" rx="14" fill="#181715"/>']
    for (a, b), w in sorted(cross.items(), key=lambda kv: kv[1]):
        if w < 5:
            continue
        (x1, y1), (x2, y2) = xy[a], xy[b]
        parts.append(f'<line x1="{x1:.0f}" y1="{y1:.0f}" x2="{x2:.0f}" y2="{y2:.0f}" stroke="#faf9f5" stroke-opacity="{0.12 + 0.5 * w / maxw:.2f}" stroke-width="{1 + 7 * w / maxw:.1f}"/>')
    for name in names:
        x, y = xy[name]
        r = radius[name]
        col = COLOURS[idx[name] % len(COLOURS)]
        parts.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.0f}" fill="{col}" fill-opacity="1" stroke="#181715" stroke-width="3"/>')
        parts.append(f'<text class="n" x="{x:.0f}" y="{y + r + 20:.0f}" text-anchor="middle">{name}</text>')
        parts.append(f'<text class="c" x="{x:.0f}" y="{y + r + 36:.0f}" text-anchor="middle">{count[name]} items</text>')
    for x, label in ((170, "DATA IN"), (450, "DATA AND LOGIC"), (730, "THE APP"), (980, "EXTRAS")):
        parts.append(f'<text class="c" x="{x}" y="170" text-anchor="middle" letter-spacing="2">{label}</text>')
    parts.append(f'<text class="d" x="24" y="{H - 18}">Bubble size = number of code symbols and concepts. Line width = links between two areas.</text>')
    parts.append("</svg>")
    OUT_SVG.parent.mkdir(parents=True, exist_ok=True)
    OUT_SVG.write_text("\n".join(parts), encoding="utf-8")

    rows = ["| Area | What it is | Items | Strongest links |", "|---|---|---|---|"]
    what = {a[0]: a[1] for a in AREAS}
    for name in sorted(names, key=lambda n: -count[n]):
        top = sorted(((w, o) for (a, b), w in cross.items() for o in [b if a == name else a] if name in (a, b)), reverse=True)[:3]
        rows.append(f"| {name} | {what[name]} | {count[name]} | {', '.join(o for _, o in top) or '-'} |")
    OUT_MD.write_text("\n".join(rows) + "\n", encoding="utf-8")
    print(f"{len(names)} areas, {sum(count.values())} nodes grouped, {len(nodes) - sum(count.values())} left out; wrote {OUT_SVG.relative_to(ROOT)} and {OUT_MD.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
