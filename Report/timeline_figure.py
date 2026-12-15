"""Appendix figure: the project timeline. Run from anywhere: python Report/timeline_figure.py"""
from datetime import date
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.dates as mdates

O, N, D = (lambda d: date(2026, 10, d)), (lambda d: date(2026, 11, d)), (lambda d: date(2026, 12, d))
KINDS = {"Course deadline": ("#4a3aa7", "s"), "Design": ("#1baf7a", "D"),
         "Data and build": ("#2a78d6", "o"), "User testing": ("#eb6834", "*")}
C, G, B, T = KINDS
# (start, end, date label, event, kind)
E = [(O(26), O(27), "26–27 Oct", "Data check of AI answers", B),
     (O(29), None, "29 Oct", "First clickable prototype", G),
     (O(30), None, "30 Oct", "C0: Concept Pitch", C),
     (N(5), None, "5 Nov", "C1: Concept Proposal", C),
     (N(11), None, "11 Nov", "C2: Design Ideation", C),
     (N(11), N(12), "11–12 Nov", "Parks → single hikes; plan written", G),
     (N(12), None, "by 12 Nov", "Five Design-Sheets and brainstorms", G),
     (N(12), None, "by 12 Nov", "Cost data checked", B),
     (N(18), None, "18 Nov", "Test round 1: paper prototype", T),
     (N(18), None, "18 Nov", "C3: Design Evaluation and Report", C),
     (N(18), N(19), "18–19 Nov", "First live site", B),
     (N(24), None, "24 Nov", "Scope fixed: 23 hikes with 3D walks", G),
     (N(30), D(2), "30 Nov–2 Dec", "Every price sourced and dated", B),
     (D(3), None, "3 Dec", "Entry flow and random selector", B),
     (D(4), None, "4 Dec", "Instructor feedback applied", G),
     (D(6), None, "6 Dec", "Test round 2: live site", T),
     (D(7), None, "7 Dec", "3D map view removed", G),
     (D(8), None, "8 Dec", "Final design pass, bug fixes", B),
     (D(9), None, "9 Dec", "24 hikes in 18 parks", B),
     (D(14), None, "14 Dec", "C4: Concept Production", C)]

plt.rcParams.update({"font.size": 8, "savefig.facecolor": "#fcfcfb", "figure.facecolor": "#fcfcfb",
                     "axes.facecolor": "#fcfcfb"})
fig, ax = plt.subplots(figsize=(7.2, 3.7))
for y, (a, b, _, _, k) in enumerate(E):
    color, marker = KINDS[k]
    if b:
        ax.plot([a, b], [y, y], color=color, lw=3, solid_capstyle="round", zorder=2)
    ax.plot([a], [y], marker, color=color, ms=10 if k == T else 5.5, ls="none", zorder=3)
ax.set_yticks(range(len(E)), [f"{e[2]}   {e[3]}" for e in E], fontsize=7.5)
for tick, e in zip(ax.get_yticklabels(), E):
    if e[4] == T:
        tick.set_fontweight("bold")
ax.invert_yaxis()
ax.set_xlim(date(2026, 10, 25), date(2026, 12, 16))
ax.xaxis.set_major_locator(mdates.WeekdayLocator(byweekday=0))
ax.xaxis.set_major_formatter(mdates.DateFormatter("%-d %b"))
ax.grid(color="#e6e5e0", lw=0.6)
ax.set_axisbelow(True)
ax.tick_params(length=0)
for s in ax.spines.values():
    s.set_visible(False)
ax.legend(handles=[plt.Line2D([], [], color=c, marker=m, ls="none", ms=9 if k == T else 5.5, label=k)
                   for k, (c, m) in KINDS.items()],
          loc="lower center", bbox_to_anchor=(0.25, 1.0), ncol=4, frameon=False, fontsize=7.5)
fig.tight_layout()
fig.savefig(Path(__file__).resolve().parent / "latex/figures/timeline.png", dpi=250, bbox_inches="tight")
assert len(E) == 20
