import { SQ, applyMove, clone, endTurn, has, legalMoves, shuffle, stuckByCards } from './rules.js';
import { CARDS, canPlay, outcomes, playCard, targets } from './cards.js';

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
function search(s, depth, a, b, me) {
  const moves = legalMoves(s);
  if (!SQ.some(([r, c]) => s.b[r][c]?.c === s.turn) || (!moves.length && !stuckByCards(s)))
    return (s.turn === me ? -1 : 1) * (1e5 + depth);
  if (depth <= 0 && (!moves[0]?.taken.length || depth < -4)) return evaluate(s, me);
  if (!moves.length) {
    const n = clone(s);
    endTurn(n);
    return search(n, depth - 1, a, b, me);
  }
  const max = s.turn === me;
  let best = max ? -Infinity : Infinity;
  for (const m of moves) {
    const v = search(applyMove(s, m), depth - 1, a, b, me);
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
// o bot não vê as armadilhas do adversário
function blind(s) {
  const n = clone(s);
  for (const k in n.traps) if (n.traps[k] !== s.turn) delete n.traps[k];
  return n;
}
export function bestMove(s, depth) {
  const me = s.turn,
    v = blind(s);
  let best = null,
    score = -Infinity;
  for (const m of legalMoves(s)) {
    const x = search(applyMove(v, m), depth - 1, -Infinity, Infinity, me) + Math.random() * 4;
    if (x > score) {
      score = x;
      best = m;
    }
  }
  return { move: best, score };
}
const value = (s, d) =>
  legalMoves(s).length ? bestMove(s, d).score : search(s, d, -Infinity, Infinity, s.turn);
export function choosePlay(s) {
  if (s.pl[s.turn].mana < 1) return null;
  const base = value(s, 2);
  let best = null,
    score = base + 12,
    tried = new Set();
  s.pl[s.turn].hand.forEach((i, h) => {
    if (tried.has(i) || !canPlay(s, i)) return;
    tried.add(i);
    const n = CARDS[i][2].length;
    let combos = [[]];
    for (let k = 0; k < n; k++)
      combos = combos.flatMap((ch) => targets(s, i, ch).map((q) => [...ch, q]));
    if (combos.length > 16) combos = shuffle(combos).slice(0, 16);
    // cartas de compra: valor fixo, para não espreitar o baralho
    const cards = [
      'Estudo',
      'Reciclar',
      'Carteirista',
      'Dobro ou nada',
      'Biblioteca',
      'Arquivista',
    ].includes(CARDS[i][0]);
    for (const ch of combos) {
      const g = CARDS[i][4],
        runs = g?.game ? outcomes(g) : [null];
      const x = cards
        ? base + (CARDS[i][0] === 'Reciclar' ? 0 : 15)
        : runs.reduce((t, r) => t + value(playCard(blind(s), h, ch, r), 2), 0) / runs.length;
      if (x > score) {
        score = x;
        best = { h, ch, card: i };
      }
    }
  });
  return best;
}
