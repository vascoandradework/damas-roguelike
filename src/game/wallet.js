import { START } from '../core/blackjack.js';
import { LEVELS } from '../core/levels.js';
import { ls } from '../online/account.js';

/* dinheiro do blackjack: fica com o progresso, por isso segue a conta */
const KEY = 'damas-blackjack';
export const wallet = () => parseFloat(ls.get(KEY) ?? START);
export const setWallet = (n) => ls.set(KEY, String(n));
export const euro = (n) =>
  (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',')).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ' ',
  ) + ' €';

// o que se ganha por vencer um bot nas Damas Clássicas ou no Xadrez, e cada boss da campanha
const PAY = [5, 10, 25, 50, 500];
export const botPay = (level) => PAY[LEVELS.findIndex((l) => l[0] === level)] || 0;
export const bossPay = (boss) => (boss.final ? 50 : 10);
// junta ao saldo e devolve a frase para mostrar no fim
export function earn(n) {
  if (!n) return '';
  setWallet(wallet() + n);
  return `+${euro(n)} para o blackjack.`;
}
