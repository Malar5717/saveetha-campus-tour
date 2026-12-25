import * as THREE from 'three';
import { curve, skin } from './loft.js';

// Tools that cut panels out of a smooth body. A soup is a flat list of
// triangles with a position and a normal at each corner, for the half of the
// body with x >= 0. A field gives a signed distance in metres, below 0 inside.
const CORNER = 6, TRIANGLE = CORNER * 3;

// Half of a rounded rectangle, from the middle of the back to the middle of the
// front, as evenly spaced [x, z] points of a unit outline.
function halfOutline(squareness, n, aspect) {
  const fine = [], total = [0];
  for (let i = 0; i <= 240; i++) {
    const a = (i / 240 - 0.5) * Math.PI, q = 2 / squareness;
    fine.push([Math.max(0, Math.cos(a)) ** q, Math.sign(a) * Math.abs(Math.sin(a)) ** q]);
    if (i) total.push(total[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], (fine[i][1] - fine[i - 1][1]) * aspect));
  }
  return Array.from({ length: n + 1 }, (_, k) => {
    const want = total[240] * k / n;
    let i = 1;
    while (i < 240 && total[i] < want) i++;
    const t = (want - total[i - 1]) / (total[i] - total[i - 1] || 1);
    return [0, 1].map((c) => fine[i - 1][c] + (fine[i][c] - fine[i - 1][c]) * t);
  });
}

// Stacks outlines into a closed-topped body. Each station gives [y, front z,
// back z, half width, squareness, scale towards the middle], and `shape` may
// move the finished points.
export function stack(stations, { around, steps, shape = (p) => p }) {
  const at = [0, 1, 2, 3, 4, 5].map((k) => curve(stations.map((s, i) => [i, s[k] ?? 1]))), rows = [];
  for (let i = 0; i <= (stations.length - 1) * steps; i++) {
    const [y, front, back, w, e, r] = at.map((f) => f(i / steps)), middle = (front + back) / 2, half = (front - back) / 2;
    rows.push(halfOutline(e, around, half / w).map(([x, z]) => shape([x * w * r, y, middle + z * half * r])));
  }
  const g = skin(rows), p = g.attributes.position, n = g.attributes.normal, soup = [];
  for (const i of g.index.array) {
    // Both halves meet flat on the centre line.
    soup.push(p.getX(i), p.getY(i), p.getZ(i), p.getX(i) < 1e-6 ? 0 : n.getX(i), n.getY(i), n.getZ(i));
  }
  return soup;
}

// Cuts along the zero line of a field and returns [inside, outside]. Triangles
// where the line bends are halved until no edge is longer than `fine`, so large
// triangles still give a clean edge.
export function cut(soup, field, fine = 0.04) {
  const inside = [], outside = [], buffer = [], d = [0, 0, 0];
  const between = (from, a, b, t) => {
    const start = buffer.length;
    for (let k = 0; k < CORNER; k++) buffer.push(from[a + k] + (from[b + k] - from[a + k]) * t);
    return start;
  };
  const put = (to, from, i, j, k) => { for (const c of [i, j, k]) for (let n = 0; n < CORNER; n++) to.push(from[c + n]); };
  const visit = (from, i, j, k) => {
    const at = [i, j, k];
    let below = 0, nearest = Infinity;
    for (let n = 0; n < 3; n++) {
      const c = at[n];
      d[n] = field(from[c], from[c + 1], from[c + 2], from[c + 3]);
      if (d[n] < 0) below++;
      nearest = Math.min(nearest, Math.abs(d[n]));
    }
    let longest = 0, edge = 0;
    for (let n = 0; n < 3; n++) {
      const p = at[n], q = at[(n + 1) % 3], length = Math.hypot(from[p] - from[q], from[p + 1] - from[q + 1], from[p + 2] - from[q + 2]);
      if (length > longest) { longest = length; edge = n; }
    }
    const bends = () => at.some((p, n) => {
      const q = at[(n + 1) % 3], mid = (k) => (from[p + k] + from[q + k]) / 2;
      return Math.abs(field(mid(0), mid(1), mid(2), mid(3)) - (d[n] + d[(n + 1) % 3]) / 2) > 0.004;
    });
    if (longest > fine && nearest < longest * 0.6 && bends()) {
      if (from !== buffer) { const start = buffer.length; put(buffer, from, i, j, k); at.forEach((_, n) => { at[n] = start + n * CORNER; }); }
      const [p, q, r] = [at[edge], at[(edge + 1) % 3], at[(edge + 2) % 3]], m = between(buffer, p, q, 0.5);
      visit(buffer, p, m, r);
      visit(buffer, m, q, r);
      return;
    }
    if (below === 3 || below === 0) { put(below ? inside : outside, from, i, j, k); return; }
    // One corner stands alone on its side of the line.
    const alone = d.findIndex((v) => (v < 0) === (below === 1)), [p, q, r] = [at[alone], at[(alone + 1) % 3], at[(alone + 2) % 3]];
    const [dp, dq, dr] = [d[alone], d[(alone + 1) % 3], d[(alone + 2) % 3]], sides = below === 1 ? [inside, outside] : [outside, inside];
    const copy = (c) => between(from, c, c, 0), a = copy(p), b = copy(q), c = copy(r);
    const ab = between(buffer, a, b, dp / (dp - dq)), ac = between(buffer, a, c, dp / (dp - dr));
    put(sides[0], buffer, a, ab, ac);
    put(sides[1], buffer, ab, b, c);
    put(sides[1], buffer, ab, c, ac);
  };
  for (let t = 0; t < soup.length; t += TRIANGLE) {
    visit(soup, t, t + CORNER, t + CORNER * 2);
    buffer.length = 0;
  }
  return [inside, outside];
}

// Signed distance to a closed outline in a plane.
export function outline(points) {
  const n = points.length, xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  return (x, y) => {
    let best = Infinity, sign = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = xs[j] - xs[i], ey = ys[j] - ys[i], wx = x - xs[i], wy = y - ys[i];
      const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey))), dx = wx - ex * t, dy = wy - ey * t;
      best = Math.min(best, dx * dx + dy * dy);
      const above = y >= ys[i], under = y < ys[j], left = ex * wy > ey * wx;
      if ((above && under && left) || (!above && !under && !left)) sign = -sign;
    }
    return sign * Math.sqrt(best);
  };
}

// Moves a soup along its normals. Below 0 sinks it into the body.
export function sink(soup, depth) {
  const out = soup.slice();
  for (let i = 0; i < out.length; i += CORNER) for (let k = 0; k < 3; k++) out[i + k] += out[i + 3 + k] * depth;
  return out;
}

// Both halves of the body as one shape.
export function whole(soup) {
  const position = [], normal = [];
  for (const side of [1, -1]) for (let t = 0; t < soup.length; t += TRIANGLE) for (const k of side > 0 ? [0, 1, 2] : [0, 2, 1]) {
    const c = t + k * CORNER;
    position.push(side * soup[c], soup[c + 1], soup[c + 2]);
    normal.push(side * soup[c + 3], soup[c + 4], soup[c + 5]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

// Where a line along `axis` through [a, b] leaves the body: a and b are x and y
// for a line along z, or z and y for a line along x.
export function hitAlong(soup, axis, a, b, sign) {
  const u = axis === 'z' ? 0 : 2, w = 2 - u;
  let best = -Infinity;
  for (let p = 0; p < soup.length; p += TRIANGLE) {
    const q = p + CORNER, r = q + CORNER;
    const px = soup[p + u] - a, qx = soup[q + u] - a, rx = soup[r + u] - a;
    if ((px > 0 && qx > 0 && rx > 0) || (px < 0 && qx < 0 && rx < 0)) continue;
    const py = soup[p + 1] - b, qy = soup[q + 1] - b, ry = soup[r + 1] - b, area = (qx - px) * (ry - py) - (rx - px) * (qy - py);
    if (!area) continue;
    const i = (qx * ry - rx * qy) / area, j = (rx * py - px * ry) / area, k = 1 - i - j;
    if (Math.min(i, j, k) > -1e-6) best = Math.max(best, sign * (i * soup[p + w] + j * soup[q + w] + k * soup[r + w]));
  }
  return sign * best;
}
