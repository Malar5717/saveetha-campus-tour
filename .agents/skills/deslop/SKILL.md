---
name: deslop
description: Clean up a Saveetha campus contribution after implementation. Review only the task diff for unnecessary code, accidental churn and duplicated logic while preserving behavior.
---

# Clean the task diff

Follow the [contributor standards](../../../CONTRIBUTING.md). Inspect committed, staged and unstaged changes plus new files. Compare with the task base. In review-only mode, report findings without editing.

- Remove unused helpers, debug output and comments that restate the code. Keep comments explaining evidence, units and unusual browser behavior.
- Check for copied coordinates, duplicate materials, repeated work in animation frames and abstractions with no current use. Prefer existing helpers when they express the same behavior.
- Preserve browser fallbacks, input validation, privacy checks, stable IDs and seeded placement. Leave unrelated code and other contributors' edits alone.
- Edit source and rebuild generated output when needed. Rerun the affected checks. If a cleanup changes behavior, undo only that cleanup.

Report the concrete simplification and test result. A clean diff needs no artificial edits.
