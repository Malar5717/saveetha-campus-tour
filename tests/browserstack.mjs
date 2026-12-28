const env = process.env;

export const DEVICES = [
  { browserName: 'chrome', deviceName: 'Samsung Galaxy S23', osVersion: '13.0', realMobile: true },
  { browserName: 'safari', deviceName: 'iPhone 15', osVersion: '17', realMobile: true },
  { browserName: 'safari', os: 'OS X', osVersion: 'Sequoia' },
];

export function checkPlan(plan) {
  if (plan.automate_plan !== 'Automate Mobile' || plan.parallel_sessions_max_allowed !== 1 ||
      plan.parallel_sessions_running !== 0 || plan.queued_sessions !== 0) {
    throw new Error('Expected one idle Automate Mobile slot. No session started.');
  }
}

export function checkExpiry(date, now = Date.now()) {
  const end = Date.parse(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(end) ||
      new Date(end).toISOString().slice(0, 10) !== date ||
      end <= now + 300_000 || end > now + 366 * 86_400_000) {
    throw new Error('Check BROWSERSTACK_STUDENT_UNTIL against the free plan end date.');
  }
}

export async function testTour(request, { browserName, ...device }) {
  const name = device.deviceName ?? 'Mac Safari';
  const { sessionId } = await request('POST', '/session', {
    capabilities: { alwaysMatch: {
      browserName,
      'bstack:options': {
        ...device, local: true, localIdentifier: env.TUNNEL_ID, idleTimeout: 90,
        projectName: 'Saveetha Campus Tour', buildName: env.GITHUB_SHA,
        sessionName: `Tour and phone checklist on ${name}`, video: false, debug: false,
      },
    } },
  });
  if (!sessionId) throw new Error('BrowserStack returned no session ID.');
  const path = '/session/' + encodeURIComponent(sessionId);
  const open = (query) => request('POST', path + '/url', { url: 'http://bs-local.com:8000/?' + query });
  const run = (script) => request('POST', path + '/execute/sync', { script, args: [] });
  try {
    await open('intro=0&q=low&focus=block');
    const deadline = Date.now() + 60_000;
    while (true) {
      const rendered = await run(`
        const tour = window.__campus;
        if (!tour || tour.errors.length) return false;
        if (!tour.ready) return null;
        return tour.mode === 'aerial' && tour.view === 'block' && tour.calls > 0 && tour.triangles > 0;
      `);
      if (rendered === true) break;
      if (rendered !== null || Date.now() >= deadline) throw new Error(`Campus did not render on ${name}.`);
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    await open('walk=1');
    if (!await run("return !!document.querySelector('details input[type=checkbox]');")) {
      throw new Error(`Phone checklist did not load on ${name}.`);
    }
    await run('browserstack_executor: {"action":"setSessionStatus","arguments":{"status":"passed","reason":"Tour and checklist loaded"}}');
  } catch (error) {
    await run('browserstack_executor: {"action":"setSessionStatus","arguments":{"status":"failed","reason":"See GitHub Actions"}}').catch(() => {});
    throw error;
  } finally {
    await request('DELETE', path);
  }
}

async function api(url, method, body) {
  const auth = Buffer.from(env.BROWSERSTACK_USERNAME + ':' + env.BROWSERSTACK_ACCESS_KEY).toString('base64');
  const response = await fetch(url, {
    method, headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(75_000),
  });
  // Provider errors can echo capabilities or credentials.
  if (!response.ok) throw new Error(`BrowserStack ${method} failed (HTTP ${response.status}).`);
  if (response.status !== 204) return response.json();
}

if (import.meta.main) {
  if (!env.BROWSERSTACK_USERNAME || !env.BROWSERSTACK_ACCESS_KEY) {
    throw new Error('BrowserStack credentials missing. No test ran.');
  }
  checkExpiry(env.BROWSERSTACK_STUDENT_UNTIL);
  checkPlan(await api('https://api.browserstack.com/automate/plan.json', 'GET'));
  if (process.argv.includes('--preflight')) process.exit(0);
  const request = async (method, path, body) => {
    const result = await api('https://hub-cloud.browserstack.com/wd/hub' + path, method, body);
    if (result?.value?.error || result?.status) throw new Error('BrowserStack WebDriver command failed.');
    return result?.value;
  };
  // The plan allows one session, so the devices take turns.
  let failed = false;
  for (const device of DEVICES) {
    try {
      await testTour(request, device);
      console.log(`Passed on ${device.deviceName ?? 'Mac Safari'}.`);
    } catch (error) {
      failed = true;
      console.error(`Failed on ${device.deviceName ?? 'Mac Safari'}: ${error.message}`);
    }
  }
  if (failed) process.exit(1);
}
