import * as THREE from 'three';

// Startup work calls `await breathe()` between steps, so the page can draw and
// answer a touch meanwhile. A step that is still short goes on without a pause.
const STEP = 16;
let started = 0;
export function breathe() {
  if (performance.now() - started < STEP) return undefined;
  return new Promise((resume) => {
    // Browsers hold repeated timers back for 4 ms, but not messages.
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      started = performance.now();
      resume();
    };
    port2.postMessage(null);
  });
}

// Compiles what `meshes` need while the page stays free. The driver works on many
// shaders side by side, as long as nothing asks for one before it is done.
export async function compileAhead(renderer, scene, camera, detail, meshes) {
  // The detail path draws into a linear target and the others to the screen.
  // three.js builds screen shaders only for a target marked this way.
  const pixel = new THREE.WebGLRenderTarget(1, 1), seen = new Set(), waits = [];
  if (!detail) {
    pixel.isXRRenderTarget = true;
    pixel.texture.colorSpace = renderer.outputColorSpace;
  }
  for (const o of meshes) {
    const key = [[].concat(o.material).map((m) => m.uuid), Boolean(o.isInstancedMesh), Boolean(o.instanceColor), o.receiveShadow].join();
    if (seen.has(key)) continue;
    seen.add(key);
    await breathe();
    // The mesh alone, without the children it may carry.
    const { children } = o;
    o.children = [];
    renderer.setRenderTarget(pixel);
    waits.push(renderer.compileAsync(o, camera, scene));
    renderer.setRenderTarget(null);
    o.children = children;
  }
  await Promise.all(waits);
  pixel.dispose();
}

// Resolves when the graphics card has finished all it was given.
async function idle(gl) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  while (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((done) => setTimeout(done, 4));
  gl.deleteSync(fence);
}

// Lets meshes appear a few at a time. Each batch waits for the graphics card, and
// the batches grow or shrink with the time it takes. `draw` shows the picture so far.
export async function revealInSteps(renderer, meshes, draw) {
  for (let i = 0, some = 8; i < meshes.length;) {
    const start = performance.now();
    for (const o of meshes.slice(i, i + some)) {
      o.layers.mask = 1;
      // A shadow comes with its mesh, not after it.
      if (o.castShadow) renderer.shadowMap.needsUpdate = true;
    }
    i += some;
    await draw();
    // A hidden tab gets one timer a second, and nobody sees it stop.
    if (!document.hidden) await idle(renderer.getContext());
    const took = performance.now() - start;
    some = took < 60 ? some * 2 : took > 140 ? Math.max(4, some >> 1) : some;
  }
}
