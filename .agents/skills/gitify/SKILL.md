---
name: gitify
description: Prepare small local commits for an approved Saveetha campus task. Check branch ownership, staged changes, privacy and verification. Use when asked to commit or organize a diff.
---

# Prepare a focused commit

Follow the [project workflow](../../../AGENTS.md). Confirm the branch belongs to the contributor. Recheck issue assignment only for 3D world code. Stop on the default branch, main, conflicting ownership or unrelated staged work. Preserve other contributors' files and staging choices.

Inspect status, both diffs and new files. Group changes by purpose. Keep source, corresponding tests and any regenerated root page together so each commit works independently. Check for secrets, private photos, temporary files and accidental generated output. The four shared skill instructions belong in version control. Keep personal editor settings and private skills local.

Stage explicit task paths. Inspect the staged diff, run git diff --cached --check and follow the [verification steps](../../../CONTRIBUTING.md). Check that unstaged work does not mask a missing dependency. When authorized to commit, use a short imperative subject. Verify status and report the commit ID and any remaining edits.

Do not bypass hooks, rewrite existing history or create empty commits. Committing locally grants no permission to push, open a pull request, merge or deploy.
