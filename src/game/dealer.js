import { $, el } from '../ui/ui.js';
import { calm } from '../ui/fx.js';

/* O croupier em 3D da mesa de blackjack. Só se descarrega ao abrir a mesa; enquanto não chega,
   ou se o aparelho não o aguentar, fica o croupier desenhado. */
let live = null,
  state = '', // '' por abrir, 'wait' a chegar, 'on' em cena, 'off' não dá neste aparelho
  cv,
  raf = 0,
  dpr = 1;

const open = () => !$('blackjack').hidden && !document.hidden;

function stop(why) {
  cancelAnimationFrame(raf);
  raf = 0;
  live?.free();
  live = null;
  state = 'off';
  cv?.remove();
  $('bjtable').classList.remove('d3');
  if (why) console.warn('Dealer em 3D desligado:', why);
}
async function load() {
  state = 'wait';
  try {
    const { makeDealer } = await import('../dealer3d/stage.js'),
      small = Math.min(innerWidth, innerHeight) < 600;
    cv = el('canvas', '');
    live = await makeDealer(cv, small);
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.addEventListener('webglcontextlost', () => stop('contexto perdido'));
    $('bjdealer').style.setProperty('--rim', live.rim);
    $('bjdealer').append(cv);
    $('bjtable').classList.add('d3');
    new ResizeObserver(fit).observe(cv);
    fit();
    state = 'on';
    live.hello();
    play();
  } catch (e) {
    stop(e);
  }
}
function fit() {
  if (cv.clientWidth) live?.size(cv.clientWidth, cv.clientHeight, dpr);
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
  if (!state && !calm()) load();
  else if (live) {
    play();
    live.watch(x);
  }
}
// de onde sai a carta: da mão dele, ou null se não estiver em cena
export function dealerGives(card) {
  if (!live) return null;
  const a = cv.getBoundingClientRect(),
    t = $('bjfelt').getBoundingClientRect(),
    b = card.getBoundingClientRect(),
    [x, y] = live.deck();
  live.toss(
    ((b.left + b.width / 2 - t.left) / t.width) * 2 - 1,
    Math.min(1, Math.max(0, (b.top - t.top) / t.height)),
  );
  return { left: a.left + x * a.width - b.width / 2, top: a.top + y * a.height - b.height / 2 };
}
export const dealerTurns = () => live?.turn();
export const dealerShuffles = () => live?.shuffle();
