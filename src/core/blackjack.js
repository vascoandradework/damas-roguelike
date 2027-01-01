/* Blackjack a dois baralhos, sem ecrã nem rede.
   O estado é um objeto simples; act() e advance() devolvem um estado novo, ou null se nada muda.
   A base de dados é pública, por isso a ordem do baralho nunca fica guardada: só as cartas que
   ainda faltam sair, e cada uma é sorteada quando é dada. A carta tapada do dealer também só é
   sorteada quando se vira, sempre com as probabilidades certas (ver draw). */
export const SEATS = 6,
  START = 5000,
  CHIPS = [1, 2, 5, 10, 25, 50, 100, 500, 1000, 5000, 10000, 25000, 50000, 100000, 500000, 1000000],
  BET_MS = 15000,
  TURN_MS = 25000,
  INS_MS = 12000,
  END_MS = 5500,
  SHUFFLE_MS = 5200,
  AWAY_MS = 120000;
const CARD_MS = 420,
  DEALER_MS = 950,
  MAX_IDLE = 3,
  MAX = 1e9;

// carta 0..51: figura = c % 13 (0 é o ás), naipe = c / 13
const FULL = Array.from({ length: 104 }, (_, i) => i % 52);
export const points = (c) => Math.min(10, (c % 13) + 1);
export function total(cards) {
  const sum = cards.reduce((s, c) => s + points(c), 0),
    soft = cards.some((c) => c % 13 === 0) && sum <= 11;
  return { n: soft ? sum + 10 : sum, soft };
}
const isBJ = (cards) => cards.length === 2 && total(cards).n === 21;

function random(n) {
  return crypto.getRandomValues(new Uint32Array(1))[0] % n;
}
const noHand = () => ({ c: [], hole: false, nb: false });
export const newTable = () => ({
  id: random(1e9),
  v: 0,
  round: 0,
  ph: 'bet',
  at: 0,
  until: 0,
  shoe: [...FULL],
  seats: Array(SEATS).fill(null),
  d: noHand(),
  turn: null,
  evs: [],
  dur: 0,
});
// o que vem da rede pode estar estragado: nesse caso a mesa recomeça
export function readTable(text) {
  try {
    const s = JSON.parse(text),
      cards = (a) => Array.isArray(a) && a.every((c) => Number.isInteger(c) && c >= 0 && c < 52);
    const ok =
      Number.isFinite(s.v) &&
      Number.isFinite(s.at) &&
      Number.isFinite(s.until) &&
      Number.isFinite(s.dur) &&
      ['bet', 'ins', 'play', 'end'].includes(s.ph) &&
      cards(s.shoe) &&
      cards(s.d.c) &&
      Array.isArray(s.evs) &&
      s.seats.length === SEATS &&
      s.seats.every(
        (p) =>
          !p ||
          (typeof p.id === 'string' &&
            Number.isFinite(p.cash) &&
            Number.isFinite(p.bet) &&
            p.hands.every((h) => cards(h.c) && Number.isFinite(h.bet))),
      ) &&
      (s.ph !== 'play' || !!s.seats[s.turn[0]].hands[s.turn[1]]);
    return ok ? s : null;
  } catch {
    return null;
  }
}

// ---- cartas ----
// posições do baralho que podem ser a carta tapada (depois de espreitar já se sabe que não faz blackjack)
const holes = (s) => s.shoe.map((_, i) => i).filter((i) => !s.d.nb || !isBJ([s.d.c[0], s.shoe[i]]));
function refill(s) {
  const left = Array(52).fill(2),
    used = [...s.shoe, ...s.d.c, ...s.seats.flatMap((p) => p?.hands.flatMap((h) => h.c) || [])];
  for (const c of used) left[c]--;
  left.forEach((n, c) => {
    for (; n > 0; n--) s.shoe.push(c);
  });
  s.evs.push({ k: 's', t: s.dur });
  s.dur += SHUFFLE_MS;
}
function draw(s) {
  // enquanto há carta tapada, uma das que restam é ela: escolhe-se qual, não pode sair, e esquece-se
  const h = s.d.hole ? holes(s) : [],
    kept = h.length ? h[random(h.length)] : -1;
  if (s.shoe.length <= (kept < 0 ? 0 : 1)) refill(s);
  let i = random(s.shoe.length - (kept < 0 ? 0 : 1));
  if (kept >= 0 && i >= kept) i++;
  return s.shoe.splice(i, 1)[0];
}
function give(s, seat, hand) {
  const h = s.seats[seat].hands[hand];
  h.c.push(draw(s));
  s.evs.push({ k: 'c', t: s.dur, s: seat, h: hand });
  s.dur += CARD_MS;
}
function giveDealer(s, ms) {
  s.d.c.push(draw(s));
  s.evs.push({ k: 'c', t: s.dur, s: -1, h: 0 });
  s.dur += ms;
}
function turnHole(s, i) {
  s.d.c.push(s.shoe.splice(i, 1)[0]);
  s.d.hole = false;
  // r: a carta vira-se, já não sai do baralho
  s.evs.push({ k: 'c', t: s.dur, s: -1, h: 0, r: 1 });
  s.dur += DEALER_MS;
}

// contagem Hi-Lo das cartas já viradas ao fim de age ms: 2 a 6 somam 1, 10 a ás tiram 1.
// Os dois baralhos inteiros somam 0, por isso basta ver o que falta sair. Depois de baralhar
// contam só as cartas que ficaram na mesa.
export function hiLo(s, age) {
  const sum = (a) =>
      a.reduce((n, c) => n + (points(c) === 1 || points(c) > 9 ? -1 : points(c) < 7), 0),
    mix = s.evs.findIndex((e) => e.k === 's' && age < e.t),
    left = {};
  let n = mix < 0 ? 0 - sum(s.shoe) : 0;
  // de trás para a frente, cada carta por mostrar é a última da sua mão
  for (let i = s.evs.length - 1; i >= 0; i--) {
    const e = s.evs[i];
    if (e.k !== 'c' || age >= e.t) continue;
    const c = e.s < 0 ? s.d.c : s.seats[e.s]?.hands[e.h]?.c || [],
      k = e.s + ':' + e.h;
    left[k] = (left[k] || 0) + 1;
    if (mix < 0 || i < mix) n -= sum(c.slice(c.length - left[k], c.length - left[k] + 1));
  }
  return n;
}

// ---- ronda ----
const betting = (s) => s.seats.filter((p) => p && p.bet > 0);
function deal(s, now) {
  s.round++;
  s.ph = 'play';
  for (const p of s.seats) {
    if (!p) continue;
    p.idle = p.bet || broke(p) ? 0 : p.idle + 1;
    p.ins = 0;
    p.asked = false;
    if (p.bet) p.hands = [{ c: [], bet: p.bet, st: 'play' }];
  }
  const each = () => s.seats.forEach((p, i) => p?.bet && give(s, i, 0));
  each();
  giveDealer(s, CARD_MS);
  each();
  // a tapada conta como dada, mas ninguém sabe qual é
  if (!s.shoe.length) refill(s);
  s.d.hole = true;
  s.evs.push({ k: 'h', t: s.dur });
  s.dur += CARD_MS;
  for (const p of betting(s)) if (isBJ(p.hands[0].c)) p.hands[0].st = 'bj';
  const up = points(s.d.c[0]);
  if (up === 1) {
    for (const p of betting(s)) p.asked = !!p.left || p.cash < p.bet / 2;
    if (betting(s).some((p) => !p.asked)) {
      s.ph = 'ins';
      s.until = now + s.dur + INS_MS;
      return;
    }
  }
  if (up === 1 || up === 10) peek(s, now);
  else next(s, now);
}
function peek(s, now) {
  const i = random(s.shoe.length);
  if (isBJ([s.d.c[0], s.shoe[i]])) {
    turnHole(s, i);
    return finish(s, now);
  }
  s.d.nb = true;
  next(s, now);
}
function next(s, now) {
  s.ph = 'play';
  for (let i = 0; i < SEATS; i++) {
    const p = s.seats[i];
    for (let j = 0; j < (p?.hands.length || 0); j++) {
      const h = p.hands[j];
      if (h.st !== 'play') continue;
      if (p.left) {
        h.st = 'stand';
        continue;
      }
      s.turn = [i, j];
      s.until = now + s.dur + TURN_MS;
      return;
    }
  }
  const h = holes(s);
  turnHole(s, h[random(h.length)]);
  // só tira mais cartas se ainda houver alguém para bater
  if (betting(s).some((p) => p.hands.some((x) => x.st === 'stand')))
    while (total(s.d.c).n < 17) giveDealer(s, DEALER_MS);
  finish(s, now);
}
function finish(s, now) {
  const d = total(s.d.c).n,
    dbj = isBJ(s.d.c);
  for (const p of betting(s)) {
    p.back = dbj ? p.ins * 3 : 0;
    let paid = p.ins;
    for (const h of p.hands) {
      const n = total(h.c).n;
      paid += h.bet;
      h.res =
        h.st === 'bust'
          ? 'bust'
          : h.st === 'bj'
            ? dbj
              ? 'push'
              : 'bj'
            : dbj || (d <= 21 && d > n)
              ? 'lose'
              : d > 21 || n > d
                ? 'win'
                : 'push';
      p.back += h.bet * { bj: 2.5, win: 2, push: 1, lose: 0, bust: 0 }[h.res];
    }
    p.net = p.back - paid;
    p.cash += p.back;
  }
  s.ph = 'end';
  s.turn = null;
  s.until = now + s.dur + END_MS;
}
function clear(s, gone) {
  s.seats = s.seats.map((p) => {
    if (!p || p.left || gone(p.id) || p.idle >= MAX_IDLE) return null;
    return { ...p, bet: 0, hands: [], ins: 0 };
  });
  s.ph = 'bet';
  s.until = 0;
  s.turn = null;
  s.d = noHand();
}
// sem dinheiro para a aposta mais pequena: pode ficar sentado, mas ninguém espera por ele
const broke = (p) => p.cash < CHIPS[0];
// dá as cartas logo que todos apostem; quem falhou as últimas rondas não faz esperar
function ready(s, now) {
  const some = betting(s).length;
  if (!some) s.until = 0;
  else if (s.seats.every((p) => !p || p.bet || broke(p) || p.idle >= 2)) deal(s, now);
  else s.until ||= now + BET_MS;
}

// ---- o que se pode fazer ----
export function moves(s, id) {
  const p = s.ph === 'play' && s.seats[s.turn[0]];
  if (!p || p.id !== id) return null;
  const h = p.hands[s.turn[1]],
    two = h.c.length === 2 && p.cash >= h.bet;
  return {
    hit: true,
    stand: true,
    double: two,
    split: two && p.hands.length === 1 && points(h.c[0]) === points(h.c[1]),
  };
}
const begin = (s, now) => ({ ...structuredClone(s), v: s.v + 1, at: now, evs: [], dur: 0 });
// mudanças que não mexem nas cartas não podem interromper a animação que está a decorrer
const quiet = (s) => ({ ...structuredClone(s), v: s.v + 1 });
// cadeiras onde quem está de pé se pode sentar: as livres ou, com a mesa cheia, as de quem está parado
export const openSeats = (s, now, gone) => {
  const all = s.seats.map((_, i) => i),
    free = all.filter((i) => s.seats[i] === null);
  if (free.length || s.ph !== 'bet') return free;
  const stuck = (p) => !p.bet && (gone(p.id) || now - p.t > AWAY_MS);
  return all.filter((i) => stuck(s.seats[i]));
};
// pick: a cadeira escolhida; sem ela serve a primeira
const freeSeat = (s, now, gone, pick) => {
  const open = openSeats(s, now, gone);
  return (Number.isInteger(pick) ? open.find((i) => i === pick) : open[0]) ?? -1;
};
const money = (x) => (Number.isFinite(x) && x >= 0 && x <= MAX ? Math.round(x * 2) / 2 : START);

/* id: quem age; a: { t: 'sit' | 'move' | 'name' | 'leave' | 'give' | 'set' | 'bet' | 'ins' | 'hit' | 'stand' | 'double' | 'split' }
   gone(id): se esse jogador já não está ligado */
export function act(s, id, a, now, gone = () => false) {
  const i = s.seats.findIndex((p) => p?.id === id),
    p = s.seats[i];
  const name = String(a.name || '').slice(0, 16),
    // as fichas e o fidget equipados: são os únicos cosméticos que os outros jogadores veem
    worn = {};
  for (const k of ['chip', 'toy']) if (a[k]) worn[k] = String(a[k]).slice(0, 16);
  const same = (x) => x.name === name && Object.keys(worn).every((k) => x[k] === worn[k]);
  if (a.t === 'sit') {
    if (p) {
      if (!p.left && same(p)) return null;
      const n = quiet(s);
      // enquanto esteve fora pode ter ganho dinheiro noutros jogos
      const cash = p.left && a.cash ? Math.max(p.cash, money(a.cash)) : p.cash;
      Object.assign(n.seats[i], { left: false, name, cash, ...worn });
      return n;
    }
    let n = quiet(s);
    // mesa abandonada a meio de uma ronda
    if (s.ph !== 'bet' && s.seats.every((x) => !x || gone(x.id))) {
      n = begin(s, now);
      clear(n, () => true);
    }
    const k = freeSeat(n, now, gone, a.i);
    if (k < 0) return null;
    n.seats[k] = {
      id,
      name,
      cash: money(a.cash),
      bet: 0,
      hands: [],
      ins: 0,
      idle: 0,
      t: now,
      ...worn,
    };
    return n;
  }
  if (!p) return null;
  // com cartas na mesa não se muda de cadeira
  if (a.t === 'move') {
    if (p.left || p.hands.length || s.seats[a.i] !== null) return null;
    const n = quiet(s);
    n.seats[a.i] = n.seats[i];
    n.seats[i] = null;
    return n;
  }
  if (a.t === 'name') {
    if (same(p)) return null;
    const n = quiet(s);
    Object.assign(n.seats[i], { name, ...worn });
    return n;
  }
  if (a.t === 'leave') {
    if (s.ph === 'bet' || !p.hands.length) {
      const n = s.ph === 'bet' ? begin(s, now) : quiet(s);
      n.seats[i] = null;
      if (n.ph === 'bet') ready(n, now);
      return n;
    }
    if (p.left) return null;
    if (s.ph === 'ins' && !p.asked) return answer(s, i, false, now, true);
    const mine = s.ph === 'play' && s.turn[0] === i,
      n = mine ? begin(s, now) : quiet(s);
    n.seats[i].left = true;
    if (mine) next(n, now);
    return n;
  }
  if (a.t === 'give') {
    const j = s.seats.findIndex((x) => x?.id === a.to),
      q = s.seats[j];
    // key: se a resposta se perder na rede, repetir não dá o dinheiro duas vezes
    if (!q || q === p || q.left || gone(q.id) || s.gift?.key === a.key) return null;
    if (!Number.isInteger(a.n) || a.n < 1 || a.n > p.cash || q.cash + a.n > MAX) return null;
    const n = quiet(s);
    n.seats[i].cash -= a.n;
    n.seats[j].cash += a.n;
    n.gift = { key: a.key, from: i, to: j, n: a.n };
    return n;
  }
  // modo dev
  if (a.t === 'set') {
    const n = quiet(s);
    n.seats[i].cash = money(a.n);
    return n;
  }
  if (a.t === 'bet') {
    if (s.ph !== 'bet' || p.bet || !Number.isInteger(a.n) || a.n < CHIPS[0] || a.n > p.cash)
      return null;
    const n = begin(s, now),
      q = n.seats[i];
    Object.assign(q, { bet: a.n, cash: q.cash - a.n, idle: 0, t: now });
    ready(n, now);
    return n;
  }
  if (a.t === 'ins') return s.ph === 'ins' && !p.asked ? answer(s, i, !!a.yes, now) : null;
  const can = moves(s, id);
  // k é o número de cartas que o jogador via: um toque repetido não conta duas vezes
  if (!can?.[a.t] || a.h !== s.turn[1] || a.k !== p.hands[a.h].c.length) return null;
  const n = begin(s, now),
    q = n.seats[i],
    h = q.hands[a.h];
  q.t = now;
  const settle = (x, j, last) => {
    give(n, i, j);
    const t = total(x.c).n;
    x.st = t > 21 ? 'bust' : t === 21 || last ? 'stand' : 'play';
  };
  if (a.t === 'stand') h.st = 'stand';
  else if (a.t === 'hit') settle(h, a.h, false);
  else if (a.t === 'double') {
    q.cash -= h.bet;
    h.bet *= 2;
    h.dbl = true;
    settle(h, a.h, true);
  } else {
    q.cash -= h.bet;
    const aces = points(h.c[0]) === 1;
    q.hands = h.c.map((c) => ({ c: [c], bet: h.bet, st: 'play' }));
    // ases divididos recebem só uma carta cada
    q.hands.forEach((x, j) => settle(x, j, aces));
  }
  next(n, now);
  return n;
}
function answer(s, i, yes, now, left) {
  const last = s.seats.every((p, k) => k === i || !p?.bet || p.asked),
    n = last ? begin(s, now) : quiet(s),
    p = n.seats[i];
  p.asked = true;
  if (left) p.left = true;
  if (yes && p.cash >= p.bet / 2) {
    p.ins = p.bet / 2;
    p.cash -= p.ins;
  }
  if (last) peek(n, now);
  return n;
}
// o que o dealer faz sozinho quando o tempo acaba; qualquer browser à mesa o pode pedir
export function advance(s, now, gone = () => false) {
  if (s.ph === 'bet') {
    const due = s.until && now >= s.until;
    if (!due && !s.seats.some((p) => p && gone(p.id))) return null;
    const n = begin(s, now);
    n.seats = n.seats.map((p) => (p && gone(p.id) ? null : p));
    if (due && betting(n).length) deal(n, now);
    else ready(n, now);
    return n;
  }
  if (now < s.until) return null;
  const n = begin(s, now);
  for (const p of n.seats) if (p && gone(p.id)) p.left = true;
  if (s.ph === 'end') clear(n, gone);
  else if (s.ph === 'ins') {
    for (const p of betting(n)) p.asked = true;
    peek(n, now);
  } else {
    n.seats[n.turn[0]].hands[n.turn[1]].st = 'stand';
    next(n, now);
  }
  return n;
}
