import { shared } from '../core/state.js';
import { $, NAME, el, every, render } from '../ui/ui.js';
import { matchNo } from './match.js';
import { clone, other, result } from '../core/rules.js';
import { netSend, whoName } from '../online/net.js';
import { rankTag } from '../online/ranking.js';

/* relógio de 10 minutos por jogador nos 1x1 (não há na campanha) */
export const CLOCK_MS = 10 * 60 * 1000;
export let clk = { no: 0, w: CLOCK_MS, b: CLOCK_MS },
  clkAt = Date.now(),
  clkTurn = null;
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
  const me = shared.net ? shared.net.color : 'w',
    name = (c) =>
      shared.net
        ? c === me
          ? whoName(shared.net, c) || 'Tu'
          : whoName(shared.net, c) || 'Adversário'
        : shared.vsBot
          ? c === 'w'
            ? 'Tu'
            : shared.foeName
          : NAME[c];
  box.innerHTML = '';
  for (const c of [other(me), me]) {
    const e = el(
      'span',
      (clkTurn === c ? 'on' : '') + (clk[c] <= 60000 ? ' low' : ''),
      `⏱ ${name(c)} `,
    );
    const tag = shared.net && rankTag(shared.net.rated, c === 'w' ? 0 : 1);
    if (tag) e.append(el('small', '', tag), ' ');
    e.append(clkText(clk[c]));
    box.append(e);
  }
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
