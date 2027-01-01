import { START } from '../core/blackjack.js';
import { LEVELS } from '../core/levels.js';
import { ls } from '../online/account.js';

/* dinheiro do blackjack: fica com o progresso, por isso segue a conta */
const KEY = 'damas-blackjack';
export const wallet = () => parseFloat(ls.get(KEY) ?? START);
export const setWallet = (n) => ls.set(KEY, String(n));
// depois de gastar dinheiro fora da mesa, volta-se a ela como alguém novo: o lugar antigo
// pode ainda lá estar com o saldo de antes da compra
export const freshSeat = () => {
  try {
    for (const k of [KEY, KEY + '-cadeira']) sessionStorage.removeItem(k);
  } catch {}
};
export const euro = (n) =>
  (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',')).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ' ',
  ) + ' €';

// o que se ganha por vencer um bot nas Damas Clássicas ou no Xadrez, e cada boss da campanha
const PAY = [1000, 2000, 5000, 10000, 50000];
export const botPay = (level) => PAY[LEVELS.findIndex((l) => l[0] === level)] || 0;
export const bossPay = (boss) => (boss.final ? 10000 : 2000);
// explicação de onde vem o dinheiro, ao lado do saldo na loja
export const howToEarn = () => `<h2>Como ganhar dinheiro</h2>
  <p><b>Blackjack:</b> ganha rondas na mesa. Começas com ${euro(START)}.</p>
  <p><b>Damas Clássicas e Xadrez:</b> vence um bot.</p>
  <ul>${LEVELS.map(([id, name]) => `<li>${name}<b>${euro(botPay(id))}</b></li>`).join('')}</ul>
  <p><b>Campanha:</b> derrota um boss.</p>
  <ul><li>Cada boss<b>${euro(bossPay({}))}</b></li><li>Boss final do mapa<b>${euro(bossPay({ final: true }))}</b></li></ul>`;
// junta ao saldo e devolve a frase para mostrar no fim
export function earn(n) {
  if (!n) return '';
  setWallet(wallet() + n);
  return `+${euro(n)} para o blackjack.`;
}
