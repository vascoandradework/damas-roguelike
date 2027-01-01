import { bossPay, euro } from './wallet.js';
import { shared } from '../core/state.js';
import { BOSSES, LIFE_PRICE, PRICE, maxLives, shopPrice } from './config.js';
import { CARDS, COST, idOf, isMythic, poolNames } from '../core/cards.js';
import { show } from './screens.js';
import { $, cardEl, el } from '../ui/ui.js';
import { here, persist, seeded } from './save.js';
import { coinsFor, manaFor, map, nodeAt, sample, stats } from './map.js';
import { particles, revealFx } from '../ui/fx.js';
import { shuffle } from '../core/rules.js';
import { plural } from './match.js';

// escolher uma carta mais fraca compensa em moedas (a diferença de preço na loja)
const chestBonus = (n, options) =>
  PRICE[Math.max(...options.map((x) => COST[idOf(x)]))] - PRICE[COST[idOf(n)]];
export function chest() {
  show('chest');
  const box = $('choices');
  box.innerHTML = '';
  for (const n of shared.save.chest) {
    const bonus = chestBonus(n, shared.save.chest),
      w = el('div', 'ware');
    const b = el('button', 'buy', bonus ? `Escolher · +${bonus} 🪙` : 'Escolher');
    b.onclick = () => {
      if (!shared.save.chest) return;
      shared.save.unlocked.push(n);
      shared.save.coins += bonus;
      shared.save.chest = null;
      persist();
      map();
    };
    const c = cardEl(idOf(n));
    c.tabIndex = -1;
    c.onclick = b.onclick;
    w.append(c, b);
    box.append(w);
  }
  revealFx(box);
}
export function shop() {
  show('shop');
  // as ofertas ficam fixas para cada loja
  if (!shared.save.offers[shared.save.at]) {
    shared.save.offers[shared.save.at] = seeded('shop' + here(), () =>
      shuffle(locked()).slice(0, 3),
    );
    persist();
  }
  const box = $('wares');
  box.innerHTML = '';
  for (const n of shared.save.offers[shared.save.at]) {
    const i = idOf(n),
      price = shopPrice(COST[i]),
      owned = shared.save.unlocked.includes(n),
      w = el('div', 'ware');
    const b = el('button', 'buy', owned ? 'Comprada' : `Comprar · ${price} 🪙`);
    b.disabled = owned || shared.save.coins < price;
    b.onclick = () => {
      shared.save.coins -= price;
      shared.save.unlocked.push(n);
      persist();
      particles('coin');
      shop();
    };
    const c = cardEl(i);
    c.tabIndex = -1;
    w.append(c, b);
    box.append(w);
  }
  $('shopinfo').textContent =
    `Comuns ${shopPrice(1)}, raras ${shopPrice(2)}, lendárias ${shopPrice(3)} moedas.`;
  $('buylife').textContent = `♥ Comprar 1 vida · ${LIFE_PRICE} 🪙`;
  $('buylife').disabled = shared.save.lives >= maxLives() || shared.save.coins < LIFE_PRICE;
}
// probabilidades [comum, rara, lendária] conforme o nível da carta entregue: raras e lendárias podem descer
const ODDS = {
  free: [
    [85, 13, 2],
    [20, 70, 10],
    [5, 5, 90],
  ],
  paid: [
    [30, 55, 15],
    [10, 65, 25],
    [0, 0, 100],
  ],
};
const BOOST_PRICE = 100;
let picked = [];

export const locked = () => poolNames().filter((n) => !shared.save.unlocked.includes(n));
export function altarRoll(tier, odds, pool) {
  let x = Math.random() * 100,
    t = 0;
  while (t < 2 && x >= odds[tier - 1][t]) x -= odds[tier - 1][t++];
  t++;
  // se já não houver cartas desse nível, vai ao mais próximo (primeiro para cima)
  for (const k of [t, t + 1, t + 2, t - 1, t - 2]) {
    const l = pool.filter((n) => COST[idOf(n)] === k);
    if (l.length) return sample(l);
  }
  return null;
}
export function altar() {
  picked = [];
  shared.boosted = false;
  show('altar');
  $('aresult').hidden = true;
  $('apick').hidden = false;
  drawAltar();
}
export function drawAltar() {
  const can = Math.min(3, locked().length),
    box = $('apool');
  box.innerHTML = '';
  if (shared.save.coins < BOOST_PRICE) shared.boosted = false;
  shared.save.unlocked
    .map(idOf)
    .sort((a, b) => COST[a] - COST[b])
    .forEach((i) => {
      const n = CARDS[i][0],
        e = cardEl(i, shared.save.buffs[n]);
      if (picked.includes(n)) e.classList.add('on');
      else e.disabled = picked.length >= can || !!shared.save.buffs[n] || isMythic(n);
      e.onclick = () => {
        picked = picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n];
        drawAltar();
      };
      box.append(e);
    });
  const b = $('aboost');
  b.disabled = shared.save.coins < BOOST_PRICE;
  b.setAttribute('aria-pressed', shared.boosted);
  b.textContent = shared.boosted
    ? `✨ Sorte reforçada ativa (${BOOST_PRICE} 🪙)`
    : `✨ Reforçar a sorte · ${BOOST_PRICE} 🪙`;
  const o = ODDS[shared.boosted ? 'paid' : 'free'];
  const names = ['Comum', 'Rara', 'Lendária'];
  $('aodds').className = shared.boosted ? 'boosted' : '';
  $('aodds').innerHTML = [0, 1, 2]
    .map((i) => {
      const row = o[i];
      return `<div class="orow"><div class="ogive">Entregas <b class="c${i + 1}">${names[i]}</b> e recebes</div><div class="otiles">${row
        .map(
          (p, k) =>
            `<div class="otile c${k + 1}${p ? '' : ' zero'}"><strong>${p}<small>%</small></strong><span>${names[k]}</span></div>`,
        )
        .join('')}</div><div class="obar" aria-hidden="true">${row
        .map((p, k) => (p ? `<i class="c${k + 1}" style="width:${p}%"></i>` : ''))
        .join('')}</div></div>`;
    })
    .join('');
  $('atrade').disabled = picked.length < 2;
  $('atrade').textContent =
    can < 2
      ? 'Já não há cartas novas para trocar'
      : picked.length < 2
        ? `Escolhe 2 ou 3 cartas (${picked.length})`
        : `Trocar ${picked.length} cartas`;
}
export function trade() {
  if (!shared.save.altar || picked.length < 2 || picked.length > 3) return;
  if (shared.boosted) {
    if (shared.save.coins < BOOST_PRICE) return;
    shared.save.coins -= BOOST_PRICE;
  }
  let pool = locked();
  const got = [];
  seeded('altar' + here() + shared.boosted, () => {
    for (const old of picked) {
      const n = altarRoll(COST[idOf(old)], ODDS[shared.boosted ? 'paid' : 'free'], pool);
      if (!n) break;
      pool = pool.filter((x) => x !== n);
      got.push([old, n]);
    }
  });
  for (const [old, n] of got) {
    shared.save.unlocked = shared.save.unlocked.map((x) => (x === old ? n : x));
    shared.save.deck = shared.save.deck.map((x) => (x === old ? n : x));
  }
  shared.save.altar = false;
  persist();
  stats();
  $('apick').hidden = true;
  $('aresult').hidden = false;
  const box = $('anew');
  box.innerHTML = '';
  for (const [old, n] of got) {
    const w = el('div', 'ware'),
      c = cardEl(idOf(n));
    c.tabIndex = -1;
    w.append(c, el('small', '', `em vez de ${old}`));
    box.append(w);
  }
  window.scrollTo(0, 0);
  revealFx(box);
  if (got.some(([, n]) => COST[idOf(n)] === 3)) particles('coin');
}
export function prep(i) {
  shared.boss = i;
  const b = BOSSES[i];
  show('prep');
  $('pname').textContent = b.name;
  $('pdesc').textContent = `${b.style}. ${b.desc} Começa com ${manaFor(i)} de mana.`;
  $('preward').textContent =
    `Recompensa: ${coinsFor(i)} moedas, ${euro(bossPay(b))} para o blackjack e ${shared.nodeId && nodeAt(shared.nodeId).buff ? '✨ 1 BUFF para uma carta tua' : b.final ? '👑 1 de 3 cartas novas, com buffs' : '1 carta do estilo dele'}. Se perderes, perdes 1 vida.`;
  $('pface').innerHTML = shared.ART(b.icon);
  $('pboss').innerHTML = '';
  for (const n of b.deck) {
    const s = el('span', 'chip t' + COST[idOf(n)], n);
    s.title = CARDS[idOf(n)][1];
    $('pboss').append(s);
  }
  $('pmine').textContent =
    `O teu baralho: ${shared.save.deck.length} cartas${shared.save.copies.length ? ' + ' + plural(shared.save.copies.length) : ''}` +
    (shared.save.deck.length < 10 ? ' (precisas de pelo menos 10)' : '');
  $('fight').disabled = shared.save.deck.length < 10;
}

// corre no arranque, chamado pelo main.js
export function init() {
  shared.boosted = false;
}
