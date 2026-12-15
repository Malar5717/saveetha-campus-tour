# Saveetha campus tour

Open [index.html](index.html) in a WebGL 2 browser. The bundled tour runs offline. It starts above Saveetha Engineering College, the curved glass building. The university view shows the SIMATS Engineering lattice building. These names follow the campus owner's identification. Older public photos show different signs.

## Start here

[Student guide and code standards](CONTRIBUTING.md) · [Available tasks](ROADMAP.md) · [Project rules and module map](AGENTS.md)

Choose one task and confirm it with the maintainer. You can help with tests, photos or documentation without changing the model. Work on a separate branch and send it for review. Only the maintainer merges changes and deploys the site.

### Run the tour

Open the checked-in `index.html` in Chrome or Edge for a quick look. To edit the project, install Node.js and npm, then run the following from the repository root.

```sh
npm ci
npm run build
npm test
npm run smoke
```

Open the rebuilt `index.html`. The local research archive is optional. The browser checks use Chrome or Edge and write captures to `tests/out/`. Set `CHROME` to your browser executable if needed. A skipped run does not verify WebGL or real phone performance.

This source tree excludes all reference images, screenshots and private packs. Use authorized local files only.

## Explore

For the Engineering College review, expand **Compare model revisions** in the local photo panel. This shows saved views from before and after the Engineering pass. Select the comparison link for all 15 stops and three additional aerial views. The gate and lobby cameras changed between revisions. The photos show features and finishes from different angles, so they cannot establish exact dimensions. The comparison images are stored under `local-references/sec-pass` and stay local.

Choose **First-floor gallery** to walk along the upper passage. The footage shows the gallery and garden but does not establish the route between them, so the model omits the former courtyard staircase. The entrance steps and side ramp are visible in the college tour. Their widths, slopes and landing depth are estimates.

In aerial mode, right-drag, Shift-drag or slide two fingers to pan across the ground. Toggle the four-arrow button to pan with a regular drag or one finger. Toggle it again to orbit. Reset restores the selected viewpoint and orbit controls.

Open the root `index.html` from disk and choose **Reference photos** or press **R**. Select **Pick a spot in 3D** and click or tap a visible surface. The tour matches the first surface hit to a nearby reference area. These matches are approximate. You can also choose an area from the panel without moving the camera. Click a photo to enlarge it inside the tour, choose **Original** for the full file or use a timestamp to open the video. The panel needs `src/references.js` and the private `local-references` folder alongside the tour. Both stay off the public site.

Choose Campus to see both landmarks. Select an aerial label or use the buttons to change buildings. Drag to orbit and scroll or pinch to zoom. The reset button restores the starting angle. Keyboard shortcuts 1, 2 and 3 select the overview, university and college respectively.

Use **Explore grounds** to jump to the rectangular wing, palm avenue and buses, the Petrol bunk bus yard, seating court or university courtyard. Select **Walk here** or **Walk to entrance** to descend. Move with WASD or the arrow keys and hold Shift to run. Drag to look, or use the mouse when pointer lock is active. On a phone, drag on the left to move and on the right to look. Select Aerial view or press V to return.

**College lobby**, **Orange courtyard** and **Garden courtyard** open at eye level from **Explore grounds**. These stops also work with `?focus=lobby`, `?focus=orangeCourt` and `?focus=greyCourt`. The corridor ends at a window. Use the selector to enter the courtyards because the footage does not establish a continuous route into them.

## What is reconstructed

The curved building uses the tour footage for the entrance board, lobby display cases, tiled floor, gallery railings, raised planting beds and the engineering canteen canopy. The assignment of the orange and grey elevations to specific roof openings is approximate. The gate lies on the straight approach to the curved entrance. Its distance from the building is estimated, and the footage does not establish a dedicated car park beside it.

The building massing, lattice, entrance details, planted areas and pond use photographic and aerial references. These are hand-modelled estimates. The connecting road is walkable but its exact course is unconfirmed. The college rear, building heights, surroundings and vegetation contain approximations. Surrounding blocks follow satellite imagery captured in March 2026, traced by eye to within about 8 m. Their storey counts come from photos where one exists and are otherwise guesses. The SCAD rows and raised glazed end use the 2022 drone photograph and the March 2026 roof image; the end pavilion dimensions, position, and internal structure are estimates. The western solar-roof blocks and the two hostel sites are unsigned where the sources do not establish a name. The houses east of campus fill the traced plot layout, so each house position is approximate. You can walk through the open college doors into the lobby and down the corridor. The interior layout is an assumption, not a survey. The reference collections are private research materials and are excluded from the website.

The browser generates grass and paving textures procedurally.

A university aerial photograph informed the arrival loop and fountain. Local references R09–11, R17, R40 and R44–46 informed the palm rows, red benches, kiosk, courtyard and entry details. The exact placement and number of vehicles, furniture, lights and individual plants are estimates.

## Engineering photo walk

Open the built page with ?walk=1. All 14 stops work without a photo pack. Choose an authorized local pack to display optional references. On a shared phone remove photos after use. Export notes separately.
