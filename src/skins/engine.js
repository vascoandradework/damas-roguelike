// Desenha os cosméticos: GL pinta mesas, fichas e fundos; Scene junta tudo numa mesa de blackjack.
import { CHIPS as WORTH } from '../core/blackjack.js';
import { find, TABLES, CHIPS, BGS } from './shaders.js';
const { min, max, abs, sin, cos, PI, random, round, exp } = Math;
const mix = (a, b, t) => a + (b - a) * t,
  clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// a cor e o texto de cada ficha; as cores são as mesmas de blackjack.css (--k)
const HUE = [
  '6f7480',
  'b0793a',
  'b3261e',
  '2459a8',
  '1f7a45',
  'c0641a',
  '23232e',
  '6b2c8f',
  'a8871c',
  'b03a78',
  '1f7f86',
  '5b7a1c',
  '7a3f1d',
  '3b3fa0',
  '7d0f24',
  '14110f',
];
const VALUES = Object.fromEntries(
  WORTH.map((v, i) => [v, [0, 2, 4].map((k) => parseInt(HUE[i].slice(k, k + 2), 16) / 255)]),
);
export const chipText = (c) => (c >= 1e6 ? c / 1e6 + 'M' : c >= 1000 ? c / 1000 + 'k' : String(c));

// ---------- WebGL partilhado por toda a página ----------
const gc = document.createElement('canvas'),
  gl = gc.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
gc.width = gc.height = 4;
const progs = {},
  nums = {};
const sh = (t, s) => {
  const x = gl.createShader(t);
  gl.shaderSource(x, s);
  gl.compileShader(x);
  return x;
};
let vs;
if (gl) {
  vs = sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.disable(gl.DITHER);
}
export const ok = !!gl;
export const errors = [];
const para = gl?.getExtension('KHR_parallel_shader_compile');
function prog(it) {
  const key = it.kind + it.id;
  let p = progs[key];
  if (!p) {
    const h = gl.createProgram(),
      f = sh(gl.FRAGMENT_SHADER, it.src);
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
        errors.push(key + ': ' + gl.getShaderInfoLog(p.f));
        console.error(errors.at(-1));
      }
      return null;
    }
    p.u = {};
    for (const k of [...'RCATEKO', 'N', 'NS', 'HH', 'QQ', 'TS'])
      p.u[k] = gl.getUniformLocation(p.h, k);
  }
  return p;
}
export const warm = (it) => it.src && prog(it);
function numTex(v) {
  if (nums[v]) return nums[v];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const s = chipText(v),
    font = (n) => (g.font = `400 ${n}px Gloock,Georgia,serif`);
  g.fillRect(0, 0, 128, 128);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  // o maior que couber; as letras são finas, por isso engrossam-se
  font(80);
  font(80 * min(1, 98 / g.measureText(s).width));
  const ink = (color, width) => {
    g.fillStyle = g.strokeStyle = color;
    g.lineWidth = width;
    g.strokeText(s, 64, 68);
    g.fillText(s, 64, 68);
  };
  ink('#0f0', 15);
  ink('#ff0', 3);
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  return (nums[v] = t);
}
// mesas cujo padrão não pode esticar quando a mesa está ao alto
const FLAT = ['verde', 'bordeaux', 'alfaiate', 'azulejo', 'mar', 'naipes', 'circuito', 'cerejeira'];
// pinta um cosmetico em (x,y,w,h) do contexto 2D. o: {t, e, cx, cy, a, v, tilt, s}
export function draw(ctx, it, x, y, w, h, o) {
  const s = o.s || 1,
    W = max(2, round(w * s)),
    H = max(2, round(h * s));
  // canvas do tamanho certo para este desenho evita contas de deslocamento; cresce em passos de 64
  const p = gl && prog(it);
  if (!p) return false;
  const gw = max(gc.width, Math.ceil((W + 4) / 64) * 64),
    gh = max(gc.height, Math.ceil((H + 4) / 64) * 64);
  if (gw !== gc.width || gh !== gc.height) {
    gc.width = gw;
    gc.height = gh;
  }
  gl.viewport(0, 0, W, H);
  // limpa uma margem para o desenho anterior nao aparecer nas bordas
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, W + 4, H + 4);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.scissor(0, 0, W, H);
  gl.useProgram(p.h);
  gl.uniform2f(p.u.R, W, H);
  gl.uniform2f(p.u.C, (o.cx ?? w / 2) * s, H - (o.cy ?? h / 2) * s);
  gl.uniform1f(p.u.A, (o.a || w / 2) * s);
  gl.uniform1f(p.u.T, o.t);
  gl.uniform1f(p.u.E, o.e || 0);
  if (it.kind === 'table') {
    gl.uniform1f(p.u.HH, o.hh || 0);
    gl.uniform1f(p.u.QQ, o.q || 0);
    gl.uniform1f(p.u.TS, FLAT.includes(it.id) ? 1 : 0.42 / (o.hh || 0.42));
  }
  if (it.kind === 'chip') {
    gl.uniform3fv(p.u.K, VALUES[o.v] || VALUES[100]);
    gl.uniform3fv(p.u.O, o.tilt);
    gl.uniform1f(p.u.NS, o.n || 1.15);
    gl.bindTexture(gl.TEXTURE_2D, numTex(o.v || 100));
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(gc, 0, gc.height - H, W, H, x, y, w, h);
  return true;
}
const FACE = {
  classica: 5,
  marfim: 25,
  cobre: 5,
  carvalho: 5,
  esmeralda: 500,
  vinil: 5,
  donut: 500,
  dragao: 5,
  plasma: 500,
  dobrao: 500,
  infinito: 500,
  kraken: 25,
  prisma: 500,
};
// miniatura de um cosmético, a encher o canvas c
export function tile(c, it, t, e = 0, hot = 0) {
  const g = c.getContext('2d'),
    w = c.width,
    h = c.height;
  g.clearRect(0, 0, w, h);
  if (it.kind === 'bg') return draw(g, it, 0, 0, w, h, { t });
  if (it.kind === 'table')
    return draw(g, it, 0, 0, w, h, { t, e, a: min(w * 0.44, h * 0.9), cx: w / 2, cy: h * 0.53 });
  const r = min(w, h) * (it.rank === 4 ? 0.27 : 0.33);
  return draw(g, it, 0, 0, w, h, {
    t,
    e,
    a: r,
    s: 1.5,
    v: FACE[it.id] || 100,
    tilt: [-0.45 + 0.16 * sin(t * 1.1), 0.5 * sin(t * (0.8 + hot)), 0.12 * sin(t * 0.7)],
  });
}

// ---------- partículas ----------
const sprites = {};
const glow = (c) =>
  (sprites[c] ||= (() => {
    const s = document.createElement('canvas');
    s.width = s.height = 64;
    const g = s.getContext('2d'),
      q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, '#fff');
    q.addColorStop(0.07, c);
    q.addColorStop(0.2, c + 'aa');
    q.addColorStop(0.5, c + '2a');
    q.addColorStop(1, c + '00');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
    return s;
  })());
const pick = (a) => a[(random() * a.length) | 0];

// ---------- dealer 3D: um só palco para a página toda ----------
let stageP,
  st,
  stCv,
  stId = null,
  stBusy = false;
export const dealerReady = () => !!stId && !stBusy;
async function getStage() {
  stageP ||= import('./dealers/dealer3d.js').then(({ stage }) => {
    stCv = document.createElement('canvas');
    st = stage(stCv, { quality: 0.8, bare: true });
    st.size(512, 512, 1);
    return st;
  });
  return stageP;
}

const CARD = (g, x, y, w, r, s, back) => {
  const h = w * 1.4,
    R = w * 0.11;
  g.save();
  g.translate(x, y);
  g.shadowColor = '#000a';
  g.shadowBlur = w * 0.14;
  g.shadowOffsetY = w * 0.05;
  g.fillStyle = back ? '#f3e6c4' : '#fdf7e6';
  g.beginPath();
  g.roundRect(0, 0, w, h, R);
  g.fill();
  g.shadowColor = '#0000';
  if (back) {
    g.fillStyle = '#7c1f1b';
    g.beginPath();
    g.roundRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1, R * 0.8);
    g.fill();
    g.clip();
    g.strokeStyle = '#a8332b';
    g.lineWidth = w * 0.05;
    for (let i = -h; i < w; i += w * 0.12) {
      g.beginPath();
      g.moveTo(i, h);
      g.lineTo(i + h, 0);
      g.stroke();
    }
  } else {
    g.fillStyle = '♥♦'.includes(s) ? '#b3211b' : '#1e1a1a';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = `${w * 0.38}px Gloock,serif`;
    g.fillText(r, w * 0.25, w * 0.38);
    g.font = `${w * 0.3}px serif`;
    g.fillText(s, w * 0.25, w * 0.66);
    g.font = `${w * 0.62}px serif`;
    g.fillText(s, w * 0.66, h * 0.92);
  }
  g.restore();
};
// sítios dos jogadores em unidades da mesa: placa, cartas, aposta
const SEATS = [
  {
    n: 'Tu',
    c: '#c0392b',
    p: [-0.72, 0.3],
    h: [-0.5, 0.17],
    b: [-0.3, 0.27],
    me: 1,
    k: [
      ['A', '♠'],
      ['K', '♥'],
    ],
    s: 'BJ',
  },
  {
    n: 'Ana',
    c: '#1f5fb0',
    p: [-0.93, 0.0],
    h: [-0.73, -0.06],
    b: [-0.56, 0.01],
    k: [
      ['9', '♣'],
      ['8', '♦'],
    ],
    s: '17',
  },
  {
    n: 'Zé',
    c: '#1f8a4c',
    p: [-0.72, -0.3],
    h: [-0.53, -0.28],
    b: [-0.34, -0.2],
    k: [
      ['Q', '♦'],
      ['6', '♠'],
    ],
    s: '16',
  },
  {
    n: 'Rui',
    c: '#8a4cc0',
    p: [0.72, 0.3],
    h: [0.5, 0.17],
    b: [0.3, 0.27],
    k: [
      ['J', '♥'],
      ['K', '♦'],
    ],
    s: '20',
  },
  { n: 'Livre', free: 1, p: [0.93, 0.0] },
  { n: 'Livre', free: 1, p: [0.72, -0.3] },
];
const VIEW = {
  table: [0, -0.27, 1],
  dealer: [0, -0.68, 1.9],
  chip: [-0.46, 0.2, 2.7],
  bg: [0, -0.3, 0.72],
  solo: [0, -0.3, 0.72],
  toy: [0, -0.3, 0.95],
};

export class Scene {
  constructor(canvas) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.eq = { dealer: find('dealer', 'croupier'), chip: CHIPS[0], table: TABLES[0], bg: BGS[0] };
    this.cam = [...VIEW.table];
    this.mode = 'table';
    this.t = 5;
    this.e = 0;
    this.ce = 0;
    this.parts = [];
    this.fly = [];
    this.rings = [];
    this.pile = [
      { v: 25, t: 9 },
      { v: 100, t: 9 },
    ];
    this.shake = 0;
    this.flash = 0;
    this.next = 0.8;
    this.tents = [];
    this.cracks = [];
    this.dead = false;
    this.q = 1;
    this.n = 0;
  }
  set(kind, it, view = kind) {
    this.eq[kind] = it;
    this.mode = view;
    this.t0 = this.t;
    if (kind === 'dealer' || !stId) this.dealer(it.kind === 'dealer' ? it : this.eq.dealer);
    if (kind === 'chip') {
      this.fly = [];
      this.pile = [];
      this.next = 0.5;
    }
    this.toy?.set(kind === 'toy' ? it : { rank: 0 }, this.eq.chip.id);
    if (kind === 'table') this.auto = this.t + 2.2;
  }
  async dealer(d = this.eq.dealer) {
    this.want = d.id;
    try {
      await getStage();
      if (this.want !== d.id || this.dead) return;
      // o que já está em cena também se pede: pode vir outro a caminho
      if (stId !== d.id) {
        stBusy = true;
        await new Promise((r) => setTimeout(r, 30));
      }
      if (this.want === d.id && (await st.pick(d.id))) {
        stId = d.id;
        this.list = ['shuffle', 'deal', 'flip', 'idle'];
        this.wait = 1.2;
      }
    } catch (e) {
      console.error(e);
      errors.push('dealer: ' + e.message);
    }
    if (this.want === d.id) stBusy = false;
  }
  act(k) {
    this.wait = 5;
    return st?.[k]?.();
  }
  bet(n = 1) {
    for (let i = 0; i < n; i++) {
      const v = pick([5, 25, 100, 500]);
      if (this.pile.length > 5) {
        this.pile = this.pile.slice(-1);
      }
      const d = this.eq.chip.rank === 4 ? 1.15 : this.eq.chip.rank === 3 ? 0.85 : 0.6;
      this.fly.push({ v, t: -i * 0.28, d, s: random() * 9 });
    }
    this.next = 3.4;
  }
  win() {
    this.e = 1;
    this.ce = 1;
    const r = this.eq.chip.fx,
      b = SEATS[0].b;
    this.burst(b[0], b[1], r, 1.3);
    if (this.eq.table.rank === 4 && !calm) {
      this.shake = 0.02;
      this.flash = 0.25;
      this.fc = '#ffffff';
    }
  }
  put(x, y, c, o = {}) {
    if (this.parts.length < 420)
      this.parts.push({
        x,
        y,
        c,
        vx: 0,
        vy: 0,
        g: 0,
        d: 1.5,
        l: 0.7,
        s: 0.03,
        t: 0,
        r: random() * 6,
        ...o,
      });
  }
  burst(x, y, f, k = 1) {
    const kind = f.coin
      ? 'coin'
      : f.conf
        ? 'conf'
        : f.shard
          ? 'shard'
          : f.drop
            ? 'drop'
            : f.hit < 9
              ? 'dust'
              : 0;
    for (let i = 0; i < f.hit * k; i++) {
      const a = random() * 2 * PI,
        v = 0.2 + random() * 0.55;
      // nasce já fora da ficha
      this.put(x + cos(a) * 0.06, y + sin(a) * 0.04, pick(f.cols), {
        vx: cos(a) * v,
        vy: sin(a) * v * 0.75 - 0.18,
        g: f.coin || f.conf || f.drop ? 1.7 : 0.35,
        l: f.shard ? 1.1 : 0.45 + random() * 0.6,
        s: 0.012 + random() * (kind ? 0.02 : 0.016),
        k: (f.note && i % 2 && 'note') || (f.suit && i % 2 && 'suit') || kind,
        x0: x,
        y0: y,
      });
    }
    if (f.ring)
      this.rings.push({
        x,
        y,
        t: 0,
        c: f.ring,
        r: f.rings ? 0.6 : 0.34,
        n: f.rings || 1,
        cs: f.rings && f.cols,
      });
    if (calm) return;
    if (f.shake) this.shake = 0.03;
    if (f.tent) this.tents.push({ x, y, t: 0 });
    if (f.crack)
      this.cracks.push({
        x,
        y,
        t: 0,
        l: Array.from({ length: 11 }, (_, i) => {
          const p = [[0, 0]];
          let a = (i / 11) * 2 * PI + random() * 0.4,
            r = 0;
          for (let j = 0; j < 6; j++) {
            r += 0.035 + random() * 0.06;
            a += (random() - 0.5) * 0.45;
            p.push([cos(a) * r, sin(a) * r * 0.62]);
          }
          return p;
        }),
      });
    if (f.bolt)
      for (let i = 0; i < 5; i++)
        this.rings.push({
          x,
          y,
          t: 0,
          c: '#b9a6ff',
          bolt: i * 1.26 + random(),
          r: 0.22 + random() * 0.14,
          sd: random() * 99,
        });
  }
  frame(dt) {
    const { cv, g, eq } = this,
      W = cv.width,
      H = cv.height;
    if (!W || !H) return;
    dt = min(dt, 0.05);
    if (!calm) this.t += dt;
    const t = this.t,
      V = VIEW[this.mode] || VIEW.table,
      k = 1 - exp(-dt * 4.5);
    for (let i = 0; i < 3; i++) this.cam[i] = mix(this.cam[i], V[i], this.n++ < 6 || calm ? 1 : k);
    this.e = max(0, this.e - dt / 1.9);
    this.ce = max(0, this.ce - dt / 1.1);
    this.flash = max(0, this.flash - dt * 1.3);
    this.shake *= exp(-dt * 6);
    const [vx, vy, vz] = this.cam,
      ox = W > H * 1.2 ? this.ox || 0 : 0,
      A = min(W * (0.47 - ox), H * 0.62) * vz,
      sx = this.shake * A * sin(t * 71),
      sy = this.shake * A * cos(t * 57);
    const cx = W * (0.5 + ox) - vx * A + sx,
      cy = H * 0.5 - vy * A + sy,
      X = (x) => cx + x * A,
      Y = (y) => cy + y * A;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    // fundo: desenha-se com menos pontos quando o aparelho não acompanha
    if (
      !draw(g, eq.bg, 0, 0, W, H, {
        t,
        e: this.e,
        s: this.q * (this.mode === 'bg' || this.mode === 'solo' ? 1 : 0.6),
      })
    ) {
      g.fillStyle = '#3a2012';
      g.fillRect(0, 0, W, H);
    }
    if (this.mode === 'solo') return;
    draw(g, eq.table, 0, 0, W, H, { t, e: this.e, a: A, cx, cy, s: min(1, this.q * 1.0) });
    this.words(g, X, Y, A);
    // dealer
    if (st && stId) {
      const s = A * 0.92;
      if (!stBusy) {
        const px = clamp(round(s / 128) * 128, 256, 1024);
        if (px !== this.px) {
          this.px = px;
          st.size(px, px, 1);
        }
        if (this.mode === 'dealer' && !calm && !st.busy() && (this.wait -= dt) < 0) {
          const a = this.list.shift();
          this.list.push(a);
          st[a]();
          this.wait = 1.1;
        }
        st.frame(dt);
      }
      g.drawImage(stCv, X(0) - s / 2, Y(-0.42) - s * 0.69, s, s);
    }
    const toy = this.mode === 'toy' && this.toy;
    if (toy) {
      toy.aim(W, H);
      toy.tick(dt);
      toy.paint(g, W, H, 1);
    }
    if (this.mode !== 'dealer') this.cards(g, X, Y, A);
    // os efeitos ficam por trás das fichas, para o desenho delas se ver sempre
    this.sparks(g, X, Y, A, dt);
    if (this.mode !== 'dealer') this.chips(g, X, Y, A, dt, t);
    if (toy) toy.paint(g, W, H, 0);
    if (this.auto && t > this.auto) {
      this.auto = 0;
      if (!calm) this.win();
    }
    if (this.flash > 0) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = this.flash * 0.35;
      g.fillStyle = this.fc;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
  }
  words(g, X, Y, A) {
    const tx = 'BLACKJACK PAGA 3 PARA 2',
      R = 0.62;
    g.save();
    g.fillStyle = this.eq.table.ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${A * 0.043}px Gloock,serif`;
    if (this.eq.table.rank > 2) {
      g.shadowColor = this.eq.table.ink > '#8' ? '#000' : '#fff8';
      g.shadowBlur = A * 0.014;
    }
    g.globalAlpha = this.eq.table.rank > 2 ? 0.95 : 0.8;
    const ws = [...tx].map((c) => g.measureText(c).width + A * 0.006),
      sum = ws.reduce((a, b) => a + b);
    let p = -sum / 2;
    [...tx].forEach((c, i) => {
      const a = (p + ws[i] / 2) / (A * R);
      p += ws[i];
      g.save();
      g.translate(X(sin(a) * R), Y(0.17 - R + cos(a) * R));
      g.rotate(-a);
      g.fillText(c, 0, 0);
      g.restore();
    });
    g.font = `${A * 0.025}px 'Crimson Pro',serif`;
    g.fillText('O dealer para nos 17 · Seguro paga 2 para 1', X(0), Y(0.27));
    g.restore();
  }
  cards(g, X, Y, A) {
    CARD(g, X(-0.125), Y(-0.17), A * 0.125, 'J', '♦');
    CARD(g, X(-0.02), Y(-0.17), A * 0.125, '', '', 1);
    CARD(g, X(0.25), Y(-0.36), A * 0.105, '', '', 1);
    for (const s of SEATS) {
      const [x, y] = s.p,
        w = 0.2 * A,
        h = 0.145 * A,
        L = X(x) - w / 2,
        U = Y(y) - h / 2;
      g.save();
      if (s.free) {
        g.globalAlpha = 0.55;
        g.setLineDash([A * 0.012, A * 0.008]);
        g.strokeStyle = '#caa05a';
        g.lineWidth = A * 0.004;
        g.fillStyle = '#0006';
      } else {
        const q = g.createLinearGradient(0, U, 0, U + h);
        q.addColorStop(0, s.me ? '#a82b22' : '#5b3219');
        q.addColorStop(1, s.me ? '#671310' : '#36190b');
        g.fillStyle = q;
        g.strokeStyle = s.me ? '#ffe08a' : '#8a5a2c';
        g.lineWidth = A * 0.005;
      }
      g.beginPath();
      g.roundRect(L, U, w, h, A * 0.014);
      g.fill();
      g.stroke();
      g.setLineDash([]);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (!s.free) {
        g.fillStyle = s.c;
        g.beginPath();
        g.arc(X(x), U + h * 0.3, A * 0.03, 0, 7);
        g.fill();
        g.strokeStyle = '#d9a441';
        g.stroke();
        g.fillStyle = '#fff3d0';
        g.font = `${A * 0.034}px Gloock,serif`;
        g.fillText(s.n[0], X(x), U + h * 0.32);
      }
      g.fillStyle = '#f6e6c8';
      g.font = `600 ${A * 0.03}px 'Crimson Pro',serif`;
      g.fillText(s.n, X(x), U + h * (s.free ? 0.5 : 0.66));
      if (!s.free) {
        g.fillStyle = '#ffce5c';
        g.font = `${A * 0.027}px 'Crimson Pro',serif`;
        g.fillText(s.me ? '1 250 €' : '400 €', X(x), U + h * 0.86);
      }
      g.restore();
      if (s.k) {
        s.k.forEach(([r, u], i) =>
          CARD(g, X(s.h[0] - 0.07 + i * 0.05), Y(s.h[1] - 0.07), A * 0.09, r, u),
        );
        g.fillStyle = '#1b0d06e6';
        g.beginPath();
        g.roundRect(X(s.h[0]) - A * 0.03, Y(s.h[1] + 0.035), A * 0.07, A * 0.036, A * 0.018);
        g.fill();
        g.fillStyle = '#fff3d0';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `700 ${A * 0.028}px 'Crimson Pro',serif`;
        g.fillText(s.s, X(s.h[0] + 0.005), Y(s.h[1] + 0.054));
      }
    }
  }
  one(g, X, Y, A, x, y, r, v, tilt, e, t) {
    const R = r * A,
      m = this.eq.chip.rank > 1 ? 2.1 : 1.2,
      w = R * m * 2;
    draw(g, this.eq.chip, X(x) - w / 2, Y(y) - w / 2, w, w, {
      t,
      e,
      a: R,
      v,
      tilt,
      s: R < 50 ? 2 : 1.25,
    });
  }
  chips(g, X, Y, A, dt, t) {
    const f = this.eq.chip.fx,
      r = 0.036,
      big = this.mode === 'chip';
    // as apostas dos outros também usam as tuas fichas: é só o teu ecrã
    for (const s of SEATS.slice(1, 4))
      [5, 100].forEach((v, i) =>
        this.one(g, X, Y, A, s.b[0] + i * 0.022, s.b[1] - i * 0.012, r, v, [-0.5, 0, 0], 0, t + i),
      );
    const [bx, by] = SEATS[0].b,
      [px, py] = SEATS[0].p,
      top = this.pile.length - 1,
      br = big ? 0.062 : r;
    this.pile.forEach((c, i) => {
      c.t += dt;
      const bo = c.t < 0.35 ? sin((c.t / 0.35) * PI) * 0.02 : 0;
      if (this.eq.chip.rank < 4 || i >= top - 1)
        this.one(
          g,
          X,
          Y,
          A,
          bx,
          by - i * br * 0.3 - bo,
          br,
          c.v,
          [-0.62, 0, (((c.v / 5) % 7) - 3) * 0.1],
          i === top ? min(1, max(0, 1 - c.t / 0.9) + this.ce) : 0,
          t + i * 3,
        );
    });
    if (!calm && big && (this.next -= dt) < 0) this.bet();
    for (const c of [...this.fly]) {
      c.t += dt;
      if (c.t < 0) continue;
      const u = min(1, c.t / c.d),
        q = u * u * (3 - 2 * u),
        x = mix(px + 0.05, bx, q),
        ty = by - (top + 1) * br * 0.3,
        y = mix(py, ty, q) - sin(u * PI) * (big ? 0.17 : 0.22),
        n = this.eq.chip.rank;
      for (let i = 0; i < f.trail * dt * 20; i++)
        this.put(x + (random() - 0.5) * br * 1.6, y + (random() - 0.5) * br * 1.6, pick(f.cols), {
          vx: (random() - 0.5) * 0.12 - 0.05,
          vy: (random() - 0.5) * 0.12,
          l: 0.3 + random() * 0.4,
          s: 0.01 + random() * 0.014,
          k: f.shard ? 'shard' : f.drop ? 'drop' : f.suit && random() < 0.3 ? 'suit' : 0,
        });
      this.one(
        g,
        X,
        Y,
        A,
        x,
        y,
        br * (1 + 0.35 * sin(u * PI)),
        c.v,
        [
          -0.5 + sin(u * PI * (n > 1 ? 4 : 2)) * 0.5,
          0.15 + sin(u * PI * 3) * 0.55,
          (1 - u) * (n > 1 ? 2.2 : 1.2),
        ],
        0,
        t,
      );
      if (u >= 1) {
        this.fly.splice(this.fly.indexOf(c), 1);
        this.pile.push({ v: c.v, t: 0 });
        this.burst(bx, ty, f);
      }
    }
  }
  sparks(g, X, Y, A, dt) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      r.t += dt * (r.bolt !== undefined ? 3.2 : 1.5);
      if (r.t > 1) continue;
      g.globalAlpha = (1 - r.t) ** 1.3 * 0.6;
      g.strokeStyle = r.c;
      if (r.bolt !== undefined) {
        g.lineWidth = A * 0.005;
        g.beginPath();
        g.moveTo(X(r.x), Y(r.y));
        for (let i = 1; i < 8; i++) {
          const q = (i / 7) * r.r * min(1, r.t * 4),
            j = (random() - 0.5) * 0.05;
          g.lineTo(
            X(r.x + cos(r.bolt) * q - sin(r.bolt) * j),
            Y(r.y + sin(r.bolt) * q * 0.7 + cos(r.bolt) * j),
          );
        }
        g.stroke();
        continue;
      }
      for (let i = 0; i < r.n; i++) {
        const q = (1 - (1 - r.t) ** 3) * r.r * (1 - i * 0.35);
        g.lineWidth = A * 0.011 * (1 - r.t) + 1;
        if (r.cs) g.strokeStyle = r.cs[i % r.cs.length];
        g.beginPath();
        g.ellipse(X(r.x), Y(r.y), q * A, q * A * 0.55, 0, 0, 7);
        g.stroke();
      }
    }
    this.rings = this.rings.filter((r) => r.t < 1);
    g.globalCompositeOperation = 'source-over';
    // rachas na mesa, que depois se fecham
    for (const c of this.cracks) {
      c.t += dt;
      const u = c.t / 1.7,
        k = min(1, u * 7) * (1 - clamp((u - 0.55) / 0.45));
      for (const [col, w, d] of [
        ['#1a0828', 0.011, 0],
        ['#d9c8ff', 0.0035, -0.0022],
      ]) {
        g.strokeStyle = col;
        g.lineWidth = A * w;
        g.lineJoin = 'miter';
        g.globalAlpha = (1 - u) ** 0.4;
        for (const l of c.l) {
          g.beginPath();
          l.forEach(([a, b], i) => {
            const q = min(1, (k * 6) / max(1, i));
            g[i ? 'lineTo' : 'moveTo'](X(c.x + a * k * q + d), Y(c.y + b * k * q + d));
          });
          g.stroke();
        }
      }
    }
    this.cracks = this.cracks.filter((c) => c.t < 1.7);
    // tentáculos gigantes que saem da mesa à volta da aposta
    for (const c of this.tents) {
      c.t += dt;
      const u = c.t / 2.3,
        up = clamp(u * 5) * (1 - clamp((u - 0.7) / 0.3)),
        rise = up * up * (3 - 2 * up);
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * 2 * PI + 0.5,
          bx = c.x + cos(a) * 0.15,
          by = c.y + sin(a) * 0.085 + 0.02,
          sd = cos(a) < 0 ? -1 : 1,
          hgt = (0.27 + 0.07 * sin(j * 2.3)) * rise,
          n = 26;
        g.globalAlpha = min(1, rise * 3);
        g.fillStyle = '#04121ab0';
        g.beginPath();
        g.ellipse(X(bx), Y(by), A * 0.042, A * 0.02, 0, 0, 7);
        g.fill();
        let px = bx,
          py = by,
          an = -PI / 2 + sd * 0.25;
        for (let i = 0; i < n; i++) {
          const q = i / n,
            r = 0.027 * (1 - q) ** 0.75 + 0.002;
          an +=
            sd * (0.02 + 0.3 * q * q * (1 + 0.5 * sin(c.t * 4 + j))) -
            sd * 0.075 * (1 - q) +
            0.075 * sin(c.t * 5 - i * 0.35 + j);
          px += (cos(an) * hgt) / n;
          py += (sin(an) * hgt) / n;
          const x = X(px),
            y = Y(py),
            R = r * A,
            s = g.createRadialGradient(x - R * 0.35, y - R * 0.3, R * 0.1, x, y, R);
          s.addColorStop(0, '#d8558f');
          s.addColorStop(0.55, '#86235f');
          s.addColorStop(1, '#330a38');
          g.fillStyle = s;
          g.beginPath();
          g.arc(x, y, R, 0, 7);
          g.fill();
          if (i % 2 && i > 1) {
            const sx = x - sin(an) * R * 0.5 * sd,
              sy = y + cos(an) * R * 0.5 * sd;
            g.fillStyle = '#f7c0c0';
            g.beginPath();
            g.arc(sx, sy, R * 0.36, 0, 7);
            g.fill();
            g.fillStyle = '#7a2450';
            g.beginPath();
            g.arc(sx, sy, R * 0.16, 0, 7);
            g.fill();
          }
        }
      }
    }
    this.tents = this.tents.filter((c) => c.t < 2.3);
    g.globalCompositeOperation = 'lighter';
    for (const p of this.parts) {
      p.t += dt;
      const u = p.t / p.l;
      if (u >= 1) continue;
      const q = exp(-p.d * dt);
      if (p.k === 'shard' && p.x0 !== undefined && u > 0.4) {
        const b = (u - 0.4) * 26 * dt;
        p.vx += (p.x0 - p.x) * b;
        p.vy += (p.y0 - p.y) * b;
      }
      p.vx *= q;
      p.vy = p.vy * q + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const s = p.s * A * (p.k ? 1 : 1.5 - u),
        x = X(p.x),
        y = Y(p.y);
      g.globalAlpha = (1 - u) ** 0.8;
      if (!p.k) {
        g.globalAlpha *= 0.34;
        g.drawImage(glow(p.c), x - s, y - s, s * 2, s * 2);
        continue;
      }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = p.c;
      if (p.k === 'shard') {
        g.save();
        g.translate(x, y);
        g.rotate(p.r + p.t * 5);
        g.beginPath();
        g.moveTo(0, -s * 0.9);
        g.lineTo(s * 0.45, 0);
        g.lineTo(0, s * 0.7);
        g.fill();
        g.globalAlpha *= 0.6;
        g.beginPath();
        g.moveTo(0, -s * 0.9);
        g.lineTo(-s * 0.4, 0.1 * s);
        g.lineTo(0, s * 0.7);
        g.fill();
        g.restore();
      } else if (p.k === 'drop') {
        g.globalAlpha *= 0.85;
        g.beginPath();
        g.ellipse(x, y, s * 0.32, s * 0.5, Math.atan2(p.vx, -p.vy), 0, 7);
        g.fill();
      } else if (p.k === 'suit') {
        g.font = `${s * 2.4}px serif`;
        g.textAlign = 'center';
        g.fillText('♠♥♦♣'[((p.r * 7) | 0) % 4], x, y);
      } else if (p.k === 'coin') {
        g.beginPath();
        g.ellipse(x, y, max(1, s * 0.6 * abs(cos(p.t * 12 + p.r))), s * 0.6, 0, 0, 7);
        g.fill();
        g.strokeStyle = '#8a5a10';
        g.lineWidth = 1;
        g.stroke();
      } else if (p.k === 'note') {
        g.font = `${s * 2.6}px serif`;
        g.fillText(p.r > 3 ? '♪' : '♫', x, y);
      } else if (p.k === 'dust') {
        g.globalAlpha *= 0.4;
        g.beginPath();
        g.arc(x, y, s * (0.5 + u), 0, 7);
        g.fill();
      } else {
        g.save();
        g.translate(x, y);
        g.rotate(p.r + p.t * 6);
        g.fillRect(-s * 0.5, -s * 0.17, s, s * 0.34);
        g.restore();
      }
      g.globalCompositeOperation = 'lighter';
    }
    this.parts = this.parts.filter((p) => p.t < p.l);
    g.restore();
  }
}
