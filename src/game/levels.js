import { shared } from '../core/state.js';
import { LEVELS, levelName } from '../core/levels.js';
import { persist } from './save.js';
import { botPay, euro } from './wallet.js';
import { $, el } from '../ui/ui.js';

let before = null;
const close = () => {
  $('levels').hidden = true;
  before?.focus();
};
// pergunta a dificuldade antes de começar; now = a que aparece marcada
export function askLevel(now, go, pay) {
  before = document.activeElement;
  $('levellist').replaceChildren(
    ...LEVELS.map(([id, name]) => {
      const b = el('button', 'big' + (id === now ? ' main' : ''), name);
      if (pay) b.append(el('small', '', `Vitória: ${euro(pay(id))} para o blackjack`));
      if (id === now) b.setAttribute('aria-current', 'true');
      b.onclick = () => {
        $('levels').hidden = true;
        go(id);
      };
      return b;
    }),
  );
  $('levels').hidden = false;
  $('levellist').querySelector('.main').focus();
}
// fora da campanha: lembra-se da última escolha; paid = se vencer este bot dá dinheiro
export const askBot = (go, paid) =>
  askLevel(
    shared.save.botLevel,
    (level) => {
      shared.save.botLevel = level;
      persist();
      go(level);
    },
    paid && botPay,
  );
export const botName = (level) => `Bot (${levelName(level)})`;

// corre no arranque, chamado pelo main.js
export function init() {
  $('levelsback').onclick = close;
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('levels').hidden) close();
  });
}
