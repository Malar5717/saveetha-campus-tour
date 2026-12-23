import { banter, lineSeconds, prepFor } from './canteen-talk.js';

export const CUSTOMER_Z = 7;
export const SEAT_Z = 6.3;

// Camera moves in local metres. x counts from the shop or the table, and each
// shot drifts from its first spot to its second. On a tall screen the camera
// steps back by "tall" so that everyone still fits.
export const SHOTS = {
  anna: { at: 'shop', from: [-1.0, 1.8, 5.7], to: [-0.8, 1.74, 5.9], look: [0.14, 1.42, 8.1] },
  you: { at: 'shop', from: [0.68, 1.68, 8.9], to: [0.52, 1.62, 8.7], look: [0, 1.36, 6.85] },
  pan: { at: 'shop', from: [0.98, 1.72, 6.95], to: [0.84, 1.62, 7.0], look: [0.42, 1.22, 7.8] },
  brew: { at: 'shop', from: [1.0, 1.6, 6.5], to: [0.8, 1.58, 6.65], look: [0.06, 1.42, 7.95] },
  work: { at: 'shop', from: [-1.3, 1.52, 6.72], to: [-1.05, 1.5, 6.78], look: [0.2, 1.36, 7.95] },
  hand: { at: 'shop', from: [-1.85, 1.42, 6.98], to: [-1.55, 1.4, 6.98], look: [0, 1.26, 7.45], tall: 1.6 },
  walk: { at: 'table', from: [2.5, 1.3, 6.9], to: [2.3, 1.3, 6.9], look: 'you' },
  front: { at: 'table', from: [1.6, 1.62, 3.0], to: [1.3, 1.52, 3.2], look: [0, 1.05, 5.5] },
  close: { at: 'table', from: [0.86, 1.3, 4.05], to: [0.62, 1.26, 4.1], look: [0, 1.04, 5.5] },
  wide: { at: 'table', from: [-2.4, 1.85, 2.8], to: [-1.8, 1.7, 3.0], look: [0, 1.2, 5.9] },
};

// The whole visit, step by step. A step ends after its seconds, or earlier
// when the walker has arrived for the ones marked "until".
export function scenePlan(item, bites, biteTime) {
  const talk = banter(item), prep = prepFor(item), quick = prep === 'pick';
  const say = (id, shot, line, more = {}) => ({ id, shot, line, seconds: lineSeconds(line) + 0.25, ...more });
  const eat = (id, shot, share) => ({ id, shot, seconds: bites * biteTime * share, eating: true });
  const cooking = (quick ? 1.3 : 2.8) + (quick ? 0 : lineSeconds(talk.hurry) + lineSeconds(talk.ready) + 0.5);
  return [
    say('order', 'you', talk.order, { walkTo: 'counter' }),
    say('reply', 'anna', talk.reply),
    { id: 'prepare', shot: { cook: 'pan', pour: 'brew', blend: 'pan', pick: 'work' }[prep], seconds: quick ? 1.3 : 2.8, prep, cooking },
    ...(quick ? [] : [say('hurry', 'you', talk.hurry, { prep }), say('ready', 'work', talk.ready, { prep })]),
    say('handover', 'hand', talk.handover, { give: true, seconds: 2.4 }),
    say('thanks', 'hand', talk.thanks),
    { id: 'walk', shot: 'walk', seconds: 4, walkTo: 'table', until: true },
    { id: 'sit', shot: 'front', seconds: 1.9, sit: true },
    { ...eat('first', 'front', 1 / 3) },
    { ...eat('second', 'close', 1 / 3), line: talk.taste },
    { ...eat('last', 'wide', 1 / 3) },
    say('full', 'wide', talk.full),
  ];
}

export function shotAt(name, k, shopX, tableX, you) {
  const { at, from, to, look } = SHOTS[name], base = at === 'shop' ? shopX : tableX;
  // Film the walk from the far side of the table, so the walker comes closer.
  const side = name === 'walk' && shopX > tableX ? -1 : 1;
  const eye = from.map((v, i) => v + (to[i] - v) * k);
  return {
    eye: [base + eye[0] * side, eye[1], eye[2]],
    tall: SHOTS[name].tall || 1.12,
    look: look === 'you' ? [you.x, 1.2, you.z] : [base + look[0], look[1], look[2]],
  };
}
