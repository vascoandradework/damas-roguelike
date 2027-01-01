// Os cosméticos na mesa de blackjack a sério: pinta por baixo das cartas a mesa, o fundo e as
// fichas que estão equipados. As fichas de cada jogador são as que ele tem equipadas. Os de origem não passam por aqui, são os do CSS.
import { BASE } from '../core/shop.js';
import { wearing } from '../game/cosmetics.js';
import { $, el } from '../ui/ui.js';
import { find } from './shaders.js';
import { Scene, calm, draw, ok } from './engine.js';

const on = {}; // o cosmético de cada tipo, ou null se for o de origem
const open = () => !$('blackjack').hidden && !document.hidden;
let bgCv,
  tableCv,
  fxCv,
  fx,
  raf = 0,
  last = 0,
  n = 0,
  t = 6.4,
  q = 1,
  slow = 0,
  glow = 0, // 1 quando há um blackjack, e desce até 0
  chipTurn = 0,
  still = '';

const layer = (id, before) => {
  const c = el('canvas', '');
  c.id = id;
  c.setAttribute('aria-hidden', 'true');
  before.before(c);
  return c;
};
function wear() {
  for (const k of ['table', 'bg']) {
    const id = wearing(k);
    on[k] = (ok && id !== BASE[k] && find(k, id)) || null;
  }
  const c = document.body.classList;
  c.toggle('bjskin-bg', !!on.bg);
  c.toggle('bjskin-table', !!on.table);
  $('bjtable').style.setProperty('--ink', on.table ? on.table.ink : '');
}
// o pano em unidades da mesa: meia largura A e centro, dentro das telas (que têm folga à volta)
function shape() {
  const f = $('bjfelt'),
    A = f.offsetWidth / 2,
    side = A * 0.18,
    top = A * 0.42,
    tall = f.offsetHeight > f.offsetWidth;
  return {
    A,
    x: f.offsetLeft - side,
    y: f.offsetTop - top,
    w: f.offsetWidth + side * 2,
    h: f.offsetHeight + side + top,
    cx: side + A,
    cy: top + f.offsetHeight / 2,
    hh: tall ? f.offsetHeight / 2 / A : 0,
    q: tall ? Math.min(1, parseFloat(getComputedStyle(f).borderTopLeftRadius) / A) : 0,
  };
}
function fit(c, w, h, k) {
  w = Math.round(w * k);
  h = Math.round(h * k);
  if (c.width !== w || c.height !== h) Object.assign(c, { width: w, height: h });
}
function place(c, m) {
  const s = `left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px`;
  if (c.dataset.s !== s) c.style.cssText = c.dataset.s = s;
}

// ---- fichas: cada valor pinta-se uma vez e copia-se para todas as iguais ----
const face = document.createElement('canvas'),
  FULL = 1.52; // a pintura é maior do que a ficha, para caber o brilho à volta
function paintChips() {
  const groups = new Map();
  for (const c of document.querySelectorAll('.chip > canvas')) {
    const k =
      c.dataset.s +
      ' ' +
      c.dataset.v +
      (c.parentNode.parentNode?.className === 'bjpile' ? 's' : '');
    groups.has(k) ? groups.get(k).push(c) : groups.set(k, [c]);
  }
  // as novas pintam-se já; as outras vão rodando, umas poucas de cada vez
  const all = [...groups.values()],
    fresh = all.filter((g) => g.some((c) => !c.dataset.ok)),
    old = all.filter((g) => !fresh.includes(g)),
    from = old.length ? (chipTurn += 6) % old.length : 0,
    some = calm ? old : [...old.slice(from), ...old.slice(0, from)].slice(0, 6);
  for (const list of [...fresh, ...some]) {
    const it = find('chip', list[0].dataset.s),
      small = list[0].parentNode.parentNode?.className === 'bjpile',
      S = small ? 72 : 128,
      v = +list[0].dataset.v,
      w = v % 7;
    face.width = face.height = S;
    const tilt = small
      ? [-0.2, 0, 0]
      : [-0.3 + 0.1 * Math.sin(t * 1.1 + w), 0.28 * Math.sin(t * 0.8 + w), 0];
    // nas pilhas as fichas são pequenas: só a ficha, sem o brilho que taparia a do lado
    const o = {
      t: t + w,
      a: S / (small ? 2.1 : 2 * FULL),
      v,
      tilt,
      s: small ? 1.5 : 1,
      n: small ? 1.45 : 1.2,
    };
    if (!draw(face.getContext('2d'), it, 0, 0, S, S, o)) continue;
    for (const c of list) {
      if (c.width !== S) c.width = c.height = S;
      else c.getContext('2d').clearRect(0, 0, S, S);
      c.getContext('2d').drawImage(face, 0, 0);
      c.dataset.ok = 1;
    }
  }
}
// a pintura por cima de uma ficha acabada de criar
export function dressChip(e, v, id) {
  if (!ok || id === BASE.chip || !find('chip', id)) return;
  const c = el('canvas', '');
  c.dataset.v = v;
  c.dataset.s = id;
  e.classList.add('dressed');
  e.append(c);
}
// onde está um elemento, em unidades da mesa
function spot(e) {
  const f = $('bjfelt').getBoundingClientRect(),
    r = e.getBoundingClientRect(),
    A = f.width / 2;
  return [
    (r.left + r.width / 2 - f.left - A) / A,
    (r.top + r.height / 2 - f.top - f.height / 2) / A,
  ];
}
const fxOf = (e) => find('chip', e?.querySelector('canvas')?.dataset.s)?.fx;
export function chipLands(e) {
  const f = fxOf(e);
  if (!f || calm || !fx || !e.isConnected) return;
  const [x, y] = spot(e);
  fx.burst(x, y, f, 0.6);
}
function trails(dt) {
  for (const e of document.querySelectorAll('.bjfly')) {
    const f = fxOf(e);
    if (!f?.trail) continue;
    const [x, y] = spot(e);
    for (let i = 0; i < f.trail * dt * 20; i++)
      fx.put(
        x + (Math.random() - 0.5) * 0.05,
        y + (Math.random() - 0.5) * 0.05,
        f.cols[(Math.random() * f.cols.length) | 0],
        {
          vx: (Math.random() - 0.5) * 0.12,
          vy: (Math.random() - 0.5) * 0.12,
          l: 0.3 + Math.random() * 0.4,
          s: 0.01 + Math.random() * 0.014,
          k: f.shard ? 'shard' : f.drop ? 'drop' : 0,
        },
      );
  }
}
// alguém fez blackjack: a mesa e o fundo fazem o seu número
export function skinWin() {
  glow = calm ? 0 : 1;
}

function paint(dt) {
  const m = shape();
  if (!m.A) return;
  const d = Math.min(devicePixelRatio || 1, 1.5);
  // o fundo e a mesa pintam-se à vez, para custar metade
  if (on.bg && (calm || n % 2)) {
    fit(bgCv, innerWidth, innerHeight, 0.62 * q * d);
    draw(bgCv.getContext('2d'), on.bg, 0, 0, bgCv.width, bgCv.height, { t, e: glow });
  }
  if (on.table && (calm || !(n % 2) || !on.bg)) {
    const k = Math.max(0.5, q) * d;
    place(tableCv, m);
    fit(tableCv, m.w, m.h, k);
    const g = tableCv.getContext('2d');
    g.clearRect(0, 0, tableCv.width, tableCv.height);
    draw(g, on.table, 0, 0, tableCv.width, tableCv.height, {
      t,
      e: glow,
      a: m.A * k,
      cx: m.cx * k,
      cy: m.cy * k,
      hh: m.hh,
      q: m.q,
    });
  }
  paintChips();
  if (calm) return;
  trails(dt);
  const busy = fx.parts.length || fx.rings.length || fx.tents.length || fx.cracks.length;
  if (!busy && !fx.drawn) return;
  place(fxCv, m);
  fit(fxCv, m.w, m.h, d);
  const g = fxCv.getContext('2d');
  g.clearRect(0, 0, fxCv.width, fxCv.height);
  fx.sparks(
    g,
    (x) => (m.cx + x * m.A) * d,
    (y) => (m.cy + y * m.A) * d,
    m.A * d,
    dt,
  );
  fx.drawn = busy;
}
function loop(now) {
  raf = 0;
  if (!open()) return;
  raf = requestAnimationFrame(loop);
  const ms = now - last;
  last = now;
  const dt = Math.min(0.05, ms / 1000);
  t += dt;
  n++;
  glow = Math.max(0, glow - dt / 1.9);
  // se o aparelho não acompanha, pinta com menos pontos
  slow = ms > 400 ? slow : Math.max(0, slow + (ms > 30 ? ms : -ms * 2));
  if (slow > 1200 && q > 0.4) {
    q *= 0.8;
    slow = 0;
  }
  paint(dt);
}
// chamado a cada volta do relógio da mesa
export function skinTick() {
  if (!open()) return;
  if (!bgCv) {
    bgCv = layer('bjbg', document.body.firstChild);
    tableCv = layer('bjcloth', $('bjfelt'));
    fxCv = layer('bjfx', $('bjseats'));
    fx = new Scene(fxCv);
  }
  if (!on.table && !on.bg && !fx.drawn && !document.querySelector('.chip > canvas')) return;
  if (!calm) {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    return;
  }
  // com menos movimento fica uma imagem parada, refeita quando a mesa muda
  const key = [
    innerWidth,
    innerHeight,
    $('bjtable').className,
    $('bjfelt').offsetHeight,
    document.querySelectorAll('.chip > canvas:not([data-ok])').length,
  ].join();
  if (key === still) return;
  paint(0);
  if (++n % 8 === 0) still = key; // as primeiras voltas ainda estão a compilar os desenhos
}
export function skinOpen() {
  still = '';
  wear();
}
