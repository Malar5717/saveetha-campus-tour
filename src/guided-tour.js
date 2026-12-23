import { AVENUE_LENGTH, SPAWN, WALK, avenuePoint, blockToWorld, walkPoint } from './site.js';
import { diningPoint } from './food-sites.js';

const EYE = 1.65;
// Seconds the camera rests at the end of each stop.
const REST = 1.8;
const block = (points) => points.map(([u, v]) => blockToWorld(u, v));

// A short walk from a spawn towards what it faces.
function stroll(key, metres) {
  const s = SPAWN[key], length = Math.hypot(s.look.x - s.x, s.look.z - s.z);
  return [{ x: s.x, z: s.z }, { x: s.x + (s.look.x - s.x) / length * metres, z: s.z + (s.look.z - s.z) / length * metres }];
}

// The bench lane keeps clear of the seats and slips inside the concrete rings.
function benchWalk() {
  const points = [];
  for (let s = 42; s >= 0; s -= 0.5) {
    const p = walkPoint(s, s > 12 && s < 16.2 ? 0.3 : 0.82);
    points.push(blockToWorld(p.u, p.v));
  }
  return points;
}

// A stop with cut starts after a short fade. The others carry on from the last one.
export const TOUR_STOPS = [
  { title: 'College entrance gate', text: 'Welcome. This is the eastern way in to the college.', cut: true, speed: 4,
    path: [{ x: SPAWN.secGate.x, z: SPAWN.secGate.z }, avenuePoint(AVENUE_LENGTH - 14, 0.8)] },
  { title: 'Palm avenue', text: 'Palms and parked buses line the road up to the college.', speed: 15,
    path: [avenuePoint(AVENUE_LENGTH - 14, 0.8), blockToWorld(85, 0)] },
  { title: 'Saveetha Engineering College', text: 'The curved orange building is the college. The doors are open, so walk straight in.', speed: 3.2,
    path: block([[85, 0], [72, 1.8], [65, 1.8], [59, 0]]) },
  { title: 'College lobby', text: 'Reception is in front, with trophy displays around the hall.', speed: 2.4,
    path: block([[59, 0], [55, 0], [55, -5.9], [50.7, -5.9], [50.7, -5], [48, -5], [45, 0]]) },
  { title: 'Ground-floor corridor', text: 'The computer lab and classroom open off this corridor.', speed: 2.8,
    path: block([[45, 0], [39, 0], [35.4, 0]]) },
  { title: 'Orange courtyard', text: 'An open court inside the orange wing.', cut: true, speed: 1.1, path: stroll('orangeCourt', 5) },
  { title: 'Grey garden courtyard', text: 'Trees and planting between the grey wings.', cut: true, speed: 1.1, path: stroll('greyCourt', 2.4) },
  { title: 'Canteen walk', text: 'Benches along the engineering wing lead to the canteens.', cut: true, speed: 4, path: benchWalk() },
  { title: 'Engineering canteen', text: 'Long tables under the wide canopy, with food counters along one side.', cut: true, speed: 1.8,
    path: [diningPoint(-15, -4.4), diningPoint(-3, -4.4)], look: { ...diningPoint(5, 3), y: 1.7 } },
  { title: 'Tree Canteen', text: 'Red seats built around the trees.', cut: true, speed: 1.1, path: stroll('treeCanteen', 4) },
  { title: 'University courtyard', text: 'The white lattice building is SIMATS University. That is the end of the tour, so have a look around.', cut: true, speed: 1.4,
    path: stroll('court', 6) },
];

function measure(path) {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
  return at;
}

function pointAlong(path, at, distance) {
  const end = at[at.length - 1], d = Math.min(end, Math.max(0, distance));
  let i = 1;
  while (i < at.length - 1 && at[i] < d) i++;
  const t = (d - at[i - 1]) / (at[i] - at[i - 1] || 1), a = path[i - 1], b = path[i];
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}

// Never leave a caption up for less time than it takes to read.
const readingTime = (stop) => 2.2 + stop.text.length * 0.045;

export function createTourRun(stops = TOUR_STOPS, { still = false } = {}) {
  const lengths = stops.map((stop) => measure(stop.path));
  let index = 0, travelled = 0, elapsed = 0, rested = 0, yaw = null;

  const heading = () => {
    const stop = stops[index], at = lengths[index], end = at[at.length - 1];
    const here = pointAlong(stop.path, at, travelled);
    let target = stop.look;
    if (!target) {
      const ahead = Math.min(travelled + 5, end);
      if (ahead - travelled > 0.6) target = pointAlong(stop.path, at, ahead);
      else {
        const a = pointAlong(stop.path, at, end - 0.6), b = stop.path[stop.path.length - 1];
        target = { x: here.x + b.x - a.x, z: here.z + b.z - a.z };
      }
    }
    return { ...here, yaw: Math.atan2(here.x - target.x, here.z - target.z) };
  };

  return {
    get index() { return index; },
    get stop() { return stops[index]; },
    goTo(next) {
      index = Math.min(stops.length - 1, Math.max(0, next));
      travelled = elapsed = rested = 0;
      yaw = null;
    },
    // Keep looking the same way when the next stop carries on from this one.
    carry(from) { yaw = from; },
    pose() {
      const at = heading();
      yaw ??= at.yaw;
      return { x: at.x, z: at.z, yaw };
    },
    // Returns 'moving', 'arrived' when the stop is over, or 'finished' after the last one.
    step(dt) {
      const stop = stops[index], at = lengths[index], end = at[at.length - 1];
      elapsed += dt;
      const pace = stop.cut ? Math.min(1, elapsed / 0.6) : 1;
      if (!still) travelled = Math.min(end, travelled + stop.speed * pace * dt);
      if (still || travelled >= end) rested += dt;
      const goal = heading().yaw;
      yaw ??= goal;
      yaw += Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw)) * (1 - Math.exp(-2.6 * dt));
      const carriesOn = !still && stops[index + 1] && !stops[index + 1].cut;
      if (elapsed < readingTime(stop) || rested < (carriesOn ? dt : REST)) return 'moving';
      return index === stops.length - 1 ? 'finished' : 'arrived';
    },
  };
}

export function createGuidedTour({ panel, fade, camera, floorAt, reduceMotion, onEnd }) {
  const part = (name) => panel.querySelector(`[data-tour="${name}"]`);
  const pauseButton = part('pause');
  let run = null, paused = false, eye = null, cutting = 0;

  function caption() {
    part('count').textContent = `${run.index + 1} of ${TOUR_STOPS.length}`;
    part('title').textContent = run.stop.title;
    part('text').textContent = run.stop.text;
    part('back').disabled = run.index === 0;
    part('next').textContent = run.index === TOUR_STOPS.length - 1 ? 'Finish' : 'Next';
  }

  function setPaused(on) {
    paused = on;
    pauseButton.textContent = on ? 'Play' : 'Pause';
  }

  function place(dt) {
    const { x, z, yaw } = run.pose(), goal = floorAt(x, z) + EYE;
    eye = eye === null || dt <= 0 ? goal : eye + (goal - eye) * (1 - Math.exp(-9 * dt));
    camera.position.set(x, eye, z);
    camera.rotation.set(0.03, yaw, 0, 'YXZ');
  }

  function show(index, cut) {
    run.goTo(index);
    caption();
    if (!cut) return;
    eye = null;
    // The new place is drawn under a cover that then fades away.
    fade.classList.add('on');
    cutting = 0.12;
  }

  function finish() {
    if (!run) return;
    const at = run.pose();
    run = null;
    fade.classList.remove('on');
    panel.hidden = true;
    onEnd(at);
  }

  const next = () => (run.index === TOUR_STOPS.length - 1 ? finish() : show(run.index + 1, true));
  part('back').addEventListener('click', () => run && show(run.index - 1, true));
  part('next').addEventListener('click', () => run && next());
  part('end').addEventListener('click', finish);
  pauseButton.addEventListener('click', () => run && setPaused(!paused));
  window.addEventListener('keydown', (e) => {
    if (!run || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Escape') finish();
    else if (e.code === 'ArrowRight') next();
    else if (e.code === 'ArrowLeft' && run.index) show(run.index - 1, true);
    else if (e.code === 'Space' && !e.target.closest?.('button')) setPaused(!paused);
    else return;
    e.preventDefault();
  });

  return {
    get active() { return Boolean(run); },
    get index() { return run?.index ?? -1; },
    start() {
      run = createTourRun(TOUR_STOPS, { still: reduceMotion });
      setPaused(false);
      panel.hidden = false;
      show(0, true);
      place(0);
      pauseButton.focus({ preventScroll: true });
    },
    finish,
    update(dt) {
      if (!run) return;
      if (cutting > 0) {
        cutting -= dt;
        if (cutting <= 0) fade.classList.remove('on');
      } else if (!paused && !document.hidden) {
        const result = run.step(dt);
        if (result === 'finished') { finish(); return; }
        if (result === 'arrived') {
          const cut = reduceMotion || Boolean(TOUR_STOPS[run.index + 1].cut), yaw = run.pose().yaw;
          show(run.index + 1, cut);
          if (!cut) run.carry(yaw);
        }
      }
      place(dt);
    },
  };
}
