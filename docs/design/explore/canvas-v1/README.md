# Explore review · canvas v1

Open `index.html` locally. The review bar switches between the three guided-start treatments, the selected-hike map, and the 3D dashboard; Theme switches light and dark. These are static compositions, not working app controls. The review bar is outside the proposed product screen.

- **A — Side card:** the guide is moved to the right on desktop, revealing more pins through the blurred map. On phone the card sits low to leave map above it.
- **B — Clear pins:** the map and pins are unblurred with the guide in the middle.
- **C — Current treatment:** the centered guide remains over the blurred map.
- **Map + tile:** a ruled rail, real map, selected hike, and photo-first tile. The phone view uses the existing bottom-sheet pattern.
- **3D dashboard:** the actual linked scene and charts are shown with a proposed editorial dashboard frame; on phone the app falls back to the 2D map because 3D is desktop-only.

The user selected **A** for the guided start: the desktop card sits on the right, and the phone card sits low so pins remain visible above it.

Screenshots are named `{a|b|c|map|3d}-{light|dark}-{1440x900|390x800}.png`. The `baseline*.png` files record the running app; `map-*`, `scene-*`, and `dashboard-*` without dimensions are captured source imagery. The map, 3D scene and dashboard are captures from the running app; figures and the Alum Cave photo/credit are from the app's Q1 baseline. The map/list values reflect wide-open limits and no home city. The image files are linked to the existing app tokens, fonts, and photo; keep the repository structure intact when opening this file.

Observed baseline: the guide is centered over a blurred map, the rail holds the controls, and starting reveals a map, legend, ranked list and a photo tile. The 3D view shows the same hikes with a linked quarter/month dashboard. The current work-in-progress banner is visible in the baseline captures. The mockups are design studies and do not propose removing that banner independently of the data plan.
