// O que todos os fidgets partilham: um só renderizador, os sons, e a pré-visualização da loja.
import * as THREE from '../../../assets/three.js';
import { TOYS } from '../shaders.js';
import { calm } from '../engine.js';
import { POWERS, Palco, onHand } from './powers.js';
import { MILK } from './milk.js';
import { SMALL } from './small.js';
import { play } from './sounds.js';

const { sin, cos, PI, min, max, random } = Math;
const light = (R) => {
  const s = new THREE.Scene(),
    b = (c, i, x, y, z, w, h, d) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) }),
      );
      m.position.set(x, y, z);
      s.add(m);
    };
  s.background = new THREE.Color('#84868c');
  b('#fff1d8', 9, 0, 9, 2, 7, 0.2, 5);
  b('#ffd9a0', 6, -9, 3, 3, 0.2, 7, 3);
  b('#bcd8ff', 5, 9, 2, 1, 0.2, 7, 2.5);
  b('#fff6e6', 3, 1, 4, 11, 14, 2.2, 0.2);
  b('#fff6e6', 1.6, -4, 0.5, 11, 3, 5, 0.2);
  b('#3b6f9c', 1, 0, -6, 0, 20, 0.2, 20);
  return new THREE.PMREMGenerator(R).fromScene(s, 0.03).texture;
};
let R, env;
export function renderer() {
  if (R) return R;
  R = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  R.setPixelRatio(1);
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.12;
  env = light(R);
  return R;
}
export function size(w, h) {
  if (R.domElement.width !== w || R.domElement.height !== h) R.setSize(w, h, false);
}
export const newStage = () => (renderer(), new Palco(env));
export const toy = (id) => TOYS.find((t) => t.id === id && t.rank);
const BIG = { ...POWERS, ...MILK };
const K = { ficha: 1, isqueiro: 0.95, gelatina: 1, popit: 0.95 };
/* põe um fidget no palco P. from: o lugar de quem o usa (x, y e rest, onde fica pousado).
   o.chip: a ficha equipada; o.big: quanto cresce na mão; o.v: volume */
export function bring(P, id, from, o = {}) {
  // cada jogador tem os seus sons, no mesmo palco
  const Q = new Proxy(P, { get: (t, k) => (k === 'fx' ? (n) => play(n, o.v ?? 1) : t[k]) });
  return SMALL[id]
    ? onHand((fx) => SMALL[id](fx, { chip: o.chip, worth: 500 }), K[id])(Q, from, o)
    : BIG[id](Q, from);
}

// ---------- gestos de demonstração ----------
const heart = (k) => {
    const a = k * 2 * PI;
    return [
      1.7 * sin(a) ** 3,
      (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 10 - 0.9,
    ];
  },
  circle = (k) => [1.3 * sin(k * 2 * PI), 1.3 * cos(k * 2 * PI) - 0.9];
// devolve [segundos, d | m | u, x, y]
export function gesture(id, it, P, n) {
  if (it.spot) {
    const { x, y, r } = it.spot(),
      pull = id === 'popit' || (n % 2 && id !== 'isqueiro');
    if (!pull)
      return [
        [0, 'd', x, y],
        [0.1, 'u', x, y],
      ];
    return Array.from({ length: 21 }, (_, i) => {
      const k = i / 20;
      return [
        k * 0.8,
        i ? (i < 20 ? 'm' : 'u') : 'd',
        x + r * (k - (id === 'popit' ? 0.5 : 0)) * 1.1,
        y + r * (id === 'popit' ? 0.5 * sin(k * 20) : 0.4 * k),
      ];
    });
  }
  if (id === 'varinha') {
    const f = n % 2 ? circle : heart;
    return Array.from({ length: 41 }, (_, i) => [
      (i / 40) * 1.5,
      i ? (i < 40 ? 'm' : 'u') : 'd',
      ...f(i / 40),
    ]);
  }
  const x = (random() - 0.5) * min(5, P.w),
    y = -1.9 + random() * 2;
  // entorna aos ziguezagues
  if (id === 'pacote')
    return Array.from({ length: 41 }, (_, i) => [
      (i / 40) * 1.7,
      i ? (i < 40 ? 'm' : 'u') : 'd',
      (i / 40 - 0.5) * 3.2,
      0.7 * sin(i / 5) - 0.9,
    ]);
  return [
    [0, 'd', x, y],
    [id === 'buraco' ? 2 : 0.05, 'u', x, y],
  ];
}
export const does = { d: 'down', m: 'move', u: 'up', h: 'move' };

// ---------- na loja: experimenta-se em cima da mesa de exemplo ----------
export class Preview {
  constructor() {
    this.P = newStage();
    this.from = { x: 0, y: -4.4, rest: { x: 0, y: -1.2, s: 0.8 } };
  }
  set(it, chip) {
    this.it?.end?.();
    this.P.off = true;
    this.P.clear();
    this.P.off = false;
    this.id = it.rank ? it.id : null;
    this.it = null;
    if (!this.id) return;
    const s = SMALL[this.id] ? 0.95 : 0.6;
    this.from.rest = SMALL[this.id] ? { x: 0, y: -1.4, s } : { x: 2.6, y: -2.6, s };
    this.it = bring(this.P, this.id, this.from, { chip });
    this.todo = [];
    this.wait = calm ? Infinity : 0.7;
    this.n = 0;
  }
  again() {
    this.wait = 0;
  }
  // w e h: o tamanho da tela da loja
  aim(w, h) {
    if (this.P.a !== w / h) this.P.aspect(w / h);
  }
  tick(dt) {
    const P = this.P;
    if (this.it && (this.wait -= dt) < 0) {
      this.todo = gesture(this.id, this.it, P, this.n++);
      this.at = 0;
      this.wait =
        { dragao: 2.2, kraken: 5, meteoro: 4.2, buraco: 4.5, varinha: 4.5, pacote: 6 }[this.id] ||
        2.6;
    }
    this.at += dt;
    while (this.todo?.length && this.todo[0][0] <= this.at) {
      const [, c, x, y] = this.todo.shift();
      this.it[does[c]]?.({ x, y });
    }
    P.tick(dt / 2);
    P.tick(dt / 2);
    if (calm) P.shake = 0;
  }
  paint(g, w, h, layer) {
    if (!this.id || (layer && !this.P.under)) return;
    const k = min(1, 1100 / max(w, h)),
      a = Math.round(w * k),
      b = Math.round(h * k);
    size(a, b);
    this.P.draw(R, a, b, layer);
    g.drawImage(R.domElement, 0, 0, w, h);
  }
  // o gesto de quem está a ver: c é d, m ou u; x e y de 0 a 1
  touch(c, x, y) {
    if (!this.it || (c === 'm' && !this.held && !this.it.hover)) return;
    if (this.todo?.length) {
      this.it.up?.({ x: 0, y: 0 });
      this.todo = [];
    }
    if (c !== 'm') this.held = c === 'd';
    this.wait = 7;
    this.it[does[c]]?.({ x: (x - 0.5) * 2 * this.P.w, y: (0.5 - y) * 2 * this.P.h });
  }
}
