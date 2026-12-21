import { SEC_FOUNTAIN, RING, blockToWorld, inPond, onBuilding } from './site.js';
import { FOOD_FOOTPRINTS } from './food-sites.js';

const STORE_KEY = 'campus-sound';
const fountain = blockToWorld(SEC_FOUNTAIN.u, SEC_FOUNTAIN.v);

// First and second resonance of a few open vowels, in Hz.
const VOWELS = [[700, 1200], [550, 1500], [430, 900], [600, 1050], [480, 1650]];

const nearness = (distance, full, silent) => {
  const t = Math.min(1, Math.max(0, (silent - distance) / (silent - full)));
  return t * t;
};

// Loudness of each background sound at a spot, from 0 to 1.
export function ambienceAt(x, z, indoors = false) {
  const water = Math.max(nearness(Math.hypot(x - fountain.x, z - fountain.z), 3, 34), inPond(x, z, 6) ? 0.25 : 0);
  let chatter = 0;
  for (const f of FOOD_FOOTPRINTS) {
    chatter = Math.max(chatter, nearness(Math.hypot(x - f.x, z - f.z) - Math.min(f.hu, f.hv), 2, 34));
  }
  const court = Math.hypot(x, z) < RING.rIn;
  const birds = indoors ? 0.08 : onBuilding(x, z) ? 0.3 : court ? 0.7 : 1;
  const muffle = indoors ? 0.25 : 1;
  return { birds, water: water * muffle, chatter: chatter * muffle };
}

function readMuted() {
  try { return localStorage.getItem(STORE_KEY) === 'off'; } catch { return false; }
}

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Every sound is generated here, so the tour ships no audio files.
export function createSounds(button) {
  const Context = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, noise, water, chatter, talkers, muted = readMuted(), active = false;
  let nextBird = 0, level = { birds: 0, water: 0, chatter: 0 }, sampled = 0;

  function build() {
    ctx = new Context();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    noise = noiseBuffer(ctx, 3);

    water = ctx.createGain();
    water.gain.value = 0;
    water.connect(master);
    loop(900, 0.7, 'bandpass', 0.5).connect(water);
    loop(2600, 0.5, 'bandpass', 0.22).connect(water);

    // Rolling off the top makes the voices sound a few tables away.
    chatter = ctx.createBiquadFilter();
    chatter.type = 'lowpass';
    chatter.frequency.value = 1500;
    chatter.connect(master);
    talkers = [105, 122, 148, 196, 228].map((pitch, i) => ({ pitch, pan: (i - 2) * 0.38, next: ctx.currentTime + i * 0.4, left: 0 }));
  }

  // One syllable of murmur: a voice-pitched buzz through two vowel resonances.
  function syllable(talker, at, seconds, volume) {
    const [first, second] = VOWELS[Math.floor(Math.random() * VOWELS.length)];
    const voice = ctx.createOscillator(), out = ctx.createGain();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(talker.pitch * (0.94 + Math.random() * 0.2), at);
    voice.frequency.linearRampToValueAtTime(talker.pitch * (0.88 + Math.random() * 0.16), at + seconds);
    for (const [frequency, share] of [[first, 1], [second, 0.35]]) {
      const mouth = ctx.createBiquadFilter(), level = ctx.createGain();
      mouth.type = 'bandpass';
      mouth.frequency.value = frequency;
      mouth.Q.value = 6;
      level.gain.value = share;
      voice.connect(mouth).connect(level).connect(out);
    }
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(volume, at + seconds * 0.3);
    out.gain.linearRampToValueAtTime(0, at + seconds);
    if (ctx.createStereoPanner) {
      const side = ctx.createStereoPanner();
      side.pan.value = talker.pan;
      out.connect(side).connect(chatter);
    } else out.connect(chatter);
    voice.start(at);
    voice.stop(at + seconds + 0.02);
  }

  // Talkers speak in short phrases with pauses, so the crowd never turns into a drone.
  function murmur(volume) {
    const until = ctx.currentTime + 0.5;
    for (const talker of talkers) {
      if (talker.next < ctx.currentTime) talker.next = ctx.currentTime + Math.random() * 0.5;
      while (talker.next < until) {
        if (talker.left <= 0) {
          talker.left = 3 + Math.floor(Math.random() * 7);
          talker.next += 0.6 + Math.random() * 2.4;
          continue;
        }
        const seconds = 0.11 + Math.random() * 0.12;
        syllable(talker, talker.next, seconds, volume * (0.5 + Math.random() * 0.5));
        talker.next += seconds + 0.02 + Math.random() * 0.06;
        talker.left--;
      }
    }
    if (Math.random() < 0.06) tone(3100 + Math.random() * 1400, 3000, volume * 0.12, 0.16, Math.random() * 0.2, Math.random() - 0.5);
  }

  function loop(frequency, q, type, volume, rate = 1) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = rate;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = volume;
    source.connect(filter).connect(gain);
    source.start();
    return gain;
  }

  function burst({ frequency, q = 1, type = 'bandpass', volume, seconds, delay = 0 }) {
    const at = ctx.currentTime + delay;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noise;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(at, Math.random() * 2, seconds + 0.05);
  }

  function tone(from, to, volume, seconds, delay = 0, pan = 0) {
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + seconds * 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(gain);
    if (ctx.createStereoPanner) {
      const side = ctx.createStereoPanner();
      side.pan.value = pan;
      gain.connect(side).connect(master);
    } else gain.connect(master);
    osc.start(at);
    osc.stop(at + seconds + 0.05);
  }

  function birdCall(volume) {
    const base = 2100 + Math.random() * 1900, pan = Math.random() * 1.6 - 0.8, notes = 2 + Math.floor(Math.random() * 4);
    const rise = Math.random() < 0.5 ? 1.25 : 0.78;
    for (let i = 0; i < notes; i++) tone(base, base * rise, volume * (0.5 + Math.random() * 0.5), 0.09 + Math.random() * 0.06, i * 0.14, pan);
  }

  const audible = () => ctx && ctx.state === 'running' && active && !muted;
  const settle = () => master?.gain.setTargetAtTime(active && !muted ? 0.55 : 0, ctx.currentTime, 0.25);

  function sync() {
    button.setAttribute('aria-pressed', String(!muted));
    button.title = button.ariaLabel = muted ? 'Turn campus sounds on' : 'Mute campus sounds';
    settle();
  }

  // Browsers only allow sound after a tap or key press.
  function wake() {
    if (!Context || muted || !active) return;
    if (!ctx) build();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    settle();
  }
  for (const event of ['pointerup', 'keydown']) window.addEventListener(event, wake);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else wake();
  });
  button.addEventListener('click', () => {
    muted = !muted;
    try { localStorage.setItem(STORE_KEY, muted ? 'off' : 'on'); } catch { /* Private windows can block storage. */ }
    wake();
    sync();
  });
  sync();

  return {
    get muted() { return muted; },
    get running() { return Boolean(audible()); },
    setActive(on) {
      if (active === on) return;
      active = on;
      settle();
    },
    update(x, z, indoors, now) {
      if (!audible()) return;
      if (now - sampled > 0.25) {
        sampled = now;
        level = ambienceAt(x, z, indoors);
        water.gain.setTargetAtTime(level.water * 0.32, ctx.currentTime, 0.4);
        if (level.chatter > 0.02) murmur(level.chatter * 0.2);
      }
      if (now > nextBird) {
        nextBird = now + 1.2 + Math.random() * 4.5;
        birdCall(0.05 * level.birds);
      }
    },
    step(running, indoors) {
      if (!audible()) return;
      const volume = (running ? 0.22 : 0.13) * (0.85 + Math.random() * 0.3);
      burst({ frequency: indoors ? 1500 : 620, q: 0.8, volume, seconds: indoors ? 0.05 : 0.09 });
      burst({ frequency: 140, type: 'lowpass', volume: volume * 1.5, seconds: 0.07 });
    },
    // Two toots of a rubber-bulb horn.
    horn() {
      if (!audible()) return;
      for (const [delay, seconds] of [[0, 0.16], [0.21, 0.34]]) {
        const at = ctx.currentTime + delay, reed = ctx.createBiquadFilter(), out = ctx.createGain();
        reed.type = 'lowpass';
        reed.frequency.setValueAtTime(1700, at);
        reed.frequency.linearRampToValueAtTime(900, at + seconds);
        reed.Q.value = 3;
        out.gain.setValueAtTime(0.0001, at);
        out.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
        out.gain.setValueAtTime(0.3, at + seconds * 0.7);
        out.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
        reed.connect(out).connect(master);
        for (const frequency of [311, 392]) {
          const note = ctx.createOscillator();
          note.type = 'sawtooth';
          note.frequency.setValueAtTime(frequency, at);
          note.frequency.linearRampToValueAtTime(frequency * 0.94, at + seconds);
          note.connect(reed);
          note.start(at);
          note.stop(at + seconds + 0.02);
        }
      }
    },
    freewheel() {
      if (audible()) burst({ frequency: 3400, q: 3, volume: 0.05, seconds: 0.02 });
    },
    flap() {
      if (!audible()) return;
      for (let i = 0; i < 9; i++) burst({ frequency: 900 + Math.random() * 500, volume: 0.13 * (1 - i / 11), seconds: 0.05, delay: i * 0.07 });
    },
  };
}
