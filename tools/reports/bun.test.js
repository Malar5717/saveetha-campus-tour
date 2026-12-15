import { expect, test } from 'bun:test';
import sharp from 'sharp';
import { createReports, MAX_BODY } from './server.mjs';
import { submitReport } from '../../src/submit-report.js';

test('send a credited report through a loopback Bun server without posting publicly', async () => {
  let handler;
  let received;
  const server = Bun.serve({
    hostname: '127.0.0.1', port: 0, maxRequestBodySize: MAX_BODY,
    fetch: request => handler(request, 'test'),
  });
  const origin = server.url.origin;
  const issue = 'https://github.com/Visalan-H/saveetha-campus-tour/issues/42';
  handler = createReports({ origin, publish: async report => { received = report; return issue; } });
  try {
    globalThis.location = new URL(origin);
    const pixels = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'blue' } }).png().toBuffer();
    const photo = new File([pixels], 'test.png', { type: 'image/png' });
    const result = await submitReport({
      place: 'Lobby', description: 'Door missing', credit: 'Asha', consent: true, photos: [photo],
    }, (path, options) => fetch(origin + path, { ...options, headers: { Origin: origin } }));
    expect(result).toBe(issue);
    expect(received.credit).toBe('Asha');
    expect(received.photos).toHaveLength(1);
  } finally {
    delete globalThis.location;
    server.stop(true);
  }
});
