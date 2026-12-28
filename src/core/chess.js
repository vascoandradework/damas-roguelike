/* Xadrez: regras completas e bot, sem browser.
   Casas de 0 (a8) a 63 (h1). Peças: 1 peão, 2 cavalo, 3 bispo, 4 torre, 5 dama, 6 rei; +8 nas pretas.
   Lados: 0 brancas, 1 pretas. Roques em bits: 1 K, 2 Q, 4 k, 8 q. */
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LETTERS = '.PNBRQK..pnbrqk',
  PT = ['', '', 'C', 'B', 'T', 'D', 'R'];
export const kind = (p) => p & 7,
  side = (p) => p >> 3,
  sq = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));

// destinos já calculados: saltos do cavalo e do rei, e raios para as outras peças
const ROOK = [
    [-1, 0],
    [0, 1],
    [1, 0],
    [0, -1],
  ],
  BISHOP = [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ],
  JUMP = [
    [-2, -1],
    [-2, 1],
    [-1, 2],
    [1, 2],
    [2, 1],
    [2, -1],
    [1, -2],
    [-1, -2],
  ];
const ray = (i, [dr, dc], far) => {
  const out = [];
  let r = (i >> 3) + dr,
    c = (i & 7) + dc;
  while (r >= 0 && r < 8 && c >= 0 && c < 8) {
    out.push(r * 8 + c);
    if (!far) break;
    r += dr;
    c += dc;
  }
  return out;
};
const table = (dirs, far) =>
  Array.from({ length: 64 }, (_, i) => dirs.map((d) => ray(i, d, far)).filter((x) => x.length));
const KNIGHT = table(JUMP).map((x) => x.flat()),
  KING = table([...ROOK, ...BISHOP]).map((x) => x.flat()),
  STRAIGHT = table(ROOK, true),
  DIAGONAL = table(BISHOP, true),
  ALL = STRAIGHT.map((x, i) => [...x, ...DIAGONAL[i]]);
// roques que se perdem quando algo sai ou chega a esta casa
const KEEP = Array(64).fill(15);
KEEP[60] = 12;
KEEP[56] = 13;
KEEP[63] = 14;
KEEP[4] = 3;
KEEP[0] = 7;
KEEP[7] = 11;

// devolve null se o texto não for uma posição válida (também chega pela rede)
export function fromFen(fen) {
  const [rows, turn, castle, ep, half] = String(fen).split(' '),
    b = [];
  for (const ch of rows.replaceAll('/', '')) {
    if (ch >= '1' && ch <= '8') for (let k = 0; k < +ch; k++) b.push(0);
    else {
      const p = ch === '.' ? -1 : LETTERS.indexOf(ch);
      if (p < 1) return null;
      b.push(p);
    }
  }
  if (b.length !== 64 || b.filter((p) => p === 6).length !== 1) return null;
  if (b.filter((p) => p === 14).length !== 1) return null;
  let c = 0;
  for (const [k, ch] of [...'KQkq'].entries()) if (castle?.includes(ch)) c |= 1 << k;
  const e = /^[a-h][36]$/.test(ep) ? 'abcdefgh'.indexOf(ep[0]) + 8 * (8 - +ep[1]) : -1;
  return { b, t: turn === 'b' ? 1 : 0, c, e, h: +half || 0 };
}
export function toFen(s) {
  let out = '';
  for (let r = 0; r < 8; r++) {
    let gap = 0;
    for (let c = 0; c < 8; c++) {
      const p = s.b[r * 8 + c];
      if (!p) {
        gap++;
        continue;
      }
      out += (gap || '') + LETTERS[p];
      gap = 0;
    }
    out += (gap || '') + (r < 7 ? '/' : '');
  }
  const c = [...'KQkq'].filter((_, k) => s.c & (1 << k)).join('') || '-';
  return `${out} ${s.t ? 'b' : 'w'} ${c} ${s.e < 0 ? '-' : sq(s.e)} ${s.h}`;
}

export function attacked(b, i, by) {
  const o = by << 3;
  for (const j of KNIGHT[i]) if (b[j] === (o | 2)) return true;
  for (const j of KING[i]) if (b[j] === (o | 6)) return true;
  for (const [rays, a] of [
    [STRAIGHT[i], o | 4],
    [DIAGONAL[i], o | 3],
  ])
    for (const x of rays)
      for (const j of x) {
        const p = b[j];
        if (!p) continue;
        if (p === a || p === (o | 5)) return true;
        break;
      }
  // peões: os brancos atacam para cima, os pretos para baixo
  const r = by ? i - 8 : i + 8,
    c = i & 7;
  return r >= 0 && r < 64 && ((c > 0 && b[r - 1] === (o | 1)) || (c < 7 && b[r + 1] === (o | 1)));
}
export const inCheck = (s, t = s.t) => attacked(s.b, s.b.indexOf((t << 3) | 6), t ^ 1);

// jogadas sem confirmar se o próprio rei fica em xeque
function pseudo(s, loud) {
  const { b, t } = s,
    o = t << 3,
    out = [];
  const add = (f, to, x) => {
    if (!loud || x) out.push({ f, t: to, p: 0, x });
  };
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || side(p) !== t) continue;
    const k = kind(p);
    if (k === 1) {
      const d = t ? 8 : -8,
        last = t ? 7 : 0;
      const pawn = (to, x) => {
        if (to >> 3 === last)
          for (const p of loud ? [5] : [5, 4, 3, 2]) out.push({ f: i, t: to, p, x });
        else add(i, to, x);
      };
      if (!b[i + d]) {
        pawn(i + d, 0);
        if (i >> 3 === (t ? 1 : 6) && !b[i + 2 * d]) add(i, i + 2 * d, 0);
      }
      for (const dc of [-1, 1]) {
        const c = (i & 7) + dc,
          to = i + d + dc;
        if (c < 0 || c > 7) continue;
        if (b[to] && side(b[to]) !== t) pawn(to, b[to]);
        else if (to === s.e) add(i, to, (t ? 0 : 8) | 1);
      }
    } else if (k === 2 || k === 6) {
      for (const j of (k === 2 ? KNIGHT : KING)[i]) if (!b[j] || side(b[j]) !== t) add(i, j, b[j]);
      const home = t ? 4 : 60;
      if (k !== 6 || loud || i !== home || !((s.c >> (t * 2)) & 3) || attacked(b, i, t ^ 1))
        continue;
      if (
        s.c & (1 << (t * 2)) &&
        b[i + 3] === (o | 4) &&
        !b[i + 1] &&
        !b[i + 2] &&
        !attacked(b, i + 1, t ^ 1)
      )
        add(i, i + 2, 0);
      if (
        s.c & (2 << (t * 2)) &&
        b[i - 4] === (o | 4) &&
        !b[i - 1] &&
        !b[i - 2] &&
        !b[i - 3] &&
        !attacked(b, i - 1, t ^ 1)
      )
        add(i, i - 2, 0);
    } else
      for (const x of (k === 3 ? DIAGONAL : k === 4 ? STRAIGHT : ALL)[i])
        for (const j of x) {
          if (!b[j]) {
            add(i, j, 0);
            continue;
          }
          if (side(b[j]) !== t) add(i, j, b[j]);
          break;
        }
  }
  return out;
}
export function step(s, m) {
  const b = s.b.slice(),
    p = b[m.f],
    k = kind(p);
  b[m.f] = 0;
  b[m.t] = m.p ? (s.t << 3) | m.p : p;
  let e = -1;
  if (k === 1) {
    if (m.t === s.e) b[m.t + (s.t ? -8 : 8)] = 0;
    if (Math.abs(m.t - m.f) === 16) e = (m.t + m.f) >> 1;
  } else if (k === 6 && Math.abs(m.t - m.f) === 2) {
    const right = m.t > m.f;
    b[right ? m.t + 1 : m.t - 2] = 0;
    b[right ? m.t - 1 : m.t + 1] = (s.t << 3) | 4;
  }
  return { b, t: s.t ^ 1, c: s.c & KEEP[m.f] & KEEP[m.t], e, h: k === 1 || m.x ? 0 : s.h + 1 };
}
export const legal = (s) => pseudo(s).filter((m) => !inCheck(step(s, m), s.t));

// ---- partida: posição, jogadas feitas e fim ----
// a captura en passant só conta para a repetição se puder mesmo ser feita
const keyOf = (s, l) => {
  const ep = s.e >= 0 && l.some((m) => m.t === s.e && kind(s.b[m.f]) === 1);
  return toFen(ep ? s : { ...s, e: -1 }).replace(/ \d+$/, '');
};
export function newChess(fen = START) {
  const s = fromFen(fen);
  return { s, san: [], last: null, seen: { [keyOf(s, legal(s))]: 1 }, end: null };
}
// notação portuguesa: R, D, T, B, C
export function sanOf(s, m, l = legal(s)) {
  const p = s.b[m.f],
    k = kind(p),
    n = step(s, m);
  let out;
  if (k === 6 && Math.abs(m.t - m.f) === 2) out = m.t > m.f ? 'O-O' : 'O-O-O';
  else {
    let from = '';
    if (k === 1) from = m.x ? sq(m.f)[0] : '';
    else {
      const twins = l.filter((o) => o.t === m.t && o.f !== m.f && s.b[o.f] === p);
      if (twins.length) {
        const col = twins.some((o) => (o.f & 7) === (m.f & 7)),
          row = twins.some((o) => o.f >> 3 === m.f >> 3);
        from = !col ? sq(m.f)[0] : !row ? sq(m.f)[1] : sq(m.f);
      }
    }
    out = PT[k] + from + (m.x ? 'x' : '') + sq(m.t) + (m.p ? '=' + PT[m.p] : '');
  }
  return out + (inCheck(n) ? (legal(n).length ? '+' : '#') : '');
}
// só rei, rei e uma peça menor, ou só bispos todos na mesma cor de casa
export function deadDraw(b) {
  const l = [];
  for (let i = 0; i < 64; i++) if (b[i] && kind(b[i]) !== 6) l.push([kind(b[i]), i]);
  if (l.some(([k]) => k !== 2 && k !== 3)) return false;
  if (l.length < 2) return true;
  const shade = ([, i]) => ((i >> 3) + i) & 1;
  return l.every((x) => x[0] === 3 && shade(x) === shade(l[0]));
}
export function playChess(f, m) {
  const san = sanOf(f.s, m),
    s = step(f.s, m),
    l = legal(s),
    key = keyOf(s, l),
    seen = { ...f.seen, [key]: (f.seen[key] || 0) + 1 };
  let end = null;
  if (!l.length)
    end = inCheck(s) ? { res: f.s.t, why: 'Xeque-mate.' } : { res: 'draw', why: 'Rei afogado.' };
  else if (deadDraw(s.b)) end = { res: 'draw', why: 'Não há peças para dar mate.' };
  else if (seen[key] >= 3) end = { res: 'draw', why: 'A posição repetiu-se 3 vezes.' };
  else if (s.h >= 100) end = { res: 'draw', why: '50 jogadas sem capturas nem peões.' };
  return { s, san: [...f.san, san], last: [m.f, m.t], seen, end };
}
// sem tempo perde, a não ser que o adversário só tenha o rei
export function flagChess(f) {
  const w = f.s.t ^ 1,
    alone = !f.s.b.some((p) => p && side(p) === w && kind(p) !== 6);
  return {
    ...f,
    end: alone
      ? { res: 'draw', why: 'Acabou o tempo, mas só restava o rei.' }
      : { res: w, why: 'Acabou o tempo.' },
  };
}

// ---- bot ----
export const VALUE = [0, 100, 320, 330, 500, 900, 0];
// bónus por casa, visto do lado das brancas
const PST = [
  [],
  [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5,
    10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20,
    -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  ...[
    [-20, 5, 18],
    [-10, 5, 10],
  ].map(([edge, mid, top]) =>
    Array.from({ length: 64 }, (_, i) => {
      const d = Math.min(i >> 3, 7 - (i >> 3), i & 7, 7 - (i & 7));
      return [edge, mid, top, top + 2][d] - (i > 55 ? 10 : 0);
    }),
  ),
  Array.from({ length: 64 }, (_, i) => (i >> 3 === 1 ? 12 : i === 59 || i === 60 ? 5 : 0)),
  Array.from({ length: 64 }, (_, i) =>
    Math.min(i >> 3, 7 - (i >> 3), i & 7, 7 - (i & 7)) ? 4 : -6,
  ),
];
const KING_SAFE = Array.from({ length: 64 }, (_, i) =>
    i > 55 ? [20, 30, 10, 0, 0, 10, 30, 20][i & 7] : i > 47 ? -5 : -35,
  ),
  KING_OUT = Array.from(
    { length: 64 },
    (_, i) => 12 * Math.min(i >> 3, 7 - (i >> 3), i & 7, 7 - (i & 7)) - 15,
  );
// pontos do lado que tem a vez
function score(s) {
  const v = [0, 0],
    heavy = [0, 0],
    kings = [0, 0];
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p) continue;
    const k = p & 7,
      t = p >> 3,
      at = t ? i ^ 56 : i;
    if (k === 6) kings[t] = at;
    else {
      v[t] += VALUE[k] + PST[k][at];
      if (k > 1) heavy[t] += VALUE[k];
    }
  }
  for (const t of [0, 1]) v[t] += (heavy[t ^ 1] > 1300 ? KING_SAFE : KING_OUT)[kings[t]];
  // final ganho: empurra o rei sozinho para o canto e aproxima o outro
  for (const t of [0, 1])
    if (heavy[t] >= 500 && !heavy[t ^ 1]) {
      const a = kings[t],
        z = kings[t ^ 1] ^ 56;
      v[t] -= 2 * KING_OUT[z];
      v[t] += 4 * (14 - Math.abs((a >> 3) - (z >> 3)) - Math.abs((a & 7) - (z & 7)));
    }
  return v[s.t] - v[s.t ^ 1];
}
const MATE = 1e5;
const rank = (s, m) => (m.x ? 1000 + VALUE[m.x & 7] * 10 - VALUE[s.b[m.f] & 7] : 0) + VALUE[m.p];
const sorted = (s, l) => l.map((m) => [rank(s, m), m]).sort((a, b) => b[0] - a[0]);
function quiet(s, a, z, ctx) {
  if (!(++ctx.n & 1023) && ctx.now() > ctx.stop) throw ctx;
  const v = score(s);
  if (v >= z) return v;
  let best = v;
  a = Math.max(a, v);
  for (const [, m] of sorted(s, pseudo(s, true))) {
    if (m.x && v + VALUE[m.x & 7] + VALUE[m.p] + 150 < a) continue;
    const n = step(s, m);
    if (inCheck(n, s.t)) continue;
    const w = -quiet(n, -z, -a, ctx);
    if (w > best) best = w;
    if (w > a) a = w;
    if (a >= z) break;
  }
  return best;
}
function search(s, d, a, z, ply, ctx) {
  const check = inCheck(s);
  if (check) d++;
  if (d <= 0) return quiet(s, a, z, ctx);
  if (!(++ctx.n & 1023) && ctx.now() > ctx.stop) throw ctx;
  if (s.h >= 100) return 0;
  let best = -Infinity;
  for (const [, m] of sorted(s, pseudo(s))) {
    const n = step(s, m);
    if (inCheck(n, s.t)) continue;
    const v = -search(n, d - 1, -z, -a, ply + 1, ctx);
    if (v > best) best = v;
    if (v > a) a = v;
    if (a >= z) break;
  }
  return best === -Infinity ? (check ? ply - MATE : 0) : best;
}
// fácil vê uma jogada e engana-se às vezes; normal e difícil aprofundam até acabar o tempo
export const LEVELS = {
  facil: { depth: 1, ms: 150, noise: 120 },
  normal: { depth: 2, ms: 350, noise: 25 },
  dificil: { depth: 6, ms: 900, noise: 6 },
};
export function botMove(f, level = 'normal') {
  const { depth, ms, noise } = LEVELS[level] || LEVELS.normal,
    now = () => performance.now(),
    ctx = { n: 0, now, stop: now() + ms },
    s = f.s;
  const l = legal(s);
  let roots = sorted(s, l).map(([, m]) => ({
    m,
    n: step(s, m),
    luck: Math.random() * noise,
    v: 0,
  }));
  if (roots.length < 2) return roots[0]?.m;
  // repetir uma posição pela terceira vez é empate
  for (const r of roots) r.rep = (f.seen[keyOf(r.n, legal(r.n))] || 0) >= 2;
  let best = roots[0];
  try {
    for (let d = 1; d <= depth; d++) {
      let top = -Infinity,
        lead = null;
      for (const r of roots) {
        const v = (r.rep ? 0 : -search(r.n, d - 1, -Infinity, noise - top, 1, ctx)) + r.luck;
        r.v = v;
        if (v > top) {
          top = v;
          lead = r;
        }
      }
      best = lead;
      if (top > MATE - 100) break;
      // a melhor primeiro: a volta seguinte corta mais cedo
      roots = [lead, ...roots.filter((r) => r !== lead)];
    }
  } catch (e) {
    if (e !== ctx) throw e;
  }
  return best.m;
}
