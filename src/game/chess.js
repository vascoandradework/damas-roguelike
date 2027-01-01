import { shared } from '../core/state.js';
import {
  VALUE,
  flagChess,
  fromFen,
  inCheck,
  kind,
  legal,
  newChess,
  playChess,
  sq,
  toFen,
} from '../core/chess.js';
import { think } from '../core/think.js';
import { askBot, botName } from './levels.js';
import { chessArt } from '../art/chess.js';
import { menu, show } from './screens.js';
import { botPay, earn } from './wallet.js';
import { playerCard } from '../ui/player.js';
import { $, clearSquares, el, every, pause } from '../ui/ui.js';
import { CLOCK_MS, clkText } from './clock.js';
import { SPEED } from './config.js';
import { popup } from './map.js';
import { calm } from '../ui/fx.js';
import { myUid, toast } from '../online/account.js';
import { endRanked, rankNote, rankStats, startRanked } from '../online/ranking.js';
import { cleanLook, myLook } from './cosmetics.js';
import { dress, skinned } from './board.js';
import { playToys, stopToys } from './boardtoys.js';
import { code, dbCall, invite, roomURL } from '../online/net.js';

/* Xadrez clássico: contra o bot, por link ou no mesmo ecrã. Lugares: 0 brancas, 1 pretas */
const SIDES = ['Brancas', 'Pretas'],
  PIECES = ['', 'peão', 'cavalo', 'bispo', 'torre', 'dama', 'rei'],
  FULL = [0, 8, 2, 2, 2, 1];
export let GX = null,
  gamesX = 0;
const nameX = () => (shared.profile?.name || '').slice(0, 16);
const plyX = (g) => g.f.san.length;
const mineX = (g) => !g.spec && !g.wait && !g.f.end && g.seats[g.f.s.t].kind === 'me';
// online ou contra o bot há um só lugar meu; no mesmo ecrã são os dois
const seatX = (g) => (g.seats[0].kind === g.seats[1].kind ? -1 : g.seats[0].kind === 'me' ? 0 : 1);

function viewX(part) {
  show('xadrez');
  $('stats').hidden = true;
  for (const p of ['xsetup', 'xlobby', 'xgame']) $(p).hidden = p !== part;
}
export function openChess() {
  menu();
  viewX('xsetup');
}
function startX(seats, view, more) {
  const g = (GX = {
    id: ++gamesX,
    f: newChess(),
    seats,
    view,
    net: null,
    sel: -1,
    clk: [CLOCK_MS, CLOCK_MS],
    at: Date.now(),
    wait: false,
    pre: null,
    offer: -1,
    said: false,
    ...more,
  });
  viewX('xgame');
  drawX();
  turnX(g);
  return g;
}
function againstBot(me, level) {
  const seats = [0, 1].map((s) =>
    s === me ? { kind: 'me', name: nameX() || 'Tu' } : { kind: 'bot', name: botName(level) },
  );
  // na partida seguinte trocam de cor
  startX(seats, me, { level, again: () => againstBot(me ^ 1, level) });
}
function sameScreen() {
  startX(
    SIDES.map((name) => ({ kind: 'me', name })),
    0,
    { again: sameScreen },
  );
}
async function turnX(g) {
  const f = g.f;
  if (GX !== g || g.spec || f.end || g.seats[f.s.t].kind !== 'bot') return;
  const [m] = await Promise.all([
    think('chess', { s: f.s, seen: f.seen }, g.level),
    pause(Math.max(350, SPEED[shared.save.speed])),
  ]);
  if (GX !== g || g.f !== f) return;
  playX(g, m);
}
function playX(g, m) {
  g.sel = -1;
  if (!g.net) return doneX(g, m);
  // online mostra logo a jogada, mas só conta quando volta da sala
  g.wait = true;
  g.pre = playChess(g.f, m);
  sendX(g.net, { t: 'mv', n: plyX(g), m: [m.f, m.t, m.p], c: g.clk[g.f.s.t] }, () => {
    if (GX !== g || !g.wait) return;
    g.wait = false;
    g.pre = null;
    toast('Sem ligação: a jogada não foi enviada.');
    drawX();
  });
  drawX();
  slideX(g);
}
function doneX(g, m) {
  const shown = !!g.pre,
    f = g.f;
  tickX();
  if (g.f !== f) return; // o tempo acabou mesmo antes da jogada
  // o pedido de empate cai quando quem o recebeu prefere jogar
  if (g.offer === (f.s.t ^ 1)) dropOffer(g);
  g.f = playChess(f, m);
  g.sel = -1;
  afterX(g, !shown);
}
function afterX(g, slide) {
  g.wait = false;
  g.pre = null;
  g.at = Date.now();
  if (g.f.end) {
    $('xask').hidden = true;
    const { res } = g.f.end;
    if (g.level && g.seats[res]?.kind === 'me') g.paid = earn(botPay(g.level));
    if (g.net) endRanked(g.rated, res === 'draw' ? 0.5 : res === g.net.seat ? 1 : 0);
  }
  drawX();
  if (slide) slideX(g);
  sayEnd(g);
  turnX(g);
}
function endX(g, end) {
  if (g.f.end) return;
  g.f = { ...g.f, end };
  g.sel = -1;
  afterX(g, false);
}
const titleX = (g) => {
  const { res } = g.f.end;
  if (res === 'draw') return '🤝 Empate!';
  return `🏆 ${g.seats[res].name} ${SIDES.includes(g.seats[res].name) ? 'ganham' : 'ganha'}!`;
};
function sayEnd(g) {
  if (g.said || g.spec || !g.f.end) return;
  g.said = true;
  const { res, why } = g.f.end,
    me = seatX(g);
  setTimeout(() => {
    if (GX === g && !$('xadrez').hidden)
      popup(
        res === 'draw' ? 'Empate' : me < 0 ? titleX(g) : me === res ? 'Vitória!' : 'Derrota',
        `${why} ${rankNote(g.rated)}${g.paid || ''}`,
        null,
        () => {
          $('end').hidden = true;
        },
      );
  }, 900);
}

// ---- desenho ----
// o que cada lado tem equipado; no mesmo ecrã e contra o bot o outro lado é o de origem
const lookX = (g, s) =>
  s === Math.max(0, seatX(g)) && !g.spec ? myLook('xadrez') : cleanLook(g.seats[s].look, 'xadrez');
function dressX(g, f) {
  const { b, t } = f.s;
  dress($('xboard'), {
    game: 'xadrez',
    pair: [lookX(g, 0).s, lookX(g, 1).s],
    low: g.view,
    key: 'x' + g.id,
    cells: Array.from({ length: 64 }, (_, at) => {
      const p = b[at ^ 56];
      return p ? { b: p >> 3, k: kind(p) } : null;
    }),
    win: f.end?.res === (t ^ 1) && inCheck(f.s) ? b.indexOf((t << 3) | 6) ^ 56 : undefined,
  });
}
function toysX(g) {
  const n = g.net;
  playToys({
    board: $('xboard'),
    screen: $('xadrez'),
    button: $('xfid'),
    flip: !!g.view,
    me: g.spec ? null : 'wb'[Math.max(0, seatX(g))],
    room: g.room || (n && !n.closed ? n.room : null),
    list: [0, 1].map((s) => {
      const { t, c } = lookX(g, s);
      return { id: 'wb'[s], toy: t, chip: c, plate: () => $(s === g.view ? 'xbottom' : 'xtop') };
    }),
  });
}
const cellOf = (g, i) => (g.view ? 63 - i : i);
function pieceX(p) {
  const e = el('span', 'xp ' + (p > 8 ? 'b' : 'w'));
  e.innerHTML = chessArt(kind(p));
  return e;
}
function drawX() {
  const g = GX;
  if (!g || $('xadrez').hidden) return;
  const f = g.pre || g.f,
    { b, t } = f.s,
    on = mineX(g),
    l = on ? legal(f.s) : [],
    king = inCheck(f.s) ? b.indexOf((t << 3) | 6) : -1,
    board = $('xboard'),
    focus = board.contains(document.activeElement) ? document.activeElement.dataset.i : null;
  clearSquares(board);
  const after = board.firstChild;
  for (let n = 0; n < 64; n++) {
    const i = cellOf(g, n),
      p = b[i],
      to = g.sel >= 0 && l.some((m) => m.f === g.sel && m.t === i),
      e = el('button', 'sq' + (((i >> 3) + i) & 1 ? ' d' : ''));
    e.dataset.i = i;
    e.setAttribute(
      'aria-label',
      `${sq(i)}${p ? `, ${PIECES[kind(p)]} das ${SIDES[p >> 3].toLowerCase()}` : ''}${to ? ', podes jogar aqui' : ''}`,
    );
    if ((n & 7) === 0) e.append(el('i', 'xrow', sq(i)[1]));
    if (n > 55) e.append(el('i', 'xcol', sq(i)[0]));
    if (p) e.append(pieceX(p));
    if (f.last?.includes(i)) e.classList.add('moved');
    if (i === king) e.classList.add('check');
    if (i === g.sel) e.classList.add('sel');
    if (to) e.classList.add('to');
    if (on && p && p >> 3 === t) e.classList.add('mine');
    e.onclick = () => tapX(g, i);
    board.insertBefore(e, after);
  }
  dressX(g, f);
  if (focus !== null) board.querySelector(`[data-i="${focus}"]`)?.focus();
  const me = seatX(g);
  $('xstatus').textContent = f.end
    ? `${titleX({ ...g, f })} ${f.end.why}`
    : (g.spec || !on
        ? `Vez de ${g.seats[t].name}`
        : me < 0
          ? `Vez das ${SIDES[t].toLowerCase()}`
          : 'É a tua vez') + (king >= 0 ? ' — xeque!' : '');
  const list = $('xmoves');
  if (list.dataset.n !== g.id + ':' + f.san.length) {
    list.dataset.n = g.id + ':' + f.san.length;
    list.innerHTML = '';
    f.san.forEach((x, n) => {
      if (!(n & 1)) list.append(el('i', '', (n >> 1) + 1 + '.'));
      list.append(el('span', n === f.san.length - 1 ? 'now' : '', x));
    });
    list.scrollTop = list.scrollLeft = 1e6;
  }
  const over = !!g.f.end;
  $('xagain').hidden = !g.again || !over;
  $('xdraw').hidden = over || g.spec || g.seats.some((s) => s.kind === 'bot');
  if (over || g.spec) $('xquit').textContent = 'Sair';
  else if (!g.sure) $('xquit').textContent = g.net ? 'Desistir' : 'Sair da partida';
  platesX();
}
function platesX() {
  const g = GX,
    f = g.pre || g.f,
    count = [0, 1].map((s) =>
      FULL.map((_, k) => (k ? f.s.b.filter((p) => p === ((s << 3) | k)).length : 0)),
    ),
    worth = count.map((c) => c.reduce((v, n, k) => v + (n * VALUE[k]) / 100, 0));
  for (const s of [0, 1]) {
    const x = $(s === g.view ? 'xbottom' : 'xtop'),
      lost = el('small', 'xlost'),
      lead = Math.round(worth[s] - worth[s ^ 1]);
    // peças que este lado já capturou
    for (const k of [5, 4, 3, 2, 1])
      for (let n = count[s ^ 1][k]; n < FULL[k]; n++) lost.append(pieceX(((s ^ 1) << 3) | k));
    if (lead > 0) lost.append(el('span', '', '+' + lead));
    x.replaceChildren(
      playerCard({
        icon: pieceX((s << 3) | 6),
        name: g.seats[s].name + (g.net && seatX(g) === s ? ' (tu)' : ''),
        time: clkText(g.clk[s]),
        on: f.s.t === s && !f.end,
        low: g.clk[s] <= 60000,
        stats: rankStats(g.rated, s),
        extra: lost,
      }),
    );
  }
}
function slideX(g) {
  const f = g.pre || g.f;
  if (!f.last || calm() || skinned($('xboard'))) return;
  const [from, to] = f.last,
    at = (i) => $('xboard').querySelector(`[data-i="${i}"]`);
  const glide = (a, z) => {
    const p = at(z)?.querySelector('.xp');
    p?.animate(
      [
        {
          transform: `translate(${at(a).offsetLeft - at(z).offsetLeft}px,${at(a).offsetTop - at(z).offsetTop}px)`,
        },
        { transform: 'none' },
      ],
      { duration: 220, easing: 'ease-in-out' },
    );
  };
  glide(from, to);
  // no roque a torre também anda
  if (kind(f.s.b[to]) === 6 && Math.abs(to - from) === 2)
    to > from ? glide(to + 1, to - 1) : glide(to - 2, to + 1);
}
function tapX(g, i) {
  if (GX !== g || !mineX(g)) return;
  const f = g.f,
    ways = legal(f.s).filter((m) => m.f === g.sel && m.t === i);
  if (ways.length > 1) {
    return askX(
      'Promover o peão a:',
      ways.map((m) => {
        const b = el('button', 'xpick');
        b.append(pieceX((f.s.t << 3) | m.p));
        b.setAttribute('aria-label', PIECES[m.p]);
        return [b, () => GX === g && g.f === f && mineX(g) && playX(g, m)];
      }),
    );
  }
  if (ways.length) return playX(g, ways[0]);
  const p = f.s.b[i];
  g.sel = p && p >> 3 === f.s.t && i !== g.sel ? i : -1;
  drawX();
}
function askX(title, options) {
  const box = $('xask').firstElementChild,
    row = el('div', 'xrowof');
  for (const [b, go] of options) {
    b.onclick = () => {
      $('xask').hidden = true;
      go();
    };
    row.append(b);
  }
  $('xask').setAttribute('aria-label', title);
  box.replaceChildren(el('h2', '', title), row);
  $('xask').hidden = false;
  row.firstElementChild.focus();
}
const askDrawX = (title, answer) =>
  askX(title, [
    [el('button', 'big main', '🤝 Aceitar empate'), () => answer(true)],
    [el('button', 'big', 'Continuar a jogar'), () => answer(false)],
  ]);
function dropOffer(g) {
  g.offer = -1;
  if (!mineX(g) || g.net) $('xask').hidden = true;
}
const AGREED = { res: 'draw', why: 'Empate por acordo.' };

// ---- relógio ----
function tickX() {
  const g = GX;
  if (!g) return;
  if ($('xadrez').hidden || $('xgame').hidden) return leaveX();
  const now = Date.now(),
    d = now - g.at,
    s = g.f.s.t;
  g.at = now;
  if (g.f.end) return;
  g.clk[s] = Math.max(0, g.clk[s] - d);
  if (g.spec) return;
  if (g.clk[s] > 0) {
    delete g.late;
    return;
  }
  if (!g.net) {
    g.f = flagChess(g.f);
    g.sel = -1;
    return afterX(g, false);
  }
  // online: declara quem ficou sem tempo; se não responder, declara o outro
  g.late = g.late || now;
  const n = plyX(g);
  if (g.flagged !== n && (g.net.seat === s || now - g.late > 6000)) {
    g.flagged = n;
    sendX(g.net, { t: 'out', n });
  }
}

// ---- espetadores (usado pelo Ao vivo) ----
export const packX = (g) =>
  JSON.stringify({
    fen: toFen(g.f.s),
    last: g.f.last,
    san: g.f.san,
    end: g.f.end,
    looks: [lookX(g, 0), lookX(g, 1)],
  });
export function specX(room) {
  startX(
    [0, 1].map(() => ({ kind: 'net', name: '…' })),
    0,
    { spec: true, first: true, room },
  );
  $('xstatus').textContent = 'A ligar…';
}
export function seeX(i, age) {
  const g = GX;
  if (!g?.spec) return;
  const x = JSON.parse(i.state),
    s = fromFen(x.fen);
  if (!s) return;
  const old = plyX(g),
    san = (Array.isArray(x.san) ? x.san : []).map((m) => String(m).slice(0, 9)),
    ok = (n) => Number.isInteger(n) && n >= 0 && n < 64,
    res = x.end?.res;
  g.f = {
    s,
    san,
    last: Array.isArray(x.last) && x.last.length === 2 && x.last.every(ok) ? x.last : null,
    seen: {},
    end: [0, 1, 'draw'].includes(res) ? { res, why: String(x.end.why || '').slice(0, 60) } : null,
  };
  g.seats[0].name = String(i.w || '?').slice(0, 20);
  g.seats[1].name = String(i.b || '?').slice(0, 20);
  for (const k of [0, 1]) g.seats[k].look = x.looks?.[k];
  if (Array.isArray(i.clk)) {
    g.clk = [0, 1].map((k) => Math.max(0, +i.clk[k] || 0));
    if (!g.f.end) g.clk[s.t] = Math.max(0, g.clk[s.t] - Math.max(0, Math.min(6000, age || 0)));
  }
  g.at = Date.now();
  drawX();
  if (!g.first && san.length === old + 1) slideX(g);
  g.first = false;
}

// ---- online ----
// tudo passa pela sala: os dois browsers aplicam as mensagens pela mesma ordem e só aceitam jogadas legais
let queue = Promise.resolve(),
  LX = null; // sala à espera
function sendX(n, m, fail) {
  queue = queue.then(async () => {
    for (let k = 0; k < 5; k++) {
      if (n.closed && m.t !== 'gone') return;
      try {
        await dbCall(roomURL(n.room, '/msgs'), 'POST', { from: n.id, d: JSON.stringify(m) });
        return;
      } catch {
        await pause(500 * (k + 1));
      }
    }
    fail?.();
  });
  return queue;
}
const wipeX = (n) => dbCall(roomURL(n.room), 'DELETE').catch(() => {});
function lobbyX(text) {
  viewX('xlobby');
  $('xlobbytext').textContent = text;
  $('xlinkbox').hidden = true;
}
function failX(text) {
  leaveLobbyX();
  lobbyX(text);
}
function leaveLobbyX() {
  const n = LX;
  LX = null;
  if (!n) return;
  n.closed = true;
  clearTimeout(n.timer);
  n.es?.close();
  if (n.host) wipeX(n);
}
function listenX(n) {
  const es = (n.es = new EventSource(roomURL(n.room, '/msgs'))),
    seen = new Set();
  const take = (k, v) => {
    if (n.closed || !v || seen.has(k)) return;
    seen.add(k);
    let m;
    try {
      m = JSON.parse(v.d);
    } catch {
      return;
    }
    if (m) gotX(n, m, v.from);
  };
  const read = (e) => {
    const x = JSON.parse(e.data);
    if (!x || x.data === null) return;
    if (x.path === '/') for (const k of Object.keys(x.data).sort()) take(k, x.data[k]);
    else take(x.path.slice(1).split('/')[0], x.data);
  };
  es.addEventListener('put', read);
  es.addEventListener('patch', read);
  es.addEventListener('cancel', () => {
    if (LX === n) failX('A base de dados recusou o acesso.');
  });
}
async function hostX() {
  lobbyX('A criar a sala…');
  const n = (LX = { room: code(8), id: code(12), host: true });
  try {
    await dbCall(roomURL(n.room, '/host'), 'PUT', { mode: 'xadrez', at: Date.now() });
  } catch {
    if (LX === n) failX('Não consegui criar a sala. Verifica a internet.');
    return;
  }
  if (LX !== n) return wipeX(n);
  listenX(n);
  const u = new URL(location.href);
  u.search = `?sala=${n.room}&modo=xadrez`;
  u.hash = '';
  $('xlobbytext').textContent =
    'Envia este link ao teu adversário e deixa esta página aberta. As cores são sorteadas.';
  $('xlinkbox').hidden = false;
  $('xurl').value = u.href;
  $('xcopy').textContent = 'Copiar link';
}
async function joinX(room) {
  lobbyX('A entrar na sala…');
  if (!/^[A-Z0-9]{8}$/.test(room)) return lobbyX('Este link não é válido.');
  const n = (LX = { room, id: code(12), host: false });
  let h;
  try {
    h = await dbCall(roomURL(room, '/host'));
  } catch {
    if (LX === n) failX('Não consegui ligar. Verifica a internet.');
    return;
  }
  if (LX !== n) return;
  if (!h) return failX('Esta sala já não existe. Pede um link novo.');
  listenX(n);
  sendX(n, { t: 'hello', name: nameX(), uid: myUid(), look: myLook('xadrez') });
  n.timer = setTimeout(() => {
    if (LX === n) failX('Não consegui entrar. Quem criou a sala ainda tem a página aberta?');
  }, 20000);
}
const cleanName = (x) =>
  String(x || '')
    .trim()
    .slice(0, 16);
const cleanUid = (x) => String(x || '').slice(0, 128);
// conta para o rating se as duas contas forem conhecidas logo no início
function rateX(g) {
  const uids = g.seats.map((s) => s.uid);
  if (g.rated || g.f.end || plyX(g) > 10 || !uids[0] || !uids[1]) return;
  g.rated = startRanked('xadrez', g.net.room, uids, g.net.seat, () => plyX(g));
}
function gotX(n, m, from) {
  if (n.host && m.t === 'hello' && from !== n.id) {
    if (n.guest) return n.guest === from ? undefined : sendX(n, { t: 'full', to: from });
    n.guest = from;
    const seats = [
      { id: n.id, name: nameX() || 'Jogador 1', uid: myUid(), look: myLook('xadrez') },
      {
        id: from,
        name: cleanName(m.name) || 'Jogador 2',
        uid: cleanUid(m.uid),
        look: cleanLook(m.look, 'xadrez'),
      },
    ];
    if (Math.random() < 0.5) seats.reverse();
    return sendX(n, { t: 'start', seats }, () => {
      if (LX === n) failX('Sem ligação. Tenta outra vez.');
    });
  }
  if (LX === n) {
    if (m.t === 'full' && m.to === n.id) return failX('Esta sala já tem dois jogadores.');
    if (m.t !== 'start' || !Array.isArray(m.seats) || m.seats.length !== 2) return;
    const seat = m.seats.findIndex((s) => s.id === n.id);
    if (seat < 0) return;
    LX = null;
    clearTimeout(n.timer);
    n.seat = seat;
    n.ids = m.seats.map((s) => s.id);
    n.said = m.seats[seat].uid ? nameX() : '';
    n.look = JSON.stringify(cleanLook(m.seats[seat].look, 'xadrez'));
    const g = startX(
      m.seats.map((s, i) => ({
        kind: i === seat ? 'me' : 'net',
        name: cleanName(s.name) || '?',
        uid: cleanUid(s.uid),
        look: s.look,
      })),
      seat,
      { net: n },
    );
    rateX(g);
    return;
  }
  const g = GX,
    seat = n.ids?.indexOf(from) ?? -1;
  if (!g || g.net !== n || seat < 0) return;
  const t = g.f.s.t;
  if (m.t === 'name') {
    g.seats[seat].name = cleanName(m.name) || g.seats[seat].name;
    g.seats[seat].uid ||= cleanUid(m.uid);
    rateX(g);
    return drawX();
  }
  if (m.t === 'look') {
    g.seats[seat].look = m.look;
    return drawX();
  }
  if (g.f.end) return;
  if (m.t === 'gone') endX(g, { res: seat ^ 1, why: `${g.seats[seat].name} desistiu.` });
  else if (m.t === 'draw' && g.offer < 0) {
    g.offer = seat;
    if (seat !== n.seat)
      askDrawX(`${g.seats[seat].name} pede empate.`, (ok) => {
        if (GX === g && !g.f.end) sendX(n, { t: 'drawr', ok });
      });
  } else if (m.t === 'drawr' && g.offer === (seat ^ 1)) {
    g.offer = -1;
    if (m.ok) endX(g, AGREED);
    else if (seat !== n.seat) toast('O adversário recusou o empate.');
  } else if (m.n !== plyX(g)) return;
  else if (m.t === 'mv' && t === seat && Array.isArray(m.m)) {
    const mv = legal(g.f.s).find((x) => x.f === m.m[0] && x.t === m.m[1] && x.p === m.m[2]);
    if (!mv) return;
    // vale o tempo de quem jogou, não o atraso da rede
    if (typeof m.c === 'number') g.clk[t] = Math.max(1, Math.min(CLOCK_MS, m.c));
    g.at = Date.now();
    doneX(g, mv);
  } else if (m.t === 'out' && (t === seat || g.clk[t] < 8000)) endX(g, flagChess(g.f).end);
}
// sair a meio conta como desistência
export function leaveX() {
  const g = GX;
  GX = null;
  if (g) stopToys($('xboard'));
  if (!g || g.spec) return;
  $('xask').hidden = true;
  const n = g.net,
    me = seatX(g),
    ended = !!g.f.end;
  // o Ao vivo ainda vai ler esta partida para a dar por terminada
  if (!ended && me >= 0)
    g.f = { ...g.f, end: { res: me ^ 1, why: `${g.seats[me].name} desistiu.` } };
  if (!n || n.closed) return;
  if (!ended) {
    endRanked(g.rated, 0);
    sendX(n, { t: 'gone' });
  }
  n.closed = true;
  n.es.close();
  if (n.host || !ended) setTimeout(() => wipeX(n), 15000);
}

// corre no arranque, chamado pelo main.js
export function init() {
  every(() => {
    tickX();
    if (LX && ($('xadrez').hidden || $('xlobby').hidden)) leaveLobbyX();
    const g = GX;
    document.body.classList.toggle('inchess', !!g);
    if (!g) return;
    if (!document.hidden) platesX();
    toysX(g);
    // o nome do perfil pode chegar depois do login
    if (g.net && !g.net.closed && nameX() && nameX() !== g.net.said) {
      g.net.said = nameX();
      sendX(g.net, { t: 'name', name: nameX(), uid: myUid() });
    }
    // os cosméticos da conta também podem chegar depois
    if (g.net && !g.net.closed) {
      const look = myLook('xadrez'),
        now = JSON.stringify(look);
      if (now !== g.net.look) {
        g.net.look = now;
        sendX(g.net, { t: 'look', look });
        drawX();
      }
    }
  }, 250);
  addEventListener('pagehide', () => {
    const g = GX;
    if (LX?.host) fetch(roomURL(LX.room), { method: 'DELETE', keepalive: true });
    if (!g?.net || g.net.closed || g.f.end) return;
    fetch(roomURL(g.net.room, '/msgs'), {
      method: 'POST',
      keepalive: true,
      body: JSON.stringify({ from: g.net.id, d: '{"t":"gone"}' }),
    });
  });
  $('chess').onclick = $('xcancel').onclick = openChess;
  $('xbot').onclick = () => askBot((level) => againstBot(0, level), true);
  $('xlocal').onclick = sameScreen;
  $('xlink').onclick = hostX;
  $('xcopy').onclick = async () => {
    $('xurl').select();
    try {
      await navigator.clipboard.writeText($('xurl').value);
    } catch {
      document.execCommand('copy');
    }
    $('xcopy').textContent = 'Copiado ✓';
  };
  $('xflip').onclick = () => {
    if (!GX) return;
    GX.view ^= 1;
    drawX();
  };
  $('xagain').onclick = () => GX?.again?.();
  $('xdraw').onclick = () => {
    const g = GX;
    if (!g || g.f.end) return;
    if (!g.net)
      return askDrawX(`As ${SIDES[g.f.s.t].toLowerCase()} pedem empate.`, (ok) => {
        if (ok && GX === g) endX(g, AGREED);
      });
    if (g.asked === plyX(g) || g.offer >= 0) return toast('Já há um pedido de empate.');
    g.asked = plyX(g);
    sendX(g.net, { t: 'draw' });
    toast('Pedido de empate enviado.');
  };
  $('xquit').onclick = () => {
    const g = GX,
      b = $('xquit');
    if (g?.spec) return $('livebtn').click();
    if (g && !g.f.end && !g.sure) {
      g.sure = true;
      b.textContent = 'Toca outra vez para sair';
      setTimeout(() => {
        g.sure = false;
        if (GX === g) drawX();
      }, 3000);
      return;
    }
    openChess();
  };
  if (invite.get('modo') === 'xadrez' && invite.get('sala')) {
    const id = invite.get('sala');
    try {
      history.replaceState(null, '', location.pathname);
    } catch {}
    joinX(id);
  }
}
