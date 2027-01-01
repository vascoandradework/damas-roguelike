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
const table = $('bjtable'),
  players = new Map();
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

function setup() {
  P = newStage();
  over = renderer().domElement;
  over.id = 'bjfid';
  below = el('canvas', '');
  below.id = 'bjfidlow';
  hit = el('div', '');
  hit.id = 'bjfidhit';
  for (const c of [over, below, hit]) c.setAttribute('aria-hidden', 'true');
  hit.hidden = true;
  new ResizeObserver(measure).observe(table);
}
// onde está cada lugar, em unidades do palco
function measure() {
  const r = table.getBoundingClientRect();
  if (!P || !r.width) return;
  if (Math.abs(P.a - r.width / r.height) > 0.001) P.aspect(r.width / r.height);
  for (const p of players.values()) {
    const b = $('bjseats').children[p.seat].querySelector('.bjplate').getBoundingClientRect(),
      c = world(
        (b.left + b.width / 2 - r.left) / r.width,
        (b.top + b.height / 2 - r.top) / r.height,
      ),
      w = (b.width / r.width) * 2 * P.w,
      h = (b.height / r.height) * 2 * P.h,
      side = p.seat > 2 ? 1 : -1;
    // pousado no canto de fora da placa, longe das cartas
    Object.assign(p.from, c, { rest: { x: c.x + side * w * 0.26, y: c.y + h * 0.5, s: w * 0.2 } });
  }
}
const world = (x, y) => ({ x: (x - 0.5) * 2 * P.w, y: (0.5 - y) * 2 * P.h });
function drop(id) {
  const p = players.get(id);
  players.delete(id);
  p.it.up?.(p.from);
  p.it.end?.();
}

/* list: [{ id, seat, toy, chip }] de quem está sentado com um fidget; mine: o meu id */
export function sync(list, mine, write) {
  send = write;
  if (!on()) list = [];
  if (!P) {
    if (!list.length) return;
    setup();
  }
  if (!over.isConnected) {
    table.append(over, hit);
    $('bjfelt').after(below);
  }
  const key = (p) => [p.seat, p.toy, p.chip].join();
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
  const r = table.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
};
// c: d (carregar), m (arrastar), u (largar) ou h (passar por cima)
function mine(c, p) {
  me.it[does[c]]?.(world(p.x, p.y));
  const round = (n) => Math.round(n * 1000) / 1000;
  // o que já não cabe: saltam-se pontos do meio, nunca o carregar e o largar
  if (c === 'm' && bag.length >= MOST) bag.pop();
  bag.push([c, round(p.x), round(p.y), Math.round(performance.now())]);
  timer ||= setTimeout(flush, SEND_MS);
}
async function flush() {
  timer = 0;
  if (busy || !bag.length || !send || !P) return;
  const e = bag;
  bag = [];
  busy = true;
  try {
    await send(JSON.stringify({ w: +P.w.toFixed(2), h: +P.h.toFixed(2), e }));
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
  if (!small && (HAND.includes(me.toy) || e.target.closest('.bjplate, button, a, input'))) return;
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
table.addEventListener('pointerdown', down);
table.addEventListener('pointermove', move);
table.addEventListener('pointerup', up);
table.addEventListener('pointercancel', up);
// um gesto em cima das cartas de alguém não abre a caixa de dar dinheiro
table.addEventListener(
  'click',
  (e) => {
    if (ate && e.detail && !e.target.closest('.bjplate, button')) e.stopPropagation();
  },
  true,
);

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
  p.size = m;
  for (const x of e) p.queue.push([x[3] + p.clock, x[0], x[1], x[2]]);
}
function replay(p, now) {
  while (p.queue.length && p.queue[0][0] <= now) {
    const [, c, x, y] = p.queue.shift();
    let w = world(x, y);
    if (HAND.includes(p.toy)) {
      // na mão conta o sítio do brinquedo onde ele tocou, e não o da mesa
      const s = p.it.spot(),
        u = { x: (x - 0.5) * 2 * p.size.w, y: (0.5 - y) * 2 * p.size.h };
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
  if (h && !cards.length)
    cards = [...table.querySelectorAll('.bjcards')].map((e) => ({ e, k: 0, v: [0, 0, 0] }));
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
  if ($('blackjack').hidden || (!players.size && !P.things.size && clean)) return;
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
    m = Math.round(EDGE * d),
    w = tw + 2 * m,
    h = th + 2 * m,
    R = renderer();
  if (!tw || !th) return;
  size(w, h);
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
