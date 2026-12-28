import test from 'node:test';
import assert from 'node:assert/strict';
import { START, rate } from '../src/core/rating.js';

test('exemplo de Glickman: 1500 (RD 200) ganha a 1400 (RD 30)', () => {
  const p = rate({ ...START, r: 1500, rd: 200 }, { ...START, r: 1400, rd: 30 }, 1);
  assert.equal(p.r, 1563);
  assert.equal(p.rd, 175);
});

test('entre iguais o que um ganha é o que o outro perde, e o empate não mexe', () => {
  const win = rate(START, START, 1),
    lose = rate(START, START, 0),
    draw = rate(START, START, 0.5);
  assert.equal(win.r - 1200, 1200 - lose.r);
  assert.equal(draw.r, 1200);
  assert.deepEqual([win.w, lose.l, draw.d], [1, 1, 1]);
});

test('quem já jogou muito mexe pouco, e ganhar a um mais forte vale mais', () => {
  const p = { ...START, rd: 50 };
  const same = rate(p, p, 1).r - 1200,
    strong = rate(p, { ...p, r: 1600 }, 1).r - 1200;
  assert.ok(same > 0 && same < 12);
  assert.ok(strong > same);
});

test('o rating nunca sobe mais de 400 nem desce de 100', () => {
  assert.ok(rate(START, { ...START, r: 4000, rd: 50 }, 1).r - 1200 <= 400);
  assert.equal(rate({ ...START, r: 100 }, START, 0).r, 100);
});
