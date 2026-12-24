import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './rng.js';

const paint = (geometry, hex) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(hex), count = g.attributes.position.count, colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
  g.deleteAttribute('uv');
  return g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
};
const lathe = (points, segments = 20) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
const ball = (r, x, y, z, hex, sy = 1) => paint(new THREE.SphereGeometry(r, 9, 6).scale(1, sy, 1).translate(x, y, z), hex);
const box = (w, h, d, x, y, z, hex, turn = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z), hex);
const tint = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();

const PLATE = 0xd3d7d8, LEAF = 0x5c8f45, CHUTNEY = 0xe9ecd8, SAMBAR = 0xb5622a;
const plate = () => paint(lathe([[0, .004], [.095, .004], [.125, .022], [.135, .024], [.135, .019], [.1, 0], [0, 0]]), PLATE);
const pot = (x, z, hex) => [
  paint(lathe([[0, 0], [.026, 0], [.031, .026], [.028, .026], [.024, .004]], 12).translate(x, .006, z), PLATE),
  paint(new THREE.CylinderGeometry(.027, .025, .004, 12).translate(x, .026, z), hex),
];

// A heap of rice or noodles with vegetables, egg or chicken pieces through it.
function heap(kind, color, name) {
  const r = rng(name.length * 97 + name.charCodeAt(0));
  const parts = [ball(.092, 0, .012, 0, color, .5)];
  const extras = [LEAF, 0xd9682c];
  if (/egg/i.test(name)) extras.push(0xfaf3dc, 0xf0c14a);
  if (/chicken|kadai/i.test(name)) extras.push(0x9c4a22, 0x8a3c1b);
  if (/paneer|curd|pongal/i.test(name)) extras.push(0xfbf6e6);
  if (/mushroom/i.test(name)) extras.push(0xbfa58a);
  for (let i = 0; i < 46; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * .085;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, y = .014 + .046 * Math.sqrt(Math.max(0, 1 - (d / .092) ** 2));
    const extra = i % 3 === 0, hex = extra ? extras[Math.floor(r() * extras.length)] : tint(color, .82 + r() * .3);
    if (kind === 'noodles' && !extra) parts.push(paint(new THREE.TorusGeometry(.012 + r() * .014, .0028, 4, 9, 4.4).rotateX(Math.PI / 2 + (r() - .5)).rotateY(a).translate(x, y, z), hex));
    else parts.push(box(extra ? .013 : .012, extra ? .011 : .004, extra ? .013 : .004, x, y, z, hex, a));
  }
  return [parts];
}

// Pieces go one by one, so each entry of the outer list is eaten on its own.
const FOODS = {
  rice: heap,
  noodles: heap,
  dosa: (kind, color) => [-.045, 0, .045].map((x) => [paint(new THREE.CylinderGeometry(.021, .021, .062, 12).rotateZ(Math.PI / 2).rotateY(.1).translate(x * 1.35, .026, .02), color)]),
  round: (kind, color) => [0, 1, 2].map((i) => [paint(new THREE.CylinderGeometry(.07, .072, .01, 18).translate((i - 1) * .012, .012 + i * .011, .012), tint(color, 1 - i * .06))]),
  bites: (kind, color, name) => [[-.045, -.03], [.03, -.045], [-.035, .042], [.045, .03], [0, 0]].map(([x, z], i) => {
    if (/samosa/i.test(name)) return [paint(new THREE.ConeGeometry(.034, .05, 3).rotateY(i).translate(x, .03, z), color)];
    if (/puff|cutlet/i.test(name)) return [box(.045, .024, .036, x, .02, z, color, i)];
    if (/fries/i.test(name)) return [0, 1, 2, 3].map((k) => box(.06, .008, .008, x + k * .006, .01 + k * .007, z + k * .008, color, i * 1.3 + k));
    if (/vadai/i.test(name)) return [paint(new THREE.TorusGeometry(.02, .012, 7, 12).rotateX(Math.PI / 2).translate(x, .018, z), color)];
    return [ball(.024, x, .022, z, color, .85)];
  }),
  sandwich: () => [-1, 1].map((s) => [
    paint(new THREE.CylinderGeometry(.06, .06, .012, 3).rotateY(s * .5).translate(s * .042, .014, 0), 0xc58a45),
    paint(new THREE.CylinderGeometry(.058, .058, .008, 3).rotateY(s * .5).translate(s * .042, .024, 0), LEAF),
    paint(new THREE.CylinderGeometry(.06, .06, .012, 3).rotateY(s * .5).translate(s * .042, .034, 0), 0xd39c56),
  ]),
  burger: () => [[
    paint(new THREE.CylinderGeometry(.052, .048, .018, 16).translate(0, .015, 0), 0xc07a35),
    paint(new THREE.CylinderGeometry(.056, .056, .007, 16).translate(0, .027, 0), LEAF),
    paint(new THREE.CylinderGeometry(.053, .053, .014, 16).translate(0, .037, 0), 0x5b2f1c),
    paint(new THREE.SphereGeometry(.053, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .72, 1).translate(0, .044, 0), 0xc9843d),
  ]],
  cake: (kind, color, name) => [[
    box(.075, .034, .055, 0, .022, 0, color), box(.077, .008, .057, 0, .043, 0, tint(color, .7)),
    ...(/ice cream/i.test(name) ? [ball(.026, 0, .064, 0, 0xf6ead0)] : []),
  ]],
  biscuit: (kind, color) => [[-.035, -.02], [.035, -.01], [0, .035]].map(([x, z]) => [paint(new THREE.CylinderGeometry(.027, .027, .009, 14).translate(x, .01, z), color)]),
  bowl: (kind, color, name) => {
    const r = rng(name.length * 31), parts = [paint(new THREE.CylinderGeometry(.075, .06, .03, 20).translate(0, .032, 0), color)];
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * .06;
      parts.push(box(.014, .008, .012, Math.cos(a) * d, .049, Math.sin(a) * d, [LEAF, tint(color, 1.25), 0xf3e6bd][i % 3], a));
    }
    return [parts];
  },
};

// Dishes are eaten from a plate with the right hand. The rest is held in it.
const HELD = {
  cup: { drink: true, r: [.024, .031], h: .078, shell: 0xa9683c },
  glass: { drink: true, r: [.027, .036], h: .125 },
  bottle: { drink: true, r: [.027, .027], h: .15 },
};

const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: THREE.DoubleSide });
const clear = new THREE.MeshStandardMaterial({ color: 0xe8f3f5, transparent: true, opacity: .3, roughness: .12, depthWrite: false, side: THREE.DoubleSide });

export function buildMeal({ name, kind, color }) {
  const group = new THREE.Group();
  group.name = 'meal';
  const mesh = (parts, material = solid) => {
    const m = new THREE.Mesh(mergeGeometries(parts), material);
    parts.forEach((g) => g.dispose());
    m.castShadow = material === solid;
    group.add(m);
    return m;
  };
  const held = HELD[kind];
  let show;
  if (held) {
    const { r: [low, high], h } = held;
    // The liquid sinks towards the base, and the hand closes round the middle.
    const fill = mesh([paint(new THREE.CylinderGeometry(high * .93, low * .93, h * .84, 16).translate(0, h * .44, 0), color)]);
    if (held.shell) mesh([paint(lathe([[0, .002], [low, .002], [high, h]], 16), held.shell)]);
    else mesh([lathe([[0, 0], [low, 0], [high, h]], 16)], clear);
    if (kind === 'glass') mesh([paint(new THREE.CylinderGeometry(.0035, .0035, .17, 6).rotateZ(-.16).translate(.008, .1, 0), 0xd4473f)]);
    if (kind === 'bottle') mesh([
      paint(lathe([[high, h], [.012, h + .03], [.012, h + .045]], 12), /water/i.test(name) ? 0xdcebf0 : color),
      paint(new THREE.CylinderGeometry(.014, .014, .014, 10).translate(0, h + .05, 0), 0x2f6fb0),
      paint(new THREE.CylinderGeometry(high * 1.03, high * 1.03, .045, 16, 1, true).translate(0, h * .55, 0), /water/i.test(name) ? 0x3a86c4 : 0xe8e4d8),
    ]);
    for (const child of group.children) child.position.y = -h * .5;
    show = (left) => { fill.visible = left > 0; fill.scale.y = Math.max(.01, left); };
  } else if (kind === 'cone') {
    mesh([paint(new THREE.ConeGeometry(.026, .1, 12).rotateX(Math.PI).translate(0, .02, 0), 0xcf9a52)]);
    const scoop = mesh([ball(.033, 0, .085, 0, color), ball(.024, 0, .117, 0, tint(color, 1.2)), ball(.012, 0, .14, 0, color)]);
    show = (left) => { scoop.visible = left > 0; scoop.scale.set(.6 + .4 * left, Math.max(.01, left), .6 + .4 * left); scoop.position.y = .06 * (1 - left); };
  } else if (kind === 'packet') {
    const small = /chocolate/i.test(name);
    const pack = mesh(small ? [box(.07, .02, .03, 0, .01, 0, color)] : [box(.1, .13, .035, 0, .04, 0, color), box(.07, .05, .037, 0, .05, 0, 0xf4efdd)]);
    show = (left) => { pack.scale.y = .35 + .65 * left; };
  } else {
    mesh(kind === 'bowl'
      ? [paint(lathe([[0, 0], [.05, 0], [.082, .052], [.078, .052], [.048, .006], [0, .006]]), PLATE)]
      : [plate(), ...(kind === 'dosa' || kind === 'round' ? [...pot(-.045, -.062, CHUTNEY), ...pot(.03, -.07, SAMBAR)] : [])]);
    const pieces = FOODS[kind](kind, color, name).map((parts) => mesh(parts));
    show = (left) => pieces.forEach((piece, i) => {
      if (pieces.length > 1) piece.visible = i < Math.ceil(left * pieces.length - 1e-6);
      else { piece.visible = left > 0; piece.scale.set(.45 + .55 * left, Math.max(.01, left), .45 + .55 * left); }
    });
  }
  show(1);
  return {
    group,
    onPlate: Boolean(FOODS[kind]),
    drink: Boolean(held?.drink),
    show,
    dispose() {
      group.removeFromParent();
      group.traverse((o) => o.geometry?.dispose());
    },
  };
}
