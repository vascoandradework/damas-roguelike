// Regras, cartas e bot, sem browser: `npm test`
import test from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../src/core/rules.js';
import * as cards from '../src/core/cards.js';
import * as buffs from '../src/core/buffs.js';
import * as bot from '../src/core/bot.js';

for (const mod of [rules, cards, buffs, bot]) mod.init?.();
const { CARDS, COST, canPlay, targets, playable, playCard } = cards;

test('cada carta tem nome único e custo', () => {
  assert.equal(new Set(CARDS.map((c) => c[0])).size, CARDS.length);
  assert.equal(COST.length, CARDS.length);
});

test('300 jogos ao acaso sem erros nem casas inválidas', () => {
  const deck = () => rules.shuffle([...CARDS.keys()]).slice(0, 15);
  for (let g = 0; g < 300; g++) {
    let s = rules.newGame(deck(), deck());
    for (let n = 0; n < 300 && !rules.result(s); n++) {
      for (const [h, i] of s.pl[s.turn].hand.entries()) {
        if (!canPlay(s, i)) continue;
        const chosen = [];
        while (chosen.length < CARDS[i][2].length) {
          const t = targets(s, i, chosen).filter((q) => playable(s, i, [...chosen, q]));
          chosen.push(t[(Math.random() * t.length) | 0]);
        }
        s = playCard(s, h, chosen);
        break;
      }
      if (rules.result(s)) break;
      const moves = rules.legalMoves(s);
      if (moves.length) s = rules.applyMove(s, moves[(Math.random() * moves.length) | 0]);
      else {
        s = rules.clone(s);
        rules.endTurn(s);
      }
      for (const row of s.b) for (const p of row) assert.notEqual(p, undefined);
    }
  }
});
