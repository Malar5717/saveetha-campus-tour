import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readContributors, readInputs, readOptIns, updateBanner } from '../tools/contributors/render.mjs';

const PEOPLE = ['Asha', 'Bala'];

// Stands in for GitHub and keeps a list of every address that was read.
function github() {
  const read = [];
  const request = async (url) => {
    read.push(url);
    const login = PEOPLE.find((name) => url.endsWith(`/users/${name}`));
    const body = url.includes('/contributors?') ? [...PEOPLE.map((name) => ({ login: name, type: 'User' })), { login: 'robot[bot]', type: 'Bot' }]
      : { name: `${login} K`, avatar_url: `https://pictures.test/${login}?v=4` };
    return { ok: true, json: async () => body, arrayBuffer: async () => new TextEncoder().encode(url).buffer };
  };
  return { request, photos: () => read.filter((url) => url.startsWith('https://pictures.test/')) };
}
const people = (optIns, hub = github()) => readContributors({ optIns, request: hub.request });

// Runs the update the way the workflow does, each time against the banner before it.
function banner(t) {
  const folder = mkdtempSync(join(tmpdir(), 'banner-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return (found, inputs) => updateBanner({ found, inputs, folder, lastFile: join(folder, 'contributors.json'), draw: async () => Buffer.from('gif') });
}

test('nobody has a photo fetched until they opt in', async () => {
  const hub = github(), found = await people([], hub);
  assert.deepEqual(found.people, PEOPLE.map((login) => ({ login, name: `${login} K`, avatar: null })));
  assert.deepEqual(hub.photos(), []);
});

test('only people who opted in have a photo fetched, in any letter case', async () => {
  const hub = github(), found = await people(['bala', 'someone-else'], hub);
  assert.deepEqual(found.people.map((p) => !!p.avatar), [false, true]);
  assert.deepEqual(hub.photos(), ['https://pictures.test/Bala?v=4&s=460']);
});

test('opting in and withdrawing each redraw the banner', async (t) => {
  const update = banner(t), inputs = ['tour', 'code'];
  assert.equal(await update(await people([]), inputs), true);
  assert.equal(await update(await people(['Asha']), inputs), true);
  assert.equal(await update(await people(['Asha']), inputs), false);
  assert.equal(await update(await people([]), inputs), true);
});

test('a change to the tour, the packages or either drawing file redraws, and an unchanged run does not', async (t) => {
  const update = banner(t), found = await people([]), inputs = readInputs();
  // index.html, package-lock.json, render.mjs and scene.js.
  assert.equal(inputs.length, 4);
  assert.ok(inputs[0].equals(readFileSync(new URL('../index.html', import.meta.url))));
  assert.ok(inputs[2].equals(readFileSync(new URL('../tools/contributors/render.mjs', import.meta.url))));
  assert.equal(await update(found, inputs), true);
  assert.equal(await update(found, readInputs()), false);
  for (const i of inputs.keys()) {
    const changed = inputs.map((file, n) => (n === i ? Buffer.concat([file, Buffer.from(' ')]) : file));
    assert.equal(await update(found, changed), true, `input ${i} was ignored`);
    assert.equal(await update(found, changed), false);
    assert.equal(await update(found, inputs), true);
  }
});

test('the opt-in list holds each username once', () => {
  const logins = readOptIns().map((login) => login.toLowerCase());
  assert.equal(new Set(logins).size, logins.length);
});
