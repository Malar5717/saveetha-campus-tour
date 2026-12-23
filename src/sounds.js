import { SEC_FOUNTAIN, RING, blockToWorld, inPond, onBuilding } from './site.js';

const STORE_KEY = 'campus-sound';
const fountain = blockToWorld(SEC_FOUNTAIN.u, SEC_FOUNTAIN.v);

const nearness = (distance, full, silent) => {
  const t = Math.min(1, Math.max(0, (silent - distance) / (silent - full)));
  return t * t;
};

// Loudness of each background sound at a spot, from 0 to 1.
export function ambienceAt(x, z, indoors = false) {
  const water = Math.max(nearness(Math.hypot(x - fountain.x, z - fountain.z), 3, 34), inPond(x, z, 6) ? 0.25 : 0);
  const court = Math.hypot(x, z) < RING.rIn;
  const birds = indoors ? 0.08 : onBuilding(x, z) ? 0.3 : court ? 0.7 : 1;
  const muffle = indoors ? 0.25 : 1;
  return { birds, water: water * muffle };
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
  let ctx = null, master, noise, water, muted = readMuted(), active = false;
  let nextBird = 0, level = { birds: 0, water: 0 }, sampled = 0;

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
  }

  function loop(frequency, q, type, volume) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = volume;
    source.connect(filter).connect(gain);
    source.start();
    return gain;
  }

  function burst({ frequency, q = 1, type = 'bandpass', volume, seconds, delay = 0, out = master }) {
    const at = ctx.currentTime + delay;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noise;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(gain).connect(out);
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

  // Everything in a canteen scene goes through one tap, so skipping it cuts the lot.
  let kitchen = null;
  const tap = () => {
    if (!kitchen) {
      kitchen = ctx.createGain();
      kitchen.connect(master);
    }
    return kitchen;
  };

  // A steady noise that fades in and out, for frying, mixing and pouring.
  function hiss({ frequency, to = frequency, q = 0.7, type = 'bandpass', volume, seconds }) {
    const at = ctx.currentTime, source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, at);
    filter.frequency.linearRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + Math.min(0.25, seconds / 3));
    gain.gain.setValueAtTime(volume, at + seconds * 0.8);
    gain.gain.linearRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(gain).connect(tap());
    source.start(at, Math.random() * 2);
    source.stop(at + seconds + 0.05);
  }

  // Metal rings at several clashing pitches at once.
  function clank(base, volume, seconds, delay = 0) {
    const at = ctx.currentTime + delay;
    for (const [ratio, share] of [[1, 1], [1.51, 0.6], [2.37, 0.4], [3.83, 0.2]]) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = base * ratio;
      gain.gain.setValueAtTime(volume * share, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds / Math.sqrt(ratio));
      osc.connect(gain).connect(tap());
      osc.start(at);
      osc.stop(at + seconds + 0.02);
    }
  }

  const PREP = {
    cook(seconds) {
      hiss({ frequency: 5200, q: 0.4, volume: 0.16, seconds });
      hiss({ frequency: 1900, q: 0.8, volume: 0.07, seconds });
      for (let t = 0.05; t < seconds; t += 0.03 + Math.random() * 0.11) burst({ frequency: 2500 + Math.random() * 4500, q: 4, volume: 0.1 + Math.random() * 0.22, seconds: 0.012 + Math.random() * 0.02, delay: t, out: tap() });
      // The spatula scrapes the pan and knocks its rim.
      for (let t = 0.35; t < seconds - 0.2; t += 0.6) {
        burst({ frequency: 3300, q: 2, volume: 0.13, seconds: 0.13, delay: t, out: tap() });
        clank(1150 + Math.random() * 250, 0.07, 0.16, t + 0.16);
      }
    },
    blend(seconds) {
      const at = ctx.currentTime, motor = ctx.createOscillator(), soft = ctx.createBiquadFilter(), gain = ctx.createGain();
      motor.type = 'sawtooth';
      motor.frequency.setValueAtTime(70, at);
      motor.frequency.linearRampToValueAtTime(205, at + 0.35);
      motor.frequency.setValueAtTime(205, at + seconds - 0.4);
      motor.frequency.linearRampToValueAtTime(60, at + seconds);
      soft.type = 'lowpass';
      soft.frequency.value = 1300;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(0.11, at + 0.2);
      gain.gain.setValueAtTime(0.11, at + seconds - 0.3);
      gain.gain.linearRampToValueAtTime(0.0001, at + seconds);
      motor.connect(soft).connect(gain).connect(tap());
      motor.start(at);
      motor.stop(at + seconds + 0.05);
      hiss({ frequency: 2300, q: 0.8, volume: 0.12, seconds });
    },
    pour(seconds) {
      // Each long pull of the coffee rises in pitch as the tumbler fills.
      for (let t = 0; t < seconds - 0.6; t += 2.4) {
        for (let k = 0; k < 26; k++) burst({ frequency: 700 + k * 45 + Math.random() * 300, q: 5, volume: 0.24, seconds: 0.07, delay: t + 0.3 + k * 0.06, out: tap() });
      }
      hiss({ frequency: 1100, to: 1900, q: 1.2, volume: 0.05, seconds });
      clank(1900, 0.05, 0.3, seconds - 0.25);
    },
    pick(seconds) {
      for (let t = 0; t < seconds * 0.8; t += 0.05 + Math.random() * 0.09) burst({ frequency: 3800 + Math.random() * 3000, q: 1.5, volume: 0.14, seconds: 0.04, delay: t, out: tap() });
    },
  };

  // A voice that hums the vowels of a line. No recording and no network needed.
  const VOWELS = { a: [760, 1250], e: [480, 1950], i: [310, 2300], o: [480, 880], u: [340, 780] };
  function babble(text, pitch) {
    const syllables = text.toLowerCase().match(/[aeiou]+|[,.!?]/g) || [];
    let at = ctx.currentTime + 0.05;
    syllables.forEach((syllable, i) => {
      if (/[,.!?]/.test(syllable)) { at += 0.12; return; }
      const [f1, f2] = VOWELS[syllable[0]], long = syllable.length > 1 ? 0.17 : 0.105;
      const osc = ctx.createOscillator(), out = ctx.createGain();
      const note = pitch * (1 + 0.16 * Math.sin(i * 1.9) - 0.1 * i / syllables.length);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(note * 1.05, at);
      osc.frequency.linearRampToValueAtTime(note * 0.95, at + long);
      out.gain.setValueAtTime(0.0001, at);
      out.gain.linearRampToValueAtTime(0.95, at + 0.02);
      out.gain.linearRampToValueAtTime(0.0001, at + long);
      for (const [frequency, share] of [[f1, 1], [f2, 0.45]]) {
        const formant = ctx.createBiquadFilter(), gain = ctx.createGain();
        formant.type = 'bandpass';
        formant.frequency.value = frequency;
        formant.Q.value = 7;
        gain.gain.value = share;
        osc.connect(formant).connect(gain).connect(out);
      }
      out.connect(tap());
      osc.start(at);
      osc.stop(at + long + 0.02);
      at += long + 0.012;
    });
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
    // A canteen scene: getting food ready, handing it over, eating and talking.
    prepare(kind, seconds) {
      if (audible()) PREP[kind](seconds);
    },
    plate() {
      if (!audible()) return;
      clank(2300, 0.09, 0.35);
      burst({ frequency: 260, type: 'lowpass', volume: 0.3, seconds: 0.06, out: tap() });
    },
    bite(kind) {
      if (!audible()) return;
      if (kind === 'sip') {
        for (let i = 0; i < 9; i++) burst({ frequency: 1300 + i * 130, q: 3, volume: 0.16 + i * 0.03, seconds: 0.05, delay: i * 0.035, out: tap() });
        tone(260, 120, 0.3, 0.12, 0.42);
        return;
      }
      const crisp = kind === 'crunch';
      for (let i = 0; i < 4; i++) {
        const delay = i * 0.19;
        burst({ frequency: crisp ? 2600 : 850, q: 0.8, volume: (crisp ? 0.65 : 0.7) * (1 - i * 0.15), seconds: crisp ? 0.06 : 0.09, delay, out: tap() });
        if (crisp) burst({ frequency: 4800, q: 2, volume: 0.35, seconds: 0.025, delay: delay + 0.025, out: tap() });
      }
    },
    // Uses a Tamil voice installed on the device if there is one, and never a network voice.
    talk({ ta, say, who }) {
      if (!audible()) return;
      const speech = window.speechSynthesis;
      const voice = speech?.getVoices().find((v) => v.localService && /^ta\b/i.test(v.lang));
      if (!voice) return babble(say, who === 'anna' ? 118 : 172);
      speech.cancel();
      const words = new SpeechSynthesisUtterance(ta);
      words.voice = voice;
      words.lang = voice.lang;
      words.pitch = who === 'anna' ? 0.8 : 1.25;
      words.rate = 1.1;
      speech.speak(words);
    },
    hush() {
      window.speechSynthesis?.cancel();
      if (!kitchen) return;
      const old = kitchen;
      kitchen = null;
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      setTimeout(() => old.disconnect(), 400);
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
