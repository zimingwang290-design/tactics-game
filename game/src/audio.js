// Tiny WebAudio synth: every sound is generated, no audio files ship.
// A soft lute-ish pluck loop plays under the battle; effects are short
// oscillator/noise envelopes. Browsers require a user gesture first, so
// the context is created lazily on the first click or key press.

let ctx = null;
let muted = false;
let musicTimer = null;
let step = 0;

// A minor pentatonic wander — plucked notes with a slow decay.
const MELODY = [220, 0, 261.6, 329.6, 0, 392, 329.6, 0,
                196, 0, 246.9, 293.7, 0, 329.6, 261.6, 0,
                174.6, 0, 220, 261.6, 0, 293.7, 220, 0,
                164.8, 0, 196, 246.9, 0, 220, 0, 0];
const BASS = [110, 0, 0, 0, 98, 0, 0, 0, 87.3, 0, 0, 0, 82.4, 0, 0, 0];

export function isMuted() { return muted; }

export function setMuted(value) {
  muted = value;
  if (muted) stopMusic();
  else startMusic();
}

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, { type = "triangle", dur = 0.18, gain = 0.12, slide = 0, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted || !freq) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.15, gain = 0.14, freq = 900, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export function sfx(name) {
  if (muted) return;
  switch (name) {
    case "select": tone(660, { dur: 0.09, gain: 0.06 }); break;
    case "move": noiseBurst({ dur: 0.12, gain: 0.05, freq: 500 });
                 tone(180, { dur: 0.1, gain: 0.04, slide: -60 }); break;
    case "sword": noiseBurst({ dur: 0.16, gain: 0.16, freq: 2400 });
                  tone(1400, { type: "square", dur: 0.12, gain: 0.035, slide: -900 }); break;
    case "bow": noiseBurst({ dur: 0.1, gain: 0.1, freq: 1600 });
                tone(900, { dur: 0.16, gain: 0.05, slide: -500 }); break;
    case "fire": noiseBurst({ dur: 0.4, gain: 0.16, freq: 420 });
                 tone(160, { type: "sawtooth", dur: 0.35, gain: 0.05, slide: 240 }); break;
    case "heal": [523.3, 659.3, 784].forEach((f, i) =>
                   tone(f, { type: "sine", dur: 0.35, gain: 0.07, delay: i * 0.09 })); break;
    case "hurt": tone(220, { type: "square", dur: 0.14, gain: 0.06, slide: -110 }); break;
    case "miss": noiseBurst({ dur: 0.12, gain: 0.06, freq: 3000 }); break;
    case "death": tone(320, { type: "sawtooth", dur: 0.55, gain: 0.07, slide: -240 });
                  noiseBurst({ dur: 0.3, gain: 0.1, freq: 300, delay: 0.05 }); break;
    case "turn": tone(392, { dur: 0.16, gain: 0.08 });
                 tone(587.3, { dur: 0.22, gain: 0.08, delay: 0.13 }); break;
    case "enemyTurn": tone(196, { type: "sawtooth", dur: 0.25, gain: 0.06 });
                      tone(155.6, { type: "sawtooth", dur: 0.32, gain: 0.06, delay: 0.16 }); break;
    case "win": [392, 523.3, 659.3, 784, 1046.5].forEach((f, i) =>
                  tone(f, { dur: 0.5, gain: 0.1, delay: i * 0.14 })); break;
    case "lose": [392, 329.6, 261.6, 196].forEach((f, i) =>
                   tone(f, { type: "sine", dur: 0.55, gain: 0.1, delay: i * 0.2 })); break;
    case "click": tone(520, { dur: 0.06, gain: 0.05 }); break;
  }
}

export function startMusic() {
  if (muted || musicTimer) return;
  if (!ensureContext()) return;
  musicTimer = setInterval(() => {
    if (muted) return;
    const note = MELODY[step % MELODY.length];
    const bass = BASS[Math.floor(step / 2) % BASS.length];
    if (note) tone(note, { type: "triangle", dur: 0.55, gain: 0.045 });
    if (step % 2 === 0 && bass) tone(bass, { type: "sine", dur: 0.9, gain: 0.06 });
    step++;
  }, 340);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}

// Call from the first pointer/key handler so the context may start.
export function unlockAudio() {
  if (ensureContext() && !muted) startMusic();
}
