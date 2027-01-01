import { diff } from '../core/boarddiff.js';
import { BASE } from '../core/shop.js';
import { calm } from '../ui/fx.js';

/* As skins de damas e de xadrez nas partidas: cada metade do tabuleiro e cada peça usa a do seu dono.
   O desenho é uma tela por trás das casas, que ficam transparentes: cliques, marcas de jogada,
   coordenadas e poderes continuam a ser os do tabuleiro de sempre.
   Se ninguém tiver skin, se o browser não conseguir ou enquanto não está pronto, fica o de sempre. */
const OUT = 10.15 / 8, // a tela passa do tabuleiro, para caber a moldura e as chamas
  RIM = 0.0575, // moldura, em partes do tabuleiro todo
  boards = new Map();
let code = null,
  sets = null,
  raf = 0,
  last = 0;

async function load() {
  const [m, d, x] = await Promise.all([
    import('../skins/tabuleiros/motor.js'),
    import('../skins/tabuleiros/damas.js'),
    import('../skins/tabuleiros/xadrez.js'),
  ]);
  const list = (all, base) => new Map([base, ...all].map((s) => [s.id, s]));
  sets = { damas: list(d.DAMAS, d.ORIGEM), xadrez: list(x.XADREZ, x.ORIGEM), ...m };
}
/* o: { game, pair: [id das claras, id das escuras], low: lado em baixo, key: muda a cada partida,
        cells: 64 casas a partir de a1 com null ou { b, k }, win: casa do rei em xeque-mate } */
export function dress(board, o) {
  const base = BASE[o.game];
  let d = boards.get(board);
  if (o.pair.every((id) => (id || base) === base)) {
    if (d) strip(board, d);
    return;
  }
  if (!d) {
    d = { o, now: null, todo: [], on: false, slow: 0, z: 0, wait: 0 };
    d.cv = document.createElement('canvas');
    d.cv.className = 'skincv';
    d.cv.setAttribute('aria-hidden', 'true');
    d.ro = new ResizeObserver(() =>
      board.style.setProperty('--rim', Math.round(board.offsetWidth * RIM) + 'px'),
    );
    d.ro.observe(board);
    boards.set(board, d);
  }
  if (d.cv.parentNode !== board) board.append(d.cv);
  const old = d.o,
    sig = JSON.stringify(o.cells);
  d.o = o;
  if (d.s) {
    if (old.pair.join() !== o.pair.join()) pick(d);
    if (old.key !== o.key || old.low !== o.low) start(d);
    else if (sig !== d.sig) d.todo.push(o);
  }
  d.sig = sig;
  code ||= load().catch((e) => {
    console.error(e);
    code = null;
  });
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
}
function strip(board, d) {
  d.ro.disconnect();
  d.cv.remove();
  board.classList.remove('skinned');
  boards.delete(board);
}
// o id do adversário vem da rede: se não existir, conta como o de origem
const pairOf = (o) => o.pair.map((id) => sets[o.game].get(id) || sets[o.game].get(BASE[o.game]));
function pick(d) {
  d.pair = pairOf(d.o);
  d.ready = false;
}
function start(d) {
  const { o, s } = d;
  s.low = o.low;
  d.todo = [];
  d.now = o.cells.map((p) => p && { ...p, z: ++d.z });
  s.load(d.now.flatMap((p, at) => (p ? [{ z: p.z, at, b: p.b, k: p.k }] : [])));
}
// passa ao estado seguinte com a animação que lhe cabe
function next(d) {
  if (d.todo.length > 2) return start(d);
  const o = d.todo.shift(),
    { s, now } = d,
    x = diff(now, o.cells, o.game === 'xadrez');
  // mudou demasiado para ser uma jogada
  if (x.moves.length > 3 || x.born.length > 5) return start(d);
  const z = now.slice(),
    off = (i) => (s.zap(now[i].z), (z[i] = null));
  x.gone.forEach(off);
  for (const m of x.moves)
    for (const i of [m.from, m.also?.from, ...m.cap]) i >= 0 && (z[i] = null);
  x.moves.forEach((m, n) => {
    const p = now[m.from],
      q = o.cells[m.to],
      big = o.game === 'damas' && q.k && !p.k ? m.to : n === x.moves.length - 1 ? o.win : undefined;
    z[m.to] = { ...q, z: p.z };
    if (m.also) z[m.also.to] = now[m.also.from];
    s.play({
      z: p.z,
      to: m.to,
      cap: m.cap.map((at) => ({ z: now[at].z, at })),
      ...(m.also && { also: { z: now[m.also.from].z, to: m.also.to } }),
      ...(m.k !== undefined && { king: m.to, k: m.k }),
      ...(big >= 0 && { win: big }),
    });
  });
  for (const i of x.crown) {
    z[i] = { ...now[i], k: o.cells[i].k };
    s.crown(z[i].z, z[i].k);
  }
  for (const i of x.born) {
    z[i] = { ...o.cells[i], z: ++d.z };
    s.add({ ...z[i], at: i });
  }
  d.now = z;
}
function paint(board, d, dt) {
  const { cv } = d;
  if (!d.pair) pick(d);
  // as skins preparam-se aos poucos; até lá fica o que já se via
  if (!d.ready) {
    if (!d.pair.map(sets.warm).every(Boolean)) return;
    d.ready = true;
    if (!d.s) {
      d.s = new sets.Partida(cv, ...d.pair, { low: d.o.low, odd: d.o.game === 'damas' });
      d.s.q = d.q || 1;
      start(d);
    } else d.s.pair = d.pair;
  }
  const s = d.s,
    dpr = Math.min(devicePixelRatio || 1, 1.5),
    side = Math.round(board.clientWidth * OUT * dpr);
  if (!side) return;
  if (cv.width !== side) cv.width = cv.height = side;
  if (d.todo.length && !s.busy) next(d);
  // parado chegam 30 quadros por segundo
  d.wait += dt;
  if (!s.busy && !s.ev && !s.parts.length && d.wait < 0.03) return;
  // se o aparelho não acompanha, baixa a resolução
  if (d.wait < 0.2) {
    d.slow = d.slow * 0.95 + dt * 0.05;
    if (d.slow > 0.034 && s.q > 0.5) {
      s.q -= 0.1;
      d.slow = 0.018;
    }
  }
  // o que os fidgets pintam por baixo das peças
  const low = board.querySelector(':scope > .fidlow');
  s.mid = low?.dataset.on
    ? (g, cx, cy, a) => {
        const k = (8 * a * low.offsetWidth) / board.clientWidth;
        g.drawImage(low, cx - k / 2, cy - k / 2, k, k);
      }
    : null;
  s.frame(d.wait);
  d.wait = 0;
  if (s.ready && !d.on) {
    d.on = true;
    board.classList.add('skinned');
  }
}
function loop(now) {
  raf = 0;
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  let any = false;
  for (const [board, d] of boards) {
    if (!board.offsetParent) {
      strip(board, d);
      continue;
    }
    any = true;
    if (!sets || !sets.ok) continue;
    paint(board, d, dt);
  }
  if (any && !(sets && !sets.ok)) raf = requestAnimationFrame(loop);
}
// com a skin à vista as peças são da tela: o resto do jogo só anima o que está por cima delas
export const skinned = (board) => board.classList.contains('skinned');
export function settle(e) {
  if (e && !calm())
    e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { duration: 700 });
}
