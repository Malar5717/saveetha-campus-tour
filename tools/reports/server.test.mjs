import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { createReports, MAX_BODY } from './server.mjs';

const origin = 'https://campus.example';
async function withServer(run, postReport = async () => 'https://github.com/example/repo/issues/1') {
  await run(createReports({ origin, publish: postReport }));
}
function form() {
  const data = new FormData();
  data.set('place', 'Canteen');
  data.set('description', 'The canopy looks different.');
  data.set('consent', 'true');
  return data;
}
function send(handler, body, headers = { Origin: origin }) {
  const request = new Request(origin + '/api/reports', { method: 'POST', headers, body });
  return handler(request, 'visitor');
}

test('accepts valid text and re-encodes JPEG without metadata', async () => {
  let received;
  await withServer(async url => {
    const data = form();
    const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#ff0000' } }).jpeg().withMetadata().toBuffer();
    data.append('photos', new Blob([image], { type: 'image/jpeg' }), 'photo.jpg');
    const response = await send(url, data);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { url: 'https://github.com/example/repo/issues/1' });
    assert.equal(received.place, 'Canteen');
    assert.equal(received.screenshot, null);
    assert.equal(received.credit, '');
    assert.equal(received.photos.length, 1);
    const metadata = await sharp(received.photos[0]).metadata();
    assert.equal(metadata.format, 'jpeg');
    assert.equal(metadata.exif, undefined);
  }, async report => { received = report; return 'https://github.com/example/repo/issues/1'; });
});

test('rejects bad origin, consent, fake image and excess photos', async () => {
  await withServer(async url => {
    assert.equal((await send(url, form(), { Origin: 'https://other.example' })).status, 403);
    const noConsent = form(); noConsent.set('consent', 'false');
    assert.equal((await send(url, noConsent)).status, 400);
    const fake = form(); fake.append('photos', new Blob(['fake'], { type: 'image/jpeg' }), 'fake.jpg');
    assert.equal((await send(url, fake)).status, 400);
    const many = form();
    for (let i = 0; i < 4; i++) many.append('photos', new Blob(['x'], { type: 'image/jpeg' }), 'x.jpg');
    assert.equal((await send(url, many)).status, 400);
  }, async () => { throw new Error('must not publish'); });
});

test('rate limits and hides publisher errors', async () => {
  await withServer(async url => {
    for (let i = 0; i < 10; i++) assert.equal((await send(url, form())).status, 502);
    assert.equal((await send(url, form())).status, 429);
  }, async () => { throw new Error('secret'); });
});

test('fails closed on missing origin or credentials', async () => {
  assert.equal((await send(createReports({ publish() {} }), form())).status, 503);
  assert.equal((await send(createReports({ origin }), form())).status, 503);
});

test('accepts the maximum four images', async () => {
  await withServer(async url => {
    const data = form();
    const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#00ff00' } }).png().toBuffer();
    data.append('screenshot', new Blob([image], { type: 'image/png' }), 'screen.png');
    for (let i = 0; i < 3; i++) data.append('photos', new Blob([image], { type: 'image/png' }), 'photo.png');
    assert.equal((await send(url, data)).status, 200);
  }, async report => {
    assert.equal(report.photos.length, 3);
    assert.ok(report.screenshot);
    return 'https://github.com/example/repo/issues/1';
  });
});

test('reject oversized requests, duplicate credits and multi-line names', async () => {
  await withServer(async handler => {
    const data = form();
    data.append('credit', 'Asha');
    data.append('credit', 'Another name');
    assert.equal((await send(handler, data)).status, 400);
    data.set('credit', 'Asha\n# Another section');
    assert.equal((await send(handler, data)).status, 400);
    data.set('credit', 'x'.repeat(61));
    assert.equal((await send(handler, data)).status, 400);
    assert.equal((await send(handler, form(), { Origin: origin, 'Content-Length': String(MAX_BODY + 1) })).status, 413);
  });
});
