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
plt.rcParams.update({"font.size": 11, "axes.spines.top": False, "axes.spines.right": False, "legend.frameon": False})
for h in H:
    h["short"] = h["name"].split(",")[0].split(" (")[0].split(" to ")[0][:22]
    h["rt"] = h["length_mi"] * (2 if h["length_type"] == "one-way" else 1)
    h["score"] = (2 * h["gain_ft"] * h["rt"]) ** 0.5

# eda.png, drawn at its printed size (one column):
# top, every route on one scale in difficulty order; bottom, the parts of each hike's trip cost
s = sorted(H, key=lambda h: h["score"])
parks = {}
codes = {h["id"]: h["park_code"] for h in H}
for r in M: parks.setdefault(codes[r["hike_id"]], {})[r["month"]] = r["crowd_level"]

NAMES = {"General Sherman Tree": "General Sherman", "Clingmans Dome Tower": "Clingmans Dome", "Navajo Loop and Queen's Garden": "Navajo Loop",
         "Hidden Falls and Inspiration Point": "Hidden Falls", "Mount Washburn via Dunraven Pass": "Mount Washburn", "Cascade Pass to Sahale Glacier": "Sahale Glacier",
         "Longs Peak Keyhole Route": "Longs Peak", "Bright Angel Trail to Phantom Ranch": "Bright Angel", "Santa Elena Canyon": "Santa Elena",
         "Alum Cave to Mount LeConte": "Mount LeConte", "Highline Trail to Granite Park Chalet": "Highline"}
def label(h):
    n = h["name"].split(",")[0].split(" (")[0]
    return next((v for k, v in NAMES.items() if n.startswith(k.split(" to ")[0])), n)

# cost parts of a typical Q3 trip (mirrors app/src/models/cost.ts), median over the 10 home cities
mode = {(t["hike_id"], t["city"]): t["default_mode"] for t in T}
def parts(r):
    fly = mode[r["hike_id"], r["city"]] == "fly"
    a = [r["fare_one_way"] * 2 + r["car_per_day"] * 2 if fly else r["drive_mi"] * 2 / r["mpg"] * r["gas_per_gal"],
         r["lodging_per_night"] * 1.12, r["meals_per_day"] * 1.5, min(r["entry_fee_vehicle"], 80) + r["permit_fee"]]
    return a + [.15 * sum(a)]
rows = {h["id"]: np.median([parts(r) for r in C if r["hike_id"] == h["id"] and r["quarter"] == 3], axis=0) for h in H}

INK, MUTED = "#1c1c1a", "#6b6a64"
with plt.rc_context({"font.size": 7, "axes.edgecolor": "#c9c8c0", "axes.linewidth": .6}):
    fig = plt.figure(figsize=(3.43, 6.62))
    top, bot = fig.subfigures(2, 1, height_ratios=[1.12, 1], hspace=0)
    axes = top.subplots(6, 4, sharex=True, sharey=True, gridspec_kw=dict(left=.075, right=.99, top=.86, bottom=.085, hspace=.62, wspace=.1))
    for ax, h in zip(axes.flat, s):
        p = json.loads((DATA / f"profiles/{h['id']}.json").read_text()); pts = np.array(p["points"], float)
        d, e, c = pts[:, 0] * p["scale"] / 1609.34, (pts[:, 1] - pts[:, 1].min()) * 3.281, DIFF[h["difficulty"]]
        ax.fill_between(d, e, 0, color=c, alpha=.3, lw=0); ax.plot(d, e, color=c, lw=.8); ax.set_ylim(0, 5400)
        ax.set_title(label(h), fontsize=5.3, color=INK, pad=1, loc="left")
        ax.text(.99, .97, f"{h['score']:.0f}", transform=ax.transAxes, ha="right", va="top", fontsize=4.8, color=MUTED)
        ax.tick_params(labelsize=4.8, length=1.5, pad=1, colors=MUTED)
        ax.set_yticks([0, 2000, 4000], ["0", "2k", "4k"])
    top.text(0, .995, "a  Every route on one scale, easiest first", va="top", fontsize=7, fontweight="bold")
    top.text(0, .945, "Feet above the lowest point, by miles; number = difficulty score.", va="top", fontsize=5.3, color=MUTED)
    top.legend(handles=[Line2D([], [], marker="s", ls="", color=c, ms=4.5, label=d_.title()) for d_, c in DIFF.items()],
               loc="lower center", ncol=3, fontsize=5.5, handletextpad=.2, borderaxespad=0)

    t = sorted(H, key=lambda h: rows[h["id"]].sum())
    ax = bot.subplots(gridspec_kw=dict(left=.23, right=.95, top=.875, bottom=.105)); off = np.zeros(len(t))
    for k, (lab, c) in enumerate(zip(["Transport", "Lodging", "Food", "Fees", "Buffer"], ["#c0552f", "#0390a3", "#c28a14", "#7a4f9c", "#d8d2c4"])):
        v = np.array([rows[h["id"]][k] for h in t])
        ax.barh(range(len(t)), v, left=off, color=c, label=lab, height=.72, edgecolor="white", linewidth=.35); off += v
    for y, total in enumerate(off): ax.text(total + 15, y, f"${total:,.0f}", va="center", fontsize=4.6, color=INK)
    ax.set_yticks(range(len(t)), [label(h) for h in t], fontsize=4.9); ax.set_ylim(-.6, len(t) - .4)
    ax.set_xticks([0, 500, 1000, 1500], ["$0", "$500", "$1,000", "$1,500"]); ax.set_xlim(0, off.max() * 1.12)
    ax.tick_params(length=0, pad=1.5); ax.tick_params(axis="x", colors=MUTED, labelsize=4.8); ax.spines["left"].set_visible(False); ax.spines["bottom"].set_visible(False)
    ax.xaxis.grid(True, color="#e6e4dc", lw=.4); ax.set_axisbelow(True)
    bot.text(0, .995, "b  Transport is most of the cost", va="top", fontsize=7, fontweight="bold")
    bot.text(0, .94, "Typical Jul–Sep trip, 1 person, 1 night, median of 10 cities.", va="top", fontsize=5.3, color=MUTED)
    bot.legend(*ax.get_legend_handles_labels(), loc="lower center", ncol=5, fontsize=5.3, handlelength=.8, handletextpad=.3, columnspacing=.7, borderaxespad=0)
    fig.savefig(OUT / "eda.png", dpi=400); plt.close(fig)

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

# workflow diagram (flow.png), drawn at its printed size: one report column, one column wide
from matplotlib.patches import FancyBboxPatch
W, H_ = 100, 150
fig = plt.figure(figsize=(3.43, 4.98)); ax = fig.add_axes([0, 0, 1, 1]); ax.axis("off"); ax.set_xlim(0, W); ax.set_ylim(0, H_)
BLUE, RED, ORANGE = "#3b6fc4", "#c4473f", "#c4622d"
stages = [  # name, question, steps in order, set aside or corrected, outcome
    ("Choose hikes", "What can we cover?", ["Famous lower-48 national park hikes", "Each needs weather, air, visitor,", "trail and photo data"], ["Removed 2 hikes with bad travel data"], "24 hikes in\n18 parks"),
    ("Collect sources", "Where is it from?", ["NPS, NOAA, EPA, USGS, OpenStreetMap", "DOT, GSA, EIA, Avis, Hertz", "2015–2024, without 2020"], ["Set aside Open-Meteo: 1.5 August days of", "100\u2009°F or more at Zion, station had 13.0"], "Free, public,\npast data"),
    ("Clean and join", "Is it sound?", ["Nearest station within 50 km", "Smoke days kept apart from ozone", "Route points every 10 m, with height"], ["Fixed: map trails run short (scaled to NPS),", "and height spikes (smoothed and capped)"], "Checked in\nautomated tests"),
    ("Build data files", "What does the app read?", ["hikes, hike_month: 24 and 288 rows", "travel, cost: 240 and 960 rows", "profiles: one route per hike"], ["Two park roads the route service missed", "were filled from a second one"], "Static files,\nno live calls"),
    ("Score and show", "What should you do?", ["Match % against your own limits", "Difficulty, similar hikes, walking times", "Trip cost for your city and party"], ["Typical values only:", "no forecasts or price quotes"], "Where, when,\nhow much"),
]
def box(x, y, w, h, fc, ec, r=1.2):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}", fc=fc, ec=ec, lw=.7))
def text(x, y, t, size=5.6, color="#1c1c1a", **kw):
    ax.text(x, y, t, fontsize=size, color=color, va="center", **kw)
text(86, 147.6, "Outcome", 6.2, ORANGE, ha="center", fontweight="bold")
mids = []
for i, (name, q, steps, aside, out) in enumerate(stages):
    top = 145.6 - i * 29.4
    box(.4, top - 5, 71, 5, BLUE, BLUE)
    text(2, top - 2.5, f"{i + 1:02d}  {name}", 6.2, "white", fontweight="bold")
    text(70, top - 2.5, q, 5.4, "white", ha="right", style="italic")
    box(.4, top - 17.2, 71, 11.4, "white", "#c9c8c0")
    for k, t in enumerate(steps):
        text(2, top - 8.2 - k * 3.3, t)
    box(.4, top - 27, 71, 8.8, "white", RED)
    for k, t in enumerate(aside):
        text(2, top - 22.6 + (len(aside) - 1) * 1.55 - k * 3.1, t, 5.2, "#55554f")
    mid = top - 11.5; mids.append(mid)
    box(75, mid - 5, 23.6, 10, ORANGE + "14", ORANGE)
    text(86.8, mid, out, 5.5, ha="center", fontweight="bold", linespacing=1.3)
    arrow = dict(arrowstyle="-|>", color=ORANGE, lw=.9, mutation_scale=7, shrinkA=0, shrinkB=0)
    ax.annotate("", (75, mid), (71.4, mid), arrowprops=arrow)
    if i: ax.annotate("", (86.8, mid + 5), (86.8, mids[i - 1] - 5), arrowprops=arrow)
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
