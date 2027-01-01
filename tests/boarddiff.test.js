// O que mudou entre dois tabuleiros, para a skin animar a jogada certa: `npm test`
import test from 'node:test';
import assert from 'node:assert/strict';
import { diff } from '../src/core/boarddiff.js';

const at = (o) => Array.from({ length: 64 }, (_, i) => (o[i] ? { b: o[i][0], k: o[i][1] } : null)),
  none = { gone: [], born: [], crown: [] };

test('damas: andar, comer várias e fazer dama na mesma jogada', () => {
  assert.deepEqual(diff(at({ 9: [0, 0] }), at({ 16: [0, 0] })), {
    ...none,
    moves: [{ from: 9, to: 16, k: undefined, cap: [] }],
  });
  const d = diff(
    at({ 25: [0, 0], 34: [1, 0], 52: [1, 0], 1: [0, 0] }),
    at({ 61: [0, 1], 1: [0, 0] }),
  );
  assert.deepEqual(d.moves, [{ from: 25, to: 61, k: 1, cap: [34, 52] }]);
});

test('cartas: peças que aparecem, desaparecem, mudam de cor ou ficam dama no sítio', () => {
  const d = diff(
    at({ 3: [0, 0], 5: [1, 0], 7: [1, 0], 9: [0, 0] }),
    at({ 5: [0, 0], 7: [1, 1], 9: [0, 0], 40: [1, 0] }),
  );
  assert.deepEqual(d.crown, [7]);
  // a clara de 3 passou para 5; a escura de 5 apareceu em 40
  assert.equal(d.moves.length, 2);
  const e = diff(at({ 3: [0, 0], 9: [1, 0] }), at({ 9: [1, 0], 20: [1, 0] }));
  assert.deepEqual(e, { moves: [], gone: [3], born: [20], crown: [] });
});

test('xadrez: comer, roque, en passant e promoção', () => {
  assert.deepEqual(diff(at({ 1: [0, 2], 18: [1, 1] }), at({ 18: [0, 2] }), true).moves, [
    { from: 1, to: 18, k: undefined, cap: [18] },
  ]);
  assert.deepEqual(diff(at({ 4: [0, 6], 7: [0, 4] }), at({ 6: [0, 6], 5: [0, 4] }), true).moves, [
    { from: 4, to: 6, k: undefined, cap: [], also: { from: 7, to: 5 } },
  ]);
  assert.deepEqual(diff(at({ 36: [0, 1], 35: [1, 1] }), at({ 43: [0, 1] }), true).moves, [
    { from: 36, to: 43, k: undefined, cap: [35] },
  ]);
  assert.deepEqual(diff(at({ 48: [0, 1], 57: [1, 4] }), at({ 57: [0, 5] }), true).moves, [
    { from: 48, to: 57, k: 5, cap: [57] },
  ]);
});
