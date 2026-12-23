// Draws an animated banner with a card for every contributor on GitHub.
// Usage: node tools/contributors/render.mjs <out folder> [folder with the last banner]
// A profile photo is only fetched for people listed in photo-opt-in.json. Everyone else gets their initials.
import http from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import sharp from 'sharp';

const MAX_CARDS = 30;
const gl = process.env.SMOKE_GL || (process.platform === 'win32' ? 'd3d11' : 'swiftshader');
const here = fileURLToPath(new URL('.', import.meta.url));
const repo = process.env.GITHUB_REPOSITORY || 'Visalan-H/saveetha-campus-tour';
const out = resolve(process.argv[2] || 'tests/out/contributors');
const last = process.argv[3] && join(process.argv[3], 'contributors.json');
// Everything the picture is made from: the tour behind the cards, the code that draws them and its packages.
const INPUTS = ['index.html', 'package-lock.json', 'tools/contributors/render.mjs', 'tools/contributors/scene.js'];

const headers = { accept: 'application/vnd.github+json', 'user-agent': 'campus-contributors-banner' };
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
async function api(path, request) {
  const reply = await request(`https://api.github.com/${path}`, { headers });
  if (!reply.ok) throw new Error(`GitHub answered ${reply.status} for ${path}`);
  return reply.json();
}

export function readOptIns(file = join(here, 'photo-opt-in.json')) {
  const logins = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(logins) || logins.some((login) => typeof login !== 'string')) throw new Error('photo-opt-in.json must be a list of GitHub usernames');
  return logins;
}

// GitHub lists people by number of commits, so the order follows their work.
export async function readContributors({ optIns = readOptIns(), request = fetch } = {}) {
  const agreed = new Set(optIns.map((login) => login.toLowerCase()));
  const found = [];
  for (let page = 1; ; page++) {
    const batch = await api(`repos/${repo}/contributors?per_page=100&page=${page}`, request);
    found.push(...batch.filter((c) => c.type === 'User' && !c.login.endsWith('[bot]')));
    if (batch.length < 100) break;
  }
  const shown = found.length > MAX_CARDS ? found.slice(0, MAX_CARDS - 1) : found;
  const people = await Promise.all(shown.map(async ({ login }) => {
    const user = await api(`users/${login}`, request), name = user.name?.trim() || login;
    if (!agreed.has(login.toLowerCase())) return { login, name, avatar: null };
    const image = await request(`${user.avatar_url}&s=460`);
    if (!image.ok) throw new Error(`No profile picture for ${login}`);
    return { login, name, avatar: Buffer.from(await image.arrayBuffer()) };
  }));
  return { people, more: found.length - shown.length };
}

function browser() {
  const path = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find((p) => existsSync(p));
  if (!path) throw new Error('Chrome not found. Set CHROME to its path.');
  const flags = ['--headless=new', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'contributors-'))}`,
    ...(gl === 'swiftshader' ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [`--use-angle=${gl}`, '--ignore-gpu-blocklist'])];
  return { path, flags };
}

// The backdrop is a capture of the built tour.
function campusView() {
  const { path, flags } = browser();
  const page = pathToFileURL(resolve(here, '../../index.html')).href;
  const dom = execFileSync(path, [...flags, '--virtual-time-budget=40000', '--window-size=1280,720', '--dump-dom',
    `${page}?raf=timer&frames=3&capture=2&intro=0&q=${gl === 'swiftshader' ? 'low' : 'high'}&focus=block`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 480000, maxBuffer: 256 * 1024 * 1024 });
  const image = dom.match(/data:image\/png;base64,([A-Za-z0-9+/=]{10000,})/);
  if (!image) throw new Error('The campus view did not load');
  return Buffer.from(image[1], 'base64');
}

export async function drawBanner({ people, more }, view = campusView()) {
  const frames = people.length > 5 ? 26 : 40;
  const { outputFiles } = await esbuild.build({ entryPoints: [join(here, 'scene.js')], bundle: true, format: 'esm', target: 'chrome110', write: false });
  const files = {
    '/': ['text/html', '<meta charset="utf-8"><script>onerror=(m)=>fetch("error",{method:"POST",body:String(m)});onunhandledrejection=(e)=>onerror(e.reason?.stack)</script><body><script type="module" src="scene.js"></script>'],
    '/scene.js': ['text/javascript', outputFiles[0].contents],
    '/back.png': ['image/png', view],
    '/people.json': ['application/json', JSON.stringify({ frames, more, people: people.map(({ login, name, avatar }) => ({ login, name, photo: !!avatar })) })],
  };
  for (const p of people) if (p.avatar) files[`/avatar-${p.login}`] = ['application/octet-stream', p.avatar];
  const drawn = [];
  await new Promise((done, fail) => {
    let chrome;
    const finish = (error) => { clearTimeout(timer); chrome?.kill(); server.close(); server.closeAllConnections(); if (error) fail(error); else done(); };
    const server = http.createServer((q, s) => {
      const url = new URL(q.url, 'http://local');
      if (q.method !== 'POST') {
        const file = files[url.pathname];
        s.writeHead(file ? 200 : 404, { 'content-type': file?.[0] || 'text/plain' });
        s.end(file?.[1]);
        return;
      }
      const parts = [];
      q.on('data', (d) => parts.push(d)).on('end', () => {
        s.end();
        const body = Buffer.concat(parts);
        if (url.pathname === '/save') drawn[+url.searchParams.get('n')] = body;
        else finish(url.pathname === '/error' && new Error(`Banner page: ${body}`));
      });
    });
    const timer = setTimeout(() => finish(new Error('The banner took too long to draw')), 600000);
    server.listen(0, '127.0.0.1', () => {
      const { path, flags } = browser();
      chrome = spawn(path, [...flags, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
      chrome.on('error', finish);
    });
  });
  const { width, height } = await sharp(drawn[0]).metadata();
  const pixels = await Promise.all(drawn.map((png) => sharp(png).removeAlpha().raw().toBuffer()));
  return sharp(Buffer.concat(pixels), { raw: { width, height: height * frames, channels: 3, pageHeight: height } })
    .gif({ colours: 256, dither: 0.6, interFrameMaxError: 6, effort: 4, delay: Array(frames).fill(100), loop: 0 }).toBuffer();
}

export const readInputs = (root = resolve(here, '../..')) => INPUTS.map((file) => readFileSync(join(root, file)));

export function bannerKey({ people, more }, inputs) {
  const hash = createHash('sha256');
  // The length in front keeps one value from running into the next.
  const add = (value) => { const bytes = Buffer.from(value); hash.update(`${bytes.length}:`).update(bytes); };
  inputs.forEach(add);
  add(String(more));
  for (const { login, name, avatar } of people) { add(login); add(name); add(avatar || ''); }
  return hash.digest('hex');
}

// Redraws when a person, a photo choice, the tour or the drawing code changes. Returns false when nothing did.
export async function updateBanner({ found, inputs, folder, lastFile, draw = drawBanner }) {
  const key = bannerKey(found, inputs);
  if (lastFile && existsSync(lastFile) && JSON.parse(readFileSync(lastFile, 'utf8')).key === key) return false;
  const gif = await draw(found);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'contributors.gif'), gif);
  writeFileSync(join(folder, 'contributors.json'), JSON.stringify({ key, people: found.people.map((p) => p.login) }, null, 2) + '\n');
  return true;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const found = await readContributors();
  const drew = await updateBanner({ found, inputs: readInputs(), folder: out, lastFile: last });
  console.log(drew ? `Drew ${found.people.length} contributors.` : 'Nothing changed. The banner stays as it is.');
}
