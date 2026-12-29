import { shared } from '../core/state.js';
import { $, NAME, el, showTip, tipOn } from './ui.js';
import { CARDS, COST, TIER } from '../core/cards.js';
import { BUFFS, buffTip } from '../core/buffs.js';
import { matchNo } from '../game/match.js';
import { calm } from './fx.js';

/* lista de jogadas à esquerda e ajuste do jogo à altura da janela */

// corre no arranque, chamado pelo main.js
export function init() {
  (() => {
    const side = el('aside', '');
    side.id = 'side';
    side.hidden = true;
    side.setAttribute('aria-label', 'Poderes usados');
    const list = el('div', '');
    list.id = 'sidelist';
    side.append(el('h3', '', 'Poderes usados'), list);
    document.body.append(side);
    let plays = 0;
    // só os poderes usados; passar o rato (ou tocar) mostra o que fazem
    function add(e) {
      const [name, desc] = CARDS[e.i],
        row = el('button', 'move ' + e.col + ' t' + COST[e.i]);
      row.type = 'button';
      const w = !$('watch').hidden,
        mine = shared.net ? shared.net.color : 'w',
        who =
          w || (!shared.net && !shared.vsBot)
            ? NAME[e.col]
            : e.col === mine
              ? 'Tu'
              : shared.net
                ? 'Adversário'
                : shared.foeName;
      const k = COST[e.i],
        art = el('span', 'mart'),
        info = el('span', '');
      art.innerHTML = shared.ART(name);
      info.append(
        el('b', '', name + (BUFFS[e.buff] ? ' ' + BUFFS[e.buff][1] : '')),
        el('span', 'who', `${who} · ${TIER[k]} · ${k} mana`),
      );
      if (e.res) info.append(el('em', '', e.res));
      row.append(art, info);
      tipOn(row, buffTip(e.i, e.buff, `${TIER[k]} · ${k} de mana. `));
      row.onclick = () => showTip(row, row.tipLines);
      list.prepend(row);
    }
    let seen = '';
    function follow() {
      const w = !$('watch').hidden && window.watchLog;
      const log = w
        ? w.log.map(([i, col, res, buff]) => ({ i, col, res, buff })).filter((e) => CARDS[e.i])
        : shared.playLog;
      const key = w ? 'w' + w.id : 'm' + matchNo;
      if (seen !== key || log.length < plays) {
        seen = key;
        plays = 0;
        list.innerHTML = '';
      }
      for (; plays < log.length; plays++) add(log[plays]);
    }
    // encolhe as filas de cartas em ecrãs baixos e dá ao tabuleiro todo o espaço que sobra
    function fit(id, boardId, rows, base) {
      const box = $(id);
      if (box.hidden) return;
      const board = $(boardId),
        k = Math.max(0.42, Math.min(1, innerHeight / base));
      for (const r of box.querySelectorAll(rows)) r.style.zoom = k.toFixed(3);
      const b = board.getBoundingClientRect(),
        r = box.getBoundingClientRect(),
        others = r.height - b.height,
        top = r.top + scrollY;
      const wide = box.clientWidth * 0.96,
        size = Math.floor(
          Math.max(Math.min(200, wide), Math.min(innerHeight - top - others - 14, wide, 640)),
        );
      if (Math.abs(size - b.width) > 2) board.style.width = size + 'px';
    }
    // a ver: em ecrãs largos o tabuleiro fica à esquerda e as mãos à direita, com as cartas legíveis
    function fitWatch() {
      const box = $('watch');
      if (box.hidden) return;
      const b = $('wboard'),
        wide = innerWidth >= 900,
        top = b.getBoundingClientRect().top + scrollY;
      const size = Math.floor(
        wide
          ? Math.max(260, Math.min(innerHeight - top - 96, box.clientWidth * 0.45, 560))
          : Math.min(innerWidth * 0.92, 420),
      );
      if (Math.abs(size - b.getBoundingClientRect().width) > 2) b.style.width = size + 'px';
    }
    // mesa larga: o tabuleiro inclinado ocupa o que sobra entre o topo e a mão
    function fitTable() {
      const m = $('match'),
        b = $('board');
      for (const r of m.querySelectorAll('.foerow,.merow')) r.style.zoom = '';
      m.style.setProperty('--rc', innerWidth >= 1200 ? '250px' : '150px');
      $('hand').style.zoom = Math.max(0.66, Math.min(1, innerHeight / 900)).toFixed(3);
      const g = m.querySelector('.game'),
        r = g.getBoundingClientRect(),
        free = r.bottom - b.offsetTop - m.offsetTop - (shared.classic ? 40 : 6);
      // inclinado a 24 graus o tabuleiro ocupa cerca de 88% da altura
      const k =
          calm() || !b.offsetHeight
            ? 0.9
            : Math.max(0.7, Math.min(1, b.getBoundingClientRect().height / b.offsetHeight)),
        size = Math.floor(Math.max(230, Math.min(free / k, r.width * 0.88, 760)));
      // onde o tabuleiro ficou mesmo, já inclinado, para os cartões dos jogadores
      const at = b.getBoundingClientRect();
      m.style.setProperty('--bx', Math.round(at.left - r.left) + 'px');
      m.style.setProperty('--by', Math.round(at.top - r.top) + 'px');
      m.style.setProperty('--bh', Math.round(at.height) + 'px');
      if (Math.abs(size - b.offsetWidth) > 2) b.style.width = size + 'px';
      if (!shared.classic) {
        const f = m.querySelector('.foerow').getBoundingClientRect(),
          e = $('me').getBoundingClientRect(),
          s = document.body.style;
        s.setProperty('--st', f.bottom + 14 + 'px');
        s.setProperty('--sb', innerHeight - e.top + 14 + 'px');
      }
      document.body.style.setProperty(
        '--cb',
        innerHeight - m.querySelector('.bar').getBoundingClientRect().top + 10 + 'px',
      );
    }
    function tick() {
      const inMatch = !$('match').hidden,
        watching = !$('watch').hidden,
        wide = innerWidth >= 900;
      if (inMatch || watching) follow();
      side.hidden = !(wide && ((inMatch && !shared.classic) || (watching && window.watchLog)));
      document.body.classList.toggle('hasside', !side.hidden);
      document.body.classList.toggle('inmatch', inMatch);
      document.body.classList.toggle('chaton', !$('chat').hidden);
      if (inMatch && innerWidth >= 1000 && innerHeight >= 480) fitTable();
      else {
        $('hand').style.zoom = '';
        fit('match', 'board', '.foerow,.merow', 1);
      }
      fitWatch();
    }
    setInterval(tick, 250);
    addEventListener('resize', tick);
  })();
}
