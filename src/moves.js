export const MOVES = {
  wave: { label: 'Wave', key: 'KeyZ', duration: 2.6 },
  dance: { label: 'Dance', key: 'KeyX', duration: 8 },
  namaste: { label: 'Namaste', key: 'KeyN', duration: 2.8 },
};

const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

// How far into a move the avatar is, easing in at the start and out at the end.
export function moveBlend(kind, t) {
  const { duration } = MOVES[kind];
  return smooth(t / 0.3) * smooth((duration - t) / 0.35);
}

// Joint angles in radians, in the same terms as the avatar pose. A positive
// shoulder roll lifts the right arm away from the body, a negative one the left.
export function movePose(kind, t) {
  if (kind === 'wave') {
    return { rShPitch: 0.15, rShRoll: 2.5 + Math.sin(t * 11) * 0.28, rElbow: 0.25, lShRoll: -0.16, torsoYaw: -0.08, headTilt: 0.08 };
  }
  if (kind === 'namaste') {
    // Palms meet in front of the chest, then a small bow.
    const bow = smooth((t - 0.6) / 0.5) * smooth((2.1 - t) / 0.5);
    return {
      lShPitch: 0.6, rShPitch: 0.6, lShYaw: -0.7, rShYaw: 0.7, lShRoll: 0.3, rShRoll: -0.3, lElbow: 1.6, rElbow: 1.6,
      torsoTilt: -0.34 * bow, headNod: -0.22 * bow,
    };
  }
  // Eight counts: arms up with alternating knees, then a turn on the spot.
  const beat = t * 2.1 * Math.PI, side = Math.sin(beat), hop = Math.abs(Math.sin(beat));
  const bar = (t % 4) / 4, spin = smooth((bar - 0.7) / 0.3) * Math.PI * 2;
  return {
    hipX: side * 0.05, hipY: 0.76 + hop * 0.06, torsoYaw: side * 0.28, torsoTilt: -0.06, spin,
    lThigh: Math.max(0, side) * 0.95, lShin: -Math.max(0, side) * 1.25,
    rThigh: Math.max(0, -side) * 0.95, rShin: -Math.max(0, -side) * 1.25,
    lShPitch: 0.2, rShPitch: 0.2, lShRoll: -2.2 - side * 0.35, rShRoll: 2.2 - side * 0.35,
    lElbow: 0.5 + hop * 0.5, rElbow: 0.5 + hop * 0.5, headTilt: side * 0.14,
  };
}
