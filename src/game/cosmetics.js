import { equipped, readShop } from '../core/shop.js';
import { ls } from '../online/account.js';
import { $ } from '../ui/ui.js';
import { menu, show } from './screens.js';
import { euro, freshSeat, setWallet, wallet } from './wallet.js';

/* Os cosméticos de quem está a jogar. Ficam com o progresso, por isso seguem a conta.
   Dealer, mesa e fundo só os vê quem os tem; as fichas vão para a mesa e todos as veem.
   A loja (e o 3D que ela usa) só se descarrega ao abri-la. */
const KEY = 'damas-cosmeticos';
export const bag = () => readShop(ls.get(KEY));
export const wearing = (kind) => equipped(bag(), kind);
export const saveBag = (s) => ls.set(KEY, JSON.stringify(s));
// uma compra: o que se ganhou e o dinheiro que sobrou guardam-se juntos
export function pay({ s, money }) {
  saveBag(s);
  setWallet(money);
  freshSeat();
}

async function open(mode) {
  menu();
  show('loja');
  $('lojabox').textContent = 'A abrir a loja…';
  try {
    const { openShop } = await import('../skins/shop.js');
    if (!$('loja').hidden) openShop(mode);
  } catch (e) {
    console.error(e);
    $('lojabox').textContent = 'Não deu para abrir a loja. Verifica a internet e tenta outra vez.';
  }
}
// no menu, o botão da loja mostra quanto dinheiro há
export const shopInfo = () => ($('lojainfo').textContent = `Tens ${euro(wallet())}`);

// corre no arranque, chamado pelo main.js
export function init() {
  $('lojabtn').onclick = () => open('loja');
  $('cosmbtn').onclick = () => open('cosmeticos');
}
