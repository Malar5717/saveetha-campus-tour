---
name: blast-radius
description: Assess what a Saveetha campus change could break before review. Trace one affected behavior across modules and verify it with a test or reproducible observation.
---

# Check adjacent behavior

Start with the intended behavior and identify the most likely unintended effect. Follow the shared data or event into other consumers. Choose relevant checks from the [review guide](../../../CONTRIBUTING.md).

- Changed entrance geometry can block walking. Try both directions, the ramp and nearby spawn points. Compare the visual threshold to collision and floor heights.
- Changed planting can obstruct routes or increase draw calls. Repeat the same view and quality setting. Report counts separately from measured device performance.
- Changed guide controls can lose saved notes. Test reload, filters, photo removal and the same checklist IDs. Verify private assets stay outside the build.
- Changed contributor tooling can accept invalid work or reject valid edits. Exercise both cases locally with fixtures. Never post a real test comment or change a live issue without authorization.

Report the risk, steps, expected result, observed result and any gap. Name the exact branch or commit reviewed. Treat skipped checks as unverified.
