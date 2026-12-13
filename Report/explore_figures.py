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
