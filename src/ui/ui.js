import { shared } from '../core/state.js';
import {
  PERM,
  applyMove,
  clone,
  dark,
  endTurn,
  has,
  legalMoves,
  other,
  result,
  shuffle,
} from '../core/rules.js';
import {
  CARDS,
  COST,
  TIER,
  baseOf,
  canEcho,
  canPlay,
  copyOf,
  echoCard,
  idOf,
  isCopy,
  playCard,
  playable,
  poolNames,
  randomTargets,
  targets,
} from '../core/cards.js';
import { BUFFS, buffTip, costOf } from '../core/buffs.js';
import { boardFx, castFx, coin3d, drawFx, rollCube, rpsReveal, trapFx } from './fx.js';
import { finish, matchNo } from '../game/match.js';
import { netSend } from '../online/net.js';
import { toast } from '../online/account.js';
import { SPEED } from '../game/config.js';
import { think } from '../core/think.js';
import { cleanLook, myLook } from '../game/cosmetics.js';
import { dress } from '../game/board.js';

export const $ = (id) => document.getElementById(id);
export const NAME = { w: 'Brancas', b: 'Pretas' };

export let pick;
let decks;
let building = 'w';

// tira as casas e deixa as telas das skins e dos fidgets
export function clearSquares(board) {
  for (const e of [...board.children]) if (e.matches('.sq')) e.remove();
}
// o que cada cor tem equipado; no mesmo ecrã e contra o bot o outro lado é o de origem
let room = { no: -1, net: null };
// a sala fecha quando o adversário sai, mas o tabuleiro continua à vista
export function roomNow() {
  if (shared.net?.started) room = { no: matchNo, net: shared.net };
  return room.no === matchNo ? room.net : null;
}
export function lookOf(c) {
  // os cosméticos são só das Damas Clássicas: nos Poderes e na campanha fica tudo de origem
  if (!shared.classic) return cleanLook(null, 'damas');
  const net = roomNow();
  return c === (net?.color || 'w') ? myLook('damas') : cleanLook(net?.look, 'damas');
}
const same = (a, q) => a && a[0] === q[0] && a[1] === q[1];
const randomDeck = () => shuffle(poolNames().map(idOf)).slice(0, 15);
// inclinação 3D a seguir o ponteiro
function tilt(e) {
  e.onpointermove = (v) => {
    if (v.pointerType !== 'mouse') return;
    const b = e.getBoundingClientRect(),
      x = (v.clientX - b.left) / b.width - 0.5,
      y = (v.clientY - b.top) / b.height - 0.5;
    e.style.setProperty('--ry', x * 22 + 'deg');
    e.style.setProperty('--rx', -y * 18 + 'deg');
    e.style.setProperty('--gx', (x + 0.5) * 100 + '%');
    e.style.setProperty('--gy', (y + 0.5) * 100 + '%');
  };
  e.onpointerleave = () => {
    for (const p of ['--rx', '--ry', '--gx', '--gy']) e.style.removeProperty(p);
  };
}
// abre a mão em leque e sobrepõe as cartas quando não cabem
function fan() {
  hideTip();
  const hand = $('hand'),
    list = [...hand.children],
    n = list.length;
  if (!n) return;
  // no telemóvel a mão desliza de lado em vez de se sobrepor
  if (hand.clientWidth < 500) {
    list.forEach((c) => {
      c.style.marginLeft = '0';
      c.style.setProperty('--rz', '0deg');
      c.style.setProperty('--dy', '0px');
    });
    return;
  }
  const w = list[0].offsetWidth,
    gap = n > 1 ? Math.min(4, (hand.clientWidth - 24 - n * w) / (n - 1)) : 0;
  list.forEach((c, i) => {
    const d = i - (n - 1) / 2;
    c.style.marginLeft = i ? gap + 'px' : '0';
    c.style.setProperty('--rz', d * Math.min(5, 28 / n) + 'deg');
    c.style.setProperty('--dy', Math.abs(d) * Math.min(7, 40 / n) + 'px');
  });
}
export function cardEl(i, buff) {
  const [n, d] = CARDS[i],
    k = COST[i],
    e = document.createElement('button');
  e.className = 'card t' + k + (isCopy(i) ? ' copy' : '');
  const top = el('span', 'top'),
    art = el('span', 'art'),
    cost = el('span', 'cost', k);
  cost.title = `Custa ${k} de mana`;
  top.append(el('span', 'tier', TIER[k]), cost);
  art.innerHTML = shared.ART(n);
  e.append(
    top,
    el('b', 'name', n),
    art,
    el('span', 'type', `[ ${shared.ART.family(n)} ]`),
    el('span', 'desc', d),
  );
  if (buff && BUFFS[buff]) {
    const [name, icon, r, desc] = BUFFS[buff],
      fx = el('span', 'edition');
    fx.setAttribute('aria-hidden', 'true');
    e.setAttribute('aria-label', `${n}, buff ${name}: ${desc}`);
    e.classList.add('buffed', 'bx-' + buff);
    e.append(fx);
  }
  tilt(e);
  if (buff && BUFFS[buff]) {
    if (buff === 'polida') cost.textContent = Math.max(1, k - 1);
    tipOn(e, buffTip(i, buff));
  }
  return e;
}
export function cover() {
  render();
  $('coverText').textContent = `Passa o ecrã: vez das ${NAME[shared.S.turn]}`;
  $('cover').hidden = false;
}
const botTurn = () => shared.vsBot && shared.S.turn === 'b' && !result(shared.S);
const pathMoves = () =>
  legalMoves(shared.S).filter((m) => shared.path.every((q, i) => same(m.path[i], q)));
export function render() {
  const res = result(shared.S),
    col = shared.S.turn,
    me = shared.vsBot ? 'w' : shared.net ? shared.net.color : col,
    busy = botTurn() || !!res || !!(shared.net && col !== shared.net.color);
  const moves = res ? [] : legalMoves(shared.S),
    cands = shared.path.length ? pathMoves() : [];
  const tg = shared.card
    ? targets(shared.S, shared.card.i, shared.card.ch).filter((q) =>
        playable(shared.S, shared.card.i, [...shared.card.ch, q]),
      )
    : [];
  $('perk')?.remove();
  const board = $('board');
  clearSquares(board);
  const after = board.firstChild,
    cells = Array(64).fill(null);
  hideTip();
  const cur = shared.path[shared.path.length - 1];
  for (let n = 0; n < 64; n++) {
    const j = shared.flipped ? 63 - n : n,
      r = j >> 3,
      c = j % 8,
      q = [r, c];
    const el = document.createElement('button');
    el.className = 'sq' + (dark(r, c) ? ' d' : '');
    el.setAttribute('aria-label', 'abcdefgh'[c] + (8 - r));
    if (shared.S.walls[q]) {
      el.classList.add('wall');
      tipOn(el, [['Muralha', 'Casa bloqueada durante mais alguns turnos.', 'Muralha']]);
    }
    if (shared.S.traps[q] === me) {
      const t = document.createElement('span');
      t.className = 'tr';
      t.innerHTML = shared.ART('Armadilha');
      el.append(t);
      tipOn(el, [['A tua armadilha', 'Destrói a peça inimiga que aqui parar.', 'Armadilha']]);
    }
    let p = shared.S.b[r][c];
    if (shared.path.length > 1) {
      if (same(shared.path[0], q)) p = null;
      if (same(cur, q)) p = shared.S.b[shared.path[0][0]][shared.path[0][1]];
    }
    if (p) {
      cells[(7 - r) * 8 + c] = { b: p.c === 'b' ? 1 : 0, k: p.k || has(p, 'tempKing') ? 1 : 0 };
      const d = document.createElement('span');
      d.className = 'p ' + p.c;
      d.textContent = p.k || has(p, 'tempKing') ? '♛' : '';
      const on = powersOf(p);
      if (on.length) {
        d.classList.add('powered', ...on.map((k) => 'fx-' + k));
        const f = document.createElement('span');
        f.className = 'badges';
        for (const k of on.slice(0, 3)) {
          const i = document.createElement('i');
          i.innerHTML = shared.ART(POWERS[k][0]);
          f.append(i);
        }
        if (on.length > 3) {
          const i = document.createElement('i');
          i.textContent = '+' + (on.length - 3);
          f.append(i);
        }
        d.append(f);
        tipOn(
          el,
          on.map((k) => [
            POWERS[k][0],
            POWERS[k][1] + (p.fx[k] < PERM ? ' (temporário)' : ''),
            POWERS[k][0],
          ]),
        );
      }
      el.append(d);
    }
    if (shared.card) {
      if (tg.some((t) => same(t, q))) el.classList.add('to');
      if (shared.card.ch.some((t) => same(t, q))) el.classList.add('sel');
    } else if (!busy) {
      if (same(cur, q)) el.classList.add('sel');
      else if (shared.path.length < 2 && moves.some((m) => same(m.path[0], q)))
        el.classList.add('can');
      if (cands.some((m) => m.path[shared.path.length] && same(m.path[shared.path.length], q)))
        el.classList.add('to');
    }
    el.onclick = () => {
      const tip = el.tipLines;
      click(q);
      if (tip && matchMedia('(hover:none)').matches) {
        const now = board.children[n];
        if (now) showTip(now, tip);
      }
    };
    board.insertBefore(el, after);
  }
  dress(board, {
    game: 'damas',
    pair: [lookOf('w').s, lookOf('b').s],
    low: shared.flipped ? 1 : 0,
    key: 'm' + matchNo,
    cells,
  });
  $('status').textContent =
    res === 'draw'
      ? 'Empate!'
      : res
        ? `Vitória das ${NAME[res]}!`
        : botTurn()
          ? `${shared.foeName} está a pensar…`
          : shared.card
            ? `${shared.card.echo ? '🔁 ' : ''}${CARDS[shared.card.i][0]}${shared.card.echo ? ' outra vez' : ''}: escolhe ${shared.card.ch.length ? 'o segundo alvo' : 'um alvo'}`
            : shared.net
              ? (col === shared.net.color ? `É a tua vez (${NAME[col]})` : 'Vez do adversário…') +
                (col === shared.net.color &&
                moves[0]?.taken.length &&
                moves.every((m) => m.taken.length)
                  ? ' — captura obrigatória'
                  : '')
              : `Vez das ${NAME[col]}${shared.S.pl[col].fx.extra ? ' — jogada dupla' : ''}${moves[0]?.taken.length && moves.every((m) => m.taken.length) ? ' — captura obrigatória' : ''}`;
  $('log').textContent = shared.log;
  hud(other(me), false);
  hud(me, true);
  const hand = $('hand');
  hand.innerHTML = '';
  if (!res)
    shared.S.pl[me].hand.forEach((i, h) => {
      const e = cardEl(i, shared.S.pl[me].buffs?.[i]);
      e.querySelector('.cost').textContent = costOf(shared.S, me, i);
      e.disabled = busy || shared.path.length > 1 || !canPlay(shared.S, i);
      const short = costOf(shared.S, me, i) - shared.S.pl[me].mana;
      if (!e.disabled) e.classList.add('ready');
      else if (short > 0) e.classList.add('nomana');
      // etiqueta a dizer porque está (ou não) disponível
      e.append(
        el(
          'span',
          'state',
          !e.disabled
            ? '✔ Pronta a jogar'
            : short > 0
              ? `🔒 Falta ${short} de mana`
              : busy
                ? '⏳ Espera'
                : shared.path.length > 1
                  ? '⏳ Acaba a jogada'
                  : '✖ Sem alvo',
        ),
      );
      if (shared.card?.h === h) e.classList.add('on');
      tipOn(
        e,
        buffTip(i, shared.S.pl[me].buffs?.[i], `Custa ${costOf(shared.S, me, i)} de mana. `),
      );
      e.onclick = () => choose(h, i);
      hand.append(e);
    });
  fan();
  boardFx();
  drawFx(me);
  trapFx(me);
  $('cancel').hidden = !shared.card;
  $('cancel').textContent = shared.card?.echo ? 'Saltar repetição' : 'Cancelar carta';
  $('pass').hidden = busy || !!shared.card || moves.length > 0;
  if (res) finish(res);
}
export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
// poderes que ficam numa peça: [carta, o que faz]
export let POWERS;
let TURNFX;
export const powersOf = (p) => Object.keys(POWERS).filter((k) => has(p, k));
export function hideTip() {
  $('tip').hidden = true;
}
// lines: [título, texto, carta para o ícone]
export function showTip(target, lines) {
  const t = $('tip');
  t.innerHTML = '';
  for (const [title, text, icon] of lines) {
    const row = el('div', 'tiprow');
    if (icon) {
      const i = el('span', 'tipicon');
      i.innerHTML = shared.ART(icon);
      row.append(i);
    }
    const d = el('div');
    d.append(el('b', '', title), el('span', '', text));
    row.append(d);
    t.append(row);
  }
  t.hidden = false;
  const r = target.getBoundingClientRect(),
    w = t.offsetWidth,
    h = t.offsetHeight;
  t.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px';
  t.style.top = (r.top - h - 8 > 6 ? r.top - h - 8 : r.bottom + 8) + 'px';
}
export function tipOn(e, lines) {
  e.onmouseenter = () => showTip(e, lines);
  e.onmouseleave = hideTip;
  e.onfocus = () => showTip(e, lines);
  e.onblur = hideTip;
  e.tipLines = lines;
}
// cristal facetado em SVG
const CRYSTAL =
  '<svg viewBox="0 0 24 36" aria-hidden="true"><ellipse cx="12" cy="34" rx="7" ry="1.8" fill="#0006"/><path d="M12 1L22 11L12 14Z" fill="#7cc8ff"/><path d="M12 1L2 11L12 14Z" fill="#d6f1ff"/><path d="M2 11L12 14V32L3 22Z" fill="#3a97ee"/><path d="M22 11L12 14V32L21 22Z" fill="#12509f"/><path d="M12 1L22 11L21 22L12 32L3 22L2 11Z" fill="none" stroke="#eaf8ff" stroke-width=".9" stroke-linejoin="round"/><path d="M5 12L9 13.200V24L5.500 20Z" fill="#fff" opacity=".55"/></svg>';
function hud(col, mine) {
  const P = shared.S.pl[col],
    pre = mine ? 'me' : 'foe',
    name = shared.net
      ? mine
        ? 'Tu'
        : 'Adversário'
      : mine
        ? shared.vsBot
          ? 'Tu'
          : NAME[col]
        : shared.vsBot
          ? shared.foeName
          : NAME[col];
  // baralho
  const box = $(pre);
  box.innerHTML = '';
  box.classList.toggle('active', shared.S.turn === col && !result(shared.S));
  const deck = el('button', 'deck3d'),
    stack = el('span', 'stack'),
    n = P.deck.length;
  deck.setAttribute('aria-label', `Baralho de ${name}: ${n} cartas`);
  if (!n) stack.append(el('span', 'empty'));
  for (let i = Math.max(0, n - 24); i < n; i++) {
    const c = el('span', 'back' + (i === n - 1 ? ' top' : ''));
    c.style.transform = `translateZ(${(i - Math.max(0, n - 24)) * 3}px)`;
    stack.append(c);
  }
  deck.append(stack, el('span', 'left', n === 1 ? '1 carta' : `${n} cartas`));
  box.append(el('h2', '', name), deck);
  // mana
  const mana = $(pre + 'mana');
  mana.innerHTML = '';
  const gems = el('div', 'crystals');
  gems.tabIndex = 0;
  gems.setAttribute('aria-label', `${P.mana} de mana`);
  for (let i = 0; i < Math.min(P.mana, 8); i++) {
    const c = el('i');
    c.innerHTML = CRYSTAL;
    c.style.animationDelay = -i * 0.35 + 's';
    gems.append(c);
  }
  if (!P.mana) {
    const c = el('i', 'none');
    c.innerHTML = CRYSTAL;
    gems.append(c);
  }
  tipOn(gems, [[`${P.mana} de mana`, 'Ganha-se ao capturar peças e ao fazer uma dama (+2).']]);
  mana.append(gems, el('b', 'manacount', P.mana));
  const active = Object.keys(TURNFX).filter((k) => P.fx[k] > 0);
  if (active.length) {
    const d = el('div', 'active-fx');
    for (const k of active) {
      const i = el('span', 'fxchip');
      i.innerHTML = shared.ART(TURNFX[k]);
      const c = CARDS[idOf(TURNFX[k])];
      tipOn(i, [[c[0], c[1], c[0]]]);
      d.append(i);
    }
    mana.append(d);
  }
  // a mão do adversário vê-se de costas
  if (!mine) {
    const h = $('foehand');
    h.innerHTML = '';
    const k = P.hand.length;
    for (let i = 0; i < k; i++) {
      const c = el('span', 'back'),
        d = i - (k - 1) / 2;
      c.style.transform = `translateY(${-Math.abs(d) * Math.min(4, 24 / k)}px) rotate(${-d * Math.min(6, 32 / k)}deg)`;
      if (i) c.style.marginLeft = -Math.max(14, Math.min(40, 52 - 240 / k)) + 'px';
      h.append(c);
    }
    h.setAttribute('aria-label', `${name}: ${k} cartas na mão`);
    tipOn(h, [[`${k} na mão`, `Cartas de ${name}.`]]);
  }
}
function choose(h, i) {
  if (shared.rolling || shared.card?.echo) return;
  if (shared.card?.h === h) {
    shared.card = null;
    return render();
  }
  shared.path = [];
  shared.card = { h, i, ch: [] };
  if (CARDS[i][4]?.pick) return pickCopy();
  if (!CARDS[i][2].length) return finishCard();
  render();
}
// Perkeo, ADN e Espelho: escolher na mão a carta a copiar
function pickCopy() {
  // o tabuleiro desenha-se sem carta escolhida: o Perkeo não tem alvos no tabuleiro
  const mine = shared.card;
  shared.card = null;
  render();
  shared.card = mine;
  const now = shared.S,
    hand = shared.S.pl[shared.S.turn].hand.filter((_, k) => k !== mine.h),
    list = [...new Set(hand.map(baseOf))].map((b) => (hand.includes(b) ? b : copyOf(b)));
  if (!list.length) return dropCard();
  const box = el('div', ''),
    row = el('div', 'pickrow'),
    end = () => box.remove();
  box.id = 'perk';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Escolhe a carta a copiar');
  for (const i of list) {
    const c = cardEl(i, shared.S.pl[shared.S.turn].buffs?.[i]);
    c.querySelector('.cost').textContent = costOf(shared.S, shared.S.turn, i);
    c.onclick = () => {
      end();
      if (shared.S !== now || !shared.card) return;
      shared.card.ch.card = i;
      finishCard();
    };
    row.append(c);
  }
  const back = el('button', 'big', mine.echo ? 'Saltar repetição' : 'Cancelar');
  back.onclick = () => {
    end();
    dropCard();
  };
  box.append(
    el(
      'h2',
      '',
      mine.echo ? `🔁 ${CARDS[mine.i][0]}: escolhe outra vez` : 'Escolhe a carta a copiar',
    ),
    row,
    back,
  );
  document.body.append(box);
}
// mostra a moeda, o dado ou o pedra-papel-tesoura e devolve o resultado
export let RPSN;
// os browsers quase param os temporizadores de separadores escondidos; os de um worker continuam certos
let later;
export const every = (f, ms) => {
  const go = () => {
    try {
      f();
    } catch (e) {
      console.error(e);
    }
    later(go, ms);
  };
  later(go, ms);
};
export const pause = (ms) => new Promise((r) => later(r, ms));
async function gamble(i, col) {
  const [name, desc] = CARDS[i],
    g = CARDS[i][4],
    box = $('gamble'),
    stage = $('gstage'),
    out = $('gresult');
  const nameOf = (c) =>
    shared.net
      ? c === shared.net.color
        ? 'Tu'
        : 'Adversário'
      : shared.vsBot
        ? c === 'w'
          ? 'Tu'
          : shared.foeName
        : NAME[c];
  box.hidden = false;
  $('gtitle').textContent = `${nameOf(col)}: ${name}`;
  $('gdesc').textContent = desc;
  out.textContent = '';
  stage.innerHTML = '';
  let roll;
  if (g.game === 'coin') {
    roll = { win: Math.random() < (shared.S.pl[col].buffs?.[i] === 'trevo' ? 0.75 : 0.5) };
    stage.append(coin3d(roll.win));
    await pause(1650);
    out.textContent = roll.win ? 'Cara!' : 'Coroa!';
  } else if (g.game === 'dice') {
    const face = Math.min(
      6,
      1 + ((Math.random() * 6) | 0) + (shared.S.pl[col].buffs?.[i] === 'trevo' ? 1 : 0),
    );
    roll = { face, win: face >= g.need };
    await rollCube(stage, face);
    out.textContent = `Saiu ${face}`;
  } else {
    // quem joga a carta é "a"; o adversário é "b"
    // no 1x1, cada jogador confirma primeiro que é ele, para o outro não ver a escolha
    const handoff = (c) =>
      new Promise((done) => {
        stage.innerHTML = '';
        out.textContent = `Vez das ${NAME[c]}. O outro jogador não espreita!`;
        const b = el('button', 'big main', `Sou as ${NAME[c]}`);
        b.onclick = done;
        stage.append(b);
      });
    const choose = (c) =>
      new Promise((done) => {
        stage.innerHTML = '';
        out.textContent =
          shared.vsBot || shared.net
            ? `Tu contra ${shared.net ? 'o adversário' : shared.foeName}: escolhe a tua jogada`
            : `${NAME[c]}: escolham em segredo`;
        RPSN.forEach(([icon, label], k) => {
          const b = el('button', 'rps', icon);
          b.append(el('small', '', label));
          b.onclick = () => done(k);
          stage.append(b);
        });
      });
    let tie;
    for (;;) {
      if (!shared.vsBot && !shared.net) {
        await handoff(col);
      }
      const a = shared.vsBot && col === 'b' ? (Math.random() * 3) | 0 : await choose(col);
      if (!shared.vsBot && !shared.net) {
        await handoff(other(col));
      }
      let b;
      if (shared.net) {
        stage.innerHTML = '';
        out.textContent = 'À espera do adversário…';
        b = await new Promise((done) => {
          shared.rpsWait = done;
          netSend({ t: 'rps', i, tie });
        });
        shared.rpsWait = null;
        b = [0, 1, 2].includes(b) ? b : 0;
      } else b = shared.vsBot && col === 'w' ? (Math.random() * 3) | 0 : await choose(other(col));
      out.textContent = 'Pedra… papel… tesoura!';
      await rpsReveal(stage, a, b);
      if (a !== b) {
        roll = { win: (a - b + 3) % 3 === 1, a, b };
        const w = nameOf(roll.win ? col : other(col));
        out.textContent =
          w === 'Tu' ? 'Ganhaste!' : `${w} ${shared.vsBot || shared.net ? 'ganha' : 'ganham'}!`;
        break;
      }
      tie = a;
      out.textContent = 'Empate, outra vez…';
      await pause(1100);
    }
  }
  await pause(1300);
  box.hidden = true;
  return roll;
}

// cartas jogadas nesta partida, por ordem

export function logPlay(i, col, roll, turn, echo) {
  const g = CARDS[i][4]?.game;
  shared.playLog.push({
    i,
    col,
    turn,
    buff: shared.S.pl[col].buffs?.[i],
    res:
      !g || !roll
        ? ''
        : g === 'dice'
          ? `Saiu ${roll.face}`
          : g === 'coin'
            ? roll.win
              ? 'Cara'
              : 'Coroa'
            : roll.win
              ? 'Ganhou o pedra-papel-tesoura'
              : 'Perdeu o pedra-papel-tesoura',
  });
  if (echo) {
    const e = shared.playLog[shared.playLog.length - 1];
    e.res = '🔁 Repetição' + (e.res ? ' · ' + e.res : '');
  }
  histCount();
}
export const histCount = () => {
  $('histbtn').textContent = `📜 Cartas jogadas (${shared.playLog.length})`;
};
function showHistory() {
  const box = $('histlist');
  box.innerHTML = '';
  if (!shared.playLog.length) box.append(el('p', '', 'Ainda não foi jogada nenhuma carta.'));
  [...shared.playLog].reverse().forEach((e) => {
    const [name, desc] = CARDS[e.i],
      row = el('div', 'hrow ' + (e.col === 'w' ? 'mine' : 'theirs')),
      art = el('span', 'hart'),
      txt = el('div');
    art.innerHTML = shared.ART(name);
    const who = shared.net
      ? e.col === shared.net.color
        ? 'Tu'
        : 'Adversário'
      : shared.vsBot
        ? e.col === 'w'
          ? 'Tu'
          : shared.foeName
        : NAME[e.col];
    txt.append(
      el('b', '', name),
      el('small', '', `Turno ${e.turn} · ${who} · ${TIER[COST[e.i]]}`),
      el('span', '', desc),
    );
    if (e.res) txt.append(el('em', '', e.res));
    row.append(art, txt);
    box.append(row);
  });
  $('history').hidden = false;
}

async function resolve(h, ch) {
  const i = shared.S.pl[shared.S.turn].hand[h],
    g = shared.gen,
    col = shared.S.turn,
    echoes = shared.S.pl[col].fx.echo || 0;
  let roll;
  shared.rolling = true;
  await castFx(
    i,
    shared.net
      ? 'Tu jogas'
      : shared.vsBot
        ? col === 'w'
          ? 'Tu jogas'
          : `${shared.foeName} joga`
        : `${NAME[col]} jogam`,
  );
  if (g !== shared.gen) return false;
  if (CARDS[i][4]?.game) {
    roll = await gamble(i, col);
    if (g !== shared.gen) return false;
  }
  shared.rolling = false;
  const turn = shared.S.pl[col].turns + 1;
  shared.S = playCard(shared.S, h, ch, roll, true);
  logPlay(i, col, roll, turn);
  netSend({ t: 'play', i, roll, turn, S: shared.S });
  return echoes ? repeats(i, col, g, echoes, turn) : true;
}
// Planta-mestra: cada repetição pede alvos novos e volta a lançar a moeda, o dado ou o pedra-papel-tesoura
async function repeats(i, col, g, times, turn) {
  const c = CARDS[i],
    auto = shared.vsBot && col === 'b',
    aim = c[2].length || c[4]?.pick;
  for (let k = 0; k < times; k++) {
    render();
    if (result(shared.S)) break;
    if (!canEcho(shared.S, i)) {
      toast(`🔁 ${c[0]}: não há como repetir.`);
      break;
    }
    let ch = [],
      roll;
    if (aim && auto) ch = randomTargets(shared.S, i) || [];
    else if (aim) {
      ch = await new Promise((done) => {
        shared.path = [];
        shared.card = { h: -1, i, ch: [], echo: done };
        if (c[4]?.pick) pickCopy();
        else render();
      });
      if (g !== shared.gen) return false;
      if (!ch) break;
    } else if (!c[4]?.game) {
      toast(`🔁 ${c[0]} outra vez`);
      shared.rolling = true;
      await pause(600);
      if (g !== shared.gen) return false;
      shared.rolling = false;
    }
    if (c[4]?.game) {
      shared.rolling = true;
      roll = await gamble(i, col);
      if (g !== shared.gen) return false;
      shared.rolling = false;
    }
    shared.S = echoCard(shared.S, i, ch, roll);
    logPlay(i, col, roll, turn, true);
    netSend({ t: 'play', i, roll, turn, S: shared.S, echo: 1 });
  }
  return true;
}
// larga a carta escolhida; numa repetição, salta-a
function dropCard() {
  const e = shared.card?.echo;
  shared.card = null;
  render();
  if (e) e(null);
}
async function finishCard() {
  if (shared.rolling) return;
  if (shared.card.echo) {
    const c = shared.card;
    shared.card = null;
    return c.echo(c.ch);
  }
  const { h, ch, i } = shared.card;
  shared.log = `${NAME[shared.S.turn]} jogaram ${CARDS[i][0]}.`;
  shared.card = null;
  shared.path = [];
  if (await resolve(h, ch)) render();
}
function click(q) {
  if (
    shared.rolling ||
    result(shared.S) ||
    botTurn() ||
    (shared.net && shared.S.turn !== shared.net.color)
  )
    return;
  if (shared.card) {
    if (
      targets(shared.S, shared.card.i, shared.card.ch).some((t) => same(t, q)) &&
      playable(shared.S, shared.card.i, [...shared.card.ch, q])
    ) {
      shared.card.ch.push(q);
      if (shared.card.ch.length === CARDS[shared.card.i][2].length) return finishCard();
      render();
    }
    return;
  }
  const k = shared.path.length;
  if (k) {
    const c = pathMoves().filter((m) => m.path[k] && same(m.path[k], q));
    if (c.length) {
      shared.path.push(q);
      const done = c.find((m) => m.path.length === shared.path.length);
      if (!done) return render();
      const col = shared.S.turn;
      shared.S = applyMove(shared.S, done);
      shared.path = [];
      return after(col);
    }
    if (k > 1) return;
  }
  shared.path = legalMoves(shared.S).some((m) => same(m.path[0], q)) ? [q] : [];
  render();
}
function after(col) {
  if (shared.S.turn === col || result(shared.S)) {
    netSend({ t: 'state', S: shared.S });
    return render();
  }
  if (shared.net) {
    netSend({ t: 'state', S: shared.S, log: 'O adversário jogou.' });
    render();
  } else if (shared.vsBot) {
    render();
    if (botTurn()) bot();
  } else if (shared.classic) render();
  else cover();
}
export function bot() {
  const g = shared.gen,
    wait = () => new Promise((r) => later(r, SPEED[shared.save.speed]));
  (async () => {
    shared.log = '';
    await wait();
    for (let k = 0; k < 4 && g === shared.gen && botTurn(); k++) {
      const p = await think('card', shared.S, shared.level);
      if (g !== shared.gen || !botTurn()) return;
      if (!p) break;
      if (!(await resolve(p.h, p.ch))) return;
      // não revelar onde ficou a armadilha
      shared.log += `${shared.foeName} jogou ${CARDS[p.card][0]}. `;
      render();
      await wait();
    }
    while (g === shared.gen && botTurn()) {
      if (legalMoves(shared.S).length) {
        const m = await think('move', shared.S, shared.level);
        if (g !== shared.gen || !botTurn()) return;
        shared.S = applyMove(shared.S, m);
        const sq = (q) => 'abcdefgh'[q[1]] + (8 - q[0]);
        shared.log += `Moveu ${sq(m.path[0])} → ${sq(m.path[m.path.length - 1])}.`;
      } else {
        const n = clone(shared.S);
        endTurn(n);
        shared.S = n;
        shared.log += 'O adversário passou.';
      }
      render();
      if (botTurn()) await wait();
    }
  })();
}

// corre no arranque, chamado pelo main.js
export function init() {
  shared.net = null;
  shared.classic = false;
  shared.S = undefined;
  shared.vsBot = undefined;
  pick = [];
  decks = {};
  shared.path = [];
  shared.card = null;
  shared.flipped = false;
  shared.log = '';
  shared.gen = 0;
  POWERS = {
    shield: ['Escudo', 'Aguenta a próxima captura.'],
    fort: ['Fortaleza', 'Não pode ser capturada na próxima jogada do adversário.'],
    bomb: ['Peça-bomba', 'Quem a capturar é destruído.'],
    bounty: ['Herança', 'Se for capturada, o dono ganha 2 de mana.'],
    heir: ['Herdeiro', 'Se for capturada, nasce outra na última linha do dono.'],
    backCap: ['Recuo tático', 'Pode capturar para trás.'],
    backStep: ['Retirada', 'Pode andar para trás.'],
    frozen: ['Congelar', 'Congelada: não se mexe.'],
    pacified: ['Desarmar', 'Não pode capturar.'],
    heavy: ['Peso de chumbo', 'Só anda uma casa.'],
    recruit: ['Recruta', 'Não pode capturar.'],
  };
  TURNFX = {
    charge: 'Investida',
    ghost: 'Salto fantasma',
    calm: 'Sangue-frio',
    anyCap: 'Escolha livre',
    extra: 'Jogada dupla',
    loot: 'Saque',
    peace: 'Trégua',
    invest: 'Investimento',
    mimic: 'Mímico',
    echo: 'Planta-mestra',
  };
  RPSN = [
    ['✊', 'Pedra'],
    ['✋', 'Papel'],
    ['✌', 'Tesoura'],
  ];
  later = (() => {
    const jobs = new Map();
    let n = 0,
      w = null;
    try {
      w = new Worker(
        URL.createObjectURL(
          new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data[0]),e.data[1])'], {
            type: 'text/javascript',
          }),
        ),
      );
      w.onmessage = (e) => {
        const f = jobs.get(e.data);
        jobs.delete(e.data);
        f?.();
      };
      w.onerror = () => {
        w = null;
        for (const f of jobs.values()) setTimeout(f, 300);
        jobs.clear();
      };
    } catch {
      w = null;
    }
    return (f, ms) => {
      if (!w) return setTimeout(f, ms);
      jobs.set(++n, f);
      w.postMessage([n, ms]);
    };
  })();
  shared.rolling = false;
  shared.playLog = [];
  $('histbtn').onclick = showHistory;
  $('histclose').onclick = () => {
    $('history').hidden = true;
  };
  $('cancel').onclick = dropCard;
  $('pass').onclick = () => {
    const col = shared.S.turn,
      n = clone(shared.S);
    endTurn(n);
    shared.S = n;
    shared.path = [];
    shared.card = null;
    after(col);
  };
  $('flip').onclick = () => {
    shared.flipped = !shared.flipped;
    render();
  };
  $('ready').onclick = () => {
    $('cover').hidden = true;
  };
}
