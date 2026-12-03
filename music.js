// ============================================================
// background music: a tiny procedural chiptune per stage (no audio files).
// Each track = tempo, key, chord loop, bass/drum patterns and a melody
// generated once from a fixed seed, so every stage always plays "its" song.
// ============================================================
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  harm: [0, 2, 3, 5, 7, 8, 11], phryg: [0, 1, 4, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
};
// bass: R root, F fifth, O octave, . rest · drums: x hit, . rest (16 steps per bar)
// lead/arp/pad: wave or null · dens: melody density · fast: allow 16th notes · echo: delayed repeat
const TRACKS = {
  title:   { bpm: 92, root: 60, scale: 'major', prog: [0, 5, 3, 4], lead: 'triangle', bassW: 'triangle', bass: 'R.......F.......', arp: 'sine', dens: 0.45, h: '..x...x...x...x.', seed: 11 },
  meadow:  { bpm: 116, root: 55, scale: 'major', prog: [0, 4, 5, 3], lead: 'square', bassW: 'triangle', bass: 'R.R.F.R.R.R.F.O.', dens: 0.6, k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', seed: 3 },
  forest:  { bpm: 98, root: 62, scale: 'dorian', prog: [0, 3, 0, 6], lead: 'triangle', bassW: 'triangle', bass: 'R..R..F.R..R..F.', arp: 'triangle', echo: true, dens: 0.45, k: 'x.....x.........', h: '..x...x...x...x.', seed: 7 },
  desert:  { bpm: 104, root: 52, scale: 'phryg', prog: [0, 1, 0, 6], lead: 'sawtooth', bassW: 'triangle', bass: 'R..R.R..R..R.F..', dens: 0.55, fast: true, k: 'x.....x...x.....', s: '...x.....x....x.', seed: 21 },
  tundra:  { bpm: 80, root: 53, scale: 'lydian', prog: [0, 1, 0, 4], lead: 'sine', bassW: 'sine', bass: 'R.......F.......', pad: true, echo: true, dens: 0.35, h: '........x.......', seed: 5 },
  grave:   { bpm: 72, root: 50, scale: 'harm', prog: [0, 5, 3, 4], lead: 'square', bassW: 'triangle', bass: 'R...R...F...F...', pad: true, dens: 0.4, k: 'x...............', h: '....x.......x...', seed: 13 },
  swamp:   { bpm: 86, root: 48, scale: 'minor', prog: [0, 0, 3, 4], lead: 'triangle', bassW: 'sawtooth', bass: 'R..R..R.R..F..O.', dens: 0.45, k: 'x..x....x..x....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', seed: 17 },
  cave:    { bpm: 94, root: 54, scale: 'minor', prog: [0, 5, 2, 6], lead: 'sine', bassW: 'triangle', bass: 'R.......R...F...', arp: 'sine', pad: true, echo: true, dens: 0.35, h: '..x...x...x...x.', seed: 29 },
  volcano: { bpm: 140, root: 52, scale: 'minor', prog: [0, 0, 5, 6], lead: 'square', bassW: 'sawtooth', bass: 'R.R.R.R.R.R.F.O.', dens: 0.65, fast: true, k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', seed: 31 },
  citadel: { bpm: 120, root: 50, scale: 'harm', prog: [0, 3, 6, 4], lead: 'square', bassW: 'square', bass: 'R...R...F...R...', dens: 0.55, k: 'x.......x.......', s: '....x..x....x.xx', h: 'x...x...x...x...', seed: 37 },
  abyss:   { bpm: 128, root: 59, scale: 'harm', prog: [0, 5, 3, 4], lead: 'sawtooth', bassW: 'sawtooth', bass: 'R.R.R.R.F.F.O.F.', arp: 'square', pad: true, echo: true, dens: 0.6, k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', seed: 41 },
  reaper:  { bpm: 66, root: 49, scale: 'phryg', prog: [0, 1, 0, 1], lead: 'sine', bassW: 'sawtooth', bass: 'R.......R.......', pad: true, dens: 0.25, k: 'x..x............', seed: 43 },
};
const WAVE_VOL = { square: 0.016, sawtooth: 0.014, triangle: 0.04, sine: 0.04 };
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

// melody: 8 bars (phrase A, then A with a new ending that resolves home)
function buildMelody(T) {
  let s = T.seed * 9301 + 49297;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const sc = SCALES[T.scale], bars = 8, out = new Array(bars * 16).fill(null);
  const toMidi = i => T.root + 12 * Math.floor(i / 7) + sc[((i % 7) + 7) % 7];
  const gen = (bar, last) => {
    const deg = T.prog[bar % T.prog.length], chord = [deg, deg + 2, deg + 4];
    let idx = 7 + deg + 2 * Math.floor(rnd() * 3);
    for (let st = 0; st < 16; st++) {
      const strong = st % 8 === 0, eighth = st % 2 === 0;
      const on = st === 0 || (eighth ? rnd() < T.dens : T.fast && rnd() < T.dens * 0.35);
      if (!on) continue;
      if (strong) { // land on a chord tone near the current note
        let best = idx, bd = 99;
        for (let o = 0; o <= 14; o += 7) for (const c of chord) { const d = Math.abs(c + o - idx); if (d < bd) { bd = d; best = c + o; } }
        idx = best;
      } else idx += [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)];
      idx = Math.max(4, Math.min(18, idx));
      if (last && st >= 12) idx = 7; // final bar resolves to the tonic
      out[bar * 16 + st] = toMidi(idx);
      if (last && st >= 12) break;
    }
  };
  for (let b = 0; b < 4; b++) gen(b, false);
  for (let b = 4; b < 6; b++) for (let st = 0; st < 16; st++) out[b * 16 + st] = out[(b - 4) * 16 + st];
  gen(6, false); gen(7, true);
  // note lengths: until the next note, at most 3 beats
  const len = new Array(out.length).fill(0);
  for (let i = 0; i < out.length; i++) if (out[i] !== null) { let j = i + 1; while (j < out.length && out[j] === null && j - i < 12) j++; len[i] = j - i; }
  return { notes: out, len };
}

let noiseBuf = null;
function noise(a) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
function mNote(a, t, freq, dur, type, vol, attack = 0.006) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(vol * 0.55, t + Math.max(attack + 0.01, dur * 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + 0.02);
}
function mDrum(a, t, kind, vol) {
  if (kind === 'k') {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.12 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.18);
    return;
  }
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), d = kind === 's' ? 0.12 : 0.035;
  src.buffer = noise(a);
  f.type = kind === 's' ? 'bandpass' : 'highpass'; f.frequency.value = kind === 's' ? 1800 : 7000;
  g.gain.setValueAtTime((kind === 's' ? 0.05 : 0.018) * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.connect(f); f.connect(g); g.connect(musicBus); src.start(t, Math.random() * 0.3); src.stop(t + d + 0.02);
}

const MUS = { key: null, T: null, mel: null, step: 0, next: 0, duck: -1, cache: {} };
function musicWant() {
  if (SIM || !save.bgm) return null;
  if (state === 'result') return null;
  if (run && run.S && state !== 'title') return run.cleared ? 'reaper' : run.S.id;
  return 'title';
}
function musicStep(a, t) {
  const T = MUS.T, sc = SCALES[T.scale], stepT = 15 / T.bpm, i = MUS.step % 128, st = i % 16, bar = (i / 16) | 0;
  const deg = T.prog[bar % T.prog.length], chordRoot = T.root + sc[deg % 7] + (deg >= 7 ? 12 : 0);
  const boss = run && run.bossBar && !run.bossBar.dead && state !== 'title';
  // melody
  const m = MUS.mel.notes[i];
  if (m !== null) {
    const dur = MUS.mel.len[i] * stepT * 0.92, v = WAVE_VOL[T.lead] * 0.75;
    mNote(a, t, midiHz(m), dur, T.lead, v);
    if (T.echo) mNote(a, t + stepT * 3, midiHz(m), dur * 0.8, T.lead, v * 0.3);
  }
  // bass
  const b = T.bass[st];
  if (b !== '.') {
    let n = st + 1; while (n < 16 && T.bass[n] === '.') n++;
    const off = b === 'F' ? 7 : b === 'O' ? 12 : 0;
    mNote(a, t, midiHz(chordRoot - 24 + off), (n - st) * stepT * 0.85, T.bassW, WAVE_VOL[T.bassW] * 1.1, 0.004);
  }
  // arpeggio (16ths over the chord, quiet)
  if (T.arp) {
    const tones = [0, 2, 4, 7], k = deg + tones[st % 4];
    const am = T.root + 12 * Math.floor(k / 7) + sc[k % 7] + 12;
    mNote(a, t, midiHz(am), stepT * 0.8, T.arp, WAVE_VOL[T.arp] * 0.3, 0.003);
  }
  // pad: the chord, held for the whole bar
  if (T.pad && st === 0) for (const o of [0, 2, 4]) {
    const k = deg + o;
    mNote(a, t, midiHz(T.root + 12 * Math.floor(k / 7) + sc[k % 7] - 12), stepT * 16, 'triangle', 0.012, 0.25);
  }
  // drums (a boss on the field adds a driving kick + hats)
  if (T.k && T.k[st] === 'x' || boss && st % 4 === 0) mDrum(a, t, 'k', 1);
  if (T.s && T.s[st] === 'x') mDrum(a, t, 's', 1);
  if (T.h && T.h[st] === 'x' || boss && st % 2 === 0) mDrum(a, t, 'h', 1);
}
function musicTick() {
  if (!actx || !musicBus || actx.state !== 'running') return;
  const want = musicWant(), now = actx.currentTime;
  // quieter while paused
  const duck = state === 'pause' ? 0.25 : 1;
  if (duck !== MUS.duck) { MUS.duck = duck; musicBus.gain.setTargetAtTime(MUSIC_VOL * duck, now, 0.15); }
  if (want !== MUS.key) {
    MUS.key = want;
    if (!want) return;
    MUS.T = TRACKS[want] || TRACKS.title;
    MUS.mel = MUS.cache[want] || (MUS.cache[want] = buildMelody(MUS.T));
    MUS.step = 0; MUS.next = now + 0.12;
  }
  if (!want) return;
  if (MUS.next < now - 0.1) MUS.next = now + 0.05; // tab was hidden: don't burst-play missed notes
  const stepT = 15 / MUS.T.bpm;
  while (MUS.next < now + 0.2) { musicStep(actx, MUS.next); MUS.next += stepT; MUS.step++; }
}
