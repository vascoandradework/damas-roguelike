// Dificuldades dos bots: `npm test`
import test from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../src/core/rules.js';
import * as cards from '../src/core/cards.js';
import * as buffs from '../src/core/buffs.js';
import { bestMove, choosePlay } from '../src/core/bot.js';
import { apply4, best4, left4, moves4, new4, over4 } from '../src/core/four.js';
import { LEVELS } from '../src/core/levels.js';

for (const mod of [rules, cards, buffs]) mod.init?.();
const ids = LEVELS.map((l) => l[0]);

test('há 5 dificuldades', () => assert.equal(new Set(ids).size, 5));

test('em todos os níveis os bots só fazem jogadas legais', () => {
  const deck = () => rules.shuffle([...cards.CARDS.keys()]).slice(0, 15);
  for (const level of ids) {
    let s = rules.newGame(deck(), deck());
    for (let n = 0; n < 2 && !rules.result(s); n++) {
      const p = choosePlay(s, level);
      if (p) {
        assert.ok(cards.canPlay(s, s.pl[s.turn].hand[p.h]));
        s = cards.playCard(s, p.h, p.ch);
        if (rules.result(s)) break;
      }
      const l = rules.legalMoves(s).map((m) => JSON.stringify(m)),
        m = bestMove(s, level);
      if (!l.length) break;
      assert.ok(l.includes(JSON.stringify(m)), level);
      s = rules.applyMove(s, m);
    }
    const f = new4(),
      m = JSON.stringify(best4(f, level));
    assert.ok(moves4(f).some((x) => JSON.stringify(x) === m));
  }
});

test('nas damas clássicas o fácil ganha quase sempre ao muito fácil', () => {
  let points = 0;
  for (let g = 0; g < 10; g++) {
    const me = g % 2 ? 'w' : 'b';
    let s = rules.newGame([], []);
    for (let n = 0; n < 300 && !rules.result(s); n++)
      s = rules.applyMove(s, bestMove(s, s.turn === me ? 'facil' : 'muitofacil'));
    const r = rules.result(s);
    points += r === me ? 1 : r === rules.other(me) ? 0 : 0.5;
  }
  assert.ok(points >= 6, `${points} em 10`);
});

test('uma partida de 4 só com bots chega ao fim', () => {
  let f = new4();
  for (let n = 0; n < 2000 && !over4(f); n++) f = apply4(f, best4(f, 'facil'));
  assert.ok(f.draw || left4(f).length === 1);
});
