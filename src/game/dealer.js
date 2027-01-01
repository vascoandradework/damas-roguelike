import { BASE } from '../core/shop.js';
import { $, el } from '../ui/ui.js';
import { calm } from '../ui/fx.js';
import { wearing } from './cosmetics.js';

/* O dealer em 3D da mesa de blackjack: o croupier, ou o que estiver equipado. Só se descarrega ao
   abrir a mesa; enquanto não chega, ou se o aparelho não o aguentar, fica uma imagem. */
let live = null,
  state = '', // '' por abrir, 'wait' a chegar, 'on' em cena, 'off' não dá neste aparelho
  who = '', // de quem é a cena
  cv,
  raf = 0,
  dpr = 1;
const watcher = new ResizeObserver(() => fit());

const open = () => !$('blackjack').hidden && !document.hidden;

function clear() {
  cancelAnimationFrame(raf);
  raf = 0;
  const old = live;
  live = null;
  watcher.disconnect();
  cv?.remove();
  cv = null;
  $('bjtable').classList.remove('d3', 'guest');
  old?.free();
}
function stop(why) {
  clear();
  state = 'off';
  if (why) console.warn('Dealer em 3D desligado:', why);
}
// a imagem do dealer equipado, no lugar do croupier desenhado
function still() {
  const box = $('bjdealer');
  box.querySelector('img')?.remove();
  box.classList.toggle('dressed', who !== BASE.dealer);
  if (who === BASE.dealer) return;
  const i = el('img', '');
  i.src = `assets/skins/cut/${who}.webp`;
  i.alt = '';
  box.append(i);
}
async function guest(c, small, id) {
  const { stage } = await import('../skins/dealers/dealer3d.js'),
    s = stage(c, { quality: small ? 0.6 : 0.8, bare: true });
  await s.pick(id);
  return s.game;
}
async function load() {
  state = 'wait';
  const id = who,
    c = el('canvas', '');
  try {
    const small = Math.min(innerWidth, innerHeight) < 600,
      base = id === BASE.dealer,
      next = base
        ? await (await import('../dealer3d/stage.js')).makeDealer(c, small)
        : await guest(c, small, id);
    // trocou de dealer enquanto este chegava
    if (who !== id) {
      next.free();
      state = '';
      return;
    }
    cv = c;
    live = next;
    dpr = Math.min(devicePixelRatio || 1, 2);
    c.addEventListener('webglcontextlost', () => cv === c && stop('contexto perdido'));
    $('bjdealer').style.setProperty('--rim', live.rim);
    $('bjdealer').append(cv);
    $('bjtable').classList.add('d3');
    $('bjtable').classList.toggle('guest', !base);
    watcher.observe(cv);
    fit();
    state = 'on';
    live.hello();
    play();
  } catch (e) {
    if (who === id) stop(e);
    else state = '';
  }
}
function fit() {
  if (cv?.clientWidth) live?.size(cv.clientWidth, cv.clientHeight, dpr);
}
function play() {
  if (raf || state !== 'on') return;
  let last = performance.now(),
    slow = 0;
  const loop = (t) => {
    raf = 0;
    if (!live || !open()) return;
    raf = requestAnimationFrame(loop);
    const ms = t - last;
    last = t;
    live.frame(ms / 1000);
    // se o aparelho não acompanha, desenha com menos pontos; se nem assim, volta ao desenho
    slow = ms > 400 ? slow : Math.max(0, slow + (ms > 36 ? ms : -ms * 2));
    if (slow < 1500) return;
    slow = 0;
    if (dpr > 0.8) {
      dpr = Math.max(0.8, dpr * 0.72);
      fit();
    } else if (ms > 90) stop('muito lento');
  };
  raf = requestAnimationFrame(loop);
}

// chamado a cada volta do relógio da mesa; x é o lado de quem joga, de -1 a 1, ou null
export function dealerTick(x) {
  const id = wearing('dealer');
  if (id !== who) {
    who = id;
    still();
    if (live) clear();
    if (state !== 'wait') state = '';
  }
  if (!state && !calm()) load();
  else if (live) {
    play();
    live.watch(x);
  }
}
// um ponto do desenho, de 0 a 1, para o canto de uma carta com o tamanho desta
function corner([x, y], card) {
  const a = cv.getBoundingClientRect(),
    b = card.getBoundingClientRect();
  return { left: a.left + x * a.width - b.width / 2, top: a.top + y * a.height - b.height / 2 };
}
// espera pelo número do dealer, mas nunca mais do que ms
const soon = (p, card, ms) =>
  Promise.race([p, new Promise((ok) => setTimeout(ok, ms))]).then(
    (at) => at && cv && corner(at, card),
  );
/* De onde sai a carta: da mão dele, ou null se não estiver em cena. Os dealers da loja fazem
   primeiro o número deles com a carta (name, ou '' se for tapada): nesse caso é uma promessa. */
export function dealerGives(card, name) {
  if (!live) return null;
  const t = $('bjfelt').getBoundingClientRect(),
    b = card.getBoundingClientRect(),
    x = ((b.left + b.width / 2 - t.left) / t.width) * 2 - 1,
    z = Math.min(1, Math.max(0, (b.top - t.top) / t.height));
  if (live.give) return soon(live.give(name, x, z), card, 1300);
  live.toss(x, z);
  return corner(live.deck(), card);
}
export function dealerTurns(card, name, up) {
  if (live?.reveal) return soon(live.reveal(name, up), card, 1700);
  live?.turn();
  return null;
}
export const dealerShuffles = () => live?.shuffle();
