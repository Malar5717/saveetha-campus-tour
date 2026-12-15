import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { checkPaths } from './check-release.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const base = process.env.CHECK_BASE || 'origin/setup/code-only';
const start = git('merge-base', base, 'HEAD');
const changed = git('diff', '--name-only', '-z', '--diff-filter=ACMRT', start, '--');
const untracked = git('ls-files', '--others', '--exclude-standard', '-z');
const paths = [...new Set((changed + untracked).split('\0').filter(Boolean))];

checkPaths(paths);
execFileSync('git', ['diff', '--check', start, '--'], { stdio: 'inherit' });
for (const path of paths) {
  if (/\.[cm]?js$/.test(path) && existsSync(path)) {
    execFileSync(process.execPath, ['--check', resolve(path)], { stdio: 'inherit' });
  }
}
console.log('Checked paths, JavaScript syntax and Git whitespace against ' + base + '.');
