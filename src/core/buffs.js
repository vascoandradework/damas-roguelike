import {
  CARDS,
  COST,
  TIER,
  anyOf,
  at,
  baseOf,
  copyOf,
  foe,
  idOf,
  isCopy,
  lacks,
  replay,
  spawnMany,
  steal,
} from './cards.js';
import { PERM, crown, draw, other } from './rules.js';

/* buffs: melhorias presas a uma carta até a run acabar. id: [nome, ícone, raridade, descrição] */
export const BUFFS = {
  polida: ['Polida', '💠', 1, 'Custa 1 de mana a menos (mínimo 1).'],
  reciclada: ['Reciclada', '♻️', 1, 'Depois de jogada, volta para o fundo do baralho.'],
  madrugadora: ['Madrugadora', '🌅', 1, 'Vem sempre na tua mão inicial.'],
  curiosa: ['Curiosa', '🔎', 1, 'Quando a jogas, compras 1 carta.'],
  dourada: ['Dourada', '🪙', 1, 'Jogá-la num combate que ganhes dá +10 moedas.'],
  trevo: ['Trevo', '🍀', 1, 'Moeda com 75% a teu favor, ou +1 no dado.'],
  blindada: ['Blindada', '🛡️', 2, 'A tua peça escolhida ganha também escudo.'],
  gelida: ['Gélida', '❄️', 2, 'Congela também 1 peça inimiga ao acaso.'],
  vampira: ['Vampira', '🦇', 2, 'O adversário perde 1 de mana e tu ganhas 1.'],
  ladra: ['Ladra', '🗝️', 2, 'Roubas 1 carta ao acaso da mão do adversário.'],
  negativa: ['Negativa', '🌑', 2, 'Não conta para o limite de 15 cartas do baralho.'],
  eco: ['Eco', '🔁', 3, '1 vez por combate, volta à tua mão depois de jogada.'],
  fantasma: ['Fantasma', '👻', 3, '1 vez por combate, custa 0 de mana.'],
  recrutadora: ['Recrutadora', '🚩', 3, '1 vez por combate, nasce uma peça tua na última linha.'],
  holografica: [
    'Holográfica',
    '🌈',
    3,
    'O efeito acontece 2 vezes, na segunda com alvos ao acaso.',
  ],
};
// quais buffs fazem sentido em cada carta
export function buffFits(id, i) {
  const [, desc, steps, , g] = CARDS[i];
  if (id === 'trevo') return g?.game === 'coin' || g?.game === 'dice';
  if (id === 'blindada') return steps.length > 0 && /peças? tuas?|tuas? peças?/i.test(desc);
  if (id === 'polida') return COST[i] > 1;
  return true;
}
export function costOf(s, col, i) {
  const P = s.pl[col],
    b = P.buffs?.[i];
  if (P.free?.[baseOf(i)]) return 0;
  if (b === 'fantasma' && !P.used?.[i]) return 0;
  return b === 'polida' ? Math.max(1, COST[i] - 1) : COST[i];
}
// chances [comum, rara, lendária]
export function rollBuff(odds, skip = []) {
  for (let k = 0; k < 60; k++) {
    let x = Math.random() * 100,
      r = 0;
    while (r < 2 && x >= odds[r]) x -= odds[r++];
    const l = Object.keys(BUFFS).filter((id) => BUFFS[id][2] === r + 1 && !skip.includes(id));
    if (l.length) return l[(Math.random() * l.length) | 0];
  }
  return null;
}
export const MID_ODDS = [70, 27, 3],
  FINAL_ODDS = [30, 50, 20],
  NO_BUFF = 20;
// efeitos extra depois de a carta fazer o seu
export function applyBuff(s, col, i, b, chosen) {
  const P = s.pl[col],
    o = s.pl[other(col)],
    once = () => {
      if (P.used[i]) return false;
      P.used[i] = 1;
      return true;
    };
  if (b === 'blindada')
    for (const q of chosen) {
      const p = s.b[q[0]][q[1]];
      if (p && p.c === col) p.fx.shield = PERM;
    }
  if (b === 'gelida') {
    const q = anyOf(foe(lacks('frozen'))(s, col));
    if (q) at(s, q).fx.frozen = 2;
  }
  if (b === 'vampira' && o.mana > 0) {
    o.mana--;
    P.mana++;
  }
  if (b === 'ladra') steal(s, col);
  if (b === 'curiosa') draw(s, col);
  if (b === 'dourada') P.gold = 1;
  if (b === 'fantasma') P.used[i] = 1;
  if (b === 'recrutadora' && once()) spawnMany(s, col, 1);
  if (b === 'holografica') replay(s, col, i);
  if (b === 'reciclada') P.deck.unshift(i);
  if (b === 'eco' && once()) P.hand.push(i);
  crown(s);
}
// linhas da dica: a carta e o buff
export function buffTip(i, id, extra = '') {
  const [n, d] = CARDS[i],
    lines = [[n + (isCopy(i) ? ' (cópia)' : ''), extra + d, n]];
  if (BUFFS[id])
    lines.push([`${BUFFS[id][1]} Buff ${BUFFS[id][0]} (${TIER[BUFFS[id][2]]})`, BUFFS[id][3]]);
  return lines;
}
// prepara o combate com os buffs da run
export function setupBuffs(s, names) {
  const P = s.pl.w;
  P.buffs = {};
  P.used = {};
  for (const [n, id] of Object.entries(names || {})) {
    const i = idOf(n);
    if (i >= 0 && BUFFS[id]) P.buffs[i] = P.buffs[copyOf(i)] = id;
  }
  for (const [k, id] of Object.entries(P.buffs)) {
    const i = +k,
      at_ = P.deck.indexOf(i);
    if (id !== 'madrugadora' || at_ < 0) continue;
    P.deck.splice(at_, 1);
    const out = P.hand.findIndex((h) => P.buffs[h] !== 'madrugadora');
    if (out >= 0) {
      P.deck.unshift(...P.hand.splice(out, 1));
    }
    P.hand.push(i);
  }
}
