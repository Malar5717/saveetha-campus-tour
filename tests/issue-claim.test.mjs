import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleClaim } from '../tools/issue-claim.mjs';

function fixture(owners = [], state = 'open') {
  const replies = [];
  const writes = [];
  const issues = {
    async get() {
      return { data: { state, assignees: owners.map(login => ({ login })) } };
    },
    async addAssignees({ assignees }) {
      writes.push('assign');
      owners.push(...assignees);
    },
    async removeAssignees({ assignees }) {
      writes.push('release');
      owners = owners.filter(name => !assignees.includes(name));
    },
    async createComment({ body }) {
      replies.push(body);
    },
  };
  function send(login, body, overrides = {}) {
    const payload = {
      issue: { number: 42, state: 'open', assignees: [] },
      comment: { body, user: { login, type: 'User' } },
      ...overrides,
    };
    return handleClaim(issues, { owner: 'school', repo: 'tour' }, payload);
  }
  return { send, issues, writes, replies, owners: () => owners };
}

test('two queued requests with stale event data leave a single owner', async () => {
  const f = fixture();
  await f.send('Ana', '/claim');
  await f.send('Bo', '/claim');
  await f.send('Ana', '/claim');
  assert.deepEqual(f.owners(), ['Ana']);
  assert.deepEqual(f.writes, ['assign']);
  assert.match(f.replies[0], /@Ana.*you can start/i);
  assert.match(f.replies[1], /Already assigned to @Ana/);
});

test('only the current owner can release a task for handoff', async () => {
  const f = fixture(['Ana']);
  await f.send('Bo', '/release');
  assert.deepEqual(f.writes, []);
  await f.send('Ana', '/release');
  await f.send('Bo', '/claim');
  assert.deepEqual(f.owners(), ['Bo']);
});

test('closed, disputed and non-issue requests cannot assign anyone', async () => {
  for (const f of [fixture([], 'closed'), fixture(['Ana', 'Bo'])]) {
    await f.send('Ana', '/claim');
    assert.deepEqual(f.writes, []);
  }
  const f = fixture();
  await f.send('Bo', '/claim', { issue: { number: 42, pull_request: {} } });
  await f.send('Bo', '/claim example');
  await f.send('Bo', '/claim', { comment: { body: '/claim', user: { type: 'Bot' } } });
  assert.deepEqual(f.writes, []);
});

test('unassignable accounts and concurrent manual edits never get a success reply', async () => {
  for (const actual of [[], ['Ana', 'Bo']]) {
    const f = fixture();
    f.issues.addAssignees = async () => {
      f.issues.get = () => fixture(actual).issues.get();
    };
    await f.send('Ana', '/claim');
    assert.match(f.replies[0], /stop/i);
  }
});

test('failed issue reads do not trigger writes', async () => {
  const f = fixture();
  f.issues.get = async () => { throw new Error('offline'); };
  await assert.rejects(f.send('Ana', '/claim'), /offline/);
  assert.deepEqual(f.writes, []);
});
