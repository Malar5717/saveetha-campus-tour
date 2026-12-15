# Community reports on Bun

The standalone tour sends selected images and text to `POST /api/reports`. The Vercel entry point and the local Bun server use the same handler. Only the tour page is a static artifact. The function runs separately. The personal GitHub path opens an issue draft and bypasses the function entirely.

## Local checks

Use Node 22.22 or newer and Bun 1.x. From the repository root, run `npm ci`, `npm run build`, `npm test`, then `bun test tools/reports/bun.test.js`. Tests use synthetic images and simulated GitHub responses.

Run `npm run reports` and visit http://127.0.0.1:8787/?report=1. The local server serves only the tour and report endpoint. Leave `REPORTS_GITHUB_TOKEN` unset to prevent live posting. The service returns 503 when disabled. Never use personal research or post a test issue without permission.

## Vercel setup

Configure the following only for the approved production project. Keep secrets out of previews, source, HTML, build logs and CI tests.

- Set `REPORTS_ORIGIN` to the exact tour origin, normally `https://campus.visalan.me`. Other origins cannot submit.
- Set `REPORTS_GITHUB_TOKEN` to a dedicated server credential for Visalan-H/saveetha-campus-tour with issue creation and attachment permission. GitHub's [CLI upload endpoint](https://github.com/cli/cli/blob/trunk/internal/attachments/client.go) accepts only certain credentials. An issue-writing token alone does not establish upload access. Verify both operations with an authorized public test before rollout.
- Set edge rate limits and abuse controls for POST requests before enabling anonymous submissions. Per-instance limits reset on restart and cannot stop distributed spam. Origin checks alone do not authenticate users.
- The browser reduces large batches to 4 MB before upload. Vercel's [default request limit](https://vercel.com/docs/errors/function_payload_too_large) is 4.5 MB. The server verifies JPG or PNG content, caps dimensions at 40 megapixels and re-encodes without metadata. It cannot remove visible personal details.

The issue author on embedded submissions is the publisher. Optional credit appears as plain text in the issue body and is unverified. Direct GitHub submissions show the signed-in author. Only place and description pass into that draft. Add images manually on GitHub. Attachments may become public even if issue creation fails. Search for an existing report before retrying.
