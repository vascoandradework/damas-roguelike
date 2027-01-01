// Motor: pinta tabuleiro, peças e efeitos com WebGL e joga uma partida de demonstração.
import { VS } from './lib.js';
import { atlas } from './formas.js';
const { min, max, abs, sin, cos, PI, random, round, exp, hypot } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  ease = (u) => u * u * (3 - 2 * u),
  mix = (a, b, t) => a + (b - a) * t;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const gc = document.createElement('canvas'),
  gl = gc.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
export const ok = !!gl,
  errors = [];
const para = gl?.getExtension('KHR_parallel_shader_compile');
gl?.getExtension('OES_texture_float_linear');
const progs = {},
  texs = {},
  UN = [
    'R',
    'C',
    'P',
    'O',
    'A',
    'T',
    'E',
    'X',
    'B',
    'K',
    'Z',
    'D',
    'L',
    'U',
    'N',
    'W',
    'Q',
    'M',
    'F',
    'V',
    'J',
  ];
const sh = (t, s) => {
  const x = gl.createShader(t);
  gl.shaderSource(x, s);
  gl.compileShader(x);
  return x;
};
let vs;
if (gl) {
  vs = sh(gl.VERTEX_SHADER, VS);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DITHER);
}
function prog(set, part) {
  const key = `${set.game}:${set.id}:${part}`;
  let p = progs[key];
  if (!p) {
    const h = gl.createProgram(),
      f = sh(gl.FRAGMENT_SHADER, set[part]);
    gl.attachShader(h, vs);
    gl.attachShader(h, f);
    gl.bindAttribLocation(h, 0, 'p');
    gl.linkProgram(h);
    p = progs[key] = { h, f };
  }
  if (!p.u) {
    if (para && !gl.getProgramParameter(p.h, para.COMPLETION_STATUS_KHR)) return null;
    if (!gl.getProgramParameter(p.h, gl.LINK_STATUS)) {
      if (!p.bad) {
        p.bad = 1;
        errors.push(`${key}: ${gl.getShaderInfoLog(p.f) || gl.getProgramInfoLog(p.h)}`);
        console.error(errors.at(-1));
      }
      return null;
    }
    p.u = {};
    for (const k of UN) p.u[k] = gl.getUniformLocation(p.h, k);
  }
  return p;
}
export const warm = (set) =>
  gl && ['board', 'piece', ...(set.over ? ['over'] : [])].map((k) => prog(set, k)).every(Boolean);
function tex(set) {
  const k = set.form + set.scl;
  if (texs[k]) return texs[k];
  const a = atlas(set.form, set.scl),
    t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, a.w, a.h, 0, gl.RGBA, gl.FLOAT, a.data);
  for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR);
  for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE);
  return (texs[k] = t);
}
const warp = new Float32Array(96);
// o: {t, a pontos por casa, cx, cy, list de peças, e, x, px, py acontecimento, look, s resolução}
// set pode ser um conjunto ou [o das claras, o das escuras]: cada metade do tabuleiro e cada peça usa o do seu jogador.
// o.odd troca as casas claras com as escuras (nas damas do jogo a1 é clara); o.only pinta só 'casas' ou só 'pecas'.
// o.low diz que lado está em baixo (0 claras, 1 escuras); o.who diz de quem é o acontecimento.
export function draw(ctx, set, w, h, o) {
  const pair = Array.isArray(set) ? set : [set, set],
    low = o.low || 0,
    split = pair[0] !== pair[1],
    act = pair[o.who || 0];
  if (!gl) return false;
  const pb = pair.map((s) => prog(s, 'board')),
    pp = pair.map((s) => prog(s, 'piece')),
    po = act.over && prog(act, 'over');
  if (![...pb, ...pp].every(Boolean)) return false;
  const s = o.s || 1,
    W = max(2, round(w * s)),
    H = max(2, round(h * s)),
    A = o.a * s,
    cx = o.cx * s,
    cy = H - o.cy * s;
  if (gc.width < W || gc.height < H) {
    gc.width = max(gc.width, W);
    gc.height = max(gc.height, H);
  }
  gl.viewport(0, 0, W, H);
  gl.enable(gl.SCISSOR_TEST);
  // mais um bocadinho, para a borda não apanhar restos de uma pintura maior
  gl.scissor(0, 0, W + 4, H + 4);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const use = (p) => {
    const u = p.u;
    gl.useProgram(p.h);
    gl.uniform2f(u.R, W, H);
    gl.uniform2f(u.C, cx, cy);
    gl.uniform1f(u.A, A);
    gl.uniform1f(u.T, o.t);
    gl.uniform1f(u.E, o.e || 0);
    gl.uniform1f(u.X, o.x || 0);
    gl.uniform2f(u.P, o.px || 0, o.py || 0);
    gl.uniform1f(u.M, 0);
    return u;
  };
  let u;
  for (const half of o.only === 'pecas' ? [] : split ? [0, 1] : [0]) {
    u = use(pb[half ? 1 - low : low]);
    if (split) {
      const m = min(H, max(0, round(cy)));
      gl.scissor(0, half ? m : 0, W, half ? H - m : m);
    }
    // nos tabuleiros com um lado de cada cor, a metade tem de ser a da cor de quem lá joga
    const v = low && pair[half ? 1 - low : low].turn ? -1 : 1;
    gl.uniform1f(u.V, v);
    gl.uniform1f(u.J, o.odd ? 1 : 0);
    gl.uniform2f(u.P, (o.px || 0) * v, (o.py || 0) * v);
    if (u.W) {
      warp.fill(0);
      o.list.slice(0, 32).forEach((p, i) => {
        warp[i * 3] = p.x * v;
        warp[i * 3 + 1] = p.y * v;
        warp[i * 3 + 2] = (p.b ? 1.7 : 1) * (1 - (p.d || 0)) * (p.k ? 1.3 : 1);
      });
      gl.uniform3fv(u.W, warp);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.scissor(0, 0, W, H);
  if (o.only !== 'casas') {
    let last;
    for (const p of [...o.list].sort((a, b) => b.y - a.y || a.x - b.x)) {
      if (p.d >= 1) continue;
      const st = pair[p.b];
      if (st !== last) {
        last = st;
        u = use(pp[p.b]);
        if (st.form) {
          gl.bindTexture(gl.TEXTURE_2D, tex(st));
          use(pp[p.b]);
          gl.uniform1i(u.N, 0);
        }
        gl.uniform1f(u.M, 0.86);
      }
      const L = p.l || 0;
      gl.uniform2f(u.Q, p.x, p.y + L * 0.45);
      gl.uniform1f(u.F, (p.f ?? 1) * (1 + L * 0.14));
      gl.uniform1f(u.B, p.b);
      gl.uniform1f(u.K, p.k);
      gl.uniform1f(u.Z, p.z % 17);
      gl.uniform1f(u.D, p.d || 0);
      gl.uniform1f(u.L, L);
      gl.uniform1f(u.U, p.u || 0);
      gl.uniform1f(u.E, p.e || 0);
      const lk = p.look || (o.look ? [o.look[0] - p.x, o.look[1] - p.y] : [0, 0]),
        q = hypot(...lk),
        m = p.look ? 1 : 1 / max(1.6, q);
      gl.uniform2f(u.O, lk[0] * m, lk[1] * m);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
  if (po && o.e > 0 && o.only !== 'casas') {
    use(po);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  ctx.drawImage(gc, 0, gc.height - H, W, H, 0, 0, w, h);
  return true;
}

// ---------- partidas ----------
const XY = (c, r) => [c - 3.5, r - 3.5];
// xadrez: a partida da Ópera (Morphy, Paris 1858), já a partir da oitava jogada
const OPERA =
  'e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7 b3b8 d7b8 d1d8'.split(
    ' ',
  );
function xadrez() {
  const P = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 },
    pos = {};
  let z = 0;
  [...'rnbqkbnr'].forEach((c, i) => {
    pos[i] = { z: ++z, b: 0, k: P[c] };
    pos[i + 56] = { z: ++z, b: 1, k: P[c] };
    pos[i + 8] = { z: ++z, b: 0, k: 1 };
    pos[i + 48] = { z: ++z, b: 1, k: 1 };
  });
  const sq = (s) => s.charCodeAt(0) - 97 + (s[1] - 1) * 8,
    moves = [];
  OPERA.forEach((m, i) => {
    const a = sq(m),
      b = sq(m.slice(2)),
      mv = { z: pos[a].z, from: a, to: b, cap: pos[b] ? [{ z: pos[b].z, at: b }] : [] };
    if (m === 'e1c1') {
      mv.also = { z: pos[0].z, to: 3 };
      pos[3] = pos[0];
      delete pos[0];
    }
    pos[b] = pos[a];
    delete pos[a];
    if (i === OPERA.length - 1) mv.win = 60;
    moves.push(mv);
  });
  const start = [];
  z = 0;
  [...'rnbqkbnr'].forEach((c, i) => {
    start.push(
      { z: ++z, at: i, b: 0, k: P[c] },
      { z: ++z, at: i + 56, b: 1, k: P[c] },
      { z: ++z, at: i + 8, b: 0, k: 1 },
      { z: ++z, at: i + 48, b: 1, k: 1 },
    );
  });
  return { start, moves, skip: 7 };
}
// damas: joga ao acaso com as regras das damas clássicas até a partida ter capturas e damas que cheguem
function damas() {
  const sim = (seed) => {
    let s = seed;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
      B = {},
      start = [],
      moves = [];
    let z = 0,
      turn = 0,
      kings = 0,
      caps = 0;
    for (let i = 0; i < 64; i++) {
      const c = i % 8,
        r = i >> 3;
      if ((c + r) % 2 === 0 && (r < 3 || r > 4)) {
        B[i] = { z: ++z, b: r > 4 ? 1 : 0, k: 0 };
        start.push({ z, at: i, b: B[i].b, k: 0 });
      }
    }
    const gen = (only) => {
      const cap = [],
        mv = [];
      for (const k in B) {
        const i = +k,
          p = B[i];
        if (p.b !== turn || (only !== undefined && only !== i)) continue;
        const f = p.b ? -1 : 1;
        for (const [dc, dr] of [
          [1, f],
          [-1, f],
          [1, -f],
          [-1, -f],
        ]) {
          if (!p.k && dr !== f) continue;
          let c = i % 8,
            r = i >> 3,
            hit = -1;
          for (let n = 1; n < 8; n++) {
            c += dc;
            r += dr;
            if (c < 0 || c > 7 || r < 0 || r > 7) break;
            const j = r * 8 + c,
              q = B[j];
            if (q) {
              if (q.b === turn || hit >= 0) break;
              hit = j;
              if (!p.k && n > 1) break;
              continue;
            }
            if (hit >= 0) cap.push([i, j, hit]);
            else mv.push([i, j]);
            if (!p.k) break;
          }
        }
      }
      return cap.length ? cap : mv;
    };
    for (let n = 0; n < 70; n++) {
      const l = gen();
      if (!l.length) break;
      let m = l[(rnd() * l.length) | 0];
      for (;;) {
        const [a, b, h] = m,
          p = B[a],
          o = { z: p.z, from: a, to: b, cap: [] };
        if (h !== undefined) {
          o.cap = [{ z: B[h].z, at: h }];
          delete B[h];
          caps++;
        }
        delete B[a];
        B[b] = p;
        moves.push(o);
        const end = b >> 3 === (turn ? 0 : 7);
        let more = h !== undefined && gen(b).filter((x) => x.length > 2);
        if (!p.k && end && !(more && more.length)) {
          p.k = 1;
          o.king = b;
          o.win = b;
          kings++;
          more = 0;
        }
        if (more && more.length) m = more[(rnd() * more.length) | 0];
        else break;
      }
      turn ^= 1;
    }
    return { start, moves, kings, caps, skip: 0 };
  };
  for (let i = 1; i < 900; i++) {
    const g = sim(i * 7919);
    const w = g.moves.findIndex((m) => m.king !== undefined);
    if (g.kings >= 3 && g.caps >= 10 && w > 14 && w < 40) {
      g.skip = max(0, g.moves.findIndex((m) => m.cap.length) - 2);
      return g;
    }
  }
  return sim(7919);
}
const GAMES = { xadrez: xadrez(), damas: damas() };
// peças de perto: uma de cada tipo, dos dois lados
export const SHOW = {
  xadrez: [5, 6, 2, 3, 4, 1].flatMap((k, i) => [
    { z: i + 1, b: 0, k, x: i - 2.5, y: -0.5 },
    { z: i + 8, b: 1, k, x: i - 2.5, y: 0.5 },
  ]),
  damas: [
    [-1.5, 0.5, 1, 0],
    [0.5, 0.5, 1, 1],
    [-0.5, -0.5, 0, 1],
    [1.5, -0.5, 0, 0],
  ].map(([x, y, b, k], i) => ({ x, y, b, k, z: i + 1 })),
};

// ---------- partículas ----------
const sprites = {},
  pick = (a) => a[(random() * a.length) | 0];
const glow = (c) =>
  (sprites[c] ||= (() => {
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const g = s.getContext('2d'),
      q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, '#fff');
    q.addColorStop(0.1, c);
    q.addColorStop(0.25, c + 'aa');
    q.addColorStop(0.5, c + '2a');
    q.addColorStop(1, c + '00');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
    return s;
  })());
const HEAVY = { conf: 5, crumb: 6, drop: 6, px: 6, gear: 6, spark: 4, shard: 4 };

export class Scene {
  constructor(canvas) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.t = 5;
    this.q = 1;
    this.parts = [];
    this.rings = [];
    this.shake = 0;
    this.zoom = 0;
    this.near = false;
    this.fade = 1;
  }
  set(set, other = set) {
    const g = this.game !== set.game;
    this.pair = [set, other];
    this.parts = [];
    this.rings = [];
    if (g || !this.ps) {
      this.game = set.game;
      this.reset();
    } else if (this.act) {
      this.finish();
    }
    this.ev = null;
    this.wait = 0.9;
  }
  // de quem é a jogada: os efeitos são sempre os da skin de quem joga
  get s() {
    return this.pair?.[this.act ? this.act.p.b : this.ev?.who || 0];
  }
  reset(skip = true) {
    const G = (this.G = GAMES[this.game]);
    this.ps = G.start.map((p) => ({
      ...p,
      x: this.XY(p.at % 8, p.at >> 3)[0],
      y: this.XY(p.at % 8, p.at >> 3)[1],
      d: 0,
      l: 0,
      f: 1,
      e: 0,
    }));
    this.i = 0;
    this.act = this.ev = null;
    this.wait = 1;
    this.look = [0, 0];
    if (skip) while (this.i < G.skip) this.quick();
  }
  XY(c, r) {
    return this.low ? [3.5 - c, 3.5 - r] : [c - 3.5, r - 3.5];
  }
  find(z) {
    return this.ps.find((p) => p.z === z);
  }
  quick() {
    const m = this.G.moves[this.i++],
      p = this.find(m.z);
    [p.x, p.y] = this.XY(m.to % 8, m.to >> 3);
    if (m.also) {
      const q = this.find(m.also.z);
      [q.x, q.y] = this.XY(m.also.to % 8, m.also.to >> 3);
    }
    const c = new Set(m.cap.map((x) => x.z));
    this.ps = this.ps.filter((x) => !c.has(x.z));
    if (m.king !== undefined) p.k = m.k || 1;
  }
  finish() {
    const a = this.act;
    this.act = null;
    if (!a) return;
    this.i--;
    const p = this.find(a.m.z);
    Object.assign(p, { l: 0, u: 0, f: 1 });
    this.ps.forEach((x) => {
      if (!a.m.cap.some((c) => c.z === x.z)) x.d = 0;
    });
    this.quick();
    this.look = [p.x, p.y];
  }
  // salta até à próxima jogada que tenha o que se pediu e joga-a
  jump(test) {
    if (this.act) this.finish();
    this.near = false;
    let j = this.G.moves.findIndex((m, i) => i >= this.i && test(m));
    if (j < 0) {
      this.reset();
      j = this.G.moves.findIndex((m, i) => i >= this.i && test(m));
    }
    while (this.i < j) this.quick();
    this.ev = null;
    this.wait = 0.25;
  }
  capture() {
    this.jump((m) => m.cap.length && m.win === undefined);
  }
  big() {
    this.jump((m) => m.win !== undefined);
  }
  event(x, px, py, dur) {
    this.ev = { x, px, py, t: 0, dur, who: this.act ? this.act.p.b : 0 };
    if (x > 1 && !calm) this.shake = this.s.rank > 2 ? 0.12 : 0.03;
  }
  burst(x, y, k = 1, f = this.s.fx) {
    if (calm) return;
    const gk = HEAVY[f.k] || 0;
    for (let i = 0; i < f.n * k && this.parts.length < 500; i++) {
      const a = random() * 2 * PI,
        v = (0.6 + random() * 2.4) * (f.k === 'dust' || f.k === 'sand' ? 0.7 : 1),
        up = f.k === 'soul' || f.k === 'bub' || f.k === 'ember';
      this.parts.push({
        x: x + cos(a) * 0.15,
        y: y + sin(a) * 0.15,
        vx: cos(a) * v * (up ? 0.5 : 1) + (f.k === 'sand' ? 1.6 : 0),
        vy: sin(a) * v * 0.8 + (gk ? 1.6 : 0.3),
        g: up ? -2.2 : gk,
        c: pick(f.cols),
        l: 0.6 + random() * 0.8,
        t: 0,
        r: random() * 6,
        s: (f.k === 'sand' ? 0.03 : 0.06) + random() * 0.07,
        k: f.k,
      });
    }
    if (f.ring)
      for (let i = 0; i < (f.rings || 1); i++) this.rings.push({ x, y, t: -i * 0.14, c: f.ring });
    if (f.pts)
      this.parts.push({
        x,
        y: y + 0.3,
        vx: 0,
        vy: 1.1,
        g: 0,
        c: '#fff6a0',
        l: 1.1,
        t: 0,
        r: 0,
        s: 0.4,
        k: 'txt',
      });
    if (f.shake) this.shake = max(this.shake, 0.06);
  }
  begin() {
    const m = this.G.moves[this.i];
    if (!m) return;
    const p = this.find(m.z),
      f = this.pair[p.b].fx,
      c = m.cap.length > 0,
      [tx, ty] = this.XY(m.to % 8, m.to >> 3);
    this.i++;
    this.act = {
      m,
      p,
      x0: p.x,
      y0: p.y,
      tx,
      ty,
      t: 0,
      pre: c ? f.pre || 0 : 0,
      dur: (f.move === 'melt' ? 0.95 : 0.42) + hypot(tx - p.x, ty - p.y) * 0.05,
      c,
    };
    if (c && f.pre) {
      const [vx, vy] = this.XY(m.cap[0].at % 8, m.cap[0].at >> 3);
      this.event(1, vx, vy, f.dur || 1.4);
      this.look = [vx, vy];
    }
  }
  die(v, u, k) {
    const f = this.s.fx;
    v.dead = u;
    v.die = k;
    if (v.ox === undefined) {
      v.ox = v.x;
      v.oy = v.y;
    }
    if (k === 'sink') {
      v.f = 1 - 0.75 * ease(u);
      v.y = v.oy - 0.35 * ease(u);
      v.d = max(0, u * 1.6 - 0.6);
    } else if (k === 'suck') {
      v.f = 1 - 0.95 * ease(u);
      const a = u * 9;
      v.x = v.ox + cos(a) * 0.3 * sin(u * PI);
      v.y = v.oy + sin(a) * 0.3 * sin(u * PI);
      v.d = u > 0.96 ? 1 : 0;
    } else if (k === 'chop') {
      v.l = ease(clamp(u * 1.3)) * 2.2;
      v.d = u > 0.98 ? 1 : max(0, u * 4 - 3.1);
    } else if (k === 'kick') {
      const s = v.ox >= 0 ? 1 : -1;
      v.x = v.ox + s * u * 7;
      v.y = v.oy + u * 2;
      v.l = sin(u * PI * 0.8) * 1.6;
      v.look = [s * u * 9, 1];
      v.d = u > 0.75 ? 1 : 0;
    } else if (k === 'melt') {
      v.u = ease(clamp(u * 1.5));
      v.d = max(0, u * 2 - 1);
    } else v.d = u;
    if (u >= 1) v.d = 1;
  }
  step(dt) {
    const f = this.s.fx,
      a = this.act;
    if (this.ev) {
      this.ev.t += dt;
      if (this.ev.t >= this.ev.dur) this.ev = null;
    }
    for (const p of this.ps) if (p.e > 0) p.e = max(0, p.e - dt / 0.8);
    if (!a) {
      if (this.near) return;
      this.wait -= dt;
      if (this.wait < 0) {
        if (this.i >= this.G.moves.length) {
          if (this.real) return;
          if (this.fade > 0 && !this.back) {
            this.fade -= dt * 2;
            return;
          }
          this.reset();
          this.back = 1;
        } else this.begin();
      }
      if (this.back) {
        this.fade = min(1, this.fade + dt * 2);
        if (this.fade >= 1) this.back = 0;
      }
      return;
    }
    a.t += dt;
    const u = clamp((a.t - a.pre) / a.dur),
      q = ease(u),
      p = a.p,
      dist = hypot(a.tx - a.x0, a.ty - a.y0);
    p.x = mix(a.x0, a.tx, q);
    p.y = mix(a.y0, a.ty, q);
    if (u > 0) this.look = [p.x, p.y];
    if (f.move === 'melt') p.u = ease(clamp(min(u, 1 - u) * 3.2));
    else p.l = sin(u * PI) * (f.hop ? 0.75 : 0.35 + 0.05 * dist);
    if (a.m.also) {
      const r = this.find(a.m.also.z);
      if (a.r0 === undefined) a.r0 = r.x;
      r.x = mix(a.r0, this.XY(a.m.also.to % 8, 0)[0], q);
    }
    let done = u >= 1;
    for (const c of a.m.cap) {
      const v = this.find(c.z);
      if (!v) continue;
      const st = f.pre
          ? f.at * (f.dur || 1.4)
          : a.pre + a.dur * (this.game === 'xadrez' ? 0.72 : 0.5),
        k = clamp((a.t - st) / (f.dt || 0.5));
      if (k > 0 && !v.hit) {
        v.hit = 1;
        if (!f.pre) {
          this.event(1, v.x, v.y, 0.9);
          if (f.die !== 'chop' && f.die !== 'kick') this.burst(v.x, v.y);
        }
      }
      if (k > 0) this.die(v, k, f.die);
      if (k >= 1 && !v.out) {
        v.out = 1;
        if (f.pre) this.burst(v.ox, v.oy);
      }
      if (k < 1) done = false;
    }
    if (u >= 1 && !a.land) {
      a.land = 1;
      p.l = p.u = 0;
      p.e = 1;
      if (a.m.king !== undefined) p.k = a.m.k || 1;
      if (a.m.win !== undefined) {
        const [x, y] = this.XY(a.m.win % 8, a.m.win >> 3);
        this.event(2, x, y, this.s.rank > 2 ? 2.4 : 1.4);
        this.burst(x, y, 1.6);
        p.e = 1;
        a.hold = this.s.rank > 2 ? 2.6 : 1.8;
      }
    }
    if (done) {
      const dead = new Set(a.m.cap.map((c) => c.z));
      this.ps = this.ps.filter((x) => !dead.has(x.z));
      this.act = null;
      this.wait = a.hold || (a.c ? 1.1 : 0.55);
    }
  }
  frame(dt) {
    const { cv, g, s } = this,
      w = cv.width,
      h = cv.height;
    if (!w || !h || !s) return;
    dt = min(dt, 0.05);
    if (!calm) this.t += dt;
    this.step(calm ? dt * 0.8 : dt);
    this.zoom += ((this.near ? 1 : 0) - this.zoom) * (calm ? 1 : 1 - exp(-dt * 6));
    this.shake *= exp(-dt * 5);
    const z = this.zoom,
      full = min(w, h) / 10.15,
      wide = this.game === 'xadrez' ? 6.3 : 4.3,
      a = mix(full, min(w / wide, h / 2.9), z);
    const cx = w / 2 + this.shake * a * sin(this.t * 71) * 0.6,
      cy = h / 2 + this.shake * a * cos(this.t * 57) * 0.6,
      X = (x) => cx + x * a,
      Y = (y) => cy - y * a;
    if (this.clear) g.clearRect(0, 0, w, h);
    else {
      const bg = g.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h / 2, hypot(w, h) * 0.55);
      bg.addColorStop(0, '#4b2c18');
      bg.addColorStop(1, '#150b07');
      g.globalAlpha = 1;
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
    }
    const ev = this.ev,
      list =
        z > 0.5
          ? SHOW[this.game].map((p) => ({
              ...p,
              look: [sin(this.t * 0.9), 0.5 * cos(this.t * 0.7)],
            }))
          : this.ps;
    const o = {
      t: this.t,
      low: this.low,
      who: ev?.who,
      a,
      cx,
      cy,
      list,
      look: this.look,
      e: ev && z < 0.5 ? 1 - ev.t / ev.dur : 0,
      x: ev?.x,
      px: ev?.px,
      py: ev?.py,
      s: this.q,
      odd: this.odd,
    };
    // this.mid: desenho que fica entre o tabuleiro e as peças
    if (this.mid) {
      o.only = 'casas';
      if (draw(g, this.pair, w, h, o)) this.mid(g, cx, cy, a);
      o.only = 'pecas';
    }
    if (!(this.ready = draw(g, this.pair, w, h, o))) return;
    if (this.fade < 1) {
      g.globalAlpha = 1 - max(0, this.fade);
      g.fillStyle = '#150b07';
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
    if (z < 0.5) {
      this.sticks(g, X, Y, a);
      this.sparks(g, X, Y, a, dt);
    }
  }
  // pauzinhos que levam a peça capturada
  sticks(g, X, Y, a) {
    for (const v of this.ps) {
      if (v.die !== 'chop' || !(v.dead > 0) || v.dead >= 1) continue;
      const u = v.dead,
        x = X(v.ox),
        y = Y(v.oy + (v.l || 0) * 0.45),
        op = clamp(u * 7),
        go = clamp((u - 0.1) * 9);
      g.save();
      g.globalAlpha = op * clamp((1 - u) * 6);
      g.lineCap = 'round';
      for (const d of [-1, 1]) {
        const w = (0.62 - 0.24 * go) * a;
        for (const [c, k, o] of [
          ['#3a1208', 0.13, 0.03],
          ['#b8402a', 0.1, 0],
          ['#f0b080', 0.03, -0.02],
        ]) {
          g.strokeStyle = c;
          g.lineWidth = a * k;
          g.beginPath();
          g.moveTo(x + d * w, y + (0.1 + o) * a);
          g.lineTo(x + d * w * 0.35 + 2.7 * a, y - 3.1 * a + o * a);
          g.stroke();
        }
      }
      g.restore();
    }
  }
  sparks(g, X, Y, A, dt) {
    g.save();
    for (const r of this.rings) {
      r.t += dt * 1.5;
      if (r.t < 0 || r.t > 1) continue;
      g.globalAlpha = (1 - r.t) ** 1.4 * 0.6;
      g.strokeStyle = r.c;
      g.lineWidth = A * 0.1 * (1 - r.t) + 1;
      g.beginPath();
      g.arc(X(r.x), Y(r.y), (1 - (1 - r.t) ** 3) * 1.5 * A, 0, 7);
      g.stroke();
    }
    this.rings = this.rings.filter((r) => r.t < 1);
    for (const p of this.parts) {
      p.t += dt;
      const u = p.t / p.l;
      if (u >= 1) continue;
      const q = exp(-(p.k === 'txt' ? 1.5 : 1.3) * dt);
      p.vx *= q;
      p.vy = p.vy * q - p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const s = p.s * A,
        x = X(p.x),
        y = Y(p.y);
      g.globalAlpha = (1 - u) ** 0.7;
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = p.c;
      if (!p.k || p.k === 'ember' || p.k === 'spark' || p.k === 'soul') {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha *= 0.55;
        const m = s * (p.k === 'soul' ? 2.4 : 1.5);
        g.drawImage(glow(p.c), x - m, y - m, m * 2, m * 2);
        if (p.k === 'spark') {
          g.strokeStyle = p.c;
          g.lineWidth = max(1, A * 0.02);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x - p.vx * A * 0.07, y + p.vy * A * 0.07);
          g.stroke();
        }
        continue;
      }
      if (p.k === 'txt') {
        g.font = `700 ${A * 0.42}px 'Crimson Pro',serif`;
        g.textAlign = 'center';
        g.strokeStyle = '#1a0a2a';
        g.lineWidth = A * 0.07;
        g.strokeText('+100', x, y);
        g.fillText('+100', x, y);
        continue;
      }
      if (p.k === 'dust') {
        g.globalAlpha *= 0.45;
        g.beginPath();
        g.arc(x, y, s * (0.8 + u * 1.4), 0, 7);
        g.fill();
        continue;
      }
      if (p.k === 'sand') {
        g.fillRect(x, y, max(1.5, s), max(1.5, s));
        continue;
      }
      if (p.k === 'bub') {
        g.strokeStyle = p.c;
        g.lineWidth = max(1, A * 0.018);
        g.beginPath();
        g.arc(x, y, s, 0, 7);
        g.stroke();
        continue;
      }
      if (p.k === 'drop') {
        g.beginPath();
        g.ellipse(x, y, s * 0.6, s * 0.9, Math.atan2(p.vx, p.vy), 0, 7);
        g.fill();
        g.fillStyle = '#fff8';
        g.beginPath();
        g.arc(x - s * 0.15, y - s * 0.2, s * 0.18, 0, 7);
        g.fill();
        continue;
      }
      if (p.k === 'px') {
        const e = max(2, round(s * 1.4));
        g.fillRect(round(x / e) * e, round(y / e) * e, e, e);
        continue;
      }
      g.translate(x, y);
      g.rotate(p.r + p.t * 6);
      if (p.k === 'shard') {
        g.beginPath();
        g.moveTo(0, -s * 1.2);
        g.lineTo(s * 0.8, s * 0.3);
        g.lineTo(-s * 0.5, s);
        g.fill();
        g.fillStyle = '#ffffff66';
        g.beginPath();
        g.moveTo(0, -s * 1.2);
        g.lineTo(s * 0.1, s * 0.2);
        g.lineTo(-s * 0.5, s);
        g.fill();
      } else if (p.k === 'petal') {
        g.beginPath();
        g.ellipse(0, 0, s * 1.2, s * 0.6 * abs(cos(p.t * 5 + p.r)) + 1, 0, 0, 7);
        g.fill();
      } else if (p.k === 'crumb') {
        g.beginPath();
        g.moveTo(-s * 0.7, -s * 0.3);
        g.lineTo(s * 0.2, -s * 0.7);
        g.lineTo(s * 0.7, s * 0.2);
        g.lineTo(-s * 0.1, s * 0.6);
        g.fill();
      } else if (p.k === 'gear') {
        const R = s * 1.3;
        g.beginPath();
        for (let i = 0; i < 32; i++) {
          const r = i % 4 < 2 ? R : R * 0.72,
            b = (i / 32) * 2 * PI;
          g.lineTo(cos(b) * r, sin(b) * r);
        }
        g.arc(0, 0, R * 0.3, 0, 7, true);
        g.fill('evenodd');
      } else g.fillRect(-s * 0.9, -s * 0.4, s * 1.8, s * 0.8 * abs(cos(p.t * 7 + p.r)) + 1);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    this.parts = this.parts.filter((p) => p.t < p.l);
    g.restore();
  }
}
// partida a sério: o jogo manda as peças e as jogadas, a cena só as mostra.
// peça: { z número único, at casa 0 a 63 (a1 = 0, linha das claras em baixo), b lado, k tipo }
// jogada: { z, to, cap: [{ z, at }], also: { z, to } roque, king: casa + k novo tipo (promoção), win: casa do acontecimento grande }
export class Partida extends Scene {
  constructor(canvas, claras, escuras, { low = 0, clear = true, odd = false } = {}) {
    super(canvas);
    this.real = true;
    this.odd = odd;
    this.low = low;
    this.clear = clear;
    this.game = claras.game;
    this.pair = [claras, escuras];
    this.look = [0, 0];
    this.load([]);
  }
  // muda a skin de um lado a meio da partida (por exemplo quando o convidado entra)
  skin(b, set) {
    this.pair = b ? [this.pair[0], set] : [set, this.pair[1]];
  }
  load(list) {
    this.G = { start: list, moves: [], skip: 0 };
    this.i = 0;
    this.act = this.ev = null;
    this.wait = 0;
    this.ps = list.map((p) => {
      const [x, y] = this.XY(p.at % 8, p.at >> 3);
      return { ...p, x, y, d: 0, l: 0, f: 1, e: 0 };
    });
  }
  play(m) {
    this.G.moves.push({ cap: [], ...m });
    this.wait = 0;
  }
  // uma peça que desaparece ou aparece sem ser numa jogada (cartas de poder)
  zap(z) {
    const p = this.find(z);
    if (!p) return;
    this.ps = this.ps.filter((x) => x !== p);
    this.burst(p.x, p.y, 1, this.pair[p.b].fx);
  }
  add(q) {
    const [x, y] = this.XY(q.at % 8, q.at >> 3);
    this.ps.push({ ...q, x, y, d: 0, l: 0, f: 1, e: 1 });
    this.burst(x, y, 0.5, this.pair[q.b].fx);
  }
  crown(z, k) {
    const p = this.find(z);
    if (p) Object.assign(p, { k, e: 1 });
  }
  get busy() {
    return !!this.act || this.i < this.G.moves.length;
  }
  // casa por baixo de um ponto do canvas (em píxeis do canvas), ou -1
  hit(px, py) {
    const w = this.cv.width,
      h = this.cv.height,
      a = min(w, h) / 10.15,
      x = Math.floor((px - w / 2) / a + 4),
      y = Math.floor((h / 2 - py) / a + 4);
    if (x < 0 || x > 7 || y < 0 || y > 7) return -1;
    return this.low ? (7 - y) * 8 + 7 - x : y * 8 + x;
  }
}
// miniatura: um canto do tabuleiro com peças dos dois lados
const MINI = {
  damas: [SHOW.damas, 4.1, 0],
  xadrez: [
    [
      [6, 0, -1, -0.5],
      [5, 0, 0, -0.5],
      [2, 0, 1, -0.5],
      [2, 1, -1, 0.5],
      [6, 1, 0, 0.5],
      [3, 1, 1, 0.5],
    ].map(([k, b, x, y], i) => ({ k, b, x: x + 0.5, y, z: i + 1 })),
    3.15,
    0.5,
  ],
};
export function tile(c, set, t) {
  const g = c.getContext('2d'),
    w = c.width,
    h = c.height,
    [list, n, ox] = MINI[set.game],
    a = max(w / n, h / 2.2) * (set.game === 'damas' ? 1 : 0.97);
  g.clearRect(0, 0, w, h);
  return draw(g, set, w, h, {
    t,
    a,
    cx: w / 2 - ox * a,
    cy: h / 2,
    list: list.map((p) => ({ ...p, look: [sin(t * 0.9), 0.4 * cos(t * 0.7)] })),
  });
}
