import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVICES, checkExpiry, checkPlan, testTour } from './browserstack.mjs';

test('require a valid student end date within one year and time to finish', () => {
  const now = Date.parse('2026-01-01T23:59:00Z');
  checkExpiry('2026-12-31', now);
  for (const end of [undefined, '', '2026-01-01', '2026-01-02', '2026-02-30', '2028-01-01']) {
    assert.throws(() => checkExpiry(end, now));
  }
});

const plan = {
  automate_plan: 'Automate Mobile',
  parallel_sessions_max_allowed: 1,
  parallel_sessions_running: 0,
  queued_sessions: 0,
};

test('only an idle single-session mobile plan qualifies', () => {
  checkPlan(plan);
  for (const change of [
    { automate_plan: 'Free Trial' }, { parallel_sessions_max_allowed: 2 },
    { parallel_sessions_running: 1 }, { queued_sessions: 1 }, { queued_sessions: undefined },
  ]) assert.throws(() => checkPlan({ ...plan, ...change }));
});

for (const renders of [true, false]) {
  test(`release the only session when render succeeds: ${renders}`, async () => {
    const calls = [];
    const request = async (method, path, body) => {
      calls.push([method, path]);
      if (path === '/session') return { sessionId: 'safari' };
      if (body?.script?.includes('__campus')) return renders;
      return true;
    };
    if (renders) await testTour(request, DEVICES[0]);
    else await assert.rejects(testTour(request, DEVICES[0]), /render/);
    assert.equal(calls.filter(([, path]) => path === '/session').length, 1);
    assert.equal(calls.filter(([, path]) => path.endsWith('/url')).length, renders ? 2 : 1);
    assert.deepEqual(calls.at(-1), ['DELETE', '/session/safari']);
  });
}

test('cover a real Android phone, a real iPhone and Mac Safari', async () => {
  const asked = [];
  for (const device of DEVICES) {
    await testTour(async (method, path, body) => {
      if (path === '/session') asked.push(body.capabilities.alwaysMatch);
      return path === '/session' ? { sessionId: 'one' } : true;
    }, device);
  }
  assert.deepEqual(asked.map((a) => [a.browserName, a['bstack:options'].deviceName, a['bstack:options'].realMobile]), [
    ['chrome', 'Samsung Galaxy S23', true], ['safari', 'iPhone 15', true], ['safari', undefined, undefined],
  ]);
});
