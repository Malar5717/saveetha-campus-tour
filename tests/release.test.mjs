import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPage, checkPaths } from '../tools/check-release.mjs';

test('allow a local file picker with no embedded image', () => {
  const html = 'Choose SEC-photos.bin data:image/jpeg;base64,';
  assert.doesNotThrow(() => checkPage(html));
});

test('reject unexpected images, research paths and embedded pack data', () => {
  for (const html of [
    'data:image/jpeg;base64,YWJk',
    'data:image/png;base64,YWJj',
    'local-references/archive.html',
    'data:application/octet-stream;base64,YWJj',
    '/9j/' + 'a'.repeat(1000),
  ]) {
    assert.throws(() => checkPage(html));
  }
});

test('keep research files and credentials out of task changes', () => {
  for (const path of ['src/new.jpg', 'picture.PNG', 'pack.bin', 'local-references/one.jpg', 'research-input/SEC-photos.bin',
    'config/.env.local', 'account.pem', 'tools/credentials.json', 'tests/out/shot.png']) {
    assert.throws(() => checkPaths([path]));
  }
  assert.doesNotThrow(() => checkPaths(['src/references.js', 'src/photo-walk.html']));
});
