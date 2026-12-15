# Contribute to the Saveetha campus tour

Students can contribute field observations, bug reports, tests, code and documentation. Start with the [roadmap](ROADMAP.md). Check the current task status with the maintainer before you change the model.

## One student or team per task

1. Pick one location or one problem. [Reserve one task](#reserve-one-task) before you spend time on it.
2. State the expected result, evidence and files you expect to touch. Coordinate changes to shared files such as `src/site.js`. Wait for the maintainer to confirm the scope.
3. For code, start a short branch from the latest default branch. Use a name such as `test/gallery-boundary`. For observations, send the field report privately. No code is required.
4. Test the change and share the branch with the maintainer. Address feedback in small follow-up commits. The maintainer decides when to merge and deploy. Do not push directly to `main`, force-push shared history or deploy a preview.

### Reserve one task

Search [open issues](https://github.com/Visalan-H/saveetha-campus-tour/issues) for the location and the problem. Check other names for the same place, recent comments and active branches. Use one issue per task and a single named lead per team. If someone already started, offer evidence on their issue or pick another task. Ask the maintainer to resolve overlapping issues before you proceed.

1. If nothing matches, open an issue with a short scope, expected result and likely files. Announce your plan before starting. Never include private photos or personal data.
2. On an open issue with no owner, post `/claim` as the entire comment from your own account. The workflow processes requests one at a time per issue. If you use an assistant, it must have your permission before it posts.
3. Refresh the issue and verify that **only your name** appears under Assignees. Wait for maintainer agreement on scope. A comment alone does not reserve the task. If the bot is unavailable, the issue has several owners or the request gets no reply, ask the maintainer to assign one lead manually. Do not begin until ownership is clear.
4. Share your branch name on the issue. Keep the assignment during review. For a handoff, leave progress, branch and remaining work in a comment, then post `/release` separately. Verify the assignment cleared. A maintainer can resolve an abandoned task. Close completed issues after merge.

The bot coordinates claims on one issue. It cannot detect duplicate tickets or block an edit on a student's computer. Only the assignee should use the task branch. Split independent work into distinct issues with agreed boundaries.

For example, two students might call the same task “canteen roof” and “white canopy supports.” Check both phrases before creating a ticket. If the scope overlaps, keep one lead.

### First code change

Install Git, Node.js with npm (Node 22 is a known working version), and Chrome or Edge with WebGL 2. With repository access, run these commands from your projects folder.

```sh
git clone https://github.com/Visalan-H/saveetha-campus-tour.git
cd saveetha-campus-tour
git switch -c test/gallery-boundary
npm ci
npm run build
npm test
npm run smoke
```

For later tasks, start from a clean working tree. Run `git switch main`, then `git pull --ff-only` and create a fresh branch. Open the root `index.html` in your browser. You can run the tour and tests without the local photo archive.

## Code standards

These conventions apply to new and edited code. Leave unrelated formatting alone.

- Write vanilla JavaScript with ES modules and explicit relative imports. Use two spaces, single quotes and semicolons. Prefer `const`. Use `let` for reassignment. Use camelCase for functions and variables, PascalCase for classes, and UPPER_SNAKE_CASE for shared constants.
- Name functions for what they do. Keep each function focused. Explain units, constraints and non-obvious decisions in comments. Avoid comments that repeat the code.
- Share dimensions between visible geometry, collision shapes and walk heights. Use metres, positive Y for height and X/Z for the ground. Use `blockToWorld` and `worldToBlock` for the rotated college. Do not copy coordinates into multiple modules.
- Reuse materials and geometry. Batch or instance repeated objects when practical. Use seeded randomness from `src/rng.js` for repeatable placement. Avoid per-frame allocations and scene rebuilds in the render loop.
- Preserve low, mid and high quality settings, keyboard and touch controls, and offline use. Discuss new dependencies or large assets first. Record the source and license for any shipped asset.
- Edit source files. Rebuild the tracked root `index.html` with `npm run build` when its inputs change. Never hand-edit the generated file. Keep the lockfile consistent with dependency changes.

## Photo and evidence standard

Use the [phone guide](https://saveetha-tour-third-9cfdeb7.vercel.app/?walk=1). Take photos only where permitted. Avoid faces, ID cards, personal records, vehicle plates and active screens. Keep the originals private. Share only authorized material through a channel agreed with the maintainer.

Include a date, floor, starting landmark, direction, and a photo identifier. For a route, show every turn with a common feature in adjacent frames. Record measured distances with units. Label step counts as estimates.

Example field note (illustrative)

> Garden court, ground floor, frame G04. Facing the long planter from the lobby-side passage. The rail is visible above it. The photo does not show how to reach that rail.

Separate what you observed from what you inferred. Record unknowns. A video cut cannot prove two rooms are adjacent. Keep raw media, personal notes and comparison files out of commits and public issues. Never upload the archive or private pack to a website.

## Before review

- For site changes run `npm run build`, `npm test` and `npm run smoke`. The smoke check needs Chrome or Edge. Set `CHROME` to its executable if needed. A skipped check is unverified. Report skips and failures.
- Add a focused regression test for changed behavior. For geometry, verify collisions, walk heights and nearby destinations. Test both keyboard and touch when controls change.
- For visual edits capture matching before and after views at the same camera, viewport and quality. Report device, browser, draw calls and triangles for comparable views. Include real phone or MX550 results when available. State which devices you could not check.
- For guide edits verify the existing checklist and notes survive a reload. Test photo import, enlargement and removal. Confirm no private pictures enter the build.
- For documentation only, verify links, examples and `git diff --check`. Inspect `git status` and `git diff --cached` before each commit. Stage specific paths. Keep one purpose per commit and use a short imperative subject such as `Check gallery walking bounds`.

When you have write access, publish only your task branch with `git push -u origin HEAD`. Send the maintainer the branch name and the review note below. Without write access, use a fork for code changes and share the branch for review. Keep all photos and research out of forks, commits and issue comments.

### Review note

- Task and branch
- What changed and why
- Evidence, estimates and unresolved questions
- How to reproduce the result
- Checks passed, skipped or failed
- Private comparison views and performance impact, when relevant

## How the team reviews work

Search existing issues and branches before starting. Reproduce an existing report and add evidence there when possible. Keep each submission focused on one problem. Get agreement before adding a feature or changing a shared interface. Students can help by reproducing bugs and testing fixes even without write access.

Use any editor or assistant, or work by hand. No personal skills or paid tools are required. The [shared workflow](AGENTS.md#shared-skills) includes four short guides in this repository. If your assistant does not discover them, ask it to read AGENTS.md before starting. Explain your own changes and remove unused code, speculative features, duplicate helpers and unrelated edits before review.

### Check your branch

Run `npm run check:changed` from the project root before sharing your work. This checks paths and JavaScript syntax against the common ancestor with `origin/main`, checks Git whitespace, compares the standalone page with a fresh build in memory and runs the unit tests. It includes local edits. If your page is stale, run `npm run build` and inspect the result. To compare against a different base, set `CHECK_BASE` to a local Git ref.

The private file check catches changes under research directories, common credential filenames and unapproved embedded images. It does not detect every secret or enforce every style choice. Check your staged diff yourself. Keep images out of Git. Generate materials in code.

### Send evidence for review

Share your branch and the review note above. You can use the [review template](.github/pull_request_template.md) without opening a pull request. Give concrete observations. For example, report that you walked up the entry ramp, entered the lobby, returned outside and saw no jump in floor height. For motion changes, share a short private clip. Name a nearby feature that could have broken and how you checked it.

### Maintainer checks

The Campus checks workflow runs on branch pushes and pull requests to the default branch. It repeats the local checks and exercises browser navigation with two screenshot checks. It does not publish screenshots or deploy. A missing Chrome executable fails the automated run. Review accessibility, campus evidence, style and actual device performance separately.

Review changes to the workflow, dependency scripts, build and tests before trusting a green result. The owner entry requests a reviewer on pull requests. Only repository rules can require approval or block direct pushes. With branch-only reviews, the maintainer must check the exact commit before merging it.
