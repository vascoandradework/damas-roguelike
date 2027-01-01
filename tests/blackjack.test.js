import test from 'node:test';
import assert from 'node:assert/strict';
import {
  START,
  act,
  advance,
  moves,
  newTable,
  openSeats,
  hiLo,
  points,
  readTable,
  total,
} from '../src/core/blackjack.js';

const A = 0,
  TEN = 9,
  K = 12;
const sit = (s, ...ids) => ids.reduce((t, id) => act(t, id, { t: 'sit', name: id }, 0), s);
// ronda já dada, com as cartas que interessam ao teste
function table(hands, up, { shoe, cash = 90, bet = 10, nb = true } = {}) {
  const s = newTable();
  s.round = 1;
  s.ph = 'play';
  s.turn = [0, 0];
  s.d = { c: [up], hole: true, nb };
  s.shoe = shoe || s.shoe;
  hands.forEach((c, i) => {
    s.seats[i] = { id: 'p' + i, name: '', cash, bet, ins: 0, idle: 0, t: 0 };
    s.seats[i].hands = [{ c, bet, st: c.length === 2 && total(c).n === 21 ? 'bj' : 'play' }];
  });
  return s;
}
const go = (s, t, id = 'p0') => {
  const [i, h] = s.turn;
  return act(s, id, { t, h, k: s.seats[i].hands[h].c.length }, 0);
};

test('o ás vale 11 ou 1 e as figuras valem 10', () => {
  assert.deepEqual(total([A, K]), { n: 21, soft: true });
  assert.deepEqual(total([A, 13, TEN]), { n: 12, soft: false });
  assert.equal(total([A, 5, K]).n, 17);
});

test('pagamentos: blackjack 3 para 2, vitória a dobrar, empate devolve, dealer com 17 para', () => {
  // dealer 10 + 7 = 17
  const s = table(
    [
      [K, 8],
      [A, K],
      [K, 6],
      [K, 5],
    ],
    TEN,
    { shoe: [6] },
  );
  s.turn = [0, 0];
  let n = go(s, 'stand');
  n = go(n, 'stand', 'p2');
  n = go(n, 'stand', 'p3');
  assert.equal(n.ph, 'end');
  assert.deepEqual(n.d.c, [TEN, 6]);
  assert.deepEqual(
    n.seats.slice(0, 4).map((p) => [p.hands[0].res, p.cash, p.net]),
    [
      ['win', 110, 10],
      ['bj', 115, 15],
      ['push', 100, 0],
      ['lose', 90, -10],
    ],
  );
});

test('dobrar e dividir cobram outra aposta igual', () => {
  let n = go(table([[4, 5]], TEN, { shoe: [K, K] }), 'double');
  assert.deepEqual([n.seats[0].hands[0].bet, n.seats[0].hands[0].c.length], [20, 3]);
  assert.equal(n.seats[0].cash, 120); // 80 + 40: ganha com 21
  const s = table([[7, 20]], 5, {});
  assert.ok(moves(s, 'p0').split);
  n = go(s, 'split');
  assert.equal(n.seats[0].cash, 80);
  assert.equal(n.seats[0].hands.length, 2);
  // sem dinheiro não há dobrar nem dividir
  const poor = moves(table([[7, 20]], 5, { cash: 9 }), 'p0');
  assert.deepEqual([poor.double, poor.split], [false, false]);
});

test('ases divididos recebem uma carta e 21 não é blackjack', () => {
  const n = go(table([[A, 13]], 5, { shoe: [K, K, K, K, K] }), 'split');
  assert.equal(n.ph, 'end');
  assert.deepEqual(
    n.seats[0].hands.map((h) => [h.c.length, h.res]),
    [
      [2, 'win'],
      [2, 'win'],
    ],
  );
  assert.equal(n.seats[0].cash, 120);
});

test('seguro paga 2 para 1 quando o dealer tem blackjack', () => {
  const s = table(
    [
      [K, 8],
      [A, K],
    ],
    A,
    { shoe: [K], nb: false },
  );
  s.ph = 'ins';
  let n = act(s, 'p0', { t: 'ins', yes: true }, 0);
  n = act(n, 'p1', { t: 'ins', yes: false }, 0);
  assert.equal(n.ph, 'end');
  assert.deepEqual([n.seats[0].cash, n.seats[0].net], [100, 0]);
  assert.deepEqual([n.seats[1].hands[0].res, n.seats[1].cash], ['push', 100]);
});

test('um toque repetido não pede duas cartas e só joga quem tem a vez', () => {
  const s = table(
      [
        [1, 2],
        [1, 2],
      ],
      5,
    ),
    a = { t: 'hit', h: 0, k: 2 };
  assert.equal(act(s, 'p1', a, 0), null);
  const n = act(s, 'p0', a, 0);
  assert.equal(act(n, 'p0', a, 0), null);
});

test('seis lugares, e quem chega a mais fica à espera', () => {
  let s = sit(newTable(), 'a', 'b', 'c', 'd', 'e', 'f');
  assert.ok(s.seats.every((p) => p.cash === START));
  assert.equal(act(s, 'g', { t: 'sit' }, 1000), null);
  // ao fim de 2 minutos parado, ou se saiu, o lugar passa para quem quer jogar
  assert.ok(act(s, 'g', { t: 'sit' }, 130000));
  assert.ok(act(s, 'g', { t: 'sit' }, 1000, (id) => id === 'c').seats[2].id === 'g');
  // com a mesa cheia só se pode escolher a cadeira de quem está parado
  const away = (id) => id === 'c';
  assert.equal(act(s, 'g', { t: 'sit', i: 1 }, 1000, away), null);
  assert.equal(act(s, 'g', { t: 'sit', i: 2 }, 1000, away).seats[2].id, 'g');
  s = act(s, 'f', { t: 'leave' }, 1000);
  assert.deepEqual(openSeats(s, 1000, away), [5]);
});

test('dá cartas quando todos apostam, ou no fim do tempo', () => {
  let s = sit(newTable(), 'a', 'b');
  assert.equal(act(s, 'a', { t: 'bet', n: START + 1 }, 0), null);
  assert.equal(act(s, 'a', { t: 'bet', n: 1.5 }, 0), null);
  s = act(s, 'a', { t: 'bet', n: 100 }, 0);
  assert.equal(s.ph, 'bet');
  assert.equal(advance(s, 14999), null);
  assert.equal(advance(s, 15000).seats[1].hands.length, 0);
  assert.equal(act(s, 'b', { t: 'bet', n: 5 }, 0).round, 1);
  // sair antes das cartas devolve a mesa aos outros
  assert.equal(act(s, 'b', { t: 'leave' }, 0).round, 1);
});

test('quem fica a 0 continua a 0, sem perder o lugar nem fazer esperar, e pode receber dinheiro', () => {
  let s = sit(newTable(), 'a', 'b');
  s = act(s, 'a', { t: 'set', n: 0 }, 0);
  assert.equal(s.seats[0].cash, 0);
  for (let k = 0; k < 5; k++) {
    s = act(s, 'b', { t: 'bet', n: 1 }, 0);
    assert.equal(s.round, k + 1);
    while (s.ph !== 'bet') s = advance(s, s.until);
  }
  assert.equal(s.seats[0].cash, 0);
  const had = s.seats[1].cash,
    gift = { t: 'give', to: 'a', n: 20, key: 'k1' },
    n = act(s, 'b', gift, 0);
  assert.deepEqual([n.seats[0].cash, n.seats[1].cash], [20, had - 20]);
  // a mesma oferta repetida, mais do que se tem, ou a si próprio: nada
  assert.equal(act(n, 'b', gift, 0), null);
  assert.equal(act(n, 'b', { ...gift, key: 'k2', n: START * 2 }, 0), null);
  assert.equal(act(n, 'b', { ...gift, key: 'k2', n: -5 }, 0), null);
  assert.equal(act(n, 'b', { ...gift, key: 'k2', to: 'b' }, 0), null);
  assert.equal(
    act(n, 'b', { ...gift, key: 'k2' }, 0, (id) => id === 'a'),
    null,
  );
  // voltar à mesa com 0 não dá o dinheiro inicial
  assert.equal(act(newTable(), 'a', { t: 'sit', cash: 0 }, 0).seats[0].cash, 0);
});

test('quem saiu a meio e ganhou dinheiro noutro jogo volta com ele', () => {
  const s = act(
    table(
      [
        [K, 8],
        [K, 7],
      ],
      5,
    ),
    'p1',
    { t: 'leave' },
    0,
  );
  assert.equal(act(s, 'p1', { t: 'sit', cash: 590 }, 0).seats[1].cash, 590);
});

test('escolher e mudar de cadeira', () => {
  let s = act(newTable(), 'a', { t: 'sit', i: 4 }, 0);
  assert.equal(s.seats[4].id, 'a');
  assert.equal(act(s, 'b', { t: 'sit', i: 4 }, 0), null);
  s = act(s, 'b', { t: 'sit', i: 0 }, 0);
  assert.equal(act(s, 'b', { t: 'move', i: 4 }, 0), null);
  assert.equal(act(s, 'b', { t: 'move', i: 6 }, 0), null);
  // a aposta vai com o jogador
  s = act(act(s, 'a', { t: 'bet', n: 10 }, 0), 'a', { t: 'move', i: 2 }, 0);
  assert.deepEqual([s.seats[2].id, s.seats[2].bet, s.seats[4]], ['a', 10, null]);
  s = act(s, 'b', { t: 'bet', n: 5 }, 0);
  assert.equal(act(s, 'a', { t: 'move', i: 5 }, 0), null);
});

test('mesa estragada é recusada', () => {
  assert.equal(readTable('{}'), null);
  assert.equal(readTable('lixo'), null);
  assert.ok(readTable(JSON.stringify(newTable())));
});

test('milhares de rondas: nunca mais de 2 cartas iguais, gasta os 2 baralhos todos e volta a baralhar', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
  let s = sit(newTable(), ...ids),
    now = 0,
    shuffles = 0;
  for (let step = 0; step < 30000; step++) {
    now += 1000;
    let n = null;
    if (s.ph === 'bet') {
      const poor = s.seats.find((x) => x.cash < 1 && !x.bet);
      if (poor) s = act(s, poor.id, { t: 'set', n: START }, now);
      const p = s.seats.find((x) => x && !x.bet);
      n = p && act(s, p.id, { t: 'bet', n: 1 + (step % Math.min(5, Math.floor(p.cash))) }, now);
    } else if (s.ph === 'ins') {
      const p = s.seats.find((x) => x?.bet && !x.asked);
      n = act(s, p.id, { t: 'ins', yes: step % 2 === 0 }, now);
    } else if (s.ph === 'play') {
      const m = moves(s, s.seats[s.turn[0]].id),
        h = s.seats[s.turn[0]].hands[s.turn[1]],
        t = m.split
          ? 'split'
          : m.double && step % 3 === 0
            ? 'double'
            : total(h.c).n < 17
              ? 'hit'
              : 'stand';
      n = act(s, s.seats[s.turn[0]].id, { t, h: s.turn[1], k: h.c.length }, now);
    } else n = advance(s, (now = s.until));
    assert.ok(n, `parou em ${s.ph}`);
    const count = Array(52).fill(0);
    for (const c of [
      ...n.shoe,
      ...n.d.c,
      ...n.seats.flatMap((p) => p?.hands.flatMap((h) => h.c) || []),
    ])
      count[c]++;
    assert.ok(count.every((x) => x <= 2));
    // responder ao seguro não mexe nas cartas: a mesa continua com a animação anterior
    const same = JSON.stringify(n.evs) === JSON.stringify(s.evs),
      sh = same ? 0 : n.evs.filter((e) => e.k === 's').length;
    // só baralha quando não sobra nenhuma (além da que o dealer tem tapada)
    if (sh && n.ph !== 'end') {
      const fresh = n.evs.slice(n.evs.findIndex((e) => e.k === 's')).filter((e) => e.k === 'c');
      assert.ok(n.evs.filter((e) => e.k === 'c').length - fresh.length <= s.shoe.length);
      assert.ok(s.shoe.length - (n.evs.filter((e) => e.k === 'c').length - fresh.length) <= 1);
    }
    shuffles += sh;
    assert.ok(n.seats.every((p) => !p || (p.cash >= 0 && Number.isInteger(p.cash * 2))));
    assert.ok(readTable(JSON.stringify(n)));
    s = n;
  }
  assert.ok(shuffles > 100);
});

test('dá para apostar o saldo todo, mesmo milhões', () => {
  let s = act(sit(newTable(), 'a'), 'a', { t: 'set', n: 2500000 }, 0);
  s = act(s, 'a', { t: 'bet', n: 2500000 }, 0);
  assert.equal(s.seats[0].hands[0].bet, 2500000);
  assert.ok(readTable(JSON.stringify(s)));
});

test('a contagem só muda com cartas já viradas e recomeça ao baralhar', () => {
  const val = (c) => (points(c) === 1 || points(c) === 10 ? -1 : points(c) < 7 ? 1 : 0);
  let s = sit(newTable(), 'a'),
    at = 0;
  assert.equal(hiLo(s, 0), 0);
  let sum = 0,
    mixed = 0;
  for (let r = 0; r < 60; r++) {
    s = act(s, 'a', { t: 'set', n: 1000 }, at);
    s = act(s, 'a', { t: 'bet', n: 1 }, at);
    const before = sum;
    if (!s.evs.some((e) => e.k === 's')) assert.equal(hiLo(s, -1), before);
    while (true) {
      const mix = s.evs.some((e) => e.k === 's');
      mixed += mix;
      const up = [...s.d.c, ...s.seats[0].hands.flatMap((h) => h.c)];
      if (mix)
        assert.equal(
          hiLo(s, 1e9),
          up.reduce((n, c) => n + val(c), 0),
        );
      if (s.ph === 'end') break;
      at = s.until;
      s = advance(s, at);
    }
    sum = hiLo(s, 1e9);
    at = s.until;
    s = advance(s, at);
    assert.equal(hiLo(s, 0), sum);
  }
  assert.ok(mixed > 1);
});

test('as fichas equipadas vão com o lugar, para todos as verem', () => {
  let s = act(newTable(), 'a', { t: 'sit', name: 'a', chip: 'cobre' }, 0);
  assert.equal(s.seats[0].chip, 'cobre');
  assert.equal(act(s, 'a', { t: 'name', name: 'a', chip: 'cobre' }, 0), null);
  s = act(s, 'a', { t: 'name', name: 'a', chip: 'cobre', toy: 'neve' }, 0);
  assert.equal(s.seats[0].toy, 'neve');
  assert.equal(act(s, 'a', { t: 'name', name: 'a', chip: 'cobre', toy: 'neve' }, 0), null);
  s = act(s, 'a', { t: 'name', name: 'a', chip: 'gelo' }, 0);
  assert.equal(readTable(JSON.stringify(s)).seats[0].chip, 'gelo');
});
