import { bring, does, newStage, renderer, size, toy } from '../skins/fidgets/stage.js';
import { ls } from '../online/account.js';
import { $, el } from '../ui/ui.js';
import { calm } from '../ui/fx.js';

/* Os fidgets em cima da mesa de blackjack. Não mexem em cartas, apostas nem dinheiro: os desenhos
   não recebem cliques, e os gestos só contam fora das placas e dos botões.
   Cada jogador sentado escreve os seus gestos em salas/_blackjack/fid/<id> e os outros repetem-nos.
   As posições vão em partes da tela (0 a 1); um traço leva o tamanho do palco de quem o fez, para
   manter a forma num ecrã de outro feitio. */
const SEND_MS = 120, // de quanto em quanto tempo se envia o que se juntou
  LATE = 90, // folga para os gestos chegarem todos antes de serem repetidos
  MOST = 60, // pontos por envio
  EDGE = 48, // píxeis da tela para fora da mesa, como no CSS
  OFF = 'damas-fidgets',
  HAND = ['ficha', 'popit', 'gelatina', 'isqueiro'],
  // os que se arrastam; os outros são só toques, e no telemóvel deixam deslizar a página
  DRAG = ['varinha', 'buraco', 'dragao'],
  // tempo mínimo entre dois usos, para ninguém encher a mesa
  GAP = { meteoro: 1400, kraken: 2200, buraco: 900, martelo: 500, foguete: 350 };
/* Onde se brinca. host: { el, screen, low(canvas): põe a tela de baixo no sítio, cards: o que o
   buraco negro puxa, plate(p): a placa de um jogador, side(p): -1 ou 1,
   busy(e): o clique é do jogo; board: o palco são as 64 casas, e os gestos vão em partes do
   tabuleiro visto pelas brancas, para caírem na mesma casa dos dois lados; flip: pretas em baixo } */
let H = null,
  table = null;
const players = new Map();
let P = null,
  over,
  below,
  hit,
  send = null, // (texto) => Promise, para gravar os meus gestos
  me = null,
  raf = 0,
  last = 0,
  odd = 0,
  slow = 0,
  q = 1,
  clean = true,
  cards = [];

export const on = () => ls.get(OFF) !== '0';
export const toggle = () => ls.set(OFF, on() ? '0' : '1');
export const known = (id) => !!toy(id);

function enter(host) {
  if (H?.el === host.el) return (H = host);
  close();
  for (const e of [over, below, hit]) {
    e?.remove();
    if (e) e.style.cssText = '';
  }
  for (const [n, f, c] of EARS) {
    table?.removeEventListener(n, f, c);
    host.el.addEventListener(n, f, c);
  }
  H = host;
  table = host.el;
  watch?.disconnect();
  watch?.observe(table);
}
let watch;
function setup() {
  P = newStage();
  over = renderer().domElement;
  below = el('canvas', '');
  hit = el('div', '');
  hit.className = 'fidhit';
  for (const c of [over, below, hit]) c.setAttribute('aria-hidden', 'true');
  hit.hidden = true;
  over.className = 'fidover';
  below.className = 'fidlow';
  watch = new ResizeObserver(measure);
  watch.observe(table);
}
// onde está cada lugar, em unidades do palco
function measure() {
  const r = table.getBoundingClientRect();
  if (!P || !r.width) return;
  if (H.board) return corners();
  if (Math.abs(P.a - r.width / r.height) > 0.001) P.aspect(r.width / r.height);
  for (const p of players.values()) {
    const b = H.plate(p).getBoundingClientRect(),
      c = world(
        (b.left + b.width / 2 - r.left) / r.width,
        (b.top + b.height / 2 - r.top) / r.height,
      ),
      w = (b.width / r.width) * 2 * P.w,
      h = (b.height / r.height) * 2 * P.h,
      side = H.side(p);
    // pousado no canto de fora da placa, longe das cartas
    Object.assign(p.from, c, { rest: { x: c.x + side * w * 0.26, y: c.y + h * 0.5, s: w * 0.2 } });
  }
}
// num tabuleiro o fidget fica pousado no canto de fora da placa do dono, ou ao canto do tabuleiro
function corners() {
  if (P.a !== 1) P.aspect(1);
  lines = null;
  const w = table.clientWidth,
    page = document.documentElement.clientWidth;
  edge = EDGE;
  for (const p of players.values()) {
    const low = (p.id === 'b') === !!H.flip,
      b = H.plate(p)?.getBoundingClientRect(),
      s = Math.max(0.5, (30 / w) * 2 * P.h * 0.5);
    let c = { x: P.w * 0.9, y: P.h * (low ? -1.2 : 1.04) };
    if (b?.width) {
      const u = uvOf(Math.min(b.right, page) - 26, b.top + Math.min(34, b.height * 0.5));
      c = world(u.x, u.y);
    }
    const a = uvOf(0, 0).x,
      z = uvOf(page, 0).x;
    Object.assign(p.from, c, {
      rest: { x: c.x, y: c.y - s * 0.8, s },
      min: world(Math.min(a, 0), 0).x,
      max: world(Math.max(z, 1), 0).x,
    });
    if (HAND.includes(p.toy)) {
      const out = Math.max(Math.abs(c.x) + 2.4 * s, Math.abs(c.y) + 2.4 * s) / P.w - 1;
      edge = Math.max(edge, Math.min(280, Math.ceil((out * w) / 2)));
    }
  }
}
// o tabuleiro pode estar inclinado: as casas dizem onde fica cada ponto
let lines = null,
  edge = EDGE;
function rows() {
  if (lines) return lines;
  const mid = (i) => {
    const r = table.children[i].getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  lines = Array.from({ length: 8 }, (_, r) => {
    const [l, y] = mid(r * 8);
    return [y, l, mid(r * 8 + 7)[0]];
  });
  setTimeout(() => (lines = null));
  return lines;
}
function uvOf(px, py) {
  const l = rows();
  let r = 0;
  while (r < 6 && py > l[r + 1][0]) r++;
  const t = (py - l[r][0]) / (l[r + 1][0] - l[r][0] || 1),
    k = Math.max(-1, Math.min(2, t)),
    a = l[r][1] + (l[r + 1][1] - l[r][1]) * k,
    b = l[r][2] + (l[r + 1][2] - l[r][2]) * k;
  return { x: (0.5 + (7 * (px - a)) / (b - a || 1)) / 8, y: (r + t + 0.5) / 8 };
}
const turned = (p) => (H.board && H.flip ? { x: 1 - p.x, y: 1 - p.y } : p);
const world = (x, y) => ({ x: (x - 0.5) * 2 * P.w, y: (0.5 - y) * 2 * P.h });
function drop(id) {
  const p = players.get(id);
  players.delete(id);
  p.it.up?.(p.from);
  p.it.end?.();
}

/* list: [{ id, seat, toy, chip }] de quem está sentado com um fidget; mine: o meu id */
export function sync(host, list, mine, write) {
  send = write;
  if (!on()) list = [];
  if (!list.length && H?.el !== host.el) return;
  enter(host);
  if (!P) {
    if (!list.length) return;
    setup();
  }
  if (!over.isConnected) {
    table.append(over, hit);
    H.low(below);
  }
  const key = (p) => [p.seat, p.toy, p.chip, H.board ? !!H.flip : ''].join();
  for (const [id, p] of players) if (!list.some((x) => x.id === id && key(x) === p.key)) drop(id);
  let fresh = false;
  for (const x of list) {
    if (players.has(x.id)) continue;
    fresh = true;
    const from = { x: 0, y: 0 };
    players.set(x.id, { ...x, key: key(x), from, queue: [], it: null });
  }
  if (fresh) {
    measure();
    for (const [id, p] of players)
      p.it ||= bring(P, p.toy, p.from, {
        chip: p.chip,
        big: id === mine ? 2.1 : 1.3,
        v: id === mine ? 1 : 0.35,
      });
  }
  me = players.get(mine) || null;
  const hand = me && HAND.includes(me.toy);
  table.dataset.fid = !me || hand ? '' : DRAG.includes(me.toy) ? 'drag' : 'tap';
  hit.hidden = !hand;
  if (players.size && !raf) {
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
}
export function close() {
  for (const id of [...players.keys()]) drop(id);
  me = press = null;
  bag = [];
  if (!table) return;
  table.dataset.fid = '';
  if (!P) return;
  P.off = true;
  P.clear();
  P.off = false;
  pull(1);
  hit.hidden = true;
}

// ---- os meus gestos ----
let press = null,
  ate = false,
  bag = [],
  busy = false,
  timer = 0,
  hovered = 0;
const at = (e) => {
  if (H.board) {
    const p = uvOf(e.clientX, e.clientY),
      c = (n) => Math.max(-0.9, Math.min(1.9, n));
    return { x: c(p.x), y: c(p.y) };
  }
  const r = table.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
};
// c: d (carregar), m (arrastar), u (largar) ou h (passar por cima)
function mine(c, p) {
  me.it[does[c]]?.(world(p.x, p.y));
  const round = (n) => Math.round(n * 1000) / 1000;
  // o que já não cabe: saltam-se pontos do meio, nunca o carregar e o largar
  if (c === 'm' && bag.length >= MOST) bag.pop();
  const o = turned(p);
  bag.push([c, round(o.x), round(o.y), Math.round(performance.now())]);
  timer ||= setTimeout(flush, SEND_MS);
}
async function flush() {
  timer = 0;
  if (!send) bag = [];
  if (busy || !bag.length || !P) return;
  const e = bag;
  bag = [];
  busy = true;
  try {
    await send(JSON.stringify({ w: +P.w.toFixed(2), h: +P.h.toFixed(2), f: !!H.flip, e }));
  } catch {}
  busy = false;
  if (bag.length) timer ||= setTimeout(flush, 30);
}
const ready = (p, k = 1) => {
  const t = performance.now();
  if (t - (p.used || 0) < (GAP[p.toy] || 120) * k) return false;
  p.used = t;
  return true;
};
function down(e) {
  ate = false;
  if (!me || e.button || press) return;
  const small = e.target === hit;
  if (!small && (HAND.includes(me.toy) || H.busy(e))) return;
  ate = true;
  const p = { ...at(e), id: e.pointerId, sx: e.clientX, sy: e.clientY };
  // um toque só conta ao levantar o dedo, para se poder deslizar a página
  p.later = e.pointerType !== 'mouse' && table.dataset.fid === 'tap';
  if (!p.later) {
    if (!ready(me)) return;
    e.preventDefault();
    table.setPointerCapture(e.pointerId);
    mine('d', p);
  }
  press = p;
}
function move(e) {
  if (!me) return;
  if (!press) {
    if (!me.it.hover || e.pointerType !== 'mouse') return;
    const p = at(e);
    me.it.move(world(p.x, p.y));
    if (e.timeStamp - hovered < 300) return;
    hovered = e.timeStamp;
    return mine('h', p);
  }
  if (e.pointerId !== press.id || press.later) return;
  const all = e.getCoalescedEvents?.() || [];
  for (const x of all.length ? all : [e]) mine('m', Object.assign(press, at(x)));
}
function up(e) {
  if (!press || e.pointerId !== press.id) return;
  const p = press;
  press = null;
  if (!me) return;
  if (p.later) {
    if (e.type === 'pointercancel' || Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 14) return;
    if (!ready(me)) return;
    mine('d', p);
  }
  mine('u', p);
}
const EARS = [
  ['pointerdown', down],
  ['pointermove', move],
  ['pointerup', up],
  ['pointercancel', up],
  // um gesto em cima das cartas de alguém não abre a caixa de dar dinheiro
  [
    'click',
    (e) => {
      if (!H.board && ate && e.detail && !e.target.closest('.bjplate, button')) e.stopPropagation();
    },
    true,
  ],
];

// ---- os gestos dos outros ----
export function heard(id, text) {
  const p = players.get(id);
  if (!p || p === me || document.hidden) return;
  let m;
  try {
    m = JSON.parse(text);
  } catch {
    return;
  }
  const num = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
  if (!Array.isArray(m?.e) || !num(m.w, 1, 60) || !num(m.h, 1, 60)) return;
  const e = m.e
    .slice(0, MOST + 20)
    .filter(
      (x) =>
        Array.isArray(x) &&
        Object.hasOwn(does, x[0]) &&
        num(x[1], -1, 2) &&
        num(x[2], -1, 2) &&
        Number.isFinite(x[3]),
    );
  if (!e.length || p.queue.length > 400) return;
  const t = performance.now();
  // o relógio dele, no meu: recomeça se ele esteve parado ou se a rede se atrasou
  if (!p.queue.length || Math.abs(e[0][3] + p.clock - t) > 700) p.clock = t + LATE - e[0][3];
  p.fit = Math.min(P.w / m.w, P.h / m.h);
  p.size = { w: m.w, h: m.h, f: !!m.f };
  for (const x of e) p.queue.push([x[3] + p.clock, x[0], x[1], x[2]]);
}
function replay(p, now) {
  while (p.queue.length && p.queue[0][0] <= now) {
    const [, c, sx, sy] = p.queue.shift(),
      { x, y } = turned({ x: sx, y: sy });
    let w = world(x, y);
    if (H.board && !HAND.includes(p.toy)) {
      // cai na mesma casa; o traço da varinha não roda, para se ler dos dois lados
      if (c === 'd') p.start = { x, y };
      else if (p.toy === 'varinha' && p.start) {
        const s = p.size.f === !!H.flip ? 1 : -1;
        w = world(p.start.x + (x - p.start.x) * s, p.start.y + (y - p.start.y) * s);
      }
    } else if (HAND.includes(p.toy)) {
      // na mão conta o sítio do brinquedo onde ele tocou, e não o da mesa
      const s = p.it.spot(),
        k = H.board && p.size.f !== !!H.flip ? -1 : 1,
        u = { x: (x - 0.5) * 2 * p.size.w * k, y: (0.5 - y) * 2 * p.size.h * k };
      if (c === 'd') p.grab = { x: u.x, y: u.y, r: s.r };
      if (!p.grab) continue;
      w = { x: s.x + (u.x - p.grab.x) * 0.6, y: s.y + (u.y - p.grab.y) * 0.6 };
    } else if (c === 'd') p.start = { x, y, w };
    else if (c !== 'h' && p.start) {
      const d = p.start;
      w = {
        x: d.w.x + (x - d.x) * 2 * p.size.w * p.fit,
        y: d.w.y - (y - d.y) * 2 * p.size.h * p.fit,
      };
    }
    if (c === 'd' && !(p.ok = ready(p, 0.6))) continue;
    if ((c === 'm' || c === 'u') && !p.ok) continue;
    p.it[does[c]]?.(w);
    if (c === 'u') p.ok = false;
  }
}

// ---- pintar ----
// as cartas inclinam-se um bocadinho para o buraco negro
function pull(dt) {
  const h = [...players.values()].map((p) => p.it.pull).find(Boolean);
  if (!h && !cards.length) return;
  const r = table.getBoundingClientRect();
  cards = cards.filter((c) => c.e.isConnected);
  if (h && !cards.length)
    cards = [...table.querySelectorAll(H.cards)].map((e) => ({ e, k: 0, v: [0, 0, 0] }));
  for (const c of cards) {
    c.k += ((h && !calm() ? h.k : 0) - c.k) * Math.min(1, dt * (h ? 3 : 9));
    if (h) {
      const b = c.e.getBoundingClientRect(),
        p = world(
          (b.left + b.width / 2 - r.left) / r.width,
          (b.top + b.height / 2 - r.top) / r.height,
        ),
        x = h.x - p.x,
        y = h.y - p.y,
        d = Math.hypot(x, y) + 0.6;
      c.v = [(x / d) * 12, (-y / d) * 12, (x / d) * 6];
    }
    const still = c.k < 0.01;
    c.e.style.translate = still ? '' : `${c.v[0] * c.k}px ${c.v[1] * c.k}px`;
    c.e.style.rotate = still ? '' : `${c.v[2] * c.k}deg`;
  }
  if (!h && cards.every((c) => c.k < 0.01)) cards = [];
}
function loop(now) {
  raf = 0;
  if (H.screen.hidden || (!players.size && !P.things.size && clean)) return;
  raf = requestAnimationFrame(loop);
  const ms = now - last;
  // só coisas pousadas: chega metade dos quadros
  const calmNow = !press && !P.alive && P.things.size <= players.size;
  if (calmNow && ms < 30) return;
  last = now;
  const dt = Math.min(0.05, ms / 1000);
  // se o aparelho não acompanha, pinta com menos pontos
  slow = ms > 400 ? slow : Math.max(0, slow + (ms > 34 ? ms : -ms * 2));
  if (slow > 1200 && q > 0.45) {
    q *= 0.8;
    slow = 0;
  }
  if (odd++ % 30 === 0) measure();
  for (const p of players.values()) replay(p, now);
  P.tick(dt / 2);
  P.tick(dt / 2);
  if (calm()) P.shake = 0;
  pull(dt);
  const s = Math.min(1.4, P.shake) * 4,
    t = P.t;
  table.style.translate =
    s > 0.1 ? `${(Math.sin(t * 71) * s).toFixed(1)}px ${(Math.cos(t * 83) * s).toFixed(1)}px` : '';
  if (hit && !hit.hidden) {
    const { x, y, r } = me.it.spot(),
      pc = (n) => n * 100 + '%';
    hit.style.cssText = `left:${pc(0.5 + (x - r) / 2 / P.w)};top:${pc(0.5 - (y + r) / 2 / P.h)};width:${pc(r / P.w)};height:${pc(r / P.h)}`;
  }
  // nada à vista: limpa uma vez e deixa de pintar
  const busy = P.things.size > 0 || P.alive > 0;
  if (!busy && clean) return;
  clean = !busy;
  const d = Math.min(devicePixelRatio || 1, 1.75) * q,
    tw = Math.round(table.clientWidth * d),
    th = Math.round(table.clientHeight * d),
    m = Math.round((H.board ? edge : EDGE) * d),
    w = tw + 2 * m,
    h = th + 2 * m,
    R = renderer();
  if (!tw || !th) return;
  size(w, h);
  for (const c of H.board ? [over, below] : [])
    c.style.cssText = `inset:${-edge}px;width:calc(100% + ${2 * edge}px);height:calc(100% + ${2 * edge}px)`;
  // a tela passa um pouco da mesa, para os desenhos não acabarem a direito na borda
  P.cam.setViewOffset(tw, th, -m, -m, w, h);
  const low = P.under;
  if (low || below.dataset.on) {
    if (below.width !== w || below.height !== h) Object.assign(below, { width: w, height: h });
    const g = below.getContext('2d');
    g.clearRect(0, 0, w, h);
    if (low) {
      P.draw(R, tw, th, 1);
      g.drawImage(R.domElement, 0, 0);
    }
    below.dataset.on = low ? 1 : '';
  }
  P.draw(R, tw, th, 0);
}
