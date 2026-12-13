"""Exploration charts for the report, from current app data. Run: .venv/bin/python Report/explore_figures.py"""
import json
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DATA, OUT = ROOT / "app/public/data", ROOT / "Report/latex/figures"
j = lambda n: json.loads((DATA / f"{n}.json").read_text())
H, M, T, C = j("hikes"), j("hike_month"), j("travel"), j("cost")
DIFF = {"easy": "#0f7a6e", "moderate": "#946400", "hard": "#6a4cc4"}
legend = [Line2D([], [], marker="^", ls="", color=c, ms=9, label=d.title()) for d, c in DIFF.items()]
plt.rcParams.update({"font.size": 11, "axes.spines.top": False, "axes.spines.right": False, "legend.frameon": False})
for h in H:
    h["short"] = h["name"].split(",")[0].split(" (")[0].split(" to ")[0][:22]
    h["rt"] = h["length_mi"] * (2 if h["length_type"] == "one-way" else 1)
    h["score"] = (2 * h["gain_ft"] * h["rt"]) ** 0.5

def save(fig, name):
    fig.tight_layout(); fig.savefig(OUT / f"{name}.png", dpi=200); plt.close(fig)

# difficulty score of every hike against the two class lines
fig, ax = plt.subplots(figsize=(7, 6))
s = sorted(H, key=lambda h: h["score"])
ax.scatter([h["score"] for h in s], range(len(s)), marker="^", s=70, color=[DIFF[h["difficulty"]] for h in s], zorder=3)
ax.set_yticks(range(len(s)), [h["short"] for h in s], fontsize=9)
for x in (50, 100): ax.axvline(x, color="#777", ls="--", lw=1)
ax.set_xlabel("difficulty score = sqrt(2 x gain in ft x round-trip miles)"); ax.legend(handles=legend, loc="lower right")
save(fig, "eda1")

# every route's shape on one scale, easiest first
fig, axes = plt.subplots(4, 6, figsize=(9, 7.7), sharex=True, sharey=True)
for ax, h in zip(axes.flat, s):
    p = json.loads((DATA / f"profiles/{h['id']}.json").read_text()); pts = np.array(p["points"], float)
    d, e, c = pts[:, 0] * p["scale"] / 1609.34, (pts[:, 1] - pts[0, 1]) * 3.281, DIFF[h["difficulty"]]
    ax.fill_between(d, e, 0, color=c, alpha=.25, lw=0); ax.plot(d, e, color=c, lw=1.5); ax.set_title(h["short"][:17], fontsize=8.5)
    ax.tick_params(labelsize=8)
fig.supxlabel("miles from the trailhead", fontsize=10); fig.supylabel("feet above the trailhead", fontsize=10)
save(fig, "eda2")

# crowd season of each park
parks = {}
codes = {h["id"]: h["park_code"] for h in H}
for r in M: parks.setdefault(codes[r["hike_id"]], {})[r["month"]] = r["crowd_level"]
order = sorted(parks, key=lambda p: (max(parks[p], key=parks[p].get), p))
fig, axes = plt.subplots(3, 6, figsize=(9, 5), sharex=True, sharey=True)
for ax, p in zip(axes.flat, order):
    v = [parks[p][m] for m in range(1, 13)]
    ax.fill_between(range(1, 13), v, color="#2f6f4a", alpha=.25, lw=0); ax.plot(range(1, 13), v, color="#2f6f4a")
    ax.set_title(p, fontsize=10); ax.set_xticks([1, 4, 7, 10], list("JAJO")); ax.tick_params(labelsize=8)
fig.supylabel("visits, share of the park's busiest month", fontsize=10)
save(fig, "eda3")

# cost parts of a typical Q3 trip (mirrors app/src/models/cost.ts), median over the 10 home cities
mode = {(t["hike_id"], t["city"]): t["default_mode"] for t in T}
def parts(r):
    fly = mode[r["hike_id"], r["city"]] == "fly"
    a = [r["fare_one_way"] * 2 + r["car_per_day"] * 2 if fly else r["drive_mi"] * 2 / r["mpg"] * r["gas_per_gal"],
         r["lodging_per_night"] * 1.12, r["meals_per_day"] * 1.5, min(r["entry_fee_vehicle"], 80) + r["permit_fee"]]
    return a + [.15 * sum(a)]
rows = {h["id"]: np.median([parts(r) for r in C if r["hike_id"] == h["id"] and r["quarter"] == 3], axis=0) for h in H}
s = sorted(H, key=lambda h: rows[h["id"]].sum())
fig, ax = plt.subplots(figsize=(7, 6)); left = np.zeros(len(s))
for k, (lab, c) in enumerate(zip(["Transport", "Lodging", "Food", "Fees", "Buffer"], ["#3f6f86", "#8a6a2c", "#5f5a9c", "#3d7a63", "#cfc7b8"])):
    v = np.array([rows[h["id"]][k] for h in s]); ax.barh(range(len(s)), v, left=left, color=c, label=lab, height=.75); left += v
ax.set_yticks(range(len(s)), [h["short"] for h in s], fontsize=9)
ax.set_xlabel("typical Q3 trip, $ (1 person, 1 night)"); ax.legend(loc="lower right")
save(fig, "eda4")

share = [100 * rows[h["id"]][0] / rows[h["id"]][:4].sum() for h in H]
print("transport share %", round(min(share)), round(np.median(share)), round(max(share)))
print("peak months", sorted((max(v, key=v.get), k) for k, v in parks.items()))

# Figure 3 (fig2.png): month-by-month heatmaps, drawn for the full page width
by = {(r["hike_id"], r["month"]): r for r in M}
order = sorted(H, key=lambda h: (h["park_code"], h["name"]))
names = [f'{h["name"].split(",")[0].split(" (")[0][:28]}  ({h["park_code"]})' for h in order]
fig, axes = plt.subplots(1, 3, figsize=(11, 5.2), sharey=True)
for ax, key, label, cmap in zip(axes, ["tmax_p50", "crowd_level", "smoky_days"],
        ["Typical daily high (°F)", "Crowds (share of park's busiest month)", "Smoky days per month"], ["RdYlBu_r", "Blues", "Oranges"]):
    im = ax.imshow([[by[h["id"], m][key] for m in range(1, 13)] for h in order], aspect="auto", cmap=cmap)
    ax.set_xticks(range(12), list("JFMAMJJASOND"), fontsize=8.5); ax.set_yticks(range(len(order)), names, fontsize=8)
    ax.set_title(label, fontsize=10, fontweight="bold"); ax.tick_params(length=2)
    fig.colorbar(im, ax=ax, orientation="horizontal", pad=0.07, fraction=0.04).ax.tick_params(labelsize=8.5)
fig.text(0.005, 0.99, "Heat, crowds and smoke peak at different times", va="top", fontsize=13, fontweight="bold")
fig.text(0.005, 0.945, "One row per hike (grouped by park), one column per month. Typical values for 2015–2024 without 2020.", va="top", fontsize=9, color="#6b6a64")
fig.text(0.005, 0.008, "Sources: NOAA GHCN-Daily, NPS Visitor Use Statistics, EPA AirData.", fontsize=7.5, color="#85847f")
fig.tight_layout(rect=(0, 0.025, 1, 0.91))
fig.savefig(OUT / "fig2.png", dpi=300); plt.close(fig)

# data lineage diagram (flow.png), drawn at its printed size: one report column, 87 x 145 mm
from matplotlib.patches import FancyBboxPatch
fig = plt.figure(figsize=(3.43, 5.15)); ax = fig.add_axes([0, 0, 1, 1]); ax.axis("off"); ax.set_xlim(0, 100); ax.set_ylim(0, 150)
heads = ["Sources", "Pipeline\n(Python)", "Data files", "App\n(browser)"]
tints = ["#3f6f86", "#5f5a9c", "#8a6a2c", "#2f6f4a"]
rows = [  # one row per data family: source, script, file, use
    ["NOAA\ndaily\nweather", "ghcn.py\nhighs, wet,\nsnow and\nheat days", "hike_month\n.json\n24 hikes ×\n12 months", "match.ts\nmatch %,\nbest\nquarter"],
    ["EPA air\nquality,\nNPS visitor\ncounts", "epa_aqi.py,\nnps_visits.py\nsmoke days,\ncrowd level", "hike_month\n.json\n(same file)", "Month chart\nand quarter\ncards"],
    ["NPS trail\npages,\nUSGS\nheights", "hikes.py\nfacts and\ndifficulty", "hikes.json\n24 hikes", "twins.ts\nsimilar\nhikes"],
    ["Open-\nStreetMap,\nterrain\ntiles", "profiles.py\nroute point\nevery 10 m", "profiles/\n24 files", "checkpoints.ts\nwalking\ntimes"],
    ["OpenRoute-\nService,\nairport\nlist", "travel.py\ndrive and\nfly hours", "travel.json\n240 rows", "Travel time\nfilter"],
    ["DOT, GSA,\nEIA, EPA,\nAvis, Hertz,\nNPS fees", "cost.py\nunit prices", "cost.json\n960 rows", "cost.ts\ntrip cost"],
]
w, gx, h, gy = 22.6, 3.0, 20.6, 2.4
for i, (head, c) in enumerate(zip(heads, tints)):
    x = 0.4 + i * (w + gx)
    ax.text(x + w / 2, 144, head, ha="center", va="center", fontsize=7.5, fontweight="bold", color=c, linespacing=1.15)
    for k, row in enumerate(rows):
        y = 137 - k * (h + gy) - h
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=1.6", fc=c + "14", ec=c, lw=.8))
        ax.text(x + w / 2, y + h / 2, row[i], ha="center", va="center", fontsize=5.8, color="#1c1c1a", linespacing=1.25)
        if i < 3:
            ax.annotate("", (x + w + gx, y + h / 2), (x + w, y + h / 2), arrowprops=dict(arrowstyle="-|>", color="#55554f", lw=.8, mutation_scale=7, shrinkA=0, shrinkB=0))
fig.savefig(OUT / "flow.png", dpi=400); plt.close(fig)

# difficulty curves (curves.png): points on one curve gain = score^2 / (2 x miles) share a score
with plt.rc_context({"font.size": 8}):
    fig, ax = plt.subplots(figsize=(3.43, 2.7))
    x = np.linspace(.3, 21, 400)
    for s_, ls_ in ((50, ":"), (100, "--")):
        ax.plot(x, s_ ** 2 / (2 * x), color="#555", lw=1, ls=ls_)
    for h in H:
        over = (h["difficulty"] == "hard") != (h["score"] >= 100)
        ax.scatter(h["rt"], h["gain_ft"], marker="D" if over else "^", s=30, color=DIFF[h["difficulty"]], zorder=3)
        if over: ax.annotate("The Narrows\n(set to Hard)", (h["rt"], h["gain_ft"]), (10.6, 1150), fontsize=7, arrowprops=dict(arrowstyle="-", color="#888", lw=.7))
    ax.set_xlim(0, 21); ax.set_ylim(0, 5300); ax.set_xlabel("round-trip length (miles)"); ax.set_ylabel("elevation gain (ft)")
    keys = [Line2D([], [], marker="^", ls="", color=c, ms=6, label=d.title()) for d, c in DIFF.items()]
    keys += [Line2D([], [], color="#555", lw=1, ls=ls_, label=f"score {v}") for v, ls_ in ((100, "--"), (50, ":"))]
    ax.legend(handles=keys, loc="center right", bbox_to_anchor=(1, .55))
    fig.tight_layout(pad=.4); fig.savefig(OUT / "curves.png", dpi=300); plt.close(fig)
