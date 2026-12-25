import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TIERS = ['low', 'mid', 'high'];
const TIMEOUT_MS = 300000;

function requireTier(tier) {
  if (!TIERS.includes(tier)) throw new Error(`Unknown tier: ${tier}`);
}

export function campusStamp(tier, root = ROOT) {
  requireTier(tier);
  const hash = createHash('sha256');
  function add(name) {
    const content = readFileSync(join(root, name), 'utf8').replace(/\r\n/g, '\n');
    hash.update(`${Buffer.byteLength(name)}:${name}:${Buffer.byteLength(content)}:`).update(content);
  }
  function walk(dir) {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      const name = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(name);
      else if (entry.isFile()) add(name);
      else throw new Error(`Unsupported source entry: ${name}`);
    }
  }
  walk('src');
  const version = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')).packages['node_modules/three'].version;
  hash.update(`three:${version}`);
  add(tier === 'low' ? 'surface-photos-lite.js' : 'surface-photos.js');
  return hash.digest('hex').slice(0, 12);
}

export function safeFile(dir, name) {
  if (!/^[a-z0-9.-]+$/.test(name) || name === '.' || name === '..' || name === 'stamp.json') throw new Error(`Invalid file name: ${name}`);
  const path = resolve(dir, name);
  if (!path.startsWith(resolve(dir) + sep)) throw new Error(`Invalid file path: ${name}`);
  return path;
}

export function staleTiers(tiers = TIERS, root = ROOT) {
  return tiers.filter((tier) => {
    requireTier(tier);
    try {
      const dir = join(root, 'campus', tier);
      const saved = JSON.parse(readFileSync(join(dir, 'stamp.json'), 'utf8'));
      if (saved.stamp !== campusStamp(tier, root) || !Array.isArray(saved.files) || !saved.files.length) return true;
      return saved.files.some(({ name, bytes }) => !Number.isSafeInteger(bytes) || bytes < 0 || statSync(safeFile(dir, name)).size !== bytes);
    } catch { return true; }
  });
}

export function installTier(root, tier, temporary, files, stamp) {
  requireTier(tier);
  if (!Array.isArray(files) || !files.length) throw new Error('No saved files received');
  const names = new Set();
  for (const file of files) {
    const path = safeFile(temporary, file.name);
    if (names.has(file.name) || !Number.isSafeInteger(file.bytes) || file.bytes < 0 || statSync(path).size !== file.bytes) throw new Error(`Invalid saved file: ${file.name}`);
    names.add(file.name);
  }
  const received = readdirSync(temporary);
  if (received.length !== names.size || received.some((name) => !names.has(name))) throw new Error('Saved file list does not match received files');
  writeFileSync(join(temporary, 'stamp.json'), JSON.stringify({ stamp, files }, null, 2) + '\n');
  const destination = join(root, 'campus', tier);
  const backup = `${temporary}-previous`;
  const hadPrevious = existsSync(destination);
  if (hadPrevious) renameSync(destination, backup);
  try { renameSync(temporary, destination); } catch (error) {
    if (hadPrevious) renameSync(backup, destination);
    throw error;
  }
  if (hadPrevious) rmSync(backup, { recursive: true, force: true });
}

function findBrowser() {
  return [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find(existsSync);
}

async function saveTier(tier) {
  const browser = findBrowser();
  if (!browser) throw new Error('Chrome or Edge not found. Set CHROME to its executable.');
  const campus = join(ROOT, 'campus');
  mkdirSync(campus, { recursive: true });
  const stamp = campusStamp(tier);
  let temporary;
  let profile;
  let child;
  let timer;
  let server;
  try {
    temporary = mkdtempSync(join(campus, `.save-${tier}-`));
    profile = mkdtempSync(join(tmpdir(), 'campus-save-'));
    let finish;
    const completed = new Promise((resolvePromise, reject) => { finish = { resolve: resolvePromise, reject }; });
    const posted = new Set();
    server = createServer(async (request, response) => {
      try {
        const url = new URL(request.url, 'http://localhost');
        if (request.method === 'POST' && url.pathname.startsWith('/save/')) {
          const name = decodeURIComponent(url.pathname.slice(6));
          const path = safeFile(temporary, name);
          if (posted.has(name)) throw new Error(`Duplicate file: ${name}`);
          posted.add(name);
          const chunks = [];
          for await (const chunk of request) chunks.push(chunk);
          writeFileSync(path, Buffer.concat(chunks), { flag: 'wx' });
          response.writeHead(200).end('ok');
        } else if (request.method === 'POST' && url.pathname === '/complete') {
          const chunks = [];
          for await (const chunk of request) chunks.push(chunk);
          const result = JSON.parse(Buffer.concat(chunks).toString());
          response.writeHead(200).end('ok');
          if (result.error) finish.reject(new Error(result.error));
          else finish.resolve(result);
        } else if (request.method === 'GET' && url.pathname === '/') {
          const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
          const script = `<script>(async()=>{try{while(typeof window.__saveCampus!=='function')await new Promise(r=>setTimeout(r,100));const result=JSON.parse(await window.__saveCampus());if(window.__campus?.errors?.length)throw Error(JSON.stringify(window.__campus.errors));await fetch('/complete',{method:'POST',body:JSON.stringify(result)});}catch(e){await fetch('/complete',{method:'POST',body:JSON.stringify({error:String(e)})});}})();</script>`;
          response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html.replace('</body>', `${script}</body>`));
        } else response.writeHead(404).end();
      } catch (error) {
        response.writeHead(400).end(String(error));
        finish.reject(error);
      }
    });
    await new Promise((resolvePromise, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolvePromise); });
    const url = `http://127.0.0.1:${server.address().port}/?save=1&q=${tier}&intro=0`;
    const flags = ['--headless=new', '--no-first-run', '--disable-extensions', `--user-data-dir=${profile}`, `--window-size=${tier === 'low' ? '390,844' : '1280,720'}`, '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', url];
    child = spawn(browser, flags, { stdio: 'ignore' });
    child.once('error', finish.reject);
    child.once('exit', (code) => finish.reject(new Error(`Browser exited before saving (${code})`)));
    timer = setTimeout(() => finish.reject(new Error(`Timed out saving ${tier} after ${TIMEOUT_MS / 1000} seconds`)), TIMEOUT_MS);
    const result = await completed;
    if (campusStamp(tier) !== stamp) throw new Error('Source changed during save; retry');
    installTier(ROOT, tier, temporary, result.files, stamp);
    console.log(`Saved ${tier}: ${result.files.length} files`);
    for (const note of result.notes || []) console.log(`  ${note}`);
  } finally {
    clearTimeout(timer);
    if (child?.pid && child.exitCode === null && child.signalCode === null) {
      child.kill();
      await new Promise((resolvePromise) => child.once('exit', resolvePromise));
    }
    if (server) await new Promise((resolvePromise) => server.close(resolvePromise));
    if (profile) rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    if (temporary) rmSync(temporary, { recursive: true, force: true });
  }
}

async function main() {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const tiers = args.filter((arg) => arg !== '--check');
  const selected = tiers.length ? tiers : TIERS;
  for (const tier of selected) requireTier(tier);
  if (check) {
    const stale = staleTiers(selected);
    if (stale.length) throw new Error(`Missing or stale saved campus files: ${stale.join(', ')}`);
    console.log(`Saved campus files are current: ${selected.join(', ')}`);
  } else for (const tier of selected) await saveTier(tier);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
