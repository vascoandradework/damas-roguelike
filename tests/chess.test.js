// Xadrez, sem browser: contagens de jogadas conhecidas (perft), fins de jogo e bot
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  START,
  botMove,
  flagChess,
  fromFen,
  legal,
  newChess,
  playChess,
  sq,
  step,
  toFen,
} from '../src/core/chess.js';

const perft = (s, d) =>
  d === 0 ? 1 : legal(s).reduce((n, m) => n + (d === 1 ? 1 : perft(step(s, m), d - 1)), 0);
// joga por casas: 'e2e4', 'e7e8D'
const run = (moves, fen) =>
  moves.split(' ').reduce((f, x) => {
    const m = legal(f.s).find(
      (m) => sq(m.f) + sq(m.t) === x.slice(0, 4) && (!x[4] || m.p === { D: 5, C: 2 }[x[4]]),
    );
    assert.ok(m, `${x} devia ser legal`);
    return playChess(f, m);
  }, newChess(fen));

for (const [name, fen, counts] of [
  ['inicial', START, [20, 400, 8902]],
  [
    'roques e pregos',
    'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    [48, 2039, 97862],
  ],
  ['en passant', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['promoções', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  [
    'xeque descoberto',
    'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
    [44, 1486, 62379],
  ],
])
  test('número de jogadas: ' + name, () => {
    counts.forEach((n, d) => assert.equal(perft(fromFen(fen), d + 1), n));
  });

test('mate, afogado e notação', () => {
  const f = run('f2f3 e7e5 g2g4 d8h4');
  assert.equal(f.end.res, 1);
  assert.deepEqual(f.san, ['f3', 'e5', 'g4', 'Dh4#']);
  assert.equal(run('f7g6', '7k/5Q2/8/6K1/8/8/8/8 w - - 0 1').end?.res, 'draw');
  assert.equal(run('e1g1', '4k3/8/8/8/8/8/8/4K2R w K - 0 1').san[0], 'O-O');
  assert.equal(run('a7a8C', '8/P5k1/8/8/8/8/8/K6R w - - 0 1').san[0], 'a8=C');
});

test('empates por repetição, 50 jogadas e falta de peças', () => {
  const back = 'g1f3 g8f6 f3g1 f6g8';
  assert.equal(run(back).end, null);
  assert.equal(run(back + ' ' + back).end.res, 'draw');
  assert.equal(run('h1h2', '7k/8/8/8/8/8/8/K6R w - - 99 1').end.res, 'draw');
  assert.equal(run('a1b2', '7k/8/8/8/8/8/1p6/K7 w - - 0 1').end.res, 'draw');
});

test('sem tempo perde, salvo contra um rei sozinho', () => {
  assert.equal(flagChess(newChess()).end.res, 1);
  assert.equal(flagChess(newChess('7k/8/8/8/8/8/8/K6R w - - 0 1')).end.res, 'draw');
});

test('posições vindas da rede: as estragadas são recusadas', () => {
  assert.equal(toFen(fromFen(START)), START.replace(/ 1$/, ''));
  for (const x of ['', 'x', undefined, '8/8/8/8/8/8/8/8 w - - 0 1', START.replace('K', '<')])
    assert.equal(fromFen(x), null);
});

test('o bot dá mate em 1, aproveita peças soltas e só faz jogadas legais', () => {
  const mate = newChess('6k1/5ppp/8/8/8/8/8/KR6 w - - 0 1');

  // os níveis mais fáceis podem falhar de propósito
  for (const level of ['dificil', 'mestre'])
    assert.equal(playChess(mate, botMove(mate, level)).end?.res, 0, level);
  const free = newChess('k7/8/8/3q4/4P3/8/8/K7 w - - 0 1');
  assert.equal(sq(botMove(free, 'dificil').t), 'd5');
  let f = newChess();
  for (let n = 0; n < 60 && !f.end; n++) {
    const m = botMove(f, 'muitofacil');
    assert.ok(legal(f.s).some((x) => x.f === m.f && x.t === m.t && x.p === m.p));
    f = playChess(f, m);
  }
});
