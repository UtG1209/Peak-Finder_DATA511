"""Report figures, drawn from app/public/data. Run from anywhere: python Report/figures.py"""
import json
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "Report/latex/figures"
load = lambda n: json.loads((ROOT / f"app/public/data/{n}.json").read_text())
hikes, rows = load("hikes"), load("hike_month")
by = {(r["hike_id"], r["month"]): r for r in rows}
order = sorted(hikes, key=lambda h: (h["park_code"], h["name"]))
names = [f'{h["name"].split(",")[0].split(" (")[0][:28]}  ({h["park_code"]})' for h in order]
M = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
BLUE, ORANGE, PURPLE, GREY, RED = "#2a78d6", "#e8662c", "#5b4bd0", "#9a9a98", "#e34948"
BG = "#fcfcfb"
plt.rcParams.update({"figure.facecolor": BG, "axes.facecolor": BG, "savefig.facecolor": BG, "font.size": 9,
                     "axes.spines.top": False, "axes.spines.right": False, "axes.edgecolor": "#c3c2b7",
                     "axes.grid": True, "grid.color": "#e6e5e0", "grid.linewidth": 0.6, "axes.axisbelow": True})

def finish(fig, file, title, sub, source):
    h = fig.get_figheight()
    fig.text(0.01, 1 - 0.10 / h, title, ha="left", va="top", fontsize=12, fontweight="bold")
    fig.text(0.01, 1 - 0.36 / h, sub, ha="left", va="top", fontsize=8.5, color="#6b6a64")
    fig.text(0.01, 0.06 / h, source, ha="left", va="bottom", fontsize=7, color="#9a9a98")
    fig.tight_layout(rect=(0, 0.24 / h, 1, 1 - 0.58 / h))
    fig.savefig(OUT / file, dpi=220); plt.close(fig)

# 1. coverage of conditions: three heatmaps side by side
fig, axes = plt.subplots(1, 3, figsize=(11, 5.6), sharey=True)
for ax, key, label, cmap in zip(axes, ["tmax_p50", "crowd_level", "smoky_days"],
        ["Typical daily high (°F)", "Crowds (share of park's busiest month)", "Smoky days per month"], ["RdYlBu_r", "Blues", "Oranges"]):
    im = ax.imshow([[by[h["id"], m][key] for m in range(1, 13)] for h in order], aspect="auto", cmap=cmap)
    ax.set_xticks(range(12), [m[0] for m in M]); ax.set_yticks(range(len(order)), names, fontsize=7.5)
    ax.set_title(label, fontsize=9, fontweight="bold"); ax.grid(False)
    fig.colorbar(im, ax=ax, orientation="horizontal", pad=0.07, fraction=0.04)
finish(fig, "fig-conditions.png", "Heat, crowds and smoke peak at different times",
       "One row per hike (grouped by park), one column per month. Typical values for 2015–2024 without 2020.",
       "Sources: NOAA GHCN-Daily, NPS Visitor Use Statistics, EPA AirData.")

# 2. first attempt: all 23 temperature lines in one chart
fig, ax = plt.subplots(figsize=(5.2, 4))
for h in order:
    ax.plot(range(12), [by[h["id"], m]["tmax_p50"] for m in range(1, 13)], lw=1, label=h["park_code"])
ax.set_xticks(range(12), [m[0] for m in M]); ax.set_ylabel("typical high (°F)")
finish(fig, "fig-spaghetti.png", "Set aside: 23 lines on one axis", "Individual hikes cannot be followed or compared.", "Source: NOAA GHCN-Daily.")

# 3. effort
fig, ax = plt.subplots(figsize=(5.2, 4))
for d, mk, c in (("easy", "o", "#3a9e9a"), ("moderate", "s", "#b8861f"), ("hard", "^", PURPLE)):
    s = [h for h in hikes if h["difficulty"] == d]
    ax.scatter([h["length_mi"] for h in s], [h["gain_ft"] for h in s], marker=mk, color=c, label=d, s=40)
ax.set_xlabel("length (miles)"); ax.set_ylabel("elevation gain (ft)"); ax.legend(frameon=False, title="difficulty")
finish(fig, "fig-effort.png", "Length against gain", "23 hikes; shape and colour show difficulty.", "Source: National Park Service pages.")

# 4. station heat vs modelled heat (figures recorded in docs/ai-vs-data-check.md)
fig, ax = plt.subplots(figsize=(5.2, 2.6))
vals = [("NOAA station", 13.0, BLUE), ("ERA5 reanalysis", 4.2, GREY), ("ERA5-Land", 1.5, GREY)]
ax.barh([v[0] for v in vals], [v[1] for v in vals], color=[v[2] for v in vals]); ax.invert_yaxis()
for i, v in enumerate(vals): ax.text(v[1] + 0.2, i, f"{v[1]}", va="center")
ax.set_xlabel("days at or above 100°F per August, Springdale, 2015–24")
finish(fig, "fig-heat-source.png", "A modelled source misses canyon heat", "Why temperatures come from stations.", "Source: project check of October 2026.")

# 5. robustness: how the match result moves when the tolerances are halved or increased
def quarter(h, q):
    m = [by[h["id"], i] for i in range(3 * q - 2, 3 * q + 1)]
    return sum(r["tmax_p50"] for r in m) / 3, sum(r["smoky_days"] for r in m)

def score(h, q, k, band=(55, 80), smoke=3):
    t, s = quarter(h, q)
    ft = max(0, 1 - max(band[0] - t, t - band[1], 0) / (10 * k))
    fs = max(0, 1 - max(s - smoke, 0) / (5 * k))
    return 100 * (ft + fs) / 2, ft == 0 or fs == 0

ks = [0.5, 1.0, 1.5]
fits = {k: [sum(not score(h, q, k)[1] for h in hikes) for q in range(1, 5)] for k in ks}
best = {k: [max(range(1, 5), key=lambda q: score(h, q, k)[0]) for h in hikes] for k in ks}
same = {k: sum(a == b for a, b in zip(best[k], best[1.0])) for k in ks}
TOL_COLOURS = ["#a9c8ef", BLUE, "#16467d"]
TOL_LABELS = ["half tolerance", "chosen tolerance", "1.5 × tolerance"]
fig, (ax, ax2) = plt.subplots(1, 2, figsize=(9, 3.4), gridspec_kw={"width_ratios": [3, 1.15]})
for j, (k, c, lab) in enumerate(zip(ks, TOL_COLOURS, TOL_LABELS)):
    x = [i + (j - 1) * 0.26 for i in range(4)]
    ax.bar(x, fits[k], width=0.24, color=c, label=lab)
    for xi, v in zip(x, fits[k]): ax.text(xi, v + 0.2, v, ha="center", fontsize=8)
ax.set_xticks(range(4), ["Q1 Jan–Mar", "Q2 Apr–Jun", "Q3 Jul–Sep", "Q4 Oct–Dec"]); ax.set_ylabel(f"hikes that fit (of {len(hikes)})")
ax.legend(frameon=False, ncol=3, loc="upper left", fontsize=8); ax.set_ylim(0, 31)
ax.set_title("(a) Hikes that fit, by quarter", loc="left", fontsize=9)
changed = [ks[0], ks[2]]
ax2.barh([TOL_LABELS[0], TOL_LABELS[2]], [same[k] for k in changed], color=[TOL_COLOURS[0], TOL_COLOURS[2]], height=0.5)
for i, k in enumerate(changed): ax2.text(same[k] - 0.4, i, f"{same[k]} of {len(hikes)}", ha="right", va="center", fontsize=8, color="white" if k == ks[2] else "black")
ax2.invert_yaxis(); ax2.set_xlim(0, len(hikes)); ax2.set_xticks(range(0, len(hikes) + 1, 6)); ax2.set_xlabel("hikes")
ax2.set_title("(b) Best quarter same as\nat the chosen tolerance", loc="left", fontsize=9)
finish(fig, "fig3.png", "Does the result depend on the tolerance?", "Limits: typical high 55–80°F and at most 3 smoky days.", "Source: application data, match formula of the application.")
print("fits", fits)
print("best-quarter same as chosen: half", sum(a == b for a, b in zip(best[0.5], best[1.0])), "x1.5", sum(a == b for a, b in zip(best[1.5], best[1.0])))
print("smoky max", max(r["smoky_days"] for r in rows))

# 6. workflow flowchart
steps = [
 ("01  Advice check", "Can the advice be trusted?", ["8 questions to AI assistants, checked against official data", "Station weather beats modelled weather for canyon heat"], "Set aside: modelled weather; treating every bad-air day as smoke", "Official sources only"),
 ("02  Paper prototype", "What should the screens be?", ["Explore: filter rail, map of peaks, spin the wheel", "Hike page: elevation sketch, 3D walk, cost by quarter"], "Set aside: cost as a pie chart", "Two screens fixed"),
 ("03  Data contract and models", "What does the app read?", ["Shapes agreed first, with placeholder data", "Match, walking time and cost as tested pure functions"], "Fixed: one noisy 4:1 slope step produced a 90 hour walk", "Contract and models"),
 ("04  Interface", "Can a person answer it?", ["Guided start, ranked list, linked hike page", "Hike page versions 2 to 6"], "Set aside: blue full-bleed hero; pinned photo wipe", "Design v6"),
 ("05  Real data and walks", "Is every number sourced?", ["Pipeline replaces placeholders source by source", "3D walks built by one checked process"], "Removed: two hikes without a station or air monitor", "23 hikes"),
 ("06  Checks", "Does it hold up?", ["Known answers, accessibility, keyboard, phone layout", "Every hike page swept at each quarter"], "Fixed: overlapping chart labels", "Published site"),
]
n = len(steps)
fig = plt.figure(figsize=(9, 10.4)); ax = fig.add_axes((0, 0, 1, 1)); ax.set_xlim(0, 100); ax.set_ylim(0, 116); ax.axis("off")
box = lambda x, y, w, h, fc, ec: ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.8", fc=fc, ec=ec, lw=1))
ax.text(2, 113, "Workflow: from a question about advice to the published site", fontsize=13.5, fontweight="bold")
ax.text(2, 110, "Blue = stage and its question; white = what was done; red = set aside or fixed; orange = outcome passed on", fontsize=8.5, color="#6b6a64")
for i, (name, q, done, drop, out) in enumerate(steps):
    top = 107 - i * 17.8
    box(2, top - 3.4, 68, 3.4, BLUE, BLUE); ax.text(3.5, top - 1.7, name, color="white", fontweight="bold", va="center", fontsize=10)
    ax.text(68.5, top - 1.7, q, color="white", style="italic", ha="right", va="center", fontsize=8.5)
    box(2, top - 10.4, 68, 6.6, "white", "#c9c8c0")
    for j, line in enumerate(done): ax.text(4, top - 5.8 - j * 2.7, f"{j + 1}.  {line}", fontsize=8.8, va="center")
    box(3, top - 14.2, 66, 3.2, "white", RED); ax.text(4.5, top - 12.6, drop, fontsize=8, va="center")
    box(76, top - 10.4, 22, 5.4, "#fdf0e9", ORANGE); ax.text(87, top - 7.7, out, ha="center", va="center", fontsize=8.8, fontweight="bold")
    ax.annotate("", xy=(75.8, top - 7.7), xytext=(70.2, top - 7.7), arrowprops=dict(arrowstyle="->", color=ORANGE))
    if i < n - 1: ax.annotate("", xy=(87, top - 22.8), xytext=(87, top - 10.6), arrowprops=dict(arrowstyle="->", color=ORANGE))
fig.savefig(OUT / "fig-workflow.png", dpi=200); plt.close(fig)
