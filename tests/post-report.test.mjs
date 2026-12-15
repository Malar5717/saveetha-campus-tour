import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { dirname } from 'node:path';
import { postReport } from '../tools/post-report.mjs';

const report = { place: '@team #1', description: '[link](https://example.com)\n@person', screenshot: Buffer.from('screen'), photos: [Buffer.from('photo')] };

test('posts safely with the server token and removes temporary files', async () => {
  const previous = process.env.GH_TOKEN;
  process.env.GH_TOKEN = 'server-token';
  let directory;
  try {
    const calls = [];
    const url = await postReport(report, async (file, args, options) => {
      calls.push({ file, args, options });
      if (args.includes('--help')) return { stdout: '  --attach file' };
      const paths = args.flatMap((arg, i) => arg === '--attach' ? [args[i + 1]] : []);
      directory = dirname(paths[0]);
      assert.equal((await readFile(paths[0])).toString(), 'screen');
      assert.equal((await readFile(paths[1])).toString(), 'photo');
      assert.match(options.input, /&#64;person/);
      assert.doesNotMatch(options.input, /\[link\]/);
      assert.match(options.input, /## Tour screenshot/);
      assert.match(options.input, /## Campus photos/);
      assert.equal(options.env.GH_TOKEN, 'server-token');
      assert.equal(options.env.GH_PROMPT_DISABLED, '1');
      assert.equal(args[args.indexOf('--title') + 1], 'Tour report: ＠team #1');
      return { stdout: 'https://github.com/Visalan-H/saveetha-campus-tour/issues/42\n' };
    });
    assert.equal(url, 'https://github.com/Visalan-H/saveetha-campus-tour/issues/42');
    assert.equal(calls.length, 2);
    await assert.rejects(access(directory));
  } finally {
    if (previous === undefined) delete process.env.GH_TOKEN;
    else process.env.GH_TOKEN = previous;
  }
});

test('fails closed for missing token, unsupported CLI, and failed posting', async () => {
  const previous = process.env.GH_TOKEN;
  try {
    delete process.env.GH_TOKEN;
    await assert.rejects(postReport(report, () => assert.fail('must not run')), /not configured/);
    process.env.GH_TOKEN = 'secret';
    let calls = 0;
    await assert.rejects(postReport(report, async () => { calls++; return { stdout: 'no attachment support' }; }), /does not support/);
    assert.equal(calls, 1);
    let directory;
    await assert.rejects(postReport(report, async (_file, args) => {
      if (args.includes('--help')) return { stdout: '--attach file' };
      directory = dirname(args[args.indexOf('--attach') + 1]);
      throw new Error('secret');
    }), error => error.message === 'Could not post the report.');
    await assert.rejects(access(directory));
    await assert.rejects(postReport({ ...report, screenshot: null, photos: [] }, async (_file, args) => ({ stdout: args.includes('--help') ? '--attach file' : 'https://evil.example/issues/1' })), /invalid issue URL/);
  } finally {
    if (previous === undefined) delete process.env.GH_TOKEN;
    else process.env.GH_TOKEN = previous;
  }
});
