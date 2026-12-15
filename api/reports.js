import { createReports } from '../tools/reports/server.mjs';
import { postReport } from '../tools/post-report.mjs';

const token = process.env.REPORTS_GITHUB_TOKEN;
const handler = createReports({
  origin: process.env.REPORTS_ORIGIN,
  publish: token ? report => postReport(report, token) : null,
});

export default {
  fetch(request) {
    return handler(request, request.headers.get('x-vercel-forwarded-for'));
  },
};
