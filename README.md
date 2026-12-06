# The last glaciers of the Pyrenees, 3D, 1850 → 2050

**Live demo: https://bertrandxipi.github.io/glaciers-pyrenees-3d/** (FR / EN / ES) · [key figures (EN)](https://bertrandxipi.github.io/glaciers-pyrenees-3d/chiffres.en.html)

![Aneto glacier in 3D, 2024](docs/preview.png)

The retreat of the Pyrenean glaciers (Aneto, Monte Perdido, Ossoue, Maladeta, Oulettes de Gaube) as an interactive
3D diorama. The whole range went from **2,060 ha and 52 glaciers in 1850 to 143 ha in 2023**, heading to zero in the
2030s. Inspired by @milos_gis's Mer de Glace reconstruction, made for the mountains I live next to.

- Time slider 1850 → 2050 with playback; dots on the timeline show what is measured (full), estimated (hollow), projected (orange).
- "Ghost of 1850": the lost ice volume in glass; lost-thickness colour mode; before/after wipe; cinematic fly-over.
- Every value carries its **source and status** (published measurement, derived, project estimate, published projection).
- Embeddable press module (no 3D, ~15 kB JS), key-figures pages with quotable sentences, sources and method page.
- Full keyboard navigation, ARIA live figures, reduced-motion support.

**Stack**: Three.js, esbuild · Python pipeline (IGN LiDAR HD 1 m, IGN España MDT05, OSM outlines) that rebuilds ice
extent and thickness each year, calibrated on published areas · headless Chrome + ffmpeg for 9:16 videos ·
11 pytest + 5 browser tests. Sources and licences: [SOURCES.md](SOURCES.md).

## How it was made: human brief, AI hands

1. **The idea** came from my research feed (I keep notes on striking data-viz work). I picked it because it could be
   made *here*, for the place I live, with open data only.
2. **The brief is mine**: goal, data sources to use, deliverables, and non-negotiable rules: every number sourced or
   explicitly marked as an estimate, open data fetched anonymously, accessibility and mobile performance, tests,
   nothing published by the agent. It is kept as written in [`docs/BRIEF.fr.md`](docs/BRIEF.fr.md).
3. **A Claude Code agent ran it autonomously** in one long session, logging every choice it made on its own in
   [`RAPPORT-CLOUD.md`](RAPPORT-CLOUD.md) under "decisions to validate".
4. **Then I reviewed**: checked the figures and the rendering, kept or overturned the decisions, and decided what goes public.

The agent did hours of plumbing in one go. The taste, the constraints and the final call stay human.

Licence: code MIT; texts and renders CC BY 4.0; data under their own licences (see SOURCES.md).
