import { SQ, applyMove, clone, endTurn, has, legalMoves, shuffle, stuckByCards } from './rules.js';
import { CARDS, canPlay, outcomes, playCard, randomTargets, targets } from './cards.js';

function evaluate(s, me) {
  let v = 0;
  for (const [r, c] of SQ) {
    const p = s.b[r][c];
    if (!p) continue;
    let x = p.k ? 300 : 100 + (p.c === 'w' ? 7 - r : r) * 4;
    if (c === 0 || c === 7) x += 6;
    if (has(p, 'shield')) x += 50;
    if (has(p, 'bomb')) x += 40;
    if (has(p, 'fort')) x += 20;
    if (has(p, 'backCap')) x += 20;
    if (has(p, 'backStep')) x += 8;
    if (has(p, 'bounty')) x += 15;
    if (has(p, 'frozen') || has(p, 'pacified')) x -= 15;
    if (has(p, 'heavy')) x -= 60;
    if (has(p, 'recruit')) x -= 30;
    if (has(p, 'heir')) x += 40;
    v += p.c === me ? x : -x;
  }
  for (const c of ['w', 'b']) {
    const P = s.pl[c];
    v += (c === me ? 1 : -1) * (P.mana * 15 + P.hand.length * 12 + (P.fx.invest ? 28 : 0));
  }
  for (const k in s.traps) if (s.traps[k] === me) v += 18;
  return v;
}
// depth e ms: até onde pensa; noise: quanto baralha jogadas parecidas; slip: vezes em que joga à sorte
// look e aim: o mesmo para as cartas (profundidade e alvos que experimenta)
const SKILL = {
  muitofacil: { depth: 1, ms: 200, noise: 90, slip: 0.45, look: 1, aim: 3 },
  facil: { depth: 2, ms: 300, noise: 35, slip: 0.18, look: 1, aim: 8 },
  normal: { depth: 4, ms: 500, noise: 10, slip: 0.07, look: 1, aim: 12 },
  dificil: { depth: 7, ms: 800, noise: 3, slip: 0, look: 2, aim: 24 },
  mestre: { depth: 40, ms: 1600, noise: 1, slip: 0, look: 8, aim: 60 },
};
const skill = (level) => SKILL[level] || SKILL.normal;
const WIN = 1e5;
const timer = (ms) => ({ n: 0, stop: performance.now() + ms, good: new Map() });
const idMove = (m) => {
  const [r, c] = m.path[0],
    [y, x] = m.path[m.path.length - 1];
  return (((r * 8 + c) * 8 + y) * 8 + x) * 2 + (m.taken.length ? 1 : 0);
};
function search(s, depth, a, b, me, ctx) {
  if (!(++ctx.n & 255) && performance.now() > ctx.stop) throw ctx;
  const moves = legalMoves(s);
  if (!SQ.some(([r, c]) => s.b[r][c]?.c === s.turn) || (!moves.length && !stuckByCards(s)))
    return (s.turn === me ? -1 : 1) * (WIN + depth);
  if (s.quiet >= 40) return 0;
  if (depth <= 0 && (!moves[0]?.taken.length || depth < -6)) return evaluate(s, me);
  if (!moves.length) {
    const n = clone(s);
    endTurn(n);
    return search(n, depth - 1, a, b, me, ctx);
  }
  // primeiro as jogadas que já cortaram noutros ramos: poupa muito tempo
  if (depth > 1 && moves.length > 1) {
    const rank = (m) => ctx.good.get(idMove(m)) || 0;
    moves.sort((x, y) => rank(y) - rank(x));
  }
  const max = s.turn === me;
  let best = max ? -Infinity : Infinity;
  for (const m of moves) {
    const v = search(applyMove(s, m), depth - 1, a, b, me, ctx);
    if (max) {
      best = Math.max(best, v);
      a = Math.max(a, v);
    } else {
      best = Math.min(best, v);
      b = Math.min(b, v);
    }
    if (a >= b) {
      if (depth > 0) ctx.good.set(idMove(m), (ctx.good.get(idMove(m)) || 0) + depth * depth);
      break;
    }
  }
  return best;
}
// o bot não vê as armadilhas do adversário
function blind(s) {
  const n = clone(s);
  for (const k in n.traps) if (n.traps[k] !== s.turn) delete n.traps[k];
  return n;
}
const anyOf = (l) => l[(Math.random() * l.length) | 0];
export function bestMove(s, level) {
  const { depth, ms, noise, slip } = skill(level),
    me = s.turn,
    v = blind(s),
    ctx = timer(ms),
    l = shuffle(legalMoves(s));
  if (l.length < 2) return l[0];
  if (Math.random() < slip) return anyOf(l);
  let roots = l.map((m) => ({ m, n: applyMove(v, m), luck: Math.random() * noise }));
  let best = roots[0];
  try {
    for (let d = 1; d <= depth; d++) {
      let top = -Infinity,
        lead = roots[0];
      for (const r of roots) {
        const x = search(r.n, d - 1, top - noise, Infinity, me, ctx) + r.luck;
        if (x > top) {
          top = x;
          lead = r;
        }
      }
      best = lead;
      if (Math.abs(top) > WIN - 100) break;
      // a melhor primeiro: a volta seguinte corta mais cedo
      roots = [lead, ...roots.filter((r) => r !== lead)];
    }
  } catch (e) {
    if (e !== ctx) throw e;
  }
  return best.m;
}
// cartas de compra: valor fixo, para não espreitar o baralho
const DRAWS = ['Estudo', 'Reciclar', 'Carteirista', 'Dobro ou nada', 'Biblioteca', 'Arquivista'];
export function choosePlay(s, level) {
  const { ms, look, aim, slip } = skill(level),
    P = s.pl[s.turn],
    me = s.turn;
  if (P.mana < 1) return null;
  const can = P.hand.map((i, h) => ({ i, h })).filter(({ i }) => canPlay(s, i));
  if (!can.length) return null;
  // distraído: esquece-se das cartas ou joga uma qualquer
  if (Math.random() < slip) {
    if (Math.random() < 0.5) return null;
    const { i, h } = anyOf(can),
      ch = randomTargets(s, i);
    return ch && { h, ch, card: i };
  }
  const seen = blind(s),
    tried = new Set(),
    ctx = timer(ms);
  let plays = [];
  for (const { i, h } of can) {
    if (tried.has(i)) continue;
    tried.add(i);
    let combos = [[]];
    for (let k = 0; k < CARDS[i][2].length; k++)
      combos = combos.flatMap((ch) => targets(s, i, ch).map((q) => [...ch, q]));
    const name = CARDS[i][0],
      g = CARDS[i][4];
    for (const ch of shuffle(combos).slice(0, aim))
      plays.push({
        h,
        ch,
        card: i,
        // cada resultado possível nos jogos de sorte
        ends: DRAWS.includes(name)
          ? null
          : (g?.game ? outcomes(g) : [null]).map((r) => playCard(seen, h, ch, r)),
        bonus: name === 'Reciclar' ? 0 : 15,
      });
  }
  const worth = (n, d) => search(n, d, -Infinity, Infinity, me, ctx);
  let best = null;
  try {
    for (let d = Math.min(2, look); d <= look; d++) {
      const base = worth(seen, d);
      for (const p of plays)
        p.x = p.ends ? p.ends.reduce((t, n) => t + worth(n, d), 0) / p.ends.length : base + p.bonus;
      plays.sort((a, b) => b.x - a.x);
      best = plays[0]?.x > base + 12 ? plays[0] : null;
      // só as mais prometedoras merecem mais tempo
      plays = plays.slice(0, 8);
    }
  } catch (e) {
    if (e !== ctx) throw e;
  }
  return best && { h: best.h, ch: best.ch, card: best.card };
}
