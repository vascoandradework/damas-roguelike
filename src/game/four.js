import { shared } from '../core/state.js';
import { DIRS } from '../core/rules.js';
import { menu, show } from './screens.js';
import { $, el, every, pause } from '../ui/ui.js';
import { CLOCK_MS, clkText } from './clock.js';
import { SPEED } from './config.js';
import { toast } from '../online/account.js';
import { popup } from './map.js';
import { calm } from '../ui/fx.js';
import { code, dbCall, invite, roomURL } from '../online/net.js';

/* Damas Clássicas para 4: tabuleiro em cruz de 12x12, cada um por si. Lugares: 0 sul, 1 oeste, 2 norte, 3 este */
export const Q4 = 12,
  FWD4 = [
    [-1, 0],
    [0, 1],
    [1, 0],
    [0, -1],
  ],
  TINT4 = ['Azuis', 'Pretas', 'Vermelhas', 'Brancas'],
  QUIET4 = 60;
const in4 = (r, c) =>
  r >= 0 && c >= 0 && r < Q4 && c < Q4 && !((r < 2 || r > 9) && (c < 2 || c > 9));
const SQ4 = [];
for (let r = 0; r < Q4; r++)
  for (let c = 0; c < Q4; c++) if (in4(r, c) && (r + c) % 2) SQ4.push([r, c]);
const ahead4 = (s) => DIRS.filter(([a, b]) => a * FWD4[s][0] + b * FWD4[s][1] === 1),
  AHEAD4 = [0, 1, 2, 3].map(ahead4);
function new4() {
  const b = Array.from({ length: Q4 }, () => Array(Q4).fill(null));
  for (const [r, c] of SQ4) {
    const s = r > 9 ? 0 : c < 2 ? 1 : r < 2 ? 2 : c > 9 ? 3 : -1;
    if (s >= 0) b[r][c] = { s, k: false };
  }
  return { b, turn: 0, alive: [1, 1, 1, 1], quiet: 0, ply: 0, draw: false, note: '', out: [] };
}
function caps4(f, r, c) {
  const b = f.b,
    p = b[r][c],
    out = [],
    dirs = p.k ? DIRS : AHEAD4[p.s];
  b[r][c] = null;
  (function go(r, c, path, taken) {
    let more = false;
    for (const [dr, dc] of dirs) {
      let y = r + dr,
        x = c + dc;
      if (p.k)
        while (in4(y, x) && !b[y][x]) {
          y += dr;
          x += dc;
        }
      const t = in4(y, x) && b[y][x];
      if (!t || t.s === p.s || taken.some((q) => q[0] === y && q[1] === x)) continue;
      let ly = y + dr,
        lx = x + dc;
      while (in4(ly, lx) && !b[ly][lx]) {
        more = true;
        go(ly, lx, [...path, [ly, lx]], [...taken, [y, x]]);
        if (!p.k) break;
        ly += dr;
        lx += dc;
      }
    }
    if (!more && taken.length) out.push({ path, taken });
  })(r, c, [[r, c]], []);
  b[r][c] = p;
  return out;
}
// as mesmas regras: captura obrigatória, a que apanha mais peças e, em empate, mais damas
function moves4(f, s = f.turn) {
  let caps = [];
  const quiet = [];
  for (const [r, c] of SQ4) {
    const p = f.b[r][c];
    if (!p || p.s !== s) continue;
    caps.push(...caps4(f, r, c));
    if (caps.length) continue;
    for (const [dr, dc] of p.k ? DIRS : AHEAD4[s]) {
      let y = r + dr,
        x = c + dc;
      while (in4(y, x) && !f.b[y][x]) {
        quiet.push({
          path: [
            [r, c],
            [y, x],
          ],
          taken: [],
        });
        if (!p.k) break;
        y += dr;
        x += dc;
      }
    }
  }
  if (!caps.length) return quiet;
  const n = Math.max(...caps.map((m) => m.taken.length));
  caps = caps.filter((m) => m.taken.length === n);
  const kings = (m) => m.taken.filter(([y, x]) => f.b[y][x].k).length,
    k = Math.max(...caps.map(kings));
  return caps.filter((m) => kings(m) === k);
}
export const left4 = (f) => [0, 1, 2, 3].filter((s) => f.alive[s]);
const count4 = (f, s) => SQ4.reduce((n, [r, c]) => n + (f.b[r][c]?.s === s), 0);
export const over4 = (f) => f.draw || left4(f).length <= 1;
export function drop4(f, s, why) {
  f.alive[s] = 0;
  f.out.push([s, why]);
  for (const [r, c] of SQ4) if (f.b[r][c]?.s === s) f.b[r][c] = null;
}
// passa a vez ao próximo que esteja em jogo e possa mexer
function next4(f) {
  for (let k = 0; k < 4; k++) {
    if (over4(f)) return f;
    do f.turn = (f.turn + 1) % 4;
    while (!f.alive[f.turn]);
    if (moves4(f).length) return f;
    if (left4(f).length === 2) {
      drop4(f, f.turn, 'sem jogadas');
      return f;
    }
    f.note = `${TINT4[f.turn]} sem jogadas: passam a vez.`;
  }
  f.draw = true;
  return f;
}
export const clone4 = (f) => ({
  ...f,
  b: f.b.map((r) => r.slice()),
  alive: [...f.alive],
  out: [...f.out],
});
function apply4(f0, m) {
  const f = clone4(f0),
    [r, c] = m.path[0],
    [y, x] = m.path[m.path.length - 1],
    p = f.b[r][c],
    s = p.s;
  f.b[r][c] = null;
  f.b[y][x] = p;
  f.note = '';
  f.ply++;
  for (const [a, d] of m.taken) f.b[a][d] = null;
  // dama: quando já não há casa para a frente
  if (!p.k && AHEAD4[s].every(([a, d]) => !in4(y + a, x + d))) f.b[y][x] = { s, k: true };
  f.quiet = p.k && !m.taken.length ? f.quiet + 1 : 0;
  if (m.taken.length)
    for (const o of left4(f)) if (o !== s && !count4(f, o)) drop4(f, o, 'sem peças');
  // 60 jogadas de dama seguidas sem capturas: ganha quem tiver mais peças; se for igual, empate
  if (f.quiet >= QUIET4) {
    const l = left4(f),
      n = l.map((o) => count4(f, o)),
      top = Math.max(...n);
    if (n.filter((x) => x === top).length > 1) f.draw = true;
    else
      l.forEach((o, i) => {
        if (n[i] < top) drop4(f, o, 'menos peças');
      });
    return f;
  }
  return next4(f);
}
// tempo esgotado: sai do jogo com as peças
function flag4(f0) {
  const f = clone4(f0);
  f.ply++;
  f.note = '';
  drop4(f, f.turn, 'sem tempo');
  return next4(f);
}
// ---- bot: pensa em si contra todos ----
function eval4(f, me) {
  let v = 0;
  for (const [r, c] of SQ4) {
    const p = f.b[r][c];
    if (!p) continue;
    const [a, b] = FWD4[p.s],
      go = a ? (a < 0 ? 11 - r : r) : b < 0 ? 11 - c : c,
      x = p.k ? 290 : 100 + go * 3 + (go < 1 ? 6 : 0);
    v += p.s === me ? x : -x * 0.42;
  }
  return v + (f.alive[me] ? 0 : -900) + (left4(f).length === 1 && f.alive[me] ? 5000 : 0);
}
function search4(f, d, a, b, me) {
  if (over4(f) || !f.alive[me]) return eval4(f, me);
  const l = moves4(f);
  if (d <= 0 && (!l[0].taken.length || d < -3)) return eval4(f, me);
  const max = f.turn === me;
  let best = max ? -1e9 : 1e9;
  for (const m of l) {
    const v = search4(apply4(f, m), d - 1, a, b, me);
    if (max) {
      best = Math.max(best, v);
      a = Math.max(a, v);
    } else {
      best = Math.min(best, v);
      b = Math.min(b, v);
    }
    if (a >= b) break;
  }
  return best;
}
function best4(f, depth) {
  const l = moves4(f);
  if (l.length === 1) return l[0];
  let best = l[0],
    top = -1e9;
  for (const m of l) {
    const v = search4(apply4(f, m), depth - 1, top - 8, 1e9, f.turn) + Math.random() * 7;
    if (v > top) {
      top = v;
      best = m;
    }
  }
  return best;
}
// ---- partida ----
export let G4 = null,
  game4 = 0;
const NAME4 = () => (shared.profile?.name || '').slice(0, 16);
export const mine4 = () => !!G4 && !G4.wait && !over4(G4.f) && G4.seats[G4.f.turn].kind === 'me';
function view4(part) {
  show('four');
  $('stats').hidden = true;
  for (const p of ['f4setup', 'f4lobby', 'f4game']) $(p).hidden = p !== part;
  $('f4local').hidden = true;
}
function start4(seats, view, net4) {
  const g = (G4 = {
    id: ++game4,
    f: new4(),
    seats,
    view,
    net: net4 || null,
    sel: [],
    clk: [CLOCK_MS, CLOCK_MS, CLOCK_MS, CLOCK_MS],
    at: Date.now(),
    wait: false,
    last: null,
    said: false,
  });
  view4('f4game');
  $('f4again').hidden = !!net4;
  $('f4quit').textContent = 'Sair da partida';
  draw4();
  turn4(g);
}
function local4(people) {
  const order = [0, 2, 1, 3].slice(0, people),
    me = NAME4();
  start4(
    [0, 1, 2, 3].map((s) =>
      order.includes(s)
        ? { kind: 'me', name: people === 1 ? me || 'Tu' : TINT4[s] }
        : { kind: 'bot', name: 'Bot ' + (s || 4) },
    ),
    0,
  );
  G4.again = () => local4(people);
}
// quem trata dos bots: em jogo online, o primeiro humano que ainda lá está
export const driver4 = (g) => !g.net || g.seats.findIndex((s) => s.kind !== 'bot') === g.net.seat;
async function turn4(g) {
  if (G4 !== g || over4(g.f) || g.seats[g.f.turn].kind !== 'bot' || !driver4(g)) return;
  const ply = g.f.ply;
  await pause(Math.max(350, SPEED[shared.save.speed]));
  if (G4 !== g || g.f.ply !== ply || $('four').hidden || g.wait || !driver4(g)) return;
  play4(g, best4(g.f, shared.save.level === 'facil' ? 1 : shared.save.level === 'dificil' ? 4 : 3));
}
function play4(g, m) {
  g.sel = [];
  if (!g.net) return done4(g, m);
  g.wait = true;
  send4(g.net, { t: 'mv', n: g.f.ply, p: m.path, c: g.clk[g.f.turn] }, () => {
    if (G4 === g) {
      g.wait = false;
      toast('Sem ligação: a jogada não foi enviada.');
      draw4();
    }
  });
  draw4();
}
function done4(g, m) {
  g.wait = false;
  g.sel = [];
  const f = g.f;
  tick4();
  if (g.f !== f) return; // o tempo acabou mesmo antes da jogada
  const seat = f.turn;
  g.f = apply4(g.f, m);
  g.last = { ...m, seat };
  after4(g);
}
export function after4(g) {
  draw4();
  move4(g);
  end4(g);
  turn4(g);
}
function end4(g) {
  if (g.said || !over4(g.f)) return;
  g.said = true;
  const w = g.f.draw ? null : left4(g.f)[0],
    n = w === null ? '' : g.seats[w].name,
    me =
      g.seats.filter((s) => s.kind === 'me').length === 1 && w !== null && g.seats[w].kind === 'me';
  setTimeout(() => {
    if (G4 === g && !$('four').hidden)
      popup(
        g.f.draw ? 'Empate' : me ? 'Vitória!' : `${n} ganha!`,
        g.f.draw
          ? 'Ninguém consegue ganhar.'
          : me
            ? 'Foste o último em jogo.'
            : `As ${TINT4[w].toLowerCase()} foram as últimas em jogo.`,
        null,
        () => {
          $('end').hidden = true;
        },
      );
  }, 900);
}
// roda o tabuleiro para quem joga ficar em baixo
const turnTo4 = (v, R, C) =>
  v === 1 ? [C, 11 - R] : v === 2 ? [11 - R, 11 - C] : v === 3 ? [11 - C, R] : [R, C];
function draw4() {
  const g = G4;
  if (!g || $('four').hidden) return;
  const f = g.f,
    on = mine4(),
    l = on ? moves4(f) : [],
    k = g.sel.length;
  const same4 = (a, b) => a[0] === b[0] && a[1] === b[1],
    match = l.filter((m) => g.sel.every((q, i) => m.path[i] && same4(m.path[i], q)));
  const board = $('f4board');
  board.innerHTML = '';
  for (let R = 0; R < Q4; R++)
    for (let C = 0; C < Q4; C++) {
      const q = turnTo4(g.view, R, C),
        [r, c] = q;
      if (!in4(r, c)) {
        board.append(el('i', 'void'));
        continue;
      }
      const d = (r + c) % 2,
        e = el(d ? 'button' : 'div', 'sq' + (d ? ' d' : ''));
      if (!d) {
        board.append(e);
        continue;
      }
      e.dataset.q = r + ',' + c;
      e.setAttribute('aria-label', `Linha ${R + 1}, coluna ${C + 1}`);
      let p = f.b[r][c];
      if (k > 1) {
        if (same4(g.sel[0], q)) p = null;
        if (same4(g.sel[k - 1], q)) p = f.b[g.sel[0][0]][g.sel[0][1]];
      }
      if (p) {
        const x = el('span', 'p s' + p.s, p.k ? '♛' : '');
        e.append(x);
      }
      if (k && same4(g.sel[k - 1], q)) e.classList.add('sel');
      else if (k && match.some((m) => m.path[k] && same4(m.path[k], q))) e.classList.add('to');
      else if (k < 2 && l.some((m) => same4(m.path[0], q))) e.classList.add('can');
      if (!k && g.last && [g.last.path[0], g.last.path.at(-1)].some((z) => same4(z, q)))
        e.classList.add('moved');
      e.onclick = () => {
        if (!mine4() || G4 !== g || g.f !== f) return;
        const next = match.filter((m) => k && m.path[k] && same4(m.path[k], q));
        if (next.length) {
          g.sel.push(q);
          const m = next.find((m) => m.path.length === g.sel.length);
          return m ? play4(g, m) : draw4();
        }
        if (k > 1) return;
        g.sel = l.some((m) => same4(m.path[0], q)) ? [q] : [];
        draw4();
      };
      board.append(e);
    }
  const t = f.turn,
    s = g.seats[t];
  $('f4status').textContent = f.draw
    ? 'Empate!'
    : over4(f)
      ? `🏆 ${g.seats[left4(f)[0]].name} ganha!`
      : (on
          ? g.seats.filter((x) => x.kind === 'me').length > 1
            ? `Vez das ${TINT4[t]}`
            : 'É a tua vez'
          : `Vez de ${s.name}`) + (on && l[0]?.taken.length ? ' — captura obrigatória' : '');
  $('f4note').textContent = f.note;
  plates4();
}
function plates4() {
  const g = G4;
  if (!g || document.hidden) return;
  const f = g.f;
  for (let s = 0; s < 4; s++) {
    const x = $('f4p' + ((s - g.view + 4) % 4)),
      o = f.out.find((z) => z[0] === s),
      n = count4(f, s);
    x.className =
      'plate s' +
      s +
      (f.turn === s && !over4(f) ? ' on' : '') +
      (o ? ' gone' : '') +
      (g.clk[s] <= 60000 ? ' low' : '');
    x.innerHTML = '';
    const t = el('div', '');
    t.append(
      el('b', '', g.seats[s].name + (g.net && g.net.seat === s ? ' (tu)' : '')),
      el('small', '', o ? `Fora: ${o[1]}` : `${n} peça${n === 1 ? '' : 's'}`),
    );
    x.append(el('span', 'p s' + s), t, el('span', 'time', o ? '' : clkText(g.clk[s])));
  }
}
function move4(g) {
  if (!g.last || calm()) return;
  const at = (q) => $('f4board').querySelector(`[data-q="${q[0]},${q[1]}"]`),
    end = at(g.last.path.at(-1)),
    p = end?.firstChild;
  if (!p || ![...g.last.path, ...g.last.taken].every(at)) return;
  const n = g.last.path.length;
  p.animate(
    g.last.path.map((q) => {
      const a = at(q);
      return {
        transform: `translate(${a.offsetLeft - end.offsetLeft}px,${a.offsetTop - end.offsetTop}px)`,
      };
    }),
    { duration: 220 * (n - 1) + 80, easing: 'ease-in-out' },
  );
  for (const q of g.last.taken) {
    const a = at(q),
      x = el('span', 'p ghost');
    a.append(x);
    x.animate(
      [
        { opacity: 0.9, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(1.7)' },
      ],
      { duration: 500, fill: 'forwards' },
    ).onfinish = () => x.remove();
  }
}
function tick4() {
  const g = G4;
  if (!g) return;
  if ($('four').hidden) return leave4();
  const now = Date.now(),
    d = now - g.at;
  g.at = now;
  if (over4(g.f)) return;
  const s = g.f.turn;
  g.clk[s] = Math.max(0, g.clk[s] - d);
  if (g.spec) return;
  if (g.clk[s] > 0) {
    delete g.late;
    return;
  }
  if (!g.net) {
    g.f = flag4(g.f);
    g.last = null;
    g.sel = [];
    return after4(g);
  }
  // online: declara quem ficou sem tempo; se não responder, declara quem trata dos bots
  g.late = g.late || now;
  const k = g.f.ply;
  if (g.flagged !== k && (g.net.seat === s || (driver4(g) && now - g.late > 6000))) {
    g.flagged = k;
    send4(g.net, { t: 'out', n: k });
  }
}

function fit4() {
  const w = $('f4wrap'),
    wide = innerWidth >= 1000 && innerHeight >= 480,
    top = $(wide ? 'f4stage' : 'f4table').getBoundingClientRect().top + scrollY;
  const size = Math.floor(
    Math.max(
      260,
      wide
        ? Math.min(innerHeight - top - 78, $('four').clientWidth - 440, 900)
        : Math.min(innerWidth - 14, innerHeight - top - 190),
    ),
  );
  if (Math.abs(size - w.offsetWidth) > 2) w.style.width = size + 'px';
}
// ---- espetadores ----
// o estado vai em texto curto: uma letra por casa ('.' vazia, 0-3 peça, 4-7 dama)
export function pack4(g) {
  const f = g.f;
  return JSON.stringify({
    b: f.b
      .flat()
      .map((p) => (p ? p.s + (p.k ? 4 : 0) : '.'))
      .join(''),
    turn: f.turn,
    alive: f.alive,
    ply: f.ply,
    draw: f.draw,
    note: f.note,
    out: f.out,
    last: g.last && { path: g.last.path, taken: g.last.taken },
    names: g.seats.map((s) => s.name),
  });
}
export function spec4() {
  G4 = {
    id: ++game4,
    spec: true,
    f: new4(),
    seats: [0, 1, 2, 3].map(() => ({ kind: 'net', name: '…' })),
    view: 0,
    net: null,
    sel: [],
    clk: [CLOCK_MS, CLOCK_MS, CLOCK_MS, CLOCK_MS],
    at: Date.now(),
    last: null,
    first: true,
  };
  view4('f4game');
  $('f4again').hidden = true;
  $('f4quit').textContent = 'Sair';
  draw4();
  $('f4status').textContent = 'A ligar…';
}
export function see4(i, age) {
  const g = G4;
  if (!g?.spec) return;
  const s = JSON.parse(i.state),
    old = g.f,
    txt = String(s.b);
  if (txt.length !== 144) return;
  const ok = (q) => Array.isArray(q) && in4(q[0], q[1]),
    b = Array.from({ length: Q4 }, (_, r) =>
      Array.from({ length: Q4 }, (_, c) => {
        const n = +txt[r * Q4 + c];
        return n >= 0 && n < 8 && in4(r, c) ? { s: n % 4, k: n > 3 } : null;
      }),
    );
  g.f = {
    b,
    turn: +s.turn % 4 || 0,
    alive: [0, 1, 2, 3].map((k) => (s.alive?.[k] ? 1 : 0)),
    quiet: 0,
    ply: +s.ply || 0,
    draw: !!s.draw,
    note: String(s.note || '').slice(0, 80),
    out: (Array.isArray(s.out) ? s.out : []).map((o) => [+o[0], String(o[1]).slice(0, 20)]),
  };
  g.seats.forEach((x, k) => (x.name = String(s.names?.[k] || '?').slice(0, 26)));
  const l = s.last;
  g.last =
    l &&
    Array.isArray(l.path) &&
    l.path.length > 1 &&
    l.path.every(ok) &&
    Array.isArray(l.taken) &&
    l.taken.every(ok)
      ? l
      : null;
  if (Array.isArray(i.clk)) {
    g.clk = [0, 1, 2, 3].map((k) => Math.max(0, +i.clk[k] || 0));
    if (!over4(g.f))
      g.clk[g.f.turn] = Math.max(0, g.clk[g.f.turn] - Math.max(0, Math.min(6000, age || 0)));
  }
  g.at = Date.now();
  draw4();
  if (!g.first && g.f.ply === old.ply + 1) move4(g);
  g.first = false;
}
// ---- online ----
// todas as jogadas passam pela sala e cada browser aplica-as pela mesma ordem, depois de confirmar que são legais
let q4;
function send4(n, m, fail) {
  q4 = q4.then(async () => {
    for (let k = 0; k < 5; k++) {
      if (n.closed && m.t !== 'gone' && m.t !== 'bye') return;
      try {
        await dbCall(roomURL(n.room, '/msgs'), 'POST', { from: n.id, d: JSON.stringify(m) });
        return;
      } catch {
        await pause(500 * (k + 1));
      }
    }
    fail?.();
  });
  return q4;
}
let L4 = null; // sala à espera
function lobby4(text) {
  view4('f4lobby');
  $('f4text').textContent = text;
  $('f4link').hidden = $('f4go').hidden = true;
  $('f4who').innerHTML = '';
}
function fail4(text) {
  const n = L4;
  L4 = null;
  if (n) {
    n.closed = true;
    n.es?.close();
  }
  lobby4(text);
}
function who4(n) {
  $('f4who').innerHTML = '';
  for (let i = 0; i < 4; i++) {
    const p = n.list[i],
      r = el('div', 'seat4' + (p ? '' : ' free'));
    r.append(
      el('span', 'p s' + [0, 2, 1, 3][i]),
      el('b', '', p ? p.name + (p.id === n.id ? ' (tu)' : '') : 'Bot'),
    );
    $('f4who').append(r);
  }
  $('f4go').hidden = !n.host;
}
function listen4(n) {
  const es = (n.es = new EventSource(roomURL(n.room, '/msgs'))),
    seen = new Set();
  const take = (k, v) => {
    if (n.closed || !v || seen.has(k)) return;
    seen.add(k);
    let m;
    try {
      m = JSON.parse(v.d);
    } catch {
      return;
    }
    got4(n, m, v.from);
  };
  const read = (e) => {
    const x = JSON.parse(e.data);
    if (!x || x.data === null) return;
    if (x.path === '/') for (const k of Object.keys(x.data).sort()) take(k, x.data[k]);
    else take(x.path.slice(1).split('/')[0], x.data);
  };
  es.addEventListener('put', read);
  es.addEventListener('patch', read);
  es.addEventListener('cancel', () => {
    if (L4 === n) fail4('A base de dados recusou o acesso.');
  });
}
async function host4() {
  lobby4('A criar a sala…');
  const n = (L4 = { room: code(8), id: code(12), host: true, list: [] });
  n.list = [{ id: n.id, name: NAME4() || 'Jogador 1' }];
  try {
    await dbCall(roomURL(n.room, '/host'), 'PUT', { mode: 'quatro', at: Date.now() });
  } catch {
    if (L4 === n) fail4('Não consegui criar a sala. Verifica a internet.');
    return;
  }
  if (L4 !== n) return;
  listen4(n);
  const u = new URL(location.href);
  u.search = `?sala=${n.room}&modo=quatro`;
  u.hash = '';
  $('f4text').textContent = 'Envia o link aos teus amigos. Os lugares vazios ficam para bots.';
  $('f4link').hidden = false;
  $('f4url').value = u.href;
  $('f4copy').textContent = 'Copiar link';
  who4(n);
}
async function join4(room) {
  lobby4('A entrar na sala…');
  if (!/^[A-Z0-9]{8}$/.test(room)) return lobby4('Este link não é válido.');
  const n = (L4 = { room, id: code(12), host: false, list: [], name: NAME4() });
  let h;
  try {
    h = await dbCall(roomURL(room, '/host'));
  } catch {
    if (L4 === n) fail4('Não consegui ligar. Verifica a internet.');
    return;
  }
  if (L4 !== n) return;
  if (!h) return fail4('Esta sala já não existe. Pede um link novo.');
  listen4(n);
  send4(n, { t: 'hello', name: n.name });
  setTimeout(() => {
    if (L4 === n && !n.list.length)
      fail4('Não consegui entrar. Quem criou a sala ainda tem a página aberta?');
  }, 20000);
}
function got4(n, m, from) {
  if (L4 === n) {
    // ainda na sala
    if (n.host) {
      if (m.t === 'hello' && from !== n.id) {
        const p = n.list.find((x) => x.id === from),
          name = String(m.name || '')
            .trim()
            .slice(0, 16);
        if (p) p.name = name || p.name;
        else if (n.list.length < 4)
          n.list.push({ id: from, name: name || 'Jogador ' + (n.list.length + 1) });
        else return send4(n, { t: 'full', to: from });
      } else if (m.t === 'bye') n.list = n.list.filter((x) => x.id !== from || x.id === n.id);
      else if (m.t === 'start') return begin4(n, m);
      else return;
      who4(n);
      return send4(n, { t: 'lobby', list: n.list });
    }
    if (m.t === 'lobby' && Array.isArray(m.list)) {
      n.owner = n.owner || from;
      n.list = m.list
        .slice(0, 4)
        .map((p) => ({ id: String(p.id), name: String(p.name).slice(0, 16) }));
      if (n.list.some((p) => p.id === n.id)) {
        $('f4text').textContent = 'Já estás na sala. À espera que comece…';
        who4(n);
      }
    } else if (m.t === 'full' && m.to === n.id) fail4('Esta sala já está cheia.');
    else if (m.t === 'closed') fail4('Quem criou a sala saiu. Pede um link novo.');
    else if (m.t === 'start') begin4(n, m);
    return;
  }
  const g = G4;
  if (!g || g.net !== n) return;
  const seat = n.ids.indexOf(from);
  if (seat < 0) return;
  if (m.t === 'gone') {
    const s = m.s ?? seat;
    if (g.seats[s].kind !== 'bot' && (s === seat || n.stale?.[s])) {
      if (s === n.seat) return;
      bot4(g, s);
    }
    return;
  }
  if (m.n !== g.f.ply || over4(g.f)) return;
  const t = g.f.turn,
    ok = t === seat || g.seats[t].kind === 'bot';
  if (m.t === 'mv' && ok && Array.isArray(m.p)) {
    const mv = moves4(g.f).find((x) => JSON.stringify(x.path) === JSON.stringify(m.p));
    if (!mv) return;
    if (typeof m.c === 'number') g.clk[t] = Math.max(0, Math.min(CLOCK_MS, m.c));
    g.at = Date.now();
    done4(g, mv);
  } else if (m.t === 'out' && (t === seat || g.clk[t] < 8000)) {
    g.f = flag4(g.f);
    g.last = null;
    g.sel = [];
    g.wait = false;
    delete g.late;
    after4(g);
  }
}
function begin4(n, m) {
  if (!Array.isArray(m.seats)) return;
  const seat = m.seats.findIndex((s) => s.id === n.id);
  if (seat < 0) return fail4('O jogo começou sem ti.');
  L4 = null;
  n.seat = seat;
  n.ids = m.seats.map((s) => s.id || '');
  n.seen = Date.now();
  start4(
    m.seats.map((s, i) => ({
      kind: i === seat ? 'me' : s.id ? 'net' : 'bot',
      name: String(s.name).slice(0, 20),
    })),
    seat,
    n,
  );
  beat4(G4);
}
function bot4(g, s) {
  const x = g.seats[s];
  x.kind = 'bot';
  toast(`${x.name} saiu. Um bot joga por ele.`);
  x.name += ' (bot)';
  g.wait = false;
  draw4();
  turn4(g);
}
// sinal de vida: quem estiver 45 s sem dar sinal passa a bot
async function beat4(g) {
  const n = g.net;
  while (G4 === g && !n.closed && !over4(g.f)) {
    try {
      const now = await dbCall(roomURL(n.room, '/p/' + n.seat), 'PUT', { '.sv': 'timestamp' }),
        all = (await dbCall(roomURL(n.room, '/p'))) || {};
      n.stale = {};
      for (let s = 0; s < 4; s++)
        if (g.seats[s].kind === 'net') {
          n.seenAt = n.seenAt || {};
          const last = all[s] || (n.seenAt[s] = n.seenAt[s] || now);
          if (now - last > 45000) {
            n.stale[s] = 1;
            if (driver4(g) || g.seats.findIndex((x) => x.kind !== 'bot') === s)
              send4(n, { t: 'gone', s });
          }
        }
    } catch {}
    await pause(9000);
  }
}
function leave4() {
  const g = G4;
  G4 = null;
  const n = g?.net;
  if (!n || n.closed) return;
  const alone = !g.seats.some((s) => s.kind === 'net');
  send4(n, { t: 'gone' });
  n.closed = true;
  n.es.close();
  if (alone) q4.then(() => dbCall(roomURL(n.room), 'DELETE').catch(() => {}));
}
function leaveLobby4() {
  const n = L4;
  L4 = null;
  if (!n) return;
  send4(n, { t: n.host ? 'closed' : 'bye' });
  n.closed = true;
  n.es?.close();
  if (n.host) setTimeout(() => dbCall(roomURL(n.room), 'DELETE').catch(() => {}), 8000);
}

// ---- botões ----

// corre no arranque, chamado pelo main.js
export function init() {
  every(() => {
    tick4();
    if (G4 && !$('f4game').hidden && !$('four').hidden) {
      plates4();
      fit4();
    }
    document.body.classList.toggle('infour', !$('four').hidden && !$('f4game').hidden);
  }, 250);
  q4 = Promise.resolve();
  setInterval(() => {
    const n = L4;
    if (!n) return;
    if ($('four').hidden) return leaveLobby4();
    // o nome do perfil pode chegar depois do login
    const name = NAME4();
    if (!name) return;
    if (n.host) {
      if (n.list[0].name !== name) {
        n.list[0].name = name;
        who4(n);
        send4(n, { t: 'lobby', list: n.list });
      }
    } else if (n.name !== name) {
      n.name = name;
      send4(n, { t: 'hello', name });
    }
  }, 500);
  addEventListener('pagehide', () => {
    const n = G4?.net || L4;
    if (!n || n.closed || (G4 && over4(G4.f))) return;
    fetch(roomURL(n.room, '/msgs'), {
      method: 'POST',
      keepalive: true,
      body: JSON.stringify({
        from: n.id,
        d: JSON.stringify({ t: G4 ? 'gone' : n.host ? 'closed' : 'bye' }),
      }),
    });
  });
  $('vsfour').onclick = () => {
    menu();
    view4('f4setup');
  };
  $('f4bots').onclick = () => local4(1);
  $('f4online').onclick = host4;
  $('f4here').onclick = () => {
    $('f4local').hidden = !$('f4local').hidden;
  };
  for (const b of $('f4local').querySelectorAll('button')) b.onclick = () => local4(+b.dataset.n);
  $('f4go').onclick = () => {
    const n = L4;
    if (!n?.host || n.going) return;
    n.going = true;
    // com 2 jogadores ficam frente a frente
    const seats = [0, 1, 2, 3].map((s) => {
      const p = n.list[[0, 2, 1, 3][s]];
      return p ? { id: p.id, name: p.name } : { name: 'Bot ' + (s || 4) };
    });
    send4(n, { t: 'start', seats }, () => {
      n.going = false;
      toast('Sem ligação. Tenta outra vez.');
    });
  };
  $('f4copy').onclick = async () => {
    const i = $('f4url');
    i.select();
    try {
      await navigator.clipboard.writeText(i.value);
    } catch {
      document.execCommand('copy');
    }
    $('f4copy').textContent = 'Copiado ✓';
  };
  $('f4again').onclick = () => G4?.again?.();
  $('f4quit').onclick = () => {
    const b = $('f4quit');
    if (G4?.spec) return $('livebtn').click();
    if (G4 && !over4(G4.f) && b.textContent !== 'Toca outra vez para sair') {
      b.textContent = 'Toca outra vez para sair';
      setTimeout(() => {
        b.textContent = 'Sair da partida';
      }, 3000);
      return;
    }
    menu();
  };
  if (invite.get('modo') === 'quatro' && invite.get('sala')) {
    const id = invite.get('sala');
    try {
      history.replaceState(null, '', location.pathname);
    } catch {}
    join4(id);
  }
}
