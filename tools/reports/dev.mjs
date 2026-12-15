import { createReports, MAX_BODY } from './server.mjs';
import { postReport } from '../post-report.mjs';

const port = Number(process.env.REPORTS_PORT || 8787);
const origin = 'http://127.0.0.1:' + port;
const token = process.env.REPORTS_GITHUB_TOKEN;
const reports = createReports({
  origin,
  publish: token ? report => postReport(report, token) : null,
});

Bun.serve({
  hostname: '127.0.0.1',
  port,
  maxRequestBodySize: MAX_BODY,
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === '/' && request.method === 'GET') {
      return new Response(Bun.file(new URL('../../index.html', import.meta.url)));
    }
    if (path === '/api/reports') return reports(request, 'local');
    return new Response(null, { status: 404 });
  },
});
console.log(origin + '/?report=1', token ? '(public posting enabled)' : '(posting disabled)');
