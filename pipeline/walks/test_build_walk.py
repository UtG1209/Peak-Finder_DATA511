"""Unit tests for the walk tooling. Standard library only:  python3 -m unittest discover -s pipeline/walks -v"""
import json
import tempfile
import unittest
from pathlib import Path

import build_walk as bw
import patch_walk_clouds as pwc
import patch_walk_credits as pcr
import patch_walk_end as pwe
import patch_walk_text as pwt

HTML = """<html><body>Spring Summer Autumn Winter
<a id="backToHike" href="/">Back to Test</a><div id="backTransition"></div><svg><g id="timeMarkers"></g></svg>
<script>const params = new URLSearchParams(location.search); const season = params.get('season');
const back = params.get('back'); const times = params.get('times');
const PROFILE = %s;
</script>
Imagery: USGS The National Map. Elevation: Terrain Tiles (Mapzen). (c) OpenStreetMap. Wikimedia Commons. Season view is illustrative.
<img src="photos/start.jpg"><img src="clouds/mass.webp"></body></html>"""


def points(n=40, step=10, gain=1.0):
    return [[-112.0 + i * 1e-4, 37.0 + i * 1e-4, i * step, 1000 + i * gain] for i in range(n)]


def make_walk(root: Path, html=None, photos=("start.jpg", "start_winter.jpg")):
    (root / "photos").mkdir(parents=True)
    (root / "clouds").mkdir()
    (root / "dem" / "13").mkdir(parents=True)
    (root / "img" / "13").mkdir(parents=True)
    (root / "dem" / "13" / "a.png").write_bytes(b"x")
    (root / "img" / "13" / "a.jpg").write_bytes(b"x")
    for p in photos:
        (root / "photos" / p).write_bytes(b"x")
    (root / "clouds" / "mass.webp").write_bytes(b"x")
    (root / "index.html").write_text(html or pwe.apply_fix(pcr.apply_fix(pwc.apply_fix(pwt.apply_fix(HTML % json.dumps(points()))))), encoding="utf-8")


HIKE = {"id": "t", "name": "Test", "park_name": "Test Park", "route_type": "out-and-back", "length_mi": 0.5, "length_type": "round-trip",
        "max_elev_ft": 3500, "trailhead": {"name": "TH", "lat": 37.0, "lon": -112.0}, "end": {"name": "End", "lat": 37.0039, "lon": -111.9961}}


class Helpers(unittest.TestCase):
    def test_haversine(self):
        self.assertAlmostEqual(bw.haversine_m(0, 0, 0, 1), 111195, delta=200)
        self.assertEqual(bw.haversine_m(37, -112, 37, -112), 0)

    def test_parse_profile_and_summary(self):
        pts = bw.parse_profile(HTML % json.dumps(points()))
        s = bw.route_summary(pts)
        self.assertEqual(s["length_m"], 390)
        self.assertAlmostEqual(s["gain_m"], 39.0)
        self.assertEqual(s["start"], (37.0, -112.0))

    def test_parse_profile_rejects_garbage(self):
        with self.assertRaises(ValueError):
            bw.parse_profile("<html>no profile here</html>")
        with self.assertRaises(ValueError):
            bw.parse_profile("const PROFILE = [[1,2,3]];")

    def test_credits_and_seasons(self):
        self.assertEqual(bw.missing_credits(HTML), [])
        self.assertIn("OpenStreetMap", bw.missing_credits(HTML.replace("OpenStreetMap", "")))
        self.assertEqual(bw.missing_seasons(HTML), [])
        self.assertIn("Winter", bw.missing_seasons(HTML.replace("Winter", "")))
        self.assertIn("?season= query parameter", bw.missing_seasons(HTML.replace("URLSearchParams", "")))

    def test_referenced_files(self):
        self.assertEqual(bw.referenced_files(HTML), ["clouds/mass.webp", "photos/start.jpg"])

    def test_referenced_files_sees_the_dynamic_cloud_preloader(self):
        html = HTML + "<script>im.src = 'clouds/' + n + '.webp';</script>"
        self.assertIn("clouds/cumulus.webp", bw.referenced_files(html))
        shared = html.replace("'clouds/'", "'../_shared/clouds/'")
        self.assertIn("../_shared/clouds/wisps.webp", bw.referenced_files(shared))

    def test_referenced_files_includes_shared_clouds(self):
        html = HTML.replace("clouds/mass.webp", "../_shared/clouds/mass.webp")
        self.assertEqual(bw.referenced_files(html), ["../_shared/clouds/mass.webp", "photos/start.jpg"])

    def test_season_photo_counts(self):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t) / "w"
            make_walk(d, photos=("start.jpg", "start_winter.jpg", "a_spring.jpg", "b_winter.jpg"))
            c = bw.season_photo_counts(d)
            self.assertEqual((c["base"], c["winter"], c["spring"], c["summer"]), (1, 2, 1, 0))

    def test_dir_stats(self):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t) / "w"
            make_walk(d)
            st = bw.dir_stats(d)
            self.assertEqual(st["files"], 6)
            self.assertGreater(st["bytes"], 0)


class Compare(unittest.TestCase):
    def test_pass_when_close(self):
        s = bw.route_summary(points())
        r = {c[0]: c[1] for c in bw.compare_with_hike(s, {**HIKE, "length_mi": 0.5})}
        self.assertEqual(r["start near trailhead"], "PASS")

    def test_far_start_fails(self):
        s = bw.route_summary(points())
        far = {**HIKE, "trailhead": {"name": "TH", "lat": 38.0, "lon": -112.0}}
        r = {c[0]: c[1] for c in bw.compare_with_hike(s, far)}
        self.assertEqual(r["start near trailhead"], "FAIL")

    def test_recorded_offset_warns_only_up_to_its_limit(self):
        s = bw.route_summary(points())
        far = {**HIKE, "trailhead": {"name": "TH", "lat": 38.0, "lon": -112.0}}
        for max_m, want in ((10_000_000, "WARN"), (301, "FAIL")):
            r = bw.compare_with_hike(s, far, {"start": {"max_m": max_m, "reason": "x"}})
            self.assertEqual(r[0][1], want)

    def test_length_ratio_warns_when_far_off(self):
        s = bw.route_summary(points())
        r = {c[0]: c[1] for c in bw.compare_with_hike(s, {**HIKE, "length_mi": 10})}
        self.assertEqual(r["length vs NPS"], "WARN")


class Profile(unittest.TestCase):
    def test_profile_shape_and_checkpoints(self):
        pts = points(n=400)  # 3.99 km
        s = bw.route_summary(pts)
        cfg = {"start": {"name": "Start"}, "end": {"name": "End"},
               "stops": [{"at": 0.01, "title": "Too close to start", "photo": "a"}, {"at": 0.5, "title": "Middle", "photo": "b"}, {"at": 0.999, "title": "Too close to end", "photo": "c"}]}
        out = bw.profile_json("w", cfg, s, pts, {**HIKE, "length_mi": 5})
        self.assertEqual([c["name"] for c in out["checkpoints"]], ["Start", "Middle", "End"])
        self.assertEqual(out["checkpoints"][0]["dist_m"], 0)
        self.assertEqual(out["checkpoints"][-1]["dist_m"], out["osm_length_m"])
        self.assertEqual(out["points"][0], [0, 1000.0])
        self.assertAlmostEqual(out["scale"], out["nps_length_m"] / out["osm_length_m"], places=3)
        self.assertEqual(out["checkpoints"][1]["photo"], "walks/w/photos/b.jpg")


class Verify(unittest.TestCase):
    def run_verify(self, html=None, legacy=False, budget=15, photos=("start.jpg",)):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t) / "w"
            make_walk(d, html=html, photos=photos)
            run = bw.Run("w", "t")
            bw.phase_verify(run, d, HIKE, legacy, budget)
            return run

    def test_good_walk_has_no_failures(self):
        run = self.run_verify()
        self.assertFalse(run.failed, [r for r in run.results if r.status == "FAIL"])

    def test_missing_referenced_photo_fails(self):
        run = self.run_verify(html=HTML % json.dumps(points()) + '<img src="photos/ghost.jpg">')
        self.assertTrue(run.failed)

    def test_missing_credit_fails(self):
        run = self.run_verify(html=(HTML % json.dumps(points())).replace("USGS", ""))
        self.assertTrue(run.failed)

    def test_size_budget_applies_to_new_walks_only(self):
        self.assertTrue(self.run_verify(budget=0.0000001).failed)
        self.assertFalse(self.run_verify(budget=0.0000001, legacy=True).failed)


class Manifest(unittest.TestCase):
    def test_real_manifest_is_consistent(self):
        m = bw.load_manifest()
        self.assertGreaterEqual(len(m["walks"]), 3)
        hikes = {h["id"]: h for h in json.loads((bw.DATA / "hikes.json").read_text())}
        for wid, w in m["walks"].items():
            self.assertTrue((bw.WALKS / wid / "index.html").exists(), wid)
            self.assertIn(w["hike_id"], hikes)
            self.assertTrue(hikes[w["hike_id"]]["featured"])
            self.assertEqual(hikes[w["hike_id"]]["walk_path"], f"walks/{wid}/")
        for h in hikes.values():
            if h["featured"]:
                self.assertIn(h["walk_path"].split("/")[1], m["walks"])

    def test_plan_has_every_phase(self):
        self.assertEqual({p[0][0] for p in bw.PLAN}, set("ABCDEF"))
        self.assertEqual(len({p[0] for p in bw.PLAN}), len(bw.PLAN))


class JuniStep(unittest.TestCase):
    """F1 (--juni) patches a new walk, and never fails the build."""

    def run_step(self, html):
        import patch_walk_juni as pj
        with tempfile.TemporaryDirectory() as d:
            wd = Path(d) / "new_walk"
            wd.mkdir()
            (wd / "index.html").write_text(html, encoding="utf-8")
            run = bw.Run("new_walk", "new-hike")
            bw.juni_step(run, wd, "new-hike", preflight=False)
            return run, (wd / "index.html").read_text(encoding="utf-8"), pj

    def test_kit_page_gets_patched(self):
        import patch_walk_juni as pj
        plain = pj.remove_fix((bw.WALKS / "angels_landing" / "index.html").read_text(encoding="utf-8"))
        run, out, _ = self.run_step(plain)
        self.assertEqual([r.status for r in run.results], ["PASS"])
        self.assertEqual(pj.apply_fix(out), out)
        self.assertIn(pj.START, out)

    def test_page_that_differs_is_a_warning_and_left_alone(self):
        html = "<html><body>not a kit page</body></html>"
        run, out, _ = self.run_step(html)
        self.assertEqual(run.results[0].status, "WARN")
        self.assertIn("DIFFERS", run.results[0].detail)
        self.assertEqual(out, html)
        self.assertFalse(run.failed)

    def test_missing_page_is_a_warning(self):
        run = bw.Run("x", "y")
        bw.juni_step(run, Path(tempfile.gettempdir()) / "no_such_walk_juni", "y", preflight=False)
        self.assertEqual(run.results[0].status, "WARN")
        self.assertFalse(run.failed)

    def test_plan_lists_the_juni_step(self):
        self.assertIn("F1", [p[0] for p in bw.PLAN])


try:
    import optimize_walk as ow  # needs Pillow and numpy; the CI job without them skips these tests
except ImportError:
    ow = None


@unittest.skipIf(ow is None, "Pillow/numpy not installed")
class OptimizePatch(unittest.TestCase):
    PAGE = ("<style>#cFar>div{background-image:url(clouds/wisps.webp)} #cMid>div{background-image:url(clouds/cumulus.webp)} "
            "#cNear>div{background-image:url(clouds/mass.webp)}</style><script>"
            "const dem = {tiles: [base + 'dem/{z}/{x}/{y}.png']}; const s = {tiles: [base + 'season/' + name + '/{z}/{x}/{y}.png']};"
            "const i = {tiles: [base + 'img/{z}/{x}/{y}.jpg']}; im.src = 'clouds/' + n + '.webp';</script>")

    def test_every_form_is_redirected(self):
        out, n = ow.patch_page(self.PAGE)
        self.assertNotIn(".png", out.replace("{y}.png", "X") if "{y}.png" in out else out)
        self.assertIn("dem/{z}/{x}/{y}.webp'", out)
        self.assertIn("'/{z}/{x}/{y}.webp'", out)
        self.assertIn("img/{z}/{x}/{y}.jpg'", out)  # imagery stays JPEG
        self.assertEqual(out.count("../_shared/clouds/"), 4)
        self.assertEqual(n, 3 + 1 + 2)

    def test_a_stray_cloud_reference_is_an_error(self):
        with self.assertRaises(SystemExit):
            ow.patch_page(self.PAGE + "<img src=\"photos/x.jpg\"><i style=\"x:url('clouds/other.webp')\">")



class WalkTextFix(unittest.TestCase):
    """The Back label space, the strip label overlap and the phone Back/HUD overlap (Plan 3 task 4)."""

    def real_pages(self):
        m = bw.load_manifest()
        return {wid: (bw.WALKS / wid / "index.html").read_text(encoding="utf-8") for wid in m["walks"]}

    def test_every_real_walk_has_the_fix(self):
        pages = self.real_pages()
        self.assertGreaterEqual(len(pages), 21)
        for wid, html in pages.items():
            self.assertIn('id="walkTextFix"', html, wid)
            # the Back button is inline-flex, so its text and name span need a gap or the space collapses
            self.assertRegex(html, r"#backToHike\s*\{[^}]*\bgap:", wid)
            # the strip's end label must not wrap, and the key label hides when it would collide
            self.assertRegex(html, r"#profile \.lab span\s*\{[^}]*white-space:\s*nowrap", wid)
            self.assertIn("#scoutLab[data-hidden]", html, wid)
            # on a phone the Back button is limited so it cannot run under the HUD chips
            self.assertRegex(html, r"@media\s*\(max-width:\s*640px\)\s*\{[^}]*#backToHike\s*\{[^}]*max-width", wid)
            # max-width must count the padding and border, and the label must stay on one line
            self.assertRegex(html, r"#backToHike\s*\{[^}]*box-sizing:\s*border-box", wid)
            self.assertRegex(html, r"#backToHike\s*\{[^}]*white-space:\s*nowrap", wid)

    def test_back_label_has_a_space_in_the_markup(self):
        for wid, html in self.real_pages().items():
            self.assertRegex(html, r'id="backToHike"[^>]*>[^<]*Back to <span>', wid)

    def test_verify_flags_a_page_without_the_fix(self):
        html = HTML % json.dumps(points())
        self.assertIn("layout fix", bw.missing_walk_navigation(html))
        self.assertNotIn("layout fix", bw.missing_walk_navigation(pwt.apply_fix(html)))

    def test_patch_is_idempotent_and_changes_only_text(self):
        html = HTML % json.dumps(points())
        once = pwt.apply_fix(html)
        self.assertEqual(pwt.apply_fix(once), once)
        self.assertEqual(once.count('id="walkTextFix"'), 1)
        # nothing else in the page changed: removing the injected blocks gives the original back
        self.assertEqual(pwt.remove_fix(once), html)

    def test_patch_works_on_a_page_with_no_closing_body_tag(self):
        html = "<html><body><script>var a = 1;</script>\n"
        once = pwt.apply_fix(html)
        self.assertTrue(once.startswith(html))
        self.assertEqual(once.count('id="walkTextFix"'), 1)
        self.assertEqual(pwt.apply_fix(once), once)
        self.assertEqual(pwt.remove_fix(once), html)

    def test_patch_replaces_an_older_version_of_itself(self):
        html = HTML % json.dumps(points())
        old = pwt.apply_fix(html).replace("gap:.35em", "gap:1px")
        self.assertEqual(pwt.apply_fix(old), pwt.apply_fix(html))

    def test_the_trail_kit_template_has_the_fix_for_future_walks(self):
        t = (bw.ROOT / "pipeline" / "trail_kit" / "template" / "template.html").read_text(encoding="utf-8")
        self.assertIn('id="walkTextFix"', t)


class SizeBudget(unittest.TestCase):
    def test_every_walk_including_the_legacy_three_is_within_the_budget(self):
        m = bw.load_manifest()
        budget = m["size_budget_mb"] * 1024 * 1024
        for wid in m["walks"]:
            with self.subTest(wid):
                size = bw.dir_stats(bw.WALKS / wid)["bytes"]
                self.assertLessEqual(size, budget, f"{wid} is {size / 1048576:.1f} MB; budget {m['size_budget_mb']} MB (optimize_walk.py)")


if __name__ == "__main__":
    unittest.main()
