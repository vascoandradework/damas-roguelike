// Loja, loot boxes e cosméticos: `npm test`
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE,
  BOX_PRICE,
  KINDS,
  ODDS,
  PRICE,
  buy,
  equip,
  equipped,
  openBox,
  rankFor,
  readShop,
  remove,
} from '../src/core/shop.js';
import { KINDS as ALL, find } from '../src/skins/shaders.js';

const none = () => readShop(null),
  it = (kind, rank) => ALL[kind][1].find((i) => i.rank === rank),
  // primeiro número: o rank; segundo: qual dentro do rank
  seq =
    (...a) =>
    () =>
      a.shift();

test('há cosméticos de todos os ranks em cada tipo, sem ids repetidos', () => {
  for (const k of KINDS) {
    const l = ALL[k][1];
    assert.equal(new Set(l.map((i) => i.id)).size, l.length);
    for (const r of [1, 2, 3, 4]) assert.ok(it(k, r), k + r);
    assert.equal(find(k, BASE[k]).rank, 0);
  }
});

test('preços e chances combinados', () => {
  assert.deepEqual(PRICE, [0, 1000, 25000, 100000, 1000000]);
  assert.equal(BOX_PRICE, 25000);
  assert.deepEqual(ODDS, [0, 60, 30, 9.9, 0.1]);
  const n = [0, 0, 0, 0, 0],
    N = 100000;
  for (let i = 0; i < N; i++) n[rankFor((i + 0.5) / N)]++;
  assert.deepEqual(n, [0, 60000, 30000, 9900, 100]);
});

test('comprar tira o dinheiro uma só vez e precisa de saldo', () => {
  const x = it('table', 2);
  assert.equal(buy(none(), 24999, x), null);
  const r = buy(none(), 25000.5, x);
  assert.equal(r.money, 0.5);
  assert.equal(buy(r.s, 1e6, x), null);
  assert.equal(buy(none(), 1e6, it('table', 0)), null);
});

test('a loot box custa 25k e um repetido devolve 75% do preço', () => {
  const all = ALL.chip[1];
  assert.equal(openBox(none(), 24999, all), null);
  const a = openBox(none(), 25000, all, seq(0.0005, 0));
  assert.equal(a.it.rank, 4);
  assert.deepEqual([a.money, a.gain], [0, 0]);
  const b = openBox(a.s, 25000, all, seq(0.0005, 0));
  assert.equal(b.it, a.it);
  assert.deepEqual([b.money, b.gain], [750000, 750000]);
  assert.equal(b.s.own.length, 1);
});

test('equipar só o que se tem; remover volta ao de origem', () => {
  const x = it('bg', 1);
  assert.equal(equip(none(), x), null);
  const s = equip(buy(none(), 1000, x).s, x);
  assert.equal(equipped(s, 'bg'), x.id);
  assert.deepEqual(readShop(JSON.stringify(s)), s);
  const r = remove(s, x);
  assert.equal(equipped(r, 'bg'), BASE.bg);
  assert.equal(remove(r, x), null);
  assert.equal(remove(r, it('bg', 0)), null);
});

test('dados estragados na conta não partem nada', () => {
  for (const t of [null, '', '{', '[]', '{"own":3}', '{"own":["x:y",4]}'])
    assert.deepEqual(readShop(t), none());
  assert.deepEqual(readShop('{"own":["chip:cobre"],"on":{"bg":"hiper"}}').on, {});
});
