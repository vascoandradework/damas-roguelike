import { shared } from '../core/state.js';
import { $, NAME, el, every, render } from '../ui/ui.js';
import { matchNo } from './match.js';
import { clone, other, result } from '../core/rules.js';
import { netSend, whoName } from '../online/net.js';
import { rankStats } from '../online/ranking.js';
import { playerCard } from '../ui/player.js';

/* relógio de 10 minutos por jogador nos 1x1 (não há na campanha) */
export const CLOCK_MS = 10 * 60 * 1000;
export let clk = { no: 0, w: CLOCK_MS, b: CLOCK_MS },
  clkAt = Date.now(),
  clkTurn = null;
let lastNet = null;
const timed = () => !!shared.S && !$('match').hidden && !(shared.vsBot && shared.boss >= 0);
export const clkText = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`;
};
export function tick() {
  const now = Date.now(),
    spent = now - clkAt;
  clkAt = now;
  if (clk.no !== matchNo) {
    clk = { no: matchNo, w: CLOCK_MS, b: CLOCK_MS };
    clkTurn = null;
  }
  const box = $('clocks');
  box.hidden = !timed();
  if (box.hidden) {
    clkTurn = null;
    return;
  }
  const running = !shared.ended && !result(shared.S) && $('cover').hidden;
  // o tempo que passou é de quem tinha a vez no último registo
  if (running && clkTurn) clk[clkTurn] = Math.max(0, clk[clkTurn] - spent);
  clkTurn = running ? shared.S.turn : null;
  // se o adversário sair, a sala fecha mas os cartões ficam
  if (shared.net) lastNet = { no: matchNo, net: shared.net };
  const net = shared.net || (shared.ended && lastNet?.no === matchNo ? lastNet.net : null);
  const me = net ? net.color : 'w',
    name = (c) =>
      net
        ? c === me
          ? whoName(net, c) || 'Tu'
          : whoName(net, c) || 'Adversário'
        : shared.vsBot
          ? c === 'w'
            ? 'Tu'
            : shared.foeName
          : NAME[c];
  // com cartas o lado esquerdo já está ocupado: fica só o relógio
  box.classList.toggle('cards', shared.classic);
  box.replaceChildren(
    ...[other(me), me].map((c) => {
      const on = clkTurn === c,
        low = clk[c] <= 60000,
        time = clkText(clk[c]);
      return shared.classic
        ? playerCard({
            icon: el('span', 'p ' + c),
            name: name(c),
            time,
            on,
            low,
            stats: net && rankStats(net.rated, c === 'w' ? 0 : 1),
          })
        : el('span', (on ? 'on' : '') + (low ? ' low' : ''), `⏱ ${name(c)} ${time}`);
    }),
  );
  // online é quem está a jogar que declara o fim; se desapareceu, o outro declara 5 s depois
  if (running && clk[shared.S.turn] <= 0) {
    if (shared.net && shared.S.turn !== shared.net.color) {
      clk.gone = clk.gone || now;
      if (now - clk.gone < 5000) return;
    }
    flagFall();
  }
}
function flagFall() {
  shared.gen++;
  shared.rolling = false;
  shared.card = null;
  shared.path = [];
  $('gamble').hidden = true;
  $('fxl').innerHTML = '';
  const loser = shared.S.turn,
    n = clone(shared.S);
  n.timeout = other(loser);
  shared.S = n;
  shared.log = '⏱ Tempo esgotado!';
  netSend({ t: 'state', S: shared.S, log: shared.log });
  render();
}
// online: fica com os tempos de quem acabou de jogar
export function clockSync(t) {
  if (t && clk.no === matchNo) {
    clk.w = t.w;
    clk.b = t.b;
    delete clk.gone;
    clkAt = Date.now();
    clkTurn = null;
  }
}

// corre no arranque, chamado pelo main.js
export function init() {
  every(tick, 200);
}
