import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { submitReport } from '../../src/submit-report.js';
import { postReport } from '../post-report.mjs';
import { createReportServer } from './server.mjs';

const origin = 'https://campus.example';
async function withServer(run, postReport = async () => 'https://github.com/example/repo/issues/1') {
  const server = createReportServer({ origin, postReport });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}/api/reports`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}
function form() {
  const data = new FormData();
  data.set('place', 'Canteen');
  data.set('description', 'The canopy looks different.');
  data.set('consent', 'true');
  return data;
}
const send = (url, data, headers = { Origin: origin }) => fetch(url, { method: 'POST', headers, body: data });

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
    assert.equal(received.photos.length, 1);
    const metadata = await sharp(received.photos[0]).metadata();
    assert.equal(metadata.format, 'jpeg');
    assert.equal(metadata.exif, undefined);
  }, async report => { received = report; return 'https://github.com/example/repo/issues/1'; });
});

test('rejects bad origin, consent, fake image and excess photos', async () => {
  await withServer(async url => {
    assert.equal((await send(url, form(), { Origin: 'https://other.example' })).status, 400);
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
    for (let i = 0; i < 10; i++) assert.equal((await send(url, form())).status, 503);
    assert.equal((await send(url, form())).status, 429);
  }, async () => { throw new Error('secret'); });
});

test('fails closed on missing origin', () => {
  assert.throws(() => createReportServer({ postReport() {} }));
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

test('send a student report through the service to a simulated GitHub issue', async () => {
  const issue = 'https://github.com/Visalan-H/saveetha-campus-tour/issues/42';
  const previous = process.env.GH_TOKEN;
  const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#fff' } }).png().toBuffer();
  const file = new File([image], 'phone.png', { type: 'image/png' });
  const run = async (name, args, options) => {
    if (args.includes('--help')) return { stdout: '--attach file' };
    assert.equal(name, 'gh');
    assert.equal(args.filter(arg => arg === '--attach').length, 2);
    assert.match(options.input, /Canteen/);
    return { stdout: issue };
  };
  try {
    process.env.GH_TOKEN = 'mock-token';
    globalThis.location = new URL(origin);
    await withServer(async url => {
      const result = await submitReport({
        place: 'Canteen', description: 'One support is missing', consent: true, screenshot: file, photos: [file],
      }, (path, options) => {
        assert.equal(path, '/api/reports');
        return fetch(url, { ...options, headers: { Origin: origin } });
      });
      assert.equal(result, issue);
    }, report => postReport(report, run));
  } finally {
    delete globalThis.location;
    if (previous === undefined) delete process.env.GH_TOKEN;
    else process.env.GH_TOKEN = previous;
  }
});
