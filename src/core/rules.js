export const N = 8,
  DIRS = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ],
  PERM = 9999;
export const inside = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
export const dark = (r, c) => (r + c) % 2 === 0;
export const fwd = (col) => (col === 'w' ? -1 : 1);
export const other = (col) => (col === 'w' ? 'b' : 'w');
export const home = (col) => (col === 'w' ? N - 1 : 0);
export const last = (col) => (col === 'w' ? 0 : N - 1);
export const ownHalf = (col, r) => (col === 'w' ? r >= 4 : r <= 3);
export const man = (c) => ({ c, k: false, fx: {} });
export const has = (p, n) => p.fx[n] > 0;
const squares = () => {
  const l = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (dark(r, c)) l.push([r, c]);
  return l;
};
export const SQ = squares();
export function clone(s) {
  const cp = (o) => ({
    deck: [...o.deck],
    hand: [...o.hand],
    mana: o.mana,
    lost: o.lost,
    lostK: o.lostK,
    fx: { ...o.fx },
    turns: o.turns,
    played: [...o.played],
    ...(o.free && { free: { ...o.free } }),
    ...(o.once && { once: { ...o.once } }),
    ...(o.made && { made: [...o.made] }),
    ...(o.buffs && { buffs: o.buffs, used: { ...o.used }, gold: o.gold }),
  });
  return {
    b: s.b.map((row) => row.map((p) => p && { c: p.c, k: p.k, fx: { ...p.fx } })),
    turn: s.turn,
    quiet: s.quiet,
    walls: { ...s.walls },
    traps: { ...s.traps },
    boom: s.boom,
    pl: { w: cp(s.pl.w), b: cp(s.pl.b) },
  };
}
export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function draw(s, col, n = 1) {
  const P = s.pl[col];
  while (n-- > 0 && P.deck.length) P.hand.push(P.deck.pop());
}
export function newGame(deckW, deckB) {
  const b = Array.from({ length: N }, () => Array(N).fill(null));
  for (const [r, c] of SQ) {
    if (r < 3) b[r][c] = man('b');
    else if (r > 4) b[r][c] = man('w');
  }
  const pl = (d) => ({
    deck: shuffle([...d]),
    hand: [],
    mana: 1,
    lost: 0,
    lostK: 0,
    fx: {},
    turns: 0,
    played: [],
  });
  const s = { b, turn: 'w', quiet: 0, walls: {}, traps: {}, pl: { w: pl(deckW), b: pl(deckB) } };
  draw(s, 'w');
  draw(s, 'b');
  return s;
}
export const free = (s, r, c) => inside(r, c) && !s.b[r][c] && !s.walls[r + ',' + c];
const isKing = (p) => p.k || has(p, 'tempKing');
function captures(s, r, c) {
  const b = s.b,
    p = b[r][c],
    P = s.pl[p.c],
    out = [],
    king = isKing(p),
    reach = king && !has(p, 'heavy');
  const back = has(p, 'backCap') || P.fx.charge > 0;
  b[r][c] = null;
  (function go(r, c, path, taken) {
    let more = false;
    for (const [dr, dc] of DIRS) {
      if (!king && !back && dr !== fwd(p.c)) continue;
      let y = r + dr,
        x = c + dc;
      if (reach)
        while (free(s, y, x)) {
          y += dr;
          x += dc;
        }
      const t = inside(y, x) && b[y][x];
      if (!t || t.c === p.c || has(t, 'fort') || taken.some((q) => q[0] === y && q[1] === x))
        continue;
      let ly = y + dr,
        lx = x + dc;
      while (free(s, ly, lx)) {
        more = true;
        go(ly, lx, [...path, [ly, lx]], [...taken, [y, x]]);
        if (!reach) break;
        ly += dr;
        lx += dc;
      }
    }
    if (!more && taken.length) out.push({ path, taken });
  })(r, c, [[r, c]], []);
  b[r][c] = p;
  return out;
}
export function legalMoves(s) {
  const col = s.turn,
    P = s.pl[col];
  let caps = [],
    quiet = [];
  for (const [r, c] of SQ) {
    const p = s.b[r][c];
    if (!p || p.c !== col || has(p, 'frozen')) continue;
    if (!has(p, 'pacified') && !has(p, 'recruit') && !(P.fx.peace > 0))
      caps.push(...captures(s, r, c));
    const king = isKing(p);
    const add = (y, x) =>
      quiet.push({
        path: [
          [r, c],
          [y, x],
        ],
        taken: [],
      });
    for (const [dr, dc] of DIRS) {
      if (!king && !has(p, 'backStep') && dr !== fwd(p.c)) continue;
      let y = r + dr,
        x = c + dc;
      while (free(s, y, x)) {
        add(y, x);
        if (!king || has(p, 'heavy')) break;
        y += dr;
        x += dc;
      }
      if (
        P.fx.ghost > 0 &&
        !king &&
        inside(r + dr, c + dc) &&
        s.b[r + dr][c + dc]?.c === col &&
        free(s, r + 2 * dr, c + 2 * dc)
      )
        add(r + 2 * dr, c + 2 * dc);
    }
  }
  if (!caps.length) return quiet;
  if (P.fx.calm > 0) return [...caps, ...quiet];
  if (P.fx.anyCap > 0) return caps;
  const kings = (m) => m.taken.filter(([y, x]) => s.b[y][x].k).length;
  const n = Math.max(...caps.map((m) => m.taken.length));
  caps = caps.filter((m) => m.taken.length === n);
  const k = Math.max(...caps.map(kings));
  return caps.filter((m) => kings(m) === k);
}
export function kill(s, r, c) {
  const p = s.b[r][c];
  if (!p) return;
  const P = s.pl[p.c];
  P.lost++;
  if (p.k) P.lostK++;
  if (has(p, 'bounty')) P.mana += 2;
  s.b[r][c] = null;
  if (has(p, 'heir')) {
    const q = SQ.find(
      ([y, x]) => y === home(p.c) && free(s, y, x) && s.traps[y + ',' + x] === undefined,
    );
    if (q) s.b[q[0]][q[1]] = man(p.c);
  }
}
// fazer uma dama dá mana
const KING_MANA = 2;
export function crown(s) {
  for (let c = 0; c < N; c++)
    for (const col of ['w', 'b']) {
      const p = s.b[last(col)][c];
      if (p && p.c === col) {
        if (!p.k) s.pl[col].mana += KING_MANA;
        p.k = true;
        delete p.fx.recruit;
      }
    }
}
export function endTurn(s) {
  const col = s.turn;
  for (const row of s.b)
    for (const p of row)
      if (p) for (const k in p.fx) if (p.fx[k] < PERM && --p.fx[k] <= 0) delete p.fx[k];
  for (const k in s.walls) if (--s.walls[k] <= 0) delete s.walls[k];
  for (const c of ['w', 'b']) {
    const f = s.pl[c].fx;
    for (const k of ['charge', 'ghost', 'calm', 'anyCap', 'peace', 'extra', 'loot', 'mimic'])
      if (f[k] > 0 && --f[k] <= 0) delete f[k];
  }
  s.pl[col].turns++;
  s.turn = other(col);
  const P = s.pl[s.turn];
  if (P.fx.invest) {
    P.mana += 2;
    delete P.fx.invest;
  }
  if (P.turns > 0) draw(s, s.turn);
}
export function applyMove(s0, m) {
  const s = clone(s0),
    col = s.turn,
    P = s.pl[col];
  const [r, c] = m.path[0],
    [y, x] = m.path[m.path.length - 1];
  const p = s.b[r][c],
    wasKing = p.k;
  s.b[r][c] = null;
  s.b[y][x] = p;
  let bombed = false;
  for (const [a, d] of m.taken) {
    const t = s.b[a][d];
    if (has(t, 'shield')) {
      delete t.fx.shield;
      continue;
    }
    if (has(t, 'bomb')) bombed = true;
    kill(s, a, d);
    P.mana += 1 + (P.fx.loot > 0 ? 2 : 0);
    delete P.fx.loot;
  }
  const trap = s.traps[y + ',' + x];
  if (trap && trap !== col) {
    bombed = true;
    delete s.traps[y + ',' + x];
    s.boom = { r: y, c: x, by: col, n: (s.boom?.n || 0) + 1 };
  }
  if (bombed) kill(s, y, x);
  else if (y === last(col)) {
    if (!p.k) P.mana += KING_MANA;
    p.k = true;
    delete p.fx.recruit;
  }
  s.quiet = wasKing && !m.taken.length ? s.quiet + 1 : 0;
  if (P.fx.extra > 0) {
    delete P.fx.extra;
    if (legalMoves(s).length) return s;
  }
  endTurn(s);
  return s;
}
// quem não pode mover: passa se estiver preso por cartas, caso contrário perde
export const stuckByCards = (s) =>
  Object.keys(s.walls).length > 0 ||
  s.pl[s.turn].fx.peace > 0 ||
  SQ.some(([r, c]) => {
    const p = s.b[r][c];
    return p && p.c === s.turn && (has(p, 'frozen') || has(p, 'pacified'));
  });
export function result(s) {
  if (s.timeout) return s.timeout;
  const alive = (col) => SQ.some(([r, c]) => s.b[r][c]?.c === col);
  if (!alive(s.turn)) return other(s.turn);
  if (!alive(other(s.turn))) return s.turn;
  if (!legalMoves(s).length && !stuckByCards(s)) return other(s.turn);
  if (s.quiet >= 40) return 'draw';
  return null;
}
