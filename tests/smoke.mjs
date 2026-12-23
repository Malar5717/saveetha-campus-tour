import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RING, LOBBY, SPAWN, COLLEGE_ENTRY, blockToWorld, worldToBlock } from '../src/site.js';

const candidates = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const chrome = candidates.find((p) => existsSync(p));
if (!chrome) {
  console.log('SKIP: no Chrome or Edge found. Set CHROME to a browser path.');
  process.exit(process.env.CI ? 1 : 0);
}

const gl = process.env.SMOKE_GL || (process.platform === 'win32' ? 'd3d11' : 'swiftshader');
const page = pathToFileURL(resolve('index.html')).href;
const outDir = resolve('tests/out');
mkdirSync(outDir, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'campus-smoke-'));
const flags = [
  '--headless=new',
  '--no-first-run',
  '--disable-extensions',
  `--user-data-dir=${profile}`,
  gl === 'swiftshader' ? '--use-angle=swiftshader' : `--use-angle=${gl}`,
  gl === 'swiftshader' ? '--enable-unsafe-swiftshader' : '--ignore-gpu-blocklist',
  '--hide-scrollbars',
  '--allow-file-access-from-files',
  // Painting the page through SwiftShader takes longer than the whole 3D scene. WebGL still uses it.
  ...(gl === 'swiftshader' ? ['--disable-gpu-compositing', '--disable-gpu-rasterization'] : []),
];

function run(query, size = '1280,720', budget = 40000) {
  const dom = execFileSync(chrome, [...flags, `--virtual-time-budget=${budget}`, `--window-size=${size}`, '--dump-dom', `${page}?raf=timer&frames=14&${query}`], {
    encoding: 'utf8',
    timeout: 300000,
    maxBuffer: 256 * 1024 * 1024,
  });
  if (query.includes('report=1')) {
    check(/<dialog id="report-dialog"[^>]* open/.test(dom) &&
      /<canvas id="report-view"[^>]*width="[1-9]/.test(dom) &&
      dom.includes('<label class="report-include">'), 'Report opens with a locally captured preview');
  }
  const tag = dom.match(/<body([^>]*)>/);
  if (!tag) throw new Error('No <body> in dumped DOM');
  return Object.fromEntries([...tag[1].matchAll(/data-([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
}

let failed = 0;
const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed++;
};

// Each part stands alone, so CI runs them side by side. List new parts in campus.yml too.
const parts = {
  aerial() {
    for (const focus of ['both', 'ring', 'block']) {
      const a = run(`intro=0&q=low&focus=${focus}${focus === 'block' ? '&report=1' : ''}`);
      check(a.ready === '1' && a.mode === 'aerial' && a.view === focus, `${focus} aerial renders (draw calls ${a.calls}, triangles ${a.triangles})`);
      check(a.errors === '0', `${focus}: no runtime or shader errors (${a.errors}${a['first-error'] ? `: ${a['first-error']}` : ''})`);
    }
  },

  walk() {
    const ring = run('mode=walk&focus=ring&q=low&autowalk=20&jumpTest', '800,600');
    check(ring['controls-ok'] === 'true', 'FP and TP switch cameras and W hides the walking controls');
    check(ring.restored === 'true', 'Controls stay hidden through brief pauses and return promptly after movement');
    check(ring['camera-key'] === 'true', 'The displayed V shortcut switches between FP and TP');
    check(ring['mouse-ok'] === 'true', 'Mouse look survives button release without pointer lock and Escape restores the cursor');
    check(ring['jump-ok']==='true','Space and touch jump and land in walk mode');
    const [rx, rz] = (ring.walked || 'NaN,NaN').split(',').map(Number);
    const stop = RING.rWall + 0.1 + 0.35;
    check(ring.mode === 'walk' && Math.abs(rx) < 0.5 && Math.abs(rz - stop) < 0.4, `ring: walking north through the porch and arcade stops at the glass (z ${rz}, expected ${stop.toFixed(2)})`);

    const block = run('mode=walk&focus=block&q=low&autowalk=14&back=20', '800,600');
    const rooms = (block.rooms || '').split(',');
    check(block.mode === 'walk' && rooms.includes('lobby') && !rooms.includes('corridor'), `block: the entrance faces reception and walking straight cannot bypass it (${block.rooms})`);
    const turn = worldToBlock(...block.turned.split(',').map(Number));
    check(Math.abs(turn.u - (LOBBY.reception.u1 + .07 + .35)) < .05,
      'Straight approach stops at the reception counter, u=' + turn.u.toFixed(2));
    check(Math.abs(Number(block.eye) - 1.65 - LOBBY.floor) < 0.1, `block: eye rises onto the lobby floor (${block.eye} m)`);
    check(block.room === 'outside', `block: turning round walks back out through the doors (ends ${block.room} at ${block.walked})`);
  },

  flow() {
    const flow = run('intro=0&q=low&flow=1&focus=both&to=block', '800,600');
    check(Number(flow['canteen-error'])<.1,'Gate to entrance, bench path and canteen aisles, deviation '+flow['canteen-error']+' m');
    check(Number(flow['tour-error'])<.05,'Every guided tour stop is walkable, deviation '+flow['tour-error']+' m');
    const inside = run('intro=0&q=low&flow=1&focus=block&to=orangeCourt', '390,844');
    check([flow, inside].every(result => result['aerial-clear'] === 'true'),
      'Walking controls stay out of both aerial layouts');
    check([flow, inside].every(result => result['orbit-ok'] === 'true'),
      'Tapped aerial arrows stay clear of labels, turn both ways, preserve zoom and hide on foot');
    check(inside.flow?.startsWith('aerial,walk:orangeCourt,walk,') && inside.flow.endsWith('aerial:both'),
      'Courtyard selector goes directly to eye level and returns to campus ('+inside.flow+')');
    const f = (flow.flow || '').split(',');
    check(flow['blocked-stops']==='none', 'Blocked walk stops: '+flow['blocked-stops']);
    check(Number(flow['access-error'])<.05,'Entrance ramp, room doorways and upper gallery return route, deviation '+flow['access-error']+' m');
    check(Number(flow['route-error'])<0.1, 'Connecting road is walkable from university to college, maximum deviation '+flow['route-error']+' m');
    const [m0, toBlock, m1, eye, wx, wz, m2, high, back] = f;
    const atSpawn = Math.hypot(Number(wx) - SPAWN.block.x, Number(wz) - SPAWN.block.z) < 2;
    check(m0 === 'aerial' && toBlock === 'aerial:block', `selector flies to the curved block (${flow.flow})`);
    check(m1 === 'walk' && Number(eye) < 2 && atSpawn, 'Keyboard walker lands at eye height in front of the drum');
    check(Number(flow['lobby-error']) < 0.1 && /lobby/.test(flow.visited) && /corridor/.test(flow.visited), `Lobby round and corridor are walkable, maximum deviation ${flow['lobby-error']} m (${flow.visited})`);
    check(Number(flow['glass-stop']) > LOBBY.glassR, `Glass beside the doors stops a walker ${flow['glass-stop']} m from the drum centre`);
    check(m2 === 'aerial' && Number(high) > 20 && back === 'aerial:both', 'Aerial view returns to the orbit, then the overview');
  },

  shots() {
    const rampV = -(COLLEGE_ENTRY.rampX0 + COLLEGE_ENTRY.rampX1) / 2;
    const rampEye = blockToWorld(COLLEGE_ENTRY.originU + 8, rampV + 1.5);
    const rampTarget = blockToWorld(COLLEGE_ENTRY.originU, rampV - 1);
    const shots = [
      ['entry-ramp',`mode=walk&q=high&focus=entrance&at=${rampEye.x},${rampEye.z},${rampTarget.x},1.52,${rampTarget.z}`,'1060,600'],
      ...['classroom','lab','upperGallery'].map(f=>[f+'-walk','mode=walk&q=high&focus='+f,'1100,640']),
      ['garden-edge','mode=walk&q=high&focus=greyCourt&at=248.3,-248.7,225.8,3,-261.7','960,540'],
      ['secFood-mobile','mode=walk&q=low&focus=secFood','390,844'],
      ['tree-canteen-walk','mode=walk&q=high&focus=treeCanteen','1100,640'],
      ['tree-canteen-aerial','intro=0&q=high&focus=treeCanteen','1100,640'],
      ['tree-canteen-mobile','mode=walk&q=low&focus=treeCanteen','390,844'],
      ['canteenPath-walk','q=high&focus=canteenPath','1100,640'],
      ...['orangeCourt','greyCourt','lobby'].map(f=>[f+'-walk','q=high&focus='+f,'1100,640']),
      ...['solai','secFood','roadFood','hostelFood','drumFood','clock','theatre','cafe','secGate'].map(f=>[f+'-walk','mode=walk&q=high&focus='+f,'960,540']),
      ...['solai','secFood','clock','theatre'].map(f=>[f+'-aerial','intro=0&q=high&focus='+f,'960,540']),
      ...['drive','wing','court','grounds'].map(f=>[f+'-walk','mode=walk&q=high&focus='+f,'1280,720']),
      ['drive-aerial','intro=0&q=high&focus=drive','1280,720'],
      ['overview-aerial', 'intro=0&q=high&focus=both', '1280,720'],
      ['university-aerial', 'intro=0&q=high&focus=ring', '1280,720'],
      ['university-walk', 'mode=walk&q=high&focus=ring', '1280,720'],
      ['college-aerial', 'intro=0&q=high&focus=block', '1280,720'],
      ['college-walk', 'mode=walk&q=high&focus=block', '1280,720'],
      ['mobile-university-aerial', 'intro=0&q=low&focus=ring', '390,844'],
      ['college-entrance', 'mode=walk&q=high&focus=block&autowalk=3.3', '1280,720'],
      ['university-entrance', 'mode=walk&q=high&focus=ring&autowalk=5.7', '1280,720'],
      ['ahs-aerial', 'intro=0&q=high&focus=ahs', '1280,720'],
      ['ahs-walk', 'mode=walk&q=high&focus=ahs', '1280,720'],
      ['gallery-aerial', 'intro=0&q=high&focus=gallery', '1280,720'],
      ['yard-aerial', 'intro=0&q=high&focus=yard', '1280,720'],
      ['yard-walk', 'mode=walk&q=high&focus=yard', '1280,720'],
      ['college-lobby', 'mode=walk&q=high&focus=entrance&at=311.5,-242.2,286,2.1,-250', '1280,720'],
      ['college-corridor', 'mode=walk&q=high&focus=entrance&at=293.8,-245.5,280.4,2.1,-253.2', '1280,720'],
      ['guided-tour', 'intro=0&q=high&focus=block&tour=1', '1280,720'],
      ['mobile-college-aerial', 'intro=0&q=low&focus=block', '390,844'],
    ];
    const shotFilter=process.env.SMOKE_SHOTS?.split(',');
    if(shotFilter) for(const key of shotFilter) {
      if(!shots.some(([name])=>name===key)) throw new Error('Unknown smoke shot '+key);
    }
    for (const [name, query, size] of shots) {
      if(shotFilter && !shotFilter.includes(name)) continue;
      const d = run(`${query}&capture=8`, size);
      const data = (d.capture || '').replace(/^data:image\/png;base64,/, '');
      check(d.errors === '0' && d.view === new URLSearchParams(query).get('focus') && data.length > 10000, `shot tests/out/${name}.png`);
      if (data) writeFileSync(resolve(outDir, `${name}.png`), Buffer.from(data, 'base64'));
    }
  },
};

const only = process.env.SMOKE_PART;
if (only && !Object.hasOwn(parts, only)) throw new Error('Unknown smoke part ' + only);
try {
  for (const [name, part] of Object.entries(parts)) if (!only || name === only) part();
} finally {
  rmSync(profile, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
