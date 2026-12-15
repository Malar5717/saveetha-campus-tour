import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postReport } from '../tools/post-report.mjs';

const report = { place: 'Lobby', description: 'Check @staff [link](test)', photos: [] };

test('publish text without credit or photos by default', async () => {
  const url = await postReport(report, 'mock', async (path, options) => {
    assert.equal(path, 'https://api.github.com/repos/Visalan-H/saveetha-campus-tour/issues');
    assert.equal(options.headers.Authorization, 'Bearer mock');
    const { body } = JSON.parse(options.body);
    assert.doesNotMatch(body, /Community credit|@staff|\[link\]/);
    return Response.json({ number: 42 });
  });
  assert.equal(url, 'https://github.com/Visalan-H/saveetha-campus-tour/issues/42');
});

test('attach the tour view and photo and display safe, self-supplied credit', async () => {
  const calls = [];
  const image = Buffer.from('test');
  await postReport({ ...report, screenshot: image, photos: [image], credit: '@Asha' }, 'mock', async (path, options) => {
    calls.push(path);
    if (calls.length <= 2) {
      const target = new URL(path);
      assert.equal(target.host, 'uploads.github.com');
      assert.equal(target.searchParams.get('repository_id'), '1497193412');
      assert.equal(options.body, image);
      return Response.json({ url: 'https://github.com/user-attachments/assets/abc-' + calls.length });
    }
    const { body } = JSON.parse(options.body);
    assert.match(body, /Community credit\*\* &#64;Asha/);
    assert.match(body, /assets\/abc-1/);
    assert.match(body, /assets\/abc-2/);
    return Response.json({ number: 18 });
  });
  assert.equal(calls.length, 3);
});

test('stop before filing an issue when GitHub refuses an attachment', async () => {
  const calls = [];
  await assert.rejects(postReport({ ...report, photos: [Buffer.from('test')] }, 'mock', async path => {
    calls.push(path);
    return new Response('denied', { status: 403 });
  }));
  assert.equal(calls.length, 1);
  await assert.rejects(postReport(report, ''), /Missing/);
});
