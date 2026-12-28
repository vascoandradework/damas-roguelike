import { DIRS } from './rules.js';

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
export const in4 = (r, c) =>
  r >= 0 && c >= 0 && r < Q4 && c < Q4 && !((r < 2 || r > 9) && (c < 2 || c > 9));
const SQ4 = [];
for (let r = 0; r < Q4; r++)
  for (let c = 0; c < Q4; c++) if (in4(r, c) && (r + c) % 2) SQ4.push([r, c]);
const ahead4 = (s) => DIRS.filter(([a, b]) => a * FWD4[s][0] + b * FWD4[s][1] === 1),
  AHEAD4 = [0, 1, 2, 3].map(ahead4);
export function new4() {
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
export function moves4(f, s = f.turn) {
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
export const count4 = (f, s) => SQ4.reduce((n, [r, c]) => n + (f.b[r][c]?.s === s), 0);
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
export function apply4(f0, m) {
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
export function flag4(f0) {
  const f = clone4(f0);
  f.ply++;
  f.note = '';
  drop4(f, f.turn, 'sem tempo');
  return next4(f);
}
// ---- bot: conta que cada um joga para si ----
// pontos de cada lugar
function eval4(f) {
  const own = [0, 0, 0, 0];
  for (const [r, c] of SQ4) {
    const p = f.b[r][c];
    if (!p) continue;
    const [a, b] = FWD4[p.s],
      go = a ? (a < 0 ? 11 - r : r) : b < 0 ? 11 - c : c;
    own[p.s] += p.k ? 290 : 100 + go * 3 + (go < 1 ? 6 : 0);
  }
  const all = own[0] + own[1] + own[2] + own[3],
    last = left4(f).length === 1;
  return own.map((x, s) => x - (all - x) * 0.42 + (f.alive[s] ? (last ? 5000 : 0) : -900));
}
function search4(f, d, ctx) {
  if (!(++ctx.n & 255) && performance.now() > ctx.stop) throw ctx;
  if (over4(f)) return eval4(f);
  const l = moves4(f);
  if (d <= 0 && (!l[0].taken.length || d < -4)) return eval4(f);
  let best = null;
  for (const m of l) {
    const v = search4(apply4(f, m), d - 1, ctx);
    if (!best || v[f.turn] > best[f.turn]) best = v;
  }
  return best;
}
// o mesmo que no 1x1: até onde pensa, quanto baralha jogadas parecidas e quantas vezes joga à sorte
const SKILL4 = {
  muitofacil: { depth: 1, ms: 200, noise: 90, slip: 0.45 },
  facil: { depth: 1, ms: 300, noise: 25, slip: 0.15 },
  normal: { depth: 2, ms: 500, noise: 7, slip: 0.04 },
  dificil: { depth: 4, ms: 800, noise: 4, slip: 0 },
  mestre: { depth: 30, ms: 1600, noise: 1, slip: 0 },
};
export function best4(f, level) {
  const { depth, ms, noise, slip } = SKILL4[level] || SKILL4.normal,
    ctx = { n: 0, stop: performance.now() + ms },
    l = moves4(f);
  if (l.length === 1) return l[0];
  if (Math.random() < slip) return l[(Math.random() * l.length) | 0];
  let roots = l.map((m) => ({ m, n: apply4(f, m), luck: Math.random() * noise })),
    best = roots[0];
  try {
    for (let d = 1; d <= depth; d++) {
      let top = -1e9,
        lead = roots[0];
      for (const r of roots) {
        const v = search4(r.n, d - 1, ctx)[f.turn] + r.luck;
        if (v > top) {
          top = v;
          lead = r;
        }
      }
      best = lead;
      roots = [lead, ...roots.filter((r) => r !== lead)];
    }
  } catch (e) {
    if (e !== ctx) throw e;
  }
  return best.m;
}
