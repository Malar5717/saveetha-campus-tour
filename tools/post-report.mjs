import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO = 'Visalan-H/saveetha-campus-tour';

function execute(file, args, options) {
  return new Promise((resolve, reject) => {
    const child = execFile(file, args, { env: options.env, windowsHide: true, timeout: 75000 }, (error, stdout) => {
      // gh prints an issue URL even when only some attachments succeeded.
      if (error && !stdout.trim()) reject(error);
      else resolve({ stdout });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(options.input || '');
  });
}

function escapeText(value) {
  return value.replace(/[&<>@\\`*_{}\[\]()#+.!|~-]/g, char => `&#${char.codePointAt(0)};`);
}

export async function postReport({ place, description, screenshot, photos }, run = execute) {
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error('Report posting is not configured.');
  const env = { ...process.env, GH_TOKEN: token, GH_PROMPT_DISABLED: '1' };
  let directory;
  try {
    const help = await run('gh', ['issue', 'create', '--help'], { env });
    if ((screenshot || photos.length) && !/(?:^|\s)--attach(?:[\s,=]|$)/m.test(help.stdout)) {
      throw new Error('The installed GitHub CLI does not support issue attachments.');
    }
    directory = await mkdtemp(join(tmpdir(), 'campus-report-'));
    const files = [];
    if (screenshot) {
      files.push('tour-screenshot.jpg');
      await writeFile(join(directory, files.at(-1)), screenshot);
    }
    for (let i = 0; i < photos.length; i++) {
      files.push(`campus-photo-${i + 1}.jpg`);
      await writeFile(join(directory, files.at(-1)), photos[i]);
    }
    const body = `## Place\n\n${escapeText(place)}\n\n## Description\n\n${escapeText(description)}\n\n## Tour screenshot\n\n${screenshot ? 'See tour-screenshot.jpg in the attachments below.' : 'Not provided.'}\n\n## Campus photos\n\n${photos.length ? `See campus-photo-1.jpg${photos.length > 1 ? ` through campus-photo-${photos.length}.jpg` : ''} in the attachments below.` : 'Not provided.'}\n`;
    const args = ['issue', 'create', '-R', REPO, '--title', `Tour report: ${place.replace(/@/g, '＠').replace(/[\r\n]/g, ' ')}`, '--body-file', '-'];
    for (const file of files) args.push('--attach', join(directory, file));
    const result = await run('gh', args, { env, input: body });
    const url = result.stdout.trim();
    if (!/^https:\/\/github\.com\/Visalan-H\/saveetha-campus-tour\/issues\/[1-9]\d*$/.test(url)) {
      throw new Error('GitHub CLI returned an invalid issue URL.');
    }
    return url;
  } catch (error) {
    if (error.message === 'The installed GitHub CLI does not support issue attachments.' || error.message === 'GitHub CLI returned an invalid issue URL.') throw error;
    throw new Error('Could not post the report.');
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
}
