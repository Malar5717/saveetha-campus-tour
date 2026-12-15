import { test } from 'node:test';
import assert from 'node:assert/strict';
import { submitReport } from '../src/submit-report.js';

// Each test file runs in its own Node process.
globalThis.location = new URL('https://campus.visalan.me/');

const report = {
  place: ' Lobby ', description: ' Door missing ', consent: true,
  screenshot: new File(['tour'], 'original-name.png', { type: 'image/png' }),
  photos: [new File(['photo'], 'personal.jpg', { type: 'image/jpeg' })],
};

test('send only approved fields and selected copies to the same origin', async () => {
  const url = 'https://github.com/Visalan-H/saveetha-campus-tour/issues/123';
  const result = await submitReport(report, async (path, { method, body, credentials, redirect }) => {
    assert.equal(path, '/api/reports');
    assert.equal(method, 'POST');
    assert.equal(credentials, 'omit');
    assert.equal(redirect, 'error');
    assert.deepEqual([...body.keys()], ['place', 'description', 'consent', 'screenshot', 'photos']);
    assert.equal(body.get('place'), 'Lobby');
    assert.equal(body.get('screenshot').name, 'tour');
    assert.equal(body.get('photos').name, 'campus-1');
    return Response.json({ url });
  });
  assert.equal(result, url);
});

test('block missing consent and offline files before sending', async (t) => {
  t.mock.property(globalThis, 'location', new URL('file:///tour/index.html'));
  const request = t.mock.fn();
  await assert.rejects(submitReport({ ...report, consent: false }, request), /public sharing/);
  await assert.rejects(submitReport(report, request), /Post from my GitHub account/);
  assert.equal(request.mock.callCount(), 0);
});

test('never claim success for an unavailable service or unexpected issue URL', async () => {
  for (const response of [
    new Response('', { status: 503 }), new Response('offline'), Response.json({ url: 'https://example.org' }),
  ]) {
    await assert.rejects(submitReport(report, async () => response), /unavailable|could not confirm/);
  }
});
