import { shared } from '../core/state.js';
import { $, cardEl, el, hideTip } from '../ui/ui.js';
import { map, stats } from './map.js';
import { netClose } from '../online/net.js';
import { idOf } from '../core/cards.js';
import { shopInfo } from './cosmetics.js';
import { musicScreen } from './music.js';

const SCREENS = [
  'menu',
  'settings',
  'quit',
  'map',
  'choose',
  'prep',
  'shop',
  'chest',
  'altar',
  'editor',
  'modes',
  'lobby',
  'match',
  'live',
  'ranking',
  'watch',
  'four',
  'xadrez',
  'blackjack',
  'loja',
];
export function show(id) {
  shared.gen++;
  $('fxl').innerHTML = '';
  $('gamble').hidden = true;
  shared.rolling = false;
  hideTip();
  $('perk')?.remove();
  for (const s of SCREENS) $(s).hidden = s !== id;
  $('cover').hidden = true;
  $('end').hidden = true;
  $('history').hidden = true;
  $('outcome').hidden = true;
  $('unlock').hidden = true;
  $('chal').hidden = true;
  $('deckinfo').hidden = true;
  $('xask').hidden = true;
  $('levels').hidden = true;
  $('stats').hidden = !['map', 'prep', 'shop', 'chest', 'altar', 'match'].includes(id);
  stats();
  musicScreen(id);
  window.scrollTo(0, 0);
}
export function menu() {
  netClose();
  shared.classic = false;
  show('menu');
  shopInfo();
  $('playinfo').textContent = shared.save.started
    ? `Campanha · Mapa ${shared.save.act}`
    : 'Nova campanha';
  if (!document.querySelector('.menucard'))
    for (const [n, s] of [
      ['Chuva de meteoros', 'l'],
      ['Perkeo', 'r'],
    ]) {
      const w = el('div', 'menucard ' + s);
      w.setAttribute('aria-hidden', 'true');
      w.inert = true;
      w.append(cardEl(idOf(n)));
      $('menu').append(w);
    }
}
// em ecrãs largos o mapa lê-se da esquerda para a direita e cabe todo sem scroll
export const wideMap = () => innerWidth >= 1100 && innerHeight >= 520;

// corre no arranque, chamado pelo main.js
export function init() {
  shared.mapWide = null;
  addEventListener('resize', () => {
    if (
      !$('map').hidden &&
      $('pick').hidden !== false &&
      (wideMap() !== shared.mapWide || shared.mapWide)
    )
      map();
  });
}
