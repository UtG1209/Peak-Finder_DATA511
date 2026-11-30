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

    # Draw the real graph as clusters: every node is a dot inside its area's halo, links are thin lines.
    centre = {  # areas sit left to right: data in, data and logic, the app; docs on top, tests and build below
        "Product rules": (300, 130), "Decisions and setup": (720, 130), "Round 2 plans": (1180, 140),
        "Hike catalogue and photos": (270, 370), "Data pipeline": (270, 620), "Pipeline checks": (270, 890),
        "Data contract": (720, 350), "Models": (720, 590), "Shared logic": (720, 890),
        "Explore screen": (1150, 350), "Hike page": (1150, 610), "About and states": (1150, 860),
        "3D walks and clips": (1480, 400), "Shared UI": (1480, 720),
        "Browser tests": (500, 1090), "Build, CI and checks": (1000, 1090),
    }
    for i, name in enumerate(n for n in names if n not in centre):  # a new area still gets a place
        centre[name] = (200 + 220 * i, 1230)
    W, H = 1700, 1260
    radius = {k: 7 * math.sqrt(count[k]) + 25 for k in names}
    by_area = defaultdict(list)
    for nid, a_ in area.items():
        by_area[a_].append(nid)
    full = nx.Graph()
    full.add_nodes_from(area)
    for e in links:
        if e["source"] in area and e["target"] in area and e["source"] != e["target"]:
            full.add_edge(e["source"], e["target"])
    xy: dict[str, tuple[float, float]] = {}
    for name in names:
        sub = full.subgraph(by_area[name])
        p = nx.spring_layout(sub, seed=3, k=1.2 / math.sqrt(max(len(sub), 1)), iterations=120)
        cx, cy = centre[name]
        # keep each dot's direction from the layout but spread distances evenly, so a cluster fills its disc
        order = sorted(p, key=lambda n: math.hypot(*p[n]))
        for rank, nid in enumerate(order):
            x, y = p[nid]
            ang = math.atan2(y, x) + 0.45 * math.sin(rank * 12.9898)  # fan out leaves that share a hub
            r = radius[name] * 0.95 * math.sqrt((rank + 1) / len(order)) * (0.82 + 0.18 * abs(math.sin(rank * 78.233)))
            xy[nid] = (cx + r * math.cos(ang), cy + r * math.sin(ang))
    col = {name: COLOURS[idx[name] % len(COLOURS)] for name in names}
    deg = dict(full.degree())

    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="Peak Finder repo: 16 areas, each a cluster of code symbols and concepts">',
             "<title>Peak Finder: areas of the repo, each cluster is a folder or topic</title>",
             '<defs>' + "".join(f'<radialGradient id="g{idx[n]}"><stop offset="0" stop-color="{col[n]}" stop-opacity="0.30"/><stop offset="0.7" stop-color="{col[n]}" stop-opacity="0.10"/><stop offset="1" stop-color="{col[n]}" stop-opacity="0"/></radialGradient>' for n in names) + '</defs>',
             '<style>text{font-family:Inter,Helvetica,Arial,sans-serif}.n{font-size:21px;font-weight:700;fill:#faf9f5;paint-order:stroke;stroke:#10131a;stroke-width:6px;stroke-linejoin:round}.c{font-size:14px;fill:#c9c6bd;paint-order:stroke;stroke:#10131a;stroke-width:5px;stroke-linejoin:round}.k{font-size:13px;fill:#9aa3b0;letter-spacing:2px}</style>',
             f'<rect width="{W}" height="{H}" rx="18" fill="#10131a"/>']
    for name in names:  # halos
        cx, cy = centre[name]
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="{radius[name] * 1.3:.0f}" fill="url(#g{idx[name]})"/>')
    cross_lines, inside_lines = [], defaultdict(list)
    for u, v in full.edges:
        (x1, y1), (x2, y2) = xy[u], xy[v]
        seg = f'M{x1:.0f} {y1:.0f}L{x2:.0f} {y2:.0f}'
        if area[u] == area[v]:
            inside_lines[area[u]].append(seg)
        else:
            cross_lines.append(seg)
    parts.append(f'<path d="{"".join(cross_lines)}" stroke="#aab4c4" stroke-opacity="0.10" stroke-width="0.7" fill="none"/>')
    for name, segs in inside_lines.items():
        parts.append(f'<path d="{"".join(segs)}" stroke="{col[name]}" stroke-opacity="0.40" stroke-width="0.8" fill="none"/>')
    for name in names:
        dots = "".join(f'<circle cx="{xy[n][0]:.0f}" cy="{xy[n][1]:.0f}" r="{1.9 + 0.55 * math.sqrt(deg.get(n, 0)):.1f}"/>' for n in by_area[name])
        parts.append(f'<g fill="{col[name]}" fill-opacity="0.95">{dots}</g>')
    for name in names:
        cx, cy = centre[name]
        ty = cy + radius[name] * 1.18 + 10 if radius[name] < 70 else cy + 6
        parts.append(f'<text class="n" x="{cx}" y="{ty:.0f}" text-anchor="middle">{name}</text>')
        parts.append(f'<text class="c" x="{cx}" y="{ty + 20:.0f}" text-anchor="middle">{count[name]} items</text>')
    for x, label in ((270, "DATA IN"), (720, "DATA AND LOGIC"), (1150, "THE APP"), (1480, "EXTRAS")):
        parts.append(f'<text class="k" x="{x}" y="232" text-anchor="middle">{label}</text>')
    parts.append(f'<text class="c" x="26" y="{H - 20}">One dot = a function, component or concept. A line = a link (call, import, reference). Colour and cluster = the area of the repo.</text>')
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
