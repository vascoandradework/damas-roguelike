import { Sound } from '../../audio/sound.js';
// ---------- sons, feitos na hora ----------
let ac, out;
const tone = (f, d, v = 0.15, type = 'sine', to = f, at = 0) => {
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + d);
};
const hiss = (f, d, v = 0.2, at = 0, q = 1) => {
  const n = (ac.sampleRate * d) | 0,
    b = ac.createBuffer(1, n, ac.sampleRate),
    a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(),
    l = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = b;
  l.type = 'bandpass';
  l.frequency.value = f;
  l.Q.value = q;
  g.gain.value = v;
  s.connect(l).connect(g).connect(out);
  s.start(ac.currentTime + at);
};
const SOUND = {
  ting: () => (tone(2900, 0.5, 0.08), tone(4350, 0.35, 0.05)),
  toc: () => (hiss(900, 0.06, 0.5), tone(220, 0.07, 0.15)),
  roda: () =>
    [0, 0.09, 0.17, 0.24, 0.3, 0.35, 0.39, 0.43].forEach((t) => hiss(2200, 0.03, 0.3, t, 3)),
  clinc: () => (tone(3300, 0.28, 0.1), tone(5200, 0.16, 0.06), hiss(3000, 0.03, 0.4)),
  clac: () => (hiss(1600, 0.05, 0.7), tone(1500, 0.09, 0.1)),
  risca: () => (hiss(5200, 0.12, 0.4), hiss(500, 0.4, 0.25, 0.08)),
  magia: () => [660, 880, 1320].forEach((f, i) => tone(f, 0.5, 0.05, 'sine', f, i * 0.08)),
  squish: () => hiss(420, 0.14, 0.7, 0, 2),
  boing: () => tone(150, 0.35, 0.16, 'sine', 330),
  pop: () => (tone(380 + Math.random() * 120, 0.06, 0.3, 'sine', 900), hiss(1400, 0.02, 0.4)),
  vira: () => hiss(700, 0.35, 0.4),
  atira: () => hiss(900, 0.16, 0.3),
  neve: () => (hiss(1100, 0.16, 0.9), hiss(3200, 0.25, 0.25)),
  papel: () => (hiss(3800, 0.12, 0.25), hiss(1200, 0.7, 0.12, 0.08)),
  arco: () => (tone(190, 0.18, 0.2, 'triangle', 90), hiss(2600, 0.16, 0.25)),
  espeta: () => (
    hiss(700, 0.07, 1),
    tone(150, 0.2, 0.3, 'triangle', 90),
    tone(62, 0.25, 0.12, 'sawtooth', 58, 0.03)
  ),
  foguete: () => (hiss(2400, 0.7, 0.3), tone(500, 0.6, 0.05, 'sine', 1900)),
  bum: () => (hiss(160, 0.6, 1.4), hiss(3600, 1.1, 0.16, 0.12), tone(90, 0.4, 0.4, 'sine', 35)),
  gira: () => [0, 0.1, 0.2, 0.3].forEach((t) => hiss(600, 0.1, 0.4, t)),
  trovao: () => (
    hiss(4200, 0.14, 0.9),
    hiss(140, 1.5, 1.8),
    tone(70, 0.9, 0.5, 'sine', 28),
    hiss(300, 0.9, 0.7, 0.25)
  ),
  apanha: () => (hiss(700, 0.06, 0.6), tone(880, 0.3, 0.05)),
  fogo: () => (hiss(380, 1, 1), hiss(1500, 0.8, 0.35, 0.05), tone(110, 0.7, 0.12, 'sawtooth', 52)),
  risco: () => tone(900 + Math.random() * 1600, 0.25, 0.018),
  portal: () => (
    tone(70, 1.4, 0.25, 'sawtooth', 190),
    [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.9, 0.05, 'sine', f, i * 0.07))
  ),
  suga: () => (tone(160, 2.6, 0.22, 'sine', 32), hiss(220, 2.4, 0.9)),
  nova: () => (
    tone(60, 1.6, 0.6, 'sine', 24),
    hiss(900, 1.4, 1),
    hiss(140, 1.8, 1.6),
    tone(1400, 1.2, 0.06, 'sine', 300)
  ),
  kraken: () => (
    tone(58, 1.6, 0.32, 'sawtooth', 38),
    hiss(500, 1.2, 0.8),
    tone(240, 0.5, 0.1, 'sine', 90)
  ),
  pancada: () => (tone(75, 0.6, 0.6, 'sine', 28), hiss(260, 0.6, 1.6), hiss(1800, 0.6, 0.4, 0.04)),
  meteoro: () => (tone(1500, 0.95, 0.07, 'sawtooth', 130), hiss(700, 0.95, 0.3)),
  impacto: () => (tone(80, 1.3, 0.8, 'sine', 22), hiss(180, 1.6, 2.2), hiss(2200, 0.5, 0.7)),
  muu: () => (
    tone(118, 0.3, 0.16, 'sawtooth', 165),
    tone(165, 0.85, 0.16, 'sawtooth', 104, 0.28),
    tone(330, 0.85, 0.05, 'triangle', 208, 0.28)
  ),
  miau: () => (
    tone(620, 0.16, 0.09, 'triangle', 980),
    tone(980, 0.36, 0.09, 'triangle', 520, 0.15)
  ),
  splash: () => (hiss(900, 0.5, 1.3), hiss(2600, 0.9, 0.5, 0.06), tone(200, 0.3, 0.2, 'sine', 60)),
  plof: () => (tone(300, 0.14, 0.25, 'sine', 90), hiss(1300, 0.22, 0.5)),
  glug: () => tone(170 + Math.random() * 90, 0.13, 0.14, 'sine', 400),
  lambe: () => hiss(1700, 0.07, 0.35, 0, 3),
  jato: () => (hiss(1100, 1.5, 0.9), tone(140, 1.2, 0.08, 'sawtooth', 420)),
  cai: () => tone(1300, 0.78, 0.09, 'sine', 260),
};
// v: os gestos dos outros jogadores ouvem-se mais baixo
export function play(n, v = 1) {
  if (Sound.muted() || ac?.state !== 'running') return;
  out = ac.createGain();
  out.gain.value = v;
  out.connect(ac.destination);
  SOUND[n]?.();
}
// os browsers só deixam tocar depois de um toque
addEventListener(
  'pointerdown',
  () => {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state !== 'running') ac.resume();
  },
  true,
);
