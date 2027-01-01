/* Regras da loja, sem ecrã: preços, chances das loot boxes e o que cada conta tem.
   s = { own: ['chip:cobre', …], on: { chip: 'cobre', … } }. Os cosméticos de origem não vão em own.
   Quem compra recebe um estado novo, ou null se não puder. */
export const KINDS = ['dealer', 'chip', 'table', 'bg', 'toy', 'damas', 'xadrez'],
  BASE = {
    dealer: 'croupier',
    chip: 'classica',
    table: 'azul',
    bg: 'madeira',
    toy: 'nenhum',
    damas: 'origem',
    xadrez: 'origem',
  },
  // por rank: de origem, comum, raro, lendário, mítico
  PRICE = [0, 1000, 25000, 100000, 1000000],
  ODDS = [0, 60, 30, 9.9, 0.1],
  BOX_PRICE = 25000,
  BACK = 0.75;

export const keyOf = (it) => it.kind + ':' + it.id;
export const has = (s, it) => BASE[it.kind] === it.id || s.own.includes(keyOf(it));
export const equipped = (s, kind) => s.on[kind] || BASE[kind];

// o que vem da conta pode estar estragado: fica só o que faz sentido
export function readShop(text) {
  const s = { own: [], on: {} };
  try {
    const x = JSON.parse(text);
    for (const k of x.own)
      if (typeof k === 'string' && KINDS.includes(k.split(':')[0]) && !s.own.includes(k))
        s.own.push(k);
    for (const k of KINDS) if (s.own.includes(`${k}:${x.on?.[k]}`)) s.on[k] = x.on[k];
  } catch {}
  return s;
}

export function buy(s, money, it) {
  const price = PRICE[it.rank];
  if (!price || has(s, it) || !(money >= price)) return null;
  return { s: { ...s, own: [...s.own, keyOf(it)] }, money: money - price };
}

// x de 0 a 1: os ranks mais raros ficam com o início
export function rankFor(x) {
  let r = x * 100;
  for (let k = ODDS.length - 1; k > 1; k--) if ((r -= ODDS[k]) < 0) return k;
  return 1;
}
// items: todos os cosméticos desse tipo. gain: o que se recebe de volta por um repetido
export function openBox(s, money, items, random = Math.random) {
  if (!(money >= BOX_PRICE)) return null;
  const rank = rankFor(random()),
    pool = items.filter((i) => i.rank === rank),
    it = pool[Math.floor(random() * pool.length)],
    gain = has(s, it) ? PRICE[rank] * BACK : 0;
  return {
    it,
    gain,
    money: money - BOX_PRICE + gain,
    s: gain ? s : { ...s, own: [...s.own, keyOf(it)] },
  };
}

export const equip = (s, it) => (has(s, it) ? { ...s, on: { ...s.on, [it.kind]: it.id } } : null);

// modo dev: tira um cosmético; se estava equipado, volta o de origem
export function remove(s, it) {
  if (!s.own.includes(keyOf(it))) return null;
  const on = { ...s.on };
  if (on[it.kind] === it.id) delete on[it.kind];
  return { own: s.own.filter((k) => k !== keyOf(it)), on };
}
