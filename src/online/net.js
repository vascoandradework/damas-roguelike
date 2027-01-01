import { shared } from '../core/state.js';
import { askBot, botName } from '../game/levels.js';
import { clk, clockSync, tick } from '../game/clock.js';
import { $, NAME, RPSN, el, logPlay, lookOf, pause, render, roomNow } from '../ui/ui.js';
import { menu, show } from '../game/screens.js';
import { newGame, other, shuffle } from '../core/rules.js';
import { duel, finish, matchNo, start } from '../game/match.js';
import { CARDS, idOf, poolNames } from '../core/cards.js';
import { popup } from '../game/map.js';
import { myLook } from '../game/cosmetics.js';
import { playToys, stopToys } from '../game/boardtoys.js';
import { myUid, toast } from './account.js';
import { endRanked, rankNote, startRanked } from './ranking.js';
import { castFx, coin3d, rollCube, rpsReveal } from '../ui/fx.js';
import { editor } from '../game/editor.js';

// ---- jogo online: salas guardadas no Firebase Realtime Database (REST + EventSource) ----
export const DB =
  (window.DAMAS_DB || 'https://damas-roguelike-default-rtdb.europe-west1.firebasedatabase.app') +
  '/salas/';
let sendQueue = Promise.resolve();
export const roomURL = (room, path = '') => DB + room + path + '.json';
export async function dbCall(url, method = 'GET', body) {
  const r = await fetch(url, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    keepalive: method !== 'GET',
  });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
export function code(n) {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => a[x % a.length]).join('');
}
export function netClose() {
  const n = shared.net;
  shared.net = null;
  shared.rpsWait = null;
  shared.inbox = Promise.resolve();
  if (!n) return;
  clearTimeout(n.timer);
  // sair a meio conta como derrota
  endRanked(n.rated, 0);
  n.es?.close();
  // quem criou a sala apaga-a, com folga para o outro receber a última jogada
  if (n.color === 'w' && n.room) {
    const gone = () => dbCall(roomURL(n.room), 'DELETE').catch(() => {});
    n.started ? setTimeout(gone, 15000) : sendQueue.then(gone);
  }
}
// envia por ordem e repete se a rede falhar; o estado vai como texto (o Firebase apaga nulos e listas vazias)
export function netSend(m) {
  const n = shared.net;
  if (!n?.room) return;
  if (m.t === 'state' || m.t === 'play') {
    tick();
    m.clk = { w: clk.w, b: clk.b };
  }
  if (m.t === 'state') n.plies++;
  const msg = { from: n.id, d: JSON.stringify(m) };
  sendQueue = sendQueue.then(async () => {
    for (let k = 0; k < 5; k++) {
      try {
        await dbCall(roomURL(n.room, '/msgs'), 'POST', msg);
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 600 * (k + 1)));
      }
    }
    if (shared.net === n)
      $('log').textContent = 'Sem ligação: a jogada não foi enviada. Verifica a internet.';
  });
}
function listen(n, handle) {
  const es = (n.es = new EventSource(roomURL(n.room, '/msgs')));
  const take = (key, v) => {
    if (shared.net !== n || !v || n.seen.has(key)) return;
    n.seen.add(key);
    if (v.from === n.id) return;
    let m;
    try {
      m = JSON.parse(v.d);
    } catch {
      return;
    }
    handle(m, v.from);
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
    if (shared.net === n && !n.started) netFail('A base de dados recusou o acesso.');
  });
}

function modes(kind) {
  menu();
  show('modes');
  shared.classic = kind === 'classic';
  $('vsfour').hidden = !shared.classic;
  $('modetitle').textContent = shared.classic ? 'Damas Clássicas' : '1x1 Poderes';
}
function friendly() {
  $('stats').hidden = true;
}
function classicGame(bot, level) {
  menu();
  shared.classic = true;
  shared.vsBot = bot;
  shared.boss = -1;
  shared.level = level;
  shared.foeName = bot ? botName(level) : 'O bot';
  shared.S = newGame([], []);
  start();
  friendly();
  render();
}
// ---- sala ----
function lobby(text) {
  show('lobby');
  $('lobbytext').textContent = text;
  $('linkbox').hidden = true;
}
function netFail(text) {
  netClose();
  lobby(text);
}
function newNet(color, room) {
  netClose();
  const n = (shared.net = {
    color,
    room,
    id: code(12),
    seen: new Set(),
    started: false,
    plies: 0,
    who: {},
  });
  n.timer = setTimeout(() => {
    if (shared.net === n)
      netFail(
        color === 'w'
          ? 'Não consegui criar a sala. Verifica a internet.'
          : 'Não consegui entrar. O criador da sala ainda tem a página aberta?',
      );
  }, 20000);
  return n;
}
export async function host(deck) {
  lobby('A criar a sala…');
  const mode = shared.classic ? 'classicas' : 'poderes',
    n = newNet('w', code(8));
  try {
    await dbCall(roomURL(n.room, '/host'), 'PUT', { mode, at: Date.now() });
  } catch {
    if (shared.net === n)
      netFail(
        'Não consegui criar a sala. O jogo online só funciona no site alojado e com internet.',
      );
    return;
  }
  if (shared.net !== n) return;
  clearTimeout(n.timer);
  listen(n, (m, from) => {
    if (n.started)
      return from === n.guest
        ? incoming(n, m)
        : m.t === 'hello'
          ? netSend({ t: 'full', to: from })
          : undefined;
    if (m.t !== 'hello') return;
    const d = shared.classic
      ? []
      : Array.isArray(m.deck)
        ? m.deck.filter((i) => CARDS[i]).slice(0, 15)
        : [];
    if (!shared.classic && d.length < 10) return;
    n.guest = from;
    const state = newGame(shared.classic ? [] : deck, d);
    n.look = m.look;
    netSend({ t: 'start', to: from, S: state, look: sayLook(n) });
    begin(n, state);
  });
  const u = new URL(location.href);
  u.search = `?sala=${n.room}&modo=${mode}`;
  u.hash = '';
  $('lobbytext').textContent = 'Envia este link ao teu adversário e deixa esta página aberta.';
  $('linkbox').hidden = false;
  $('roomlink').value = u.href;
  $('copylink').textContent = 'Copiar link';
}
async function join(room, deck) {
  lobby('A entrar na sala…');
  if (!/^[A-Z0-9]{8}$/.test(room)) return lobby('Este link não é válido.');
  const n = newNet('b', room);
  let found;
  try {
    found = await dbCall(roomURL(room, '/host'));
  } catch {
    if (shared.net === n) netFail('Não consegui ligar. Verifica a internet.');
    return;
  }
  if (shared.net !== n) return;
  if (!found) return netFail('Esta sala já não existe. Pede um link novo.');
  listen(n, (m, from) => {
    if (n.started) return from === n.host ? incoming(n, m) : undefined;
    if (m.to !== n.id) return;
    if (m.t === 'full') return netFail('Esta sala já tem dois jogadores.');
    if (m.t === 'start') {
      n.host = from;
      n.look = m.look;
      begin(n, m.S);
    }
  });
  netSend({ t: 'hello', deck, look: sayLook(n) });
}
// o que tenho equipado, para o adversário ver a minha metade do tabuleiro e o meu fidget
function sayLook(n) {
  const look = myLook('damas');
  n.mine = JSON.stringify(look);
  return look;
}
function begin(n, state) {
  n.started = true;
  clearTimeout(n.timer);
  shared.vsBot = false;
  shared.boss = -1;
  shared.foeName = 'Adversário';
  shared.S = state;
  start();
  friendly();
  shared.flipped = n.color === 'b';
  render();
  sayWho(n);
}
// ---- nomes e rating (Damas Clássicas) ----
// o perfil pode chegar depois do login, já com a partida começada
function sayWho(n) {
  if (shared.net !== n || !n.started || !shared.classic) return;
  const name = shared.profile?.name || '',
    uid = myUid(),
    key = uid + name;
  if (n.said === key) return;
  n.said = key;
  n.who[n.color] = { name, uid };
  netSend({ t: 'who', name, uid });
  offerRated(n);
}
// quem criou a sala decide se a partida conta, para os dois ficarem de acordo
const RATED_UNTIL = 10;
function offerRated(n) {
  const { w, b } = n.who;
  if (n.color !== 'w' || n.rated || shared.ended || n.plies > RATED_UNTIL || !w?.uid || !b?.uid)
    return;
  netSend({ t: 'rated', uids: [w.uid, b.uid] });
  rated(n, [w.uid, b.uid]);
}
function rated(n, uids) {
  n.rated = startRanked('damas', n.room, uids, n.color === 'w' ? 0 : 1, () => n.plies);
}
export const whoName = (n, c) => n.who[c]?.name || '';
function incoming(n, m) {
  if (m.t === 'rpsr') return shared.rpsWait?.(m.pick);
  if (m.t === 'quit') return left_(n);
  if (m.t === 'who') {
    n.who[other(n.color)] = {
      name: String(m.name || '').slice(0, 20),
      uid: String(m.uid || '').slice(0, 128),
    };
    return offerRated(n);
  }
  if (m.t === 'look') {
    n.look = m.look;
    return render();
  }
  if (m.t === 'rated') {
    if (n.color === 'b' && !n.rated && !shared.ended && Array.isArray(m.uids)) rated(n, m.uids);
    return;
  }
  shared.inbox = shared.inbox.then(() => receive(n, m)).catch((e) => console.error(e));
}
// fechar a página a meio conta como sair

function left_(n) {
  if (shared.net !== n || shared.ended) return;
  shared.ended = true;
  shared.lastEnd = { no: matchNo, res: n.color, quit: true };
  endRanked(n.rated, 1);
  netClose();
  $('gamble').hidden = true;
  popup('Vitória!', `O adversário saiu da partida. ${rankNote(n.rated)}`, null, menu);
}
async function receive(n, m) {
  const g = shared.gen;
  if (m.t === 'state' || m.t === 'play') {
    if (shared.ended) return;
    clockSync(m.clk);
  }
  if (m.t === 'draw') {
    if (!shared.ended)
      askDraw('O adversário pede empate.', (ok) => {
        if (shared.net !== n || shared.ended) return;
        netSend({ t: 'drawr', ok });
        if (ok) finish('draw');
      });
  } else if (m.t === 'drawr') {
    drawWaiting = 0;
    if (shared.ended) return;
    if (m.ok) finish('draw');
    else toast('O adversário recusou o empate.');
  } else if (m.t === 'state') {
    n.plies++;
    shared.S = m.S;
    shared.log = m.log || '';
    render();
  } else if (m.t === 'rps') {
    const pick = await askRps(m.i, m.tie);
    if (shared.net !== n || g !== shared.gen) return;
    netSend({ t: 'rpsr', pick });
  } else if (m.t === 'play' && CARDS[m.i]) {
    shared.rolling = true;
    if (m.echo) toast(`🔁 O adversário repete ${CARDS[m.i][0]}`);
    else await castFx(m.i, 'O adversário joga');
    if (shared.net !== n || g !== shared.gen) return;
    if (CARDS[m.i][4]?.game && m.roll) {
      shared.rolling = true;
      await showRoll(m.i, m.roll);
      if (shared.net !== n || g !== shared.gen) return;
    }
    shared.rolling = false;
    logPlay(m.i, other(n.color), m.roll, m.turn, m.echo);
    shared.log = `O adversário jogou ${CARDS[m.i][0]}.${shared.playLog[shared.playLog.length - 1].res ? ' ' + shared.playLog[shared.playLog.length - 1].res + '.' : ''}`;
    shared.S = m.S;
    render();
  }
}
// quem não jogou a carta também vê a moeda, o dado ou o pedra-papel-tesoura
async function showRoll(i, roll) {
  const g = CARDS[i][4].game,
    box = $('gamble'),
    stage = $('gstage'),
    out = $('gresult');
  box.hidden = false;
  $('gtitle').textContent = `Adversário: ${CARDS[i][0]}`;
  $('gdesc').textContent = CARDS[i][1];
  out.textContent = '';
  stage.innerHTML = '';
  if (g === 'coin') {
    stage.append(coin3d(roll.win));
    await pause(1650);
    out.textContent = roll.win ? 'Cara!' : 'Coroa!';
  } else if (g === 'dice') {
    await rollCube(stage, roll.face);
    out.textContent = `Saiu ${roll.face}`;
  } else if (RPSN[roll.a] && RPSN[roll.b]) {
    // a tua mão fica à esquerda
    out.textContent = 'Pedra… papel… tesoura!';
    await rpsReveal(stage, roll.b, roll.a);
    out.textContent = `Tu: ${RPSN[roll.b][1]} · Adversário: ${RPSN[roll.a][1]} — ${roll.win ? 'o adversário ganha!' : 'ganhaste!'}`;
  }
  await pause(1800);
  box.hidden = true;
}
// o adversário escolhe a sua mão no pedra-papel-tesoura
function askRps(i, tie) {
  const box = $('gamble'),
    stage = $('gstage');
  box.hidden = false;
  $('gtitle').textContent = `O adversário jogou ${CARDS[i][0]}`;
  $('gdesc').textContent = CARDS[i][1];
  $('gresult').textContent = RPSN[tie]
    ? `Empate (${RPSN[tie][1]} contra ${RPSN[tie][1]}). Escolhe outra vez.`
    : 'Escolhe a tua jogada';
  stage.innerHTML = '';
  return new Promise((done) =>
    RPSN.forEach(([icon, label], k) => {
      const b = el('button', 'rps', icon);
      b.append(el('small', '', label));
      b.onclick = () => {
        box.hidden = true;
        done(k);
      };
      stage.append(b);
    }),
  );
}
// ---- pedir empate ----
let drawWaiting = 0;
function askDraw(text, answer) {
  $('drawask')?.remove();
  const box = el('div', '');
  box.id = 'drawask';
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', text);
  const card = el('div', ''),
    game = matchNo;
  card.append(el('h2', '', text), el('p', '', 'Queres acabar o jogo em empate?'));
  for (const [label, ok] of [
    ['🤝 Aceitar empate', true],
    ['Continuar a jogar', false],
  ]) {
    const b = el('button', 'big' + (ok ? ' main' : ''), label);
    b.onclick = () => {
      box.remove();
      if (game === matchNo) answer(ok);
    };
    card.append(b);
  }
  box.append(card);
  document.body.append(box);
}
let drawBtn;

// ---- fidgets ----
function toys(n) {
  const me = roomNow()?.color || 'w';
  playToys({
    board: $('board'),
    screen: $('match'),
    button: $('fidbtn'),
    flip: shared.flipped,
    me,
    room: n?.started ? n.room : null,
    list: ['w', 'b'].map((c) => {
      const { t, c: chip } = lookOf(c);
      return {
        id: c,
        toy: t,
        chip,
        plate: () => $('clocks').querySelectorAll('.pcard')[c === me ? 1 : 0],
      };
    }),
  });
}

// ---- botões ----

// quem abre um link de convite
export let invite;

// corre no arranque, chamado pelo main.js
export function init() {
  addEventListener('pagehide', () => {
    const n = shared.net;
    if (!n?.room) return;
    if (n.started && !shared.ended)
      fetch(roomURL(n.room, '/msgs'), {
        method: 'POST',
        keepalive: true,
        body: JSON.stringify({ from: n.id, d: '{"t":"quit"}' }),
      });
    else if (n.color === 'w' && !n.started)
      fetch(roomURL(n.room), { method: 'DELETE', keepalive: true });
  });
  drawBtn = el('button', '', '🤝 Pedir empate');
  drawBtn.id = 'drawbtn';
  drawBtn.hidden = true;
  $('giveup').before(drawBtn);
  drawBtn.onclick = () => {
    if (shared.ended || shared.vsBot) return;
    if (!shared.net)
      return askDraw(`As ${NAME[shared.S.turn]} pedem empate.`, (ok) => {
        if (ok && !shared.ended) finish('draw');
      });
    if (drawWaiting === matchNo) return toast('Já pediste empate. Espera pela resposta.');
    drawWaiting = matchNo;
    netSend({ t: 'draw' });
    toast('Pedido de empate enviado.');
  };
  setInterval(() => {
    const n = shared.net;
    if (n) sayWho(n);
    // os cosméticos da conta podem chegar depois do login, já com a partida começada
    if (n?.started && JSON.stringify(myLook('damas')) !== n.mine) {
      netSend({ t: 'look', look: sayLook(n) });
      render();
    }
    if (!$('match').hidden && shared.S) toys(n);
    else stopToys($('board'));
    const on = !$('match').hidden && !shared.ended;
    drawBtn.hidden = !(on && !shared.vsBot && (!shared.net || shared.net.started));
    if (!on) $('drawask')?.remove();
  }, 250);
  $('duel').onclick = () => modes('powers');
  $('classic').onclick = () => modes('classic');
  $('vsbot').onclick = () => askBot(againstBot, shared.classic);
  const againstBot = (level) => {
    if (shared.classic) return classicGame(true, level);
    const all = CARDS.map((c) => c[0]),
      rnd = () => shuffle(poolNames()).slice(0, 15);
    editor(
      'O teu baralho',
      all,
      rnd(),
      (d) => {
        shared.vsBot = true;
        shared.boss = -1;
        shared.level = level;
        shared.foeName = botName(level);
        shared.S = newGame(d.map(idOf), rnd().map(idOf));
        start();
        friendly();
        render();
      },
      () => modes('powers'),
    );
  };
  $('vslocal').onclick = () => {
    if (shared.classic) classicGame(false);
    else duel();
  };
  $('vslink').onclick = () => {
    if (shared.classic) return host([]);
    const all = CARDS.map((c) => c[0]);
    editor(
      'O teu baralho',
      all,
      shuffle(poolNames()).slice(0, 15),
      (d) => host(d.map(idOf)),
      () => modes('powers'),
    );
  };
  $('copylink').onclick = async () => {
    const i = $('roomlink');
    i.select();
    try {
      await navigator.clipboard.writeText(i.value);
    } catch {
      document.execCommand('copy');
    }
    $('copylink').textContent = 'Copiado ✓';
  };
  invite = new URLSearchParams(location.search);
  if (invite.get('sala') && !shared.left && !['quatro', 'xadrez'].includes(invite.get('modo'))) {
    const id = invite.get('sala'),
      isClassic = invite.get('modo') === 'classicas';
    try {
      history.replaceState(null, '', location.pathname);
    } catch {}
    shared.classic = isClassic;
    if (isClassic) join(id, []);
    else {
      const all = CARDS.map((c) => c[0]);
      editor(
        'Foste convidado: escolhe o teu baralho',
        all,
        shuffle(poolNames()).slice(0, 15),
        (d) => join(id, d.map(idOf)),
        menu,
      );
    }
  }
}
