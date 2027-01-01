// A roleta das loot boxes: só mostra. O prémio (it) já vem sorteado. Tudo num canvas 2D; as caixas vêm de boxes.js.
import { KINDS } from './shaders.js';
import { tile, warm } from './engine.js';
import { tile as corner, warm as prepare } from './tabuleiros/motor.js';
import { drawBox } from './boxes.js';
const { sin, cos, PI, min, max, abs, floor, random, hypot } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  mix = (a, b, t) => a + (b - a) * t,
  st = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));
const back = (x) => {
    x = clamp(x);
    return 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
  },
  pick = (a) => a[(random() * a.length) | 0];
const COL = ['#a08d74', '#d8d2c6', '#4f9bff', '#f7bd2f', '#ff3f4f'];
// dealers e fidgets têm imagens prontas; o resto pinta-se na hora
const PICS = { dealer: (id) => `cut/${id}.webp`, toy: (id) => `toy/${id}.jpg` },
  cuts = {},
  cut = (it) => {
    const k = PICS[it.kind](it.id);
    if (!cuts[k]) {
      cuts[k] = new Image();
      cuts[k].src = 'assets/skins/' + k;
    }
    return cuts[k];
  };
const SH = {
  dealer: [1.11, 1],
  chip: [1, 1],
  table: [1.75, 1],
  bg: [1.6, 0.9],
  toy: [1.43, 1],
  damas: [1.6, 1],
  xadrez: [1.5, 1],
};
const FRAMED = ['bg', 'toy', 'damas', 'xadrez'];
const draw = (c, it, t) => (it.game ? corner(c, it, t) : tile(c, it, t));
const snaps = {},
  scratch = document.createElement('canvas');
function snap(it) {
  const k = it.kind + it.id;
  if (snaps[k]) return snaps[k];
  if (PICS[it.kind]) {
    const i = cut(it);
    return i.complete && i.naturalWidth ? (snaps[k] = i) : null;
  }
  const c = document.createElement('canvas'),
    [a, b] = SH[it.kind];
  c.width = 260 * a;
  c.height = 260 * b;
  return draw(c, it, 6.4) ? (snaps[k] = c) : null;
}
export const ready = async (kind) => {
  const l = KINDS[kind][1].filter((i) => i.rank);
  l.forEach((i) => (PICS[i.kind] ? cut(i) : i.game ? prepare(i) : warm(i)));
  for (let i = 0; i < 60 && l.some((x) => !snap(x)); i++)
    await new Promise((r) => setTimeout(r, 50));
};
// um cosmético centrado em x,y; s é a altura
function item(g, it, x, y, s, t, live) {
  const [a, b] = SH[it.kind],
    w = s * a,
    h = s * b;
  let im = snap(it);
  if (live && !PICS[it.kind]) {
    const q = min(900, w * 1.1);
    scratch.width = q;
    scratch.height = (q * b) / a;
    if (draw(scratch, it, t + 5)) im = scratch;
  }
  if (!im) return;
  if (FRAMED.includes(it.kind)) {
    g.save();
    g.fillStyle = '#e8c160';
    g.beginPath();
    g.roundRect(
      x - w / 2 - s * 0.022,
      y - h / 2 - s * 0.022,
      w + s * 0.044,
      h + s * 0.044,
      s * 0.05,
    );
    g.fill();
    g.beginPath();
    g.roundRect(x - w / 2, y - h / 2, w, h, s * 0.035);
    g.clip();
    g.drawImage(im, x - w / 2, y - h / 2, w, h);
    g.restore();
  } else g.drawImage(im, x - w / 2, y - h / 2, w, h);
}
const glows = {},
  dot = (c) =>
    (glows[c] ||= (() => {
      const s = document.createElement('canvas');
      s.width = s.height = 128;
      const g = s.getContext('2d'),
        q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      q.addColorStop(0, c);
      q.addColorStop(0.25, c + '99');
      q.addColorStop(0.6, c + '22');
      q.addColorStop(1, c + '00');
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 128);
      return s;
    })());
function cardBox(g, it, x, y, w, h, dim = 1, lit = 0) {
  g.save();
  g.translate(x - w / 2, y - h / 2);
  g.globalAlpha *= dim;
  const c = COL[it.rank],
    q = g.createLinearGradient(0, 0, 0, h);
  q.addColorStop(0, '#1c1712');
  q.addColorStop(1, c + 'aa');
  g.fillStyle = '#120d0a';
  g.beginPath();
  g.roundRect(0, 0, w, h, w * 0.07);
  g.fill();
  g.fillStyle = q;
  g.fill();
  g.strokeStyle = c;
  g.lineWidth = w * (0.02 + 0.02 * lit);
  g.stroke();
  g.save();
  g.beginPath();
  g.roundRect(w * 0.03, w * 0.03, w * 0.94, h - w * 0.06, w * 0.05);
  g.clip();
  const [a, b] = SH[it.kind],
    s = min((w * 0.94) / a, (h * 0.72) / b);
  item(g, it, w / 2, h * 0.42, s, 0);
  g.restore();
  g.fillStyle = '#fff6df';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let f = w * 0.105;
  g.font = `${f}px Gloock,serif`;
  const m = g.measureText(it.name).width;
  if (m > w * 0.9) g.font = `${(f * w * 0.9) / m}px Gloock,serif`;
  g.fillText(it.name, w / 2, h * 0.91);
  g.restore();
}

export class Show {
  constructor(cv, o) {
    Object.assign(
      this,
      {
        cv,
        g: cv.getContext('2d'),
        t: 0,
        parts: [],
        rings: [],
        shake: 0,
        done: new Set(),
        fin: null,
      },
      o,
    );
    const r = this.it.rank;
    this.col = COL[r];
    const pool = KINDS[this.it.kind][1].filter((i) => i.rank),
      by = (k) => pool.filter((i) => i.rank === k);
    this.rand = () => {
      const q = random();
      return pick(by(q < 0.52 ? 1 : q < 0.82 ? 2 : q < 0.95 ? 3 : 4));
    };
    this.win = 44;
    this.strip = Array.from({ length: 52 }, (_, i) => (i === this.win ? this.it : this.rand()));
    this.off = (random() - 0.5) * 0.7;
    this.dur = 7.3;
  }
  once(k, f) {
    if (!this.done.has(k)) {
      this.done.add(k);
      f();
    }
  }
  burst(x, y, n, cols, o = {}) {
    for (let i = 0; i < n && this.parts.length < 380; i++) {
      const a = o.up ? -PI / 2 + (random() - 0.5) * 1.5 : random() * 2 * PI,
        v = (0.3 + random()) * (o.v || 0.8);
      this.parts.push({
        x: x + cos(a) * (o.r || 0),
        y: y + sin(a) * (o.r || 0),
        vx: cos(a) * v,
        vy: sin(a) * v,
        g: o.g ?? 0.6,
        l: (o.l || 1) * (0.5 + random() * 0.8),
        t: 0,
        c: pick(cols),
        k: o.k || 0,
        s: (o.s || 0.014) * (0.6 + random() * 0.8),
        r: random() * 7,
      });
    }
  }
  ring(x, y, r, c = this.col) {
    this.rings.push({ x, y, r, c, t: 0 });
  }
  box(x, y, s, o) {
    drawBox(this.g, this.boxId, x, y, s, { t: this.t, ...o });
  }
  light(x, y, r, c, a) {
    const g = this.g;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha *= clamp(a);
    g.drawImage(dot(c), x - r, y - r, r * 2, r * 2);
    g.restore();
  }
  rays(x, y, r, c, a, n = 14, sp = 0.25) {
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha *= clamp(a);
    const q = g.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    q.addColorStop(0, c + 'aa');
    q.addColorStop(0.5, c + '33');
    q.addColorStop(1, c + '00');
    g.fillStyle = q;
    for (const d of [1, -0.6]) {
      g.save();
      g.rotate(this.t * sp * d);
      for (let i = 0; i < n; i++) {
        g.rotate((2 * PI) / n);
        g.beginPath();
        g.moveTo(0, 0);
        const w = 0.07 + 0.05 * sin(i * 5 + this.t);
        g.lineTo(cos(-w) * r, sin(-w) * r);
        g.lineTo(cos(w) * r, sin(w) * r);
        g.fill();
      }
      g.restore();
    }
    g.restore();
  }
  bolt(x0, y0, x1, y1, c, w) {
    const g = this.g;
    g.save();
    g.strokeStyle = c;
    g.lineWidth = w;
    g.globalCompositeOperation = 'lighter';
    g.beginPath();
    g.moveTo(x0, y0);
    const n = 12,
      d = hypot(x1 - x0, y1 - y0) * 0.07;
    for (let i = 1; i <= n; i++)
      g.lineTo(
        mix(x0, x1, i / n) + (i < n ? (random() - 0.5) * d * 2 : 0),
        mix(y0, y1, i / n) + (i < n ? (random() - 0.5) * d * 2 : 0),
      );
    g.stroke();
    g.restore();
  }
  skip() {
    if (this.fin === null) {
      this.t = this.dur;
      this.from = null;
    }
  }
  frame(dt) {
    const { cv, g } = this,
      W = cv.width,
      H = cv.height;
    if (!W || !H) return;
    dt = min(dt, 0.05);
    this.t += dt;
    const m = (this.m = min(W, H)),
      t = this.t;
    this.W = W;
    this.H = H;
    this.shake *= Math.exp(-dt * 7);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const bg = g.createRadialGradient(W / 2, H * 0.5, 0, W / 2, H * 0.5, hypot(W, H) * 0.55);
    bg.addColorStop(0, '#2b1a14');
    bg.addColorStop(1, '#070405');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.translate(sin(t * 83) * this.shake * m, cos(t * 67) * this.shake * m);
    if (t >= this.dur && this.fin === null) {
      this.fin = 0;
    } else if (this.fin !== null) this.fin += dt;
    const out = this.fin === null ? 1 : 1 - clamp(this.fin / 0.35);
    if (out > 0) {
      g.save();
      g.globalAlpha = out;
      this.roleta(min(t, this.dur + 0.3), W, H, m);
      g.restore();
    }
    if (this.fin !== null) this.finale(this.fin, W, H, m, dt);
    else this.fx(dt, m);
  }
  fx(dt, m) {
    const g = this.g;
    g.save();
    for (const r of this.rings) {
      r.t += dt * 1.5;
      if (r.t >= 1) continue;
      const q = (1 - (1 - r.t) ** 3) * r.r;
      g.globalAlpha = (1 - r.t) * 0.7;
      g.strokeStyle = r.c;
      g.lineWidth = m * 0.014 * (1 - r.t) + 1;
      g.beginPath();
      g.ellipse(r.x, r.y, q, q * (r.f || 1), 0, 0, 7);
      g.stroke();
    }
    this.rings = this.rings.filter((r) => r.t < 1);
    for (const p of this.parts) {
      p.t += dt;
      const u = p.t / p.l;
      if (u >= 1) continue;
      p.vx *= 1 - dt * 1.1;
      p.vy += p.g * dt;
      p.x += p.vx * dt * m;
      p.y += p.vy * dt * m;
      const s = p.s * m;
      g.globalAlpha = min(1, (1 - u) * 2);
      g.fillStyle = p.c;
      if (p.k === 'coin') {
        g.beginPath();
        g.ellipse(p.x, p.y, max(1, s * abs(cos(p.t * 9 + p.r))), s, 0, 0, 7);
        g.fill();
        g.strokeStyle = '#8a5a10';
        g.lineWidth = s * 0.16;
        g.stroke();
      } else if (p.k === 'conf') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.r + p.t * 7);
        g.fillRect(
          -s,
          -s * 0.4 * abs(cos(p.t * 8 + p.r)),
          s * 2,
          s * 0.8 * abs(cos(p.t * 8 + p.r)) + 1,
        );
        g.restore();
      } else if (p.k === 'rock') {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.r + p.t * 6);
        g.beginPath();
        g.moveTo(-s, s * 0.6);
        g.lineTo(0, -s);
        g.lineTo(s, s * 0.7);
        g.fill();
        g.restore();
      } else {
        g.globalCompositeOperation = 'lighter';
        g.drawImage(dot(p.c), p.x - s * 2, p.y - s * 2, s * 4, s * 4);
        g.globalCompositeOperation = 'source-over';
      }
    }
    this.parts = this.parts.filter((p) => p.t < p.l && p.y < this.H * 1.2);
    g.restore();
  }
  // o prémio: a mesma entrada para todas as animações, mais forte quanto maior o rank
  finale(f, W, H, m, dt) {
    const g = this.g,
      r = this.it.rank,
      c = this.col,
      x = W / 2,
      y = H * 0.4,
      [a, b] = SH[this.it.kind],
      S = min((W * 0.86) / a, (H * 0.5) / b),
      pre = r === 4 && !this.small ? 1.1 : 0,
      u = f - pre;
    if (u < 0) {
      const k = f / pre;
      g.fillStyle = `rgba(0,0,0,${min(1, k * 4)})`;
      g.fillRect(-W, -H, W * 3, H * 3);
      this.light(x, y, m * (0.5 - 0.42 * k) * (1 + 0.15 * sin(f * 40)), c, 1);
      for (let i = 0; i < 2 + k * 5; i++) {
        const q = random() * 7,
          R = m * (0.8 - 0.3 * k);
        if (random() < 0.45) this.bolt(x + cos(q) * R, y + sin(q) * R, x, y, c, m * 0.004);
      }
      this.shake = 0.004 + 0.012 * k;
      return;
    }
    this.once('fin', () => {
      this.parts = [];
      this.shake = [0, 0.004, 0.009, 0.018, 0.045][r];
      this.ring(x, y, m * (0.35 + r * 0.14));
      if (r > 2) this.ring(x, y, m * 1.2, '#fff3d0');
      this.burst(x, y, 14 + r * 14, [c, '#fff3d0'], {
        v: 0.5 + r * 0.22,
        r: m * 0.12,
        g: 0.2,
        s: 0.012,
      });
      this.onReveal?.();
    });
    if (r > 1)
      this.rays(x, y, m * (0.35 + 0.17 * r), c, st(0, 0.5, u) * (0.35 + 0.13 * r), 10 + r * 2);
    this.light(x, y, m * (0.3 + 0.09 * r), c, 0.5 * st(0, 0.4, u));
    if (r > 2) {
      if (u < 2.6 && random() < dt * 60)
        this.parts.push({
          x: random() * W,
          y: -m * 0.03,
          vx: (random() - 0.5) * 0.2,
          vy: 0.2 + random() * 0.4,
          g: 0.7,
          l: 2.4,
          t: 0,
          c:
            r === 4
              ? pick(['#ff3f4f', '#ffcf5a', '#fff3d0', '#ff8a3a'])
              : pick(['#ffcf5a', '#ffe9a8', '#f0a92a']),
          k: r === 4 && random() < 0.5 ? 'conf' : 'coin',
          s: 0.012 + random() * 0.008,
          r: random() * 7,
        });
    }
    if (r === 4) {
      for (let j = 0; j < 2; j++) {
        g.save();
        g.translate(x, y);
        g.rotate(this.t * (j ? -0.35 : 0.5));
        g.globalAlpha = 0.75 * st(0.1, 0.7, u);
        g.fillStyle = g.strokeStyle = j ? '#ffcf5a' : c;
        g.lineWidth = m * 0.003;
        const R = m * (j ? 0.43 : 0.37);
        g.beginPath();
        g.arc(0, 0, R, 0, 7);
        g.stroke();
        g.font = `${m * 0.035}px serif`;
        g.textAlign = 'center';
        for (let i = 0; i < 20; i++) {
          g.rotate(PI / 10);
          g.fillText((this.it.game ? '♛♞♜♝' : '♠♥♦♣')[i % 4], 0, -R - m * 0.012);
        }
        g.restore();
      }
      if (random() < dt * 5) {
        const q = random() * 7;
        for (let i = 0; i < 2; i++)
          this.bolt(
            x + cos(q) * m * 0.2,
            y + sin(q) * m * 0.2,
            x + cos(q) * m * 0.8,
            y + sin(q) * m * 0.8,
            c,
            m * 0.003,
          );
      }
    }
    this.fx(dt, m);
    const k = back(u / 0.55),
      s = S * max(0.02, k) * (r === 4 && u < 0.3 ? 1 + 0.5 * (1 - u / 0.3) : 1);
    item(
      g,
      this.it,
      x,
      y + sin(this.t * 1.8) * m * 0.008,
      s,
      this.t,
      !this.small || !PICS[this.it.kind],
    );
  }

  roleta(t, W, H, m) {
    const g = this.g,
      w = min(W * 0.36, H * 0.34, m * 0.42),
      h = w * 1.25,
      y = H * 0.6,
      gp = w * 1.07,
      q = clamp((t - 1) / 5.2),
      e = 1 - (1 - q) ** 4.2,
      set = st(6.25, 6.6, t),
      p = (this.win + this.off * (1 - set) * 0.9) * e,
      bs = m * 0.4,
      by = H * 0.2;
    this.light(W / 2, by, bs * 0.7, '#ffe2a0', st(0.3, 0.9, t) * 0.5);
    this.box(W / 2, by, bs * back(t / 0.45), {
      u: st(0.45, 1, t),
      sy: 1 + 0.06 * sin(t * 18) * (1 - q),
      px: bs,
    });
    const a = st(0.6, 1.1, t),
      n = Math.ceil(W / gp / 2) + 1,
      tk = floor(p + 0.5);
    if (tk !== this.tk) {
      this.tk = tk;
      this.pin = 1;
    }
    this.pin = max(0, (this.pin || 0) - 0.12);
    g.save();
    g.globalAlpha *= a;
    g.fillStyle = '#0a0606cc';
    g.fillRect(-W, y - h * 0.6, W * 3, h * 1.2);
    g.fillStyle = '#d9a441';
    g.fillRect(-W, y - h * 0.62, W * 3, h * 0.022);
    g.fillRect(-W, y + h * 0.6, W * 3, h * 0.022);
    for (let i = floor(p) - n; i <= floor(p) + n + 1; i++) {
      const it = this.strip[((i % 52) + 52) % 52],
        X = W / 2 + (i - p) * gp,
        d = abs(X - W / 2) / (W / 2),
        won = set > 0 && i === this.win;
      if (won) this.light(X, y, w * 1.1, this.col, set);
      const k = won ? 1 + 0.12 * set : 1 - 0.1 * d;
      cardBox(g, it, X, y, w * k, h * k, won ? 1 : (1 - 0.35 * d) * (1 - 0.7 * set), won ? set : 0);
    }
    g.restore();
    if (set > 0)
      this.once('stop', () => {
        this.shake = 0.004 * this.it.rank;
        this.ring(W / 2, y, w * 1.4);
        this.burst(W / 2, y, 20, [this.col, '#fff3d0'], { r: w * 0.5, v: 0.5, g: 0 });
      });
    g.save();
    g.globalAlpha *= a;
    g.fillStyle = '#ffd257';
    g.strokeStyle = '#5a3208';
    g.lineWidth = w * 0.02;
    g.translate(W / 2, y - h * 0.66);
    g.rotate(-0.35 * this.pin * (1 - set));
    g.beginPath();
    g.moveTo(-w * 0.12, -w * 0.08);
    g.lineTo(w * 0.12, -w * 0.08);
    g.lineTo(0, w * 0.2);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}
