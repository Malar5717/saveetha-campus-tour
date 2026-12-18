// Vector hieroglyphs for the tapered sandstone planter in court #2. Each glyph is a
// silhouette drawn with path commands in a unit box (-.5..+.5), then placed where the
// user's 15 December photo shows it. Placement coordinates are photo pixels of the
// planter face (see FACE), rectified to the texture; identities are read by eye, so
// small glyphs may differ from the carving.

// Face outline in photo pixels: left edge x at the top row, slant per pixel of height, size.
const FACE = { top: 2630, bottom: 3930, xl: 300, xr: 1720, slant: .17 };

// [type, photoX, photoY, size multiplier]
const PLACED = [
  // Upper left half.
  ['bowl', 340, 2645], ['ibisF', 455, 2690], ['crook', 575, 2675], ['dot', 625, 2670, .5], ['dot', 625, 2722, .5],
  ['meander', 705, 2700], ['flag', 755, 2695], ['bowl', 860, 2690, 1.3],
  ['star', 337, 2750], ['vultureF', 450, 2785], ['club', 595, 2785], ['meander', 720, 2770, .8], ['bar', 870, 2745],
  ['seated', 330, 2845], ['falconBox', 455, 2900], ['ankh', 575, 2870], ['ankh', 615, 2870], ['flag', 690, 2880],
  ['flag', 750, 2880], ['dot', 718, 2890, .5], ['heron', 860, 2860], ['dot', 880, 2845, .6],
  ['horns', 315, 2955], ['vulture', 435, 2990], ['owl', 482, 2985, .8], ['crook', 560, 2970], ['pillar', 612, 3010],
  ['ladder', 685, 3010], ['dot', 715, 3005, .6], ['arch', 820, 3005],
  ['bar', 310, 3000, .8],
  ['flower4', 282, 3085], ['reed', 375, 3125], ['dome', 430, 3085, .6], ['bowlBar', 430, 3128], ['fan', 538, 3075],
  ['sistrum', 578, 3110], ['standOffer', 680, 3115, 1.1], ['cartouche', 808, 3150], ['hook', 870, 3105],
  ['aa', 250, 3175], ['aa', 295, 3180], ['ibisHook', 400, 3230], ['kneel', 540, 3225], ['lotus', 690, 3235],
  ['wedjat', 840, 3195], ['ring', 830, 3262, .7],
  // Upper right half.
  ['couch', 990, 2640], ['crook', 1120, 2640], ['crook', 1170, 2640], ['bowl', 1240, 2640, 1.2], ['kneel', 1380, 2655, .8],
  ['hook', 1415, 2640], ['was', 1640, 2650], ['flag', 1710, 2640],
  ['block', 1000, 2750, .6], ['bar', 1005, 2790], ['star', 1240, 2740], ['vulture', 1395, 2790], ['flag', 1450, 2775],
  ['club', 1620, 2780], ['meander', 1700, 2780, .8],
  ['wedjat', 1000, 2850], ['crookStaff', 1120, 2830], ['flag', 1280, 2825], ['kneel', 1285, 2880], ['falconBox', 1510, 2905],
  ['ankh', 1540, 2880], ['ankh', 1580, 2880], ['flag', 1665, 2835], ['flag', 1715, 2890], ['dot', 1690, 2890, .6],
  ['knot', 970, 2900, .7], ['bar', 1035, 2900, .5],
  ['ankh', 970, 2990], ['ankh', 1038, 2990], ['meander', 1110, 2925, .9], ['meander', 1180, 2925, .9], ['reedRow', 1150, 2995],
  ['crook', 1475, 2975], ['jar', 1490, 3040, .6], ['owl', 1480, 2985, .8], ['vulture', 1460, 2990],
  ['kneel', 1000, 3055], ['cartAnkh', 1150, 3090], ['flower4', 1245, 3110], ['reed', 1400, 3085], ['dome', 1455, 3075, .6],
  ['bowlBar', 1460, 3120], ['fan', 1580, 3080], ['sistrum', 1620, 3110], ['standOffer', 1740, 3150, 1.1], ['lotus', 1750, 3190],
  ['couch', 990, 3205], ['scarab', 1150, 3200], ['aa', 1260, 3210], ['ibisHook', 1400, 3190], ['kneel', 1580, 3220],
  ['lotus', 1740, 3235], ['bowl', 1000, 3300, 1.1], ['bars', 1150, 3310],
  // Lower left half.
  ['heron', 255, 3330, 1.1], ['diamondBar', 255, 3440], ['dome', 200, 3515, .8], ['block', 255, 3500, .9],
  ['wedjat', 390, 3320, .9], ['block', 370, 3355, .5], ['dome', 410, 3355, .5], ['couch', 390, 3410], ['falcon', 355, 3485, 1.15],
  ['kneel', 215, 3570], ['hook', 385, 3630], ['sistrum', 155, 3720], ['reed', 215, 3735], ['stela', 310, 3770],
  ['djed', 355, 3790], ['pedestal', 180, 3825], ['block', 195, 3880, .8],
  ['zigzag', 540, 3305], ['survey', 540, 3375], ['hand', 520, 3435], ['ticks', 500, 3520], ['cross', 500, 3615],
  ['crook', 555, 3620], ['jar3', 500, 3730], ['stain', 255, 3705], ['stain', 380, 3830], ['stain', 600, 3830],
  ['lotus', 680, 3295], ['bars', 680, 3345], ['twist3', 680, 3420], ['sphinx', 680, 3500, 1.1], ['jar3', 675, 3620],
  ['wedjat', 660, 3705, 1.1], ['bars', 660, 3755], ['bars', 660, 3815], ['ring', 835, 3320, 1.3], ['bars', 840, 3380],
  ['sphinx', 840, 3475, 1.1], ['ankhPlant', 800, 3570], ['feather', 795, 3740], ['reed', 865, 3760], ['dome', 795, 3860, .8],
  ['bowl', 840, 3910, .8],
  // Lower right half.
  ['sunring', 980, 3300], ['flag', 1010, 3310], ['bowl', 1030, 3405, 1.5], ['bars', 1135, 3270], ['vessel', 1150, 3320],
  ['arch', 1150, 3385], ['wedjatRing', 1150, 3445], ['ticks', 1180, 3525], ['bars', 1160, 3600],
  ['seatedW', 980, 3495, 1.1], ['loaf', 960, 3640, 1.3], ['legs', 985, 3790], ['bars', 970, 3855], ['dog', 995, 3915],
  ['snake', 1150, 3690], ['dome', 1170, 3715, .5], ['meander', 1155, 3790, 1.1], ['bars', 1160, 3835],
  ['heron', 1300, 3335, 1.1], ['block', 1405, 3365, .8], ['dome', 1470, 3365, .5], ['wedjat', 1445, 3295, .9],
  ['couch', 1415, 3410], ['vulture', 1380, 3495, 1.2], ['kneel', 1320, 3580, .9], ['hook', 1475, 3415], ['crook', 1650, 3330],
  ['zigzag', 1700, 3315], ['survey', 1650, 3380], ['jar3', 1665, 3620], ['sphinx', 1640, 3475, 1.1], ['hand', 1580, 3590],
  ['dome', 1665, 3500, .5], ['cross', 1560, 3550], ['crook', 1640, 3560],
  ['vessel', 1310, 3680], ['cross', 1320, 3760], ['flag', 1480, 3720], ['jar', 1560, 3790, .8],
  ['kneel', 1700, 3870, .9], ['reed', 1280, 3720], ['pedestal', 1360, 3830], ['block', 1385, 3880, .8],
  ['jar3', 1790, 3590], ['ibis', 1790, 3440, .9], ['bars', 1760, 3880],
];

const rect = (g, x, y, w, h) => g.fillRect(x, y, w, h);
const stroke = (g, w, fn) => { g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); fn(); g.stroke(); };
const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };

// Birds share one silhouette. neck = neck length, beak = beak length, hook bends the tip down.
function bird(g, { neck = .1, beak = .12, tail = .3, legs = .22, round = 1, hook = false, curve = false } = {}) {
  g.save();
  g.rotate(-.12);
  ell(g, 0, .05, .2 * round, .15, .3);
  g.beginPath(); g.moveTo(.1, .12); g.lineTo(.1 + tail * .55, .45 * tail + .25); g.lineTo(.2, .1); g.fill();
  const hx = -.12, hy = -.12 - neck;
  stroke(g, .09, () => { g.moveTo(-.08, -.02); g.lineTo(hx, hy); });
  ell(g, hx, hy, .08, .07);
  g.beginPath(); g.moveTo(hx - .06, hy - .02);
  if (curve) g.quadraticCurveTo(hx - beak - .06, hy + .02, hx - beak - .1, hy + .16);
  else g.lineTo(hx - beak - .06, hy + (hook ? .05 : .02));
  g.lineTo(hx - .05, hy + .04); g.fill();
  stroke(g, .025, () => { g.moveTo(-.02, .18); g.lineTo(-.04, .18 + legs); g.moveTo(.06, .18); g.lineTo(.05, .18 + legs); });
  g.restore();
}

function person(g, { kneel = false, jar = false, woman = false, offer = false } = {}) {
  ell(g, -.02, -.3, .09, .1);
  if (woman) { ell(g, .06, -.27, .09, .13); }
  g.beginPath(); g.moveTo(-.12, -.2); g.lineTo(.1, -.2); g.lineTo(.16, .2); g.lineTo(-.14, .2); g.fill();
  rect(g, -.2, .17, .4, .1);
  if (!kneel) { rect(g, -.28, .17, .08, .1); }
  stroke(g, .06, () => { g.moveTo(-.1, -.1); g.lineTo(-.26, -.02); g.lineTo(offer ? -.3 : -.22, offer ? -.3 : .1); });
  if (jar) { rect(g, -.08, -.5, .16, .18); }
}

function ankh(g) {
  stroke(g, .07, () => { g.ellipse(0, -.26, .13, .2, 0, 0, Math.PI * 2); });
  rect(g, -.04, -.08, .08, .6);
  rect(g, -.26, -.03, .52, .07);
}

function eye(g) {
  stroke(g, .07, () => { g.moveTo(-.46, 0); g.quadraticCurveTo(0, -.34, .46, 0); g.quadraticCurveTo(0, .12, -.46, 0); });
  ell(g, 0, -.04, .11, .11);
  stroke(g, .06, () => { g.moveTo(.0, .1); g.lineTo(-.05, .3); g.quadraticCurveTo(.1, .4, .26, .28); });
  stroke(g, .05, () => { g.moveTo(.2, -.02); g.quadraticCurveTo(.4, .1, .48, -.04); });
}

function meander(g) {
  stroke(g, .08, () => {
    g.moveTo(-.4, .4); g.lineTo(-.4, -.4); g.lineTo(.4, -.4); g.lineTo(.4, .3); g.lineTo(-.15, .3);
    g.lineTo(-.15, -.1); g.lineTo(.15, -.1); g.lineTo(.15, .05);
  });
}

function couch(g, head = false) {
  g.beginPath(); g.moveTo(-.45, .25); g.lineTo(-.4, .0); g.quadraticCurveTo(-.1, -.1, .25, -.02); g.lineTo(.4, .25); g.fill();
  ell(g, head ? -.34 : .42, head ? -.18 : -.05, .09, .1);
  if (head) rect(g, -.43, -.12, .1, .18);
  rect(g, -.48, .25, .96, .07);
  stroke(g, .04, () => { g.moveTo(.4, .05); g.lineTo(.5, -.2); });
}

const GLYPHS = {
  ankh,
  wedjat: eye,
  wedjatRing: (g) => { eye(g); g.save(); g.scale(.5, .5); g.translate(0, -.55); stroke(g, .1, () => g.arc(0, 0, .3, 0, 7)); g.restore(); },
  seated: (g) => person(g, { offer: true }),
  seatedW: (g) => person(g, { woman: true }),
  kneel: (g) => person(g, { kneel: true }),
  standOffer: (g) => { ell(g, 0, -.3, .08, .09); rect(g, -.07, -.2, .14, .5); rect(g, -.15, -.45, .3, .05); rect(g, -.1, -.5, .2, .12); rect(g, -.09, .3, .18, .08); stroke(g, .05, () => { g.moveTo(-.1, -.15); g.lineTo(-.2, -.4); g.moveTo(.1, -.15); g.lineTo(.2, -.4); }); },
  heron: (g) => bird(g, { neck: .2, beak: .2, tail: .2, legs: .3, round: .8 }),
  ibis: (g) => bird(g, { neck: .15, beak: .2, curve: true, legs: .25 }),
  ibisF: (g) => { g.globalAlpha *= .45; bird(g, { neck: .15, beak: .2, curve: true }); },
  ibisHook: (g) => { bird(g, { neck: .12, beak: .18, curve: true, legs: .15 }); stroke(g, .05, () => { g.moveTo(.3, .4); g.lineTo(.0, .1); g.lineTo(-.3, .3); }); },
  vulture: (g) => bird(g, { neck: .05, beak: .1, tail: .5, hook: true, legs: .2 }),
  vultureF: (g) => { g.globalAlpha *= .45; bird(g, { neck: .05, beak: .1, tail: .5, hook: true }); },
  owl: (g) => { ell(g, 0, .05, .13, .2); ell(g, 0, -.2, .1, .09); rect(g, -.2, .3, .4, .04); },
  falcon: (g) => bird(g, { neck: .04, beak: .08, tail: .55, hook: true, legs: .2, round: 1.1 }),
  falconBox: (g) => { g.save(); g.scale(.72, .72); g.translate(0, .08); bird(g, { neck: .04, beak: .08, tail: .5, hook: true, legs: .2 }); g.restore(); g.save(); g.lineWidth = .035; g.strokeRect(-.46, -.46, .92, .92); g.restore(); },
  star: (g) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .12 : .46; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); },
  bowl: (g) => { g.beginPath(); g.moveTo(-.42, -.1); g.quadraticCurveTo(0, .45, .42, -.1); g.fill(); },
  bowlBar: (g) => { g.beginPath(); g.moveTo(-.4, -.12); g.quadraticCurveTo(0, .24, .4, -.12); g.fill(); rect(g, -.42, .16, .84, .05); },
  dome: (g) => { g.beginPath(); g.moveTo(-.4, .15); g.quadraticCurveTo(0, -.5, .4, .15); g.fill(); },
  loaf: (g) => { g.beginPath(); g.moveTo(-.45, .18); g.quadraticCurveTo(-.4, -.3, 0, -.3); g.quadraticCurveTo(.4, -.3, .45, .18); g.fill(); },
  bar: (g) => rect(g, -.4, -.03, .8, .06),
  bars: (g) => { rect(g, -.4, -.14, .8, .06); rect(g, -.4, .0, .8, .06); rect(g, -.4, .14, .8, .06); },
  block: (g) => rect(g, -.2, -.3, .4, .6),
  dot: (g) => ell(g, 0, 0, .2, .2),
  ring: (g) => stroke(g, .08, () => g.arc(0, 0, .34, 0, 7)),
  sunring: (g) => { ell(g, 0, 0, .18, .18); rect(g, .26, -.4, .06, .8); },
  crook: (g) => stroke(g, .07, () => { g.moveTo(.1, .45); g.lineTo(.1, -.35); g.quadraticCurveTo(.1, -.48, -.12, -.45); }),
  hook: (g) => { stroke(g, .07, () => { g.moveTo(-.15, .35); g.lineTo(-.15, -.3); g.lineTo(.2, -.3); }); rect(g, -.3, .33, .35, .06); },
  crookStaff: (g) => { stroke(g, .06, () => { g.moveTo(-.25, .4); g.lineTo(.25, -.2); g.quadraticCurveTo(.3, -.4, .1, -.4); g.moveTo(.25, .4); g.lineTo(-.15, -.1); }); },
  club: (g) => { rect(g, -.4, -.04, .8, .08); ell(g, .4, 0, .08, .13); },
  flag: (g) => { g.beginPath(); g.moveTo(-.08, .4); g.quadraticCurveTo(-.12, -.1, .02, -.42); g.quadraticCurveTo(.14, -.05, .1, .4); g.fill(); },
  feather: (g) => { g.beginPath(); g.moveTo(-.1, .42); g.quadraticCurveTo(-.2, -.1, .0, -.45); g.quadraticCurveTo(.2, -.1, .1, .42); g.fill(); },
  pillar: (g) => { g.beginPath(); g.moveTo(-.04, -.45); g.lineTo(.04, -.45); g.lineTo(.08, .4); g.lineTo(-.14, .4); g.fill(); rect(g, -.16, .38, .3, .05); },
  ladder: (g) => { stroke(g, .045, () => { g.moveTo(-.09, -.4); g.lineTo(-.09, .4); g.moveTo(.09, -.4); g.lineTo(.09, .3); for (let y = -.3; y < .3; y += .13) { g.moveTo(-.09, y); g.lineTo(.09, y); } }); },
  arch: (g) => { g.save(); g.lineWidth = .08; g.beginPath(); g.moveTo(-.4, .05); g.lineTo(-.4, -.05); g.lineTo(.4, -.05); g.stroke(); g.restore(); rect(g, -.4, -.1, .1, .2); },
  horns: (g) => { g.beginPath(); g.moveTo(-.42, .3); g.lineTo(-.34, -.15); g.lineTo(-.28, .3); g.fill(); g.beginPath(); g.moveTo(.42, .3); g.lineTo(.36, -.18); g.lineTo(.28, .3); g.fill(); rect(g, -.42, .28, .84, .06); },
  flower4: (g) => { for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); ell(g, 0, -.24, .07, .17); g.restore(); } rect(g, -.02, .1, .04, .3); },
  reed: (g) => { stroke(g, .05, () => { g.moveTo(0, .45); g.lineTo(0, -.3); g.quadraticCurveTo(0, -.45, -.12, -.4); }); for (const y of [.1, .25, .38]) { g.beginPath(); g.moveTo(0, y); g.lineTo(-.14, y - .1); g.lineTo(.0, y - .04); g.lineTo(.14, y - .1); g.fill(); } },
  aa: (g) => { stroke(g, .07, () => { g.moveTo(-.2, .4); g.lineTo(-.2, -.2); g.quadraticCurveTo(0, -.5, .2, -.2); g.lineTo(.2, .4); g.moveTo(-.2, -.02); g.lineTo(.2, -.02); }); },
  fan: (g) => { g.beginPath(); g.moveTo(-.2, -.4); g.quadraticCurveTo(0, -.55, .3, -.35); g.lineTo(.0, -.25); g.fill(); stroke(g, .06, () => { g.moveTo(-.05, -.25); g.quadraticCurveTo(-.2, .1, -.34, .4); }); },
  sistrum: (g) => { stroke(g, .05, () => { g.moveTo(0, -.1); g.lineTo(0, -.4); g.moveTo(0, .0); g.lineTo(0, .1); }); ell(g, 0, .27, .13, .15); },
  cartouche: (g) => { stroke(g, .06, () => { g.moveTo(-.2, -.4); g.quadraticCurveTo(-.22, -.5, 0, -.5); g.quadraticCurveTo(.22, -.5, .2, -.4); g.lineTo(.2, .4); g.lineTo(-.2, .4); g.closePath(); }); rect(g, .28, -.4, .06, .35); },
  cartAnkh: (g) => { stroke(g, .06, () => { g.moveTo(-.4, .4); g.lineTo(-.4, -.4); g.lineTo(.4, -.4); g.lineTo(.4, .4); }); g.save(); g.scale(.6, .6); g.translate(0, .1); ankh(g); g.restore(); },
  lotus: (g) => { rect(g, -.4, -.34, .8, .05); rect(g, -.04, -.34, .08, .25); for (const x of [-.28, 0, .28]) { g.beginPath(); g.moveTo(x - .1, .1); g.quadraticCurveTo(x, -.25, x + .1, .1); g.quadraticCurveTo(x, .12, x - .1, .1); g.fill(); stroke(g, .03, () => { g.moveTo(x, .1); g.lineTo(x * .5, .4); }); } },
  scarab: (g) => { ell(g, 0, 0, .14, .14); stroke(g, .07, () => { g.moveTo(-.2, -.1); g.quadraticCurveTo(-.45, -.05, -.45, .22); g.moveTo(.2, -.1); g.quadraticCurveTo(.45, -.05, .45, .22); }); rect(g, -.4, .35, .8, .05); },
  twist3: (g) => { for (const x of [-.3, 0, .3]) stroke(g, .05, () => { g.moveTo(x - .08, -.4); g.bezierCurveTo(x - .12, -.1, x + .12, .1, x + .08, .4); g.moveTo(x + .08, -.4); g.bezierCurveTo(x + .12, -.1, x - .12, .1, x - .08, .4); }); rect(g, -.4, -.5, .8, .05); },
  jar: (g) => { g.beginPath(); g.moveTo(-.06, -.4); g.lineTo(.06, -.4); g.lineTo(.07, -.25); g.quadraticCurveTo(.2, 0, 0, .4); g.quadraticCurveTo(-.2, 0, -.07, -.25); g.fill(); rect(g, -.12, -.44, .24, .05); },
  jar3: (g) => { for (const x of [-.32, 0, .32]) { g.save(); g.translate(x, 0); g.scale(.8, .8); GLYPHS.jar(g); g.restore(); } },
  zigzag: (g) => stroke(g, .06, () => { g.moveTo(-.45, .05); for (let i = 0; i < 6; i++) g.lineTo(-.45 + (i + 1) * .15, i % 2 ? .05 : -.12); }),
  survey: (g) => { stroke(g, .05, () => { g.moveTo(-.4, .35); g.lineTo(.0, -.35); g.lineTo(.3, -.1); g.lineTo(-.1, .05); g.moveTo(.0, -.35); g.lineTo(.05, -.45); }); ell(g, .3, .2, .09, .09); },
  hand: (g) => { ell(g, 0, .0, .16, .15); for (let i = -1; i <= 1; i++) rect(g, i * .09 - .03, -.38, .06, .3); rect(g, -.04, .1, .08, .3); },
  ticks: (g) => { for (const x of [-.25, 0, .25]) rect(g, x - .03, -.2, .07, .4); },
  cross: (g) => { rect(g, -.025, -.4, .05, .8); rect(g, -.25, -.18, .5, .05); },
  djed: (g) => { rect(g, -.03, -.45, .06, .9); for (const y of [-.3, -.18, -.06, .06]) rect(g, -.22, y, .44, .05); },
  stela: (g) => { g.beginPath(); g.moveTo(-.1, -.4); g.lineTo(.12, -.4); g.lineTo(.04, .4); g.lineTo(-.12, .35); g.fill(); },
  pedestal: (g) => { g.beginPath(); g.moveTo(0, -.4); g.lineTo(.12, -.28); g.lineTo(0, -.16); g.lineTo(-.12, -.28); g.fill(); rect(g, -.22, -.12, .44, .06); rect(g, -.2, -.02, .15, .4); },
  diamondBar: (g) => { g.beginPath(); g.moveTo(0, -.25); g.lineTo(.1, -.15); g.lineTo(0, -.05); g.lineTo(-.1, -.15); g.fill(); rect(g, -.4, -.02, .8, .08); rect(g, -.4, .15, .8, .02); },
  sphinx: (g) => couch(g, true),
  couch: (g) => couch(g, false),
  dog: (g) => { g.beginPath(); g.moveTo(-.4, .1); g.lineTo(-.2, -.02); g.lineTo(.3, -.02); g.lineTo(.4, -.15); g.lineTo(.45, .0); g.lineTo(.3, .08); g.lineTo(.3, .3); g.lineTo(.2, .3); g.lineTo(.2, .12); g.lineTo(-.25, .12); g.lineTo(-.28, .3); g.lineTo(-.38, .3); g.fill(); },
  snake: (g) => stroke(g, .07, () => { g.moveTo(.4, -.35); g.bezierCurveTo(-.2, -.4, .5, .0, -.1, .1); g.bezierCurveTo(-.4, .15, -.3, .4, -.1, .35); }),
  legs: (g) => { for (const x of [-.18, .14]) { rect(g, x - .05, -.4, .1, .75); rect(g, x - .05, .3, .22, .08); } },
  meanderBox: meander,
  meanderC: meander,
  was: (g) => { stroke(g, .06, () => { g.moveTo(-.3, -.4); g.lineTo(-.2, .4); g.moveTo(.3, -.4); g.lineTo(.2, .4); g.moveTo(-.4, .0); g.lineTo(.4, .0); g.moveTo(0, -.45); g.lineTo(0, .45); }); },
  reedRow: (g) => { rect(g, -.4, .1, .8, .05); for (let x = -.38; x < .4; x += .09) rect(g, x, -.28, .045, .38); },
  knot: (g) => { ell(g, 0, -.1, .12, .12); rect(g, -.04, .0, .08, .35); rect(g, -.18, .15, .36, .05); },
  vessel: (g) => { g.beginPath(); g.moveTo(-.4, -.25); g.lineTo(.4, -.25); g.lineTo(.35, .1); g.quadraticCurveTo(0, .3, -.35, .1); g.fill(); rect(g, -.4, -.4, .8, .05); },
  ankhPlant: (g) => { g.save(); g.scale(.6, .6); g.translate(-.3, 0); ankh(g); g.restore(); },
  stain: (g, W) => { g.fillStyle = 'rgba(120,76,42,.32)'; ell(g, 0, 0, .35, .5, .3); },
};
GLYPHS.meander = meander;

const FILL = ['ankh', 'vulture', 'kneel', 'bars', 'crook', 'dome', 'jar3', 'flag', 'owl', 'cross', 'wedjat', 'sistrum', 'ibis', 'seated', 'reed', 'twist3', 'ticks', 'hand', 'zigzag', 'couch'];

// Draw every glyph into g, a 2D context of size W x H, in the ink colour.
export function drawGlyphs(g, W, H, ink, rngFn, { stains = true } = {}) {
  const cell = W * .058;
  const toTex = (X, Y) => {
    const left = FACE.xl - (Y - FACE.top) * FACE.slant, width = FACE.xr - FACE.xl + 2 * (Y - FACE.top) * FACE.slant;
    return [(X - left) / width, (Y - FACE.top) / (FACE.bottom - FACE.top)];
  };
  const list = [];
  for (const [type, X, Y, k = 1] of PLACED) {
    const [u, v] = toTex(X, Y);
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) list.push([type, u, v, k]);
  }
  // The right-hand and lower columns are read less clearly, so empty grid cells take a
  // glyph from the common set. Placement stays on the carving's 11 by 12 grid.
  const fill = rng2(77), cols = 11, rows = 12;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const u = (i + .5) / cols, v = (j + .5) / rows;
    if (list.some(([, pu, pv]) => Math.abs(pu - u) < .5 / cols && Math.abs(pv - v) < .5 / rows)) continue;
    list.push([FILL[(fill() * FILL.length) | 0], u + (fill() - .5) * .02, v + (fill() - .5) * .02, 1]);
  }
  for (const [type, u, v, k] of list) {
    const draw = GLYPHS[type];
    if (!draw || (type === 'stain' && !stains)) continue;
    const big = /bird|heron|ibis|vulture|falcon|owl/.test(type) ? 1.15 : 1;
    g.save();
    g.translate(u * W, v * H);
    // Slight hand variation per glyph: tilt and scale.
    g.rotate((rngFn() - .5) * .12);
    const s = cell * k * big;
    g.scale(s * (.94 + rngFn() * .12), s * (.94 + rngFn() * .12));
    g.fillStyle = ink; g.strokeStyle = ink;
    g.globalAlpha = type === 'stain' ? 1 : .9 + rngFn() * .1;
    draw(g, W);
    g.restore();
  }
}

function rng2(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
