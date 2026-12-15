# Community report service

The tour sends a multipart POST to `/api/reports` on its own origin. A successful request returns the public GitHub issue URL. Students need no GitHub login for this path. The GitHub form link is a separate, signed-in fallback. Opening the tour from disk never sends a report.

## Test without publishing

With Node 22.22 or newer, run these commands from the repository root.

```sh
npm ci --prefix tools/reports
npm test --prefix tools/reports
npm test
```

Tests use synthetic images, loopback requests and a simulated publisher. Never use a real student photo or open a test issue without permission.

## Hosting requirements

The standalone tour HTML contains no server code or secret. Serving that HTML alone does **not** enable anonymous reporting. The service must run separately behind a same-origin reverse proxy. A static host with no proxy can only use the manual GitHub fallback.

1. Install server dependencies with the command above. Install the [GitHub CLI](https://cli.github.com/manual/gh_issue_create) on the server. Check that `gh issue create --help` lists `--attach` (verified with 2.107.0).
2. Configure `REPORTS_ORIGIN` to the exact HTTPS origin of the tour, without a trailing slash. Set `GH_TOKEN` in the server's secret store for a dedicated publisher authorized for Visalan-H/saveetha-campus-tour. GitHub requires write access for [CLI attachments](https://docs.github.com/en/github-cli/github-cli/attaching-files-with-github-cli). Verify credential compatibility before rollout. Never use a contributor's desktop login or expose the credential to the browser, CI tests or build.
3. Run `node tools/reports/server.mjs` as an unprivileged process. It listens on loopback at `REPORTS_PORT` (default 8787). Forward only POST requests for `/api/reports` with the original Origin header. Keep uploads out of logs. Allow up to 40 MiB plus 64 KiB of multipart overhead. Choose a proxy that can support that body size.
4. Configure abuse protection and per-visitor throttling at the proxy before exposing the service. The origin check alone cannot authenticate visitors. The in-memory backstop limits each directly connected peer to 10 requests per hour and the process to 100. A single proxy shares the peer allowance. Restarting the service clears counters.

## Public evidence

Students must explicitly allow public sharing. The service accepts one optional tour screenshot and up to three campus photos, JPG or PNG, 10 MiB each and up to 40 megapixels. It rotates, re-encodes and strips image metadata. It cannot detect private details visible in the picture. Do not submit personal research, identifiable people, credentials or restricted locations.

The publisher uses temporary JPEG copies and removes them after posting. GitHub attachments may be public before the issue is created. A partial upload can create an issue with fewer images. Check the returned link before retrying. A timeout can also occur after posting. Search existing reports before resubmitting.
