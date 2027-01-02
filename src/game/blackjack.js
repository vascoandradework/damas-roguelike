import { shared } from '../core/state.js';
import {
  BET_MS,
  CHIPS,
  END_MS,
  INS_MS,
  SEATS,
  SHUFFLE_MS,
  TURN_MS,
  act,
  advance,
  hiLo,
  moves,
  newTable,
  openSeats,
  readTable,
  total,
} from '../core/blackjack.js';
import { croupier } from '../art/croupier.js';
import { dealerGives, dealerShuffles, dealerTick, dealerTurns } from './dealer.js';
import { menu, show } from './screens.js';
import { wearing } from './cosmetics.js';
import { BASE } from '../core/shop.js';
import { euro, setWallet, wallet } from './wallet.js';
import { $, el, every, pause } from '../ui/ui.js';
import { calm } from '../ui/fx.js';
import { toast } from '../online/account.js';
import { code, invite, roomURL } from '../online/net.js';
import { tableChat } from '../online/live.js';
import { readMusic, silence } from '../core/music.js';
import { musicHeard, musicLeave, musicTable } from './music.js';

/* Blackjack: uma só mesa para toda a gente, guardada em salas/_blackjack.
   mesa: o estado do jogo, em texto. here: quem está ligado, com a hora do último sinal.
   chat: as últimas mensagens. musica: a música que todos ouvem e a fila (src/core/music.js).
   Não há servidor: quem age lê a mesa, aplica a regra e só grava se ninguém a mudou entretanto. */
const ROOM = '_blackjack',
  BEAT = 10000,
  GONE = 32000,
  TALK_MS = 6000,
  CHAT_MAX = 50,
  SEAT = 'damas-blackjack',
  FACES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'],
  SUITS = ['♠', '♥', '♦', '♣'],
  RES = {
    bj: 'Blackjack!',
    win: 'Ganha',
    push: 'Empate',
    lose: 'Perde',
    bust: 'Rebentou',
  };
let fid = null, // src/game/fidget.js, se alguém na mesa tiver um fidget
  fidLoad = null,
  skins = null, // src/skins/table.js, se houver algum cosmético equipado
  B = null, // a mesa aberta neste browser
  offset = 0;
const now = () => Date.now() + offset;
const myName = () => (shared.profile?.name || '').slice(0, 16);
const nameOf = (i) => B.T.seats[i].name || `Jogador ${i + 1}`;

// o mesmo lugar depois de recarregar a página, mas outro em cada separador
function myId() {
  try {
    let id = sessionStorage.getItem(SEAT);
    if (!id) sessionStorage.setItem(SEAT, (id = code(12)));
    return id;
  } catch {
    return code(12);
  }
}

// a cadeira em que estou, para voltar a ela se recarregar a página
function chair(i) {
  try {
    if (i === null) sessionStorage.removeItem(SEAT + '-cadeira');
    else if (i !== undefined) sessionStorage.setItem(SEAT + '-cadeira', i);
    const x = parseInt(sessionStorage.getItem(SEAT + '-cadeira'));
    return x >= 0 && x < SEATS ? x : undefined;
  } catch {}
}

// ---- rede ----
async function call(path, method = 'GET', body, headers) {
  const r = await fetch(roomURL(ROOM, path), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok && r.status !== 412) throw new Error(r.status);
  return r;
}
function accept(b, T) {
  if (B !== b || !T) return;
  // as respostas podem chegar trocadas; outra mesa (id) vale sempre
  if (b.T && T.id === b.T.id && T.v <= b.T.v) return;
  const before = seatOf(b),
    was = b.T;
  b.T = T;
  const me = seatOf(b);
  if (me) {
    // se a ligação falhar e eu perder o lugar, volto a esta cadeira
    b.chair = chair(T.seats.indexOf(me));
    b.want = true;
    setWallet(me.cash + (T.ph === 'bet' ? me.bet : 0));
    if (T.ph === 'bet' && was?.ph === 'end' && me.cash < CHIPS[0]) toast('Ficaste sem dinheiro.');
  } else if (before?.idle > 2) {
    stand(b);
    toast('Saíste do lugar por não apostares.');
  }
  draw();
  if (was && T.gift && T.gift.key !== was.gift?.key) gift(T);
}
function stand(b) {
  b.want = false;
  b.chair = chair(null);
}
const seatOf = (b) => b.T?.seats.find((p) => p?.id === b.id);
const gone = (id) => id !== B?.id && !(now() - (B?.here[id] || 0) < GONE);
// aplica change à mesa mais recente; se outro jogador a mudou no meio, lê e tenta outra vez
function commit(change) {
  const b = B;
  return (b.queue = b.queue.then(async () => {
    for (let k = 0; k < 12 && B === b; k++) {
      try {
        const r = await call('/mesa', 'GET', undefined, { 'X-Firebase-ETag': 'true' }),
          T = readTable(await r.json()) || newTable(),
          n = change(T);
        if (!n) return accept(b, T);
        const w = await call('/mesa', 'PUT', JSON.stringify(n), {
          'if-match': r.headers.get('ETag'),
        });
        if (w.ok) return accept(b, n);
        await pause(40 + Math.random() * 160);
      } catch {
        if (k > 3) return B === b && toast('Sem ligação à mesa. Tenta outra vez.');
        await pause(400 * (k + 1));
      }
    }
  }));
}
async function doAct(a) {
  const b = B;
  if (!b?.T || b.busy) return;
  b.busy = true;
  draw();
  await commit((T) => act(T, b.id, a, now(), gone));
  b.busy = false;
  if (B === b) draw();
}
async function beat(b) {
  b.beat = Date.now();
  try {
    const t = Date.now(),
      at = await (await call('/here/' + b.id, 'PUT', { '.sv': 'timestamp' })).json();
    // a hora do servidor é a mesma para todos; conta metade da viagem
    offset = at - (t + Date.now()) / 2;
    b.ok = true;
    if (B !== b) call('/here/' + b.id, 'DELETE').catch(() => {});
  } catch {}
}
function listen(b) {
  b.es = new EventSource(roomURL(ROOM));
  const read = (e) => {
    if (B !== b) return;
    const { path, data } = JSON.parse(e.data),
      [, top, id] = path.split('/');
    const put = (node, key, v) => {
      if (key === 'mesa') accept(b, readTable(v) || newTable());
      else if (key === 'musica') musicHeard(b.music, readMusic(v));
      else if (key === 'here' || key === 'chat') b[key] = v || {};
    };
    const one = (key, k, v) => {
      if (key !== 'here' && key !== 'chat') return;
      if (v === null) delete b[key][k];
      else b[key][k] = v;
    };
    if (top === 'fid') return void (id && data && fid?.heard(id, data));
    if (!top) {
      for (const k of ['mesa', 'here', 'chat', 'musica'])
        if (e.type === 'put' || data?.[k] !== undefined) put(data, k, data?.[k]);
      b.loaded = true;
      sweep(b, data?.fid);
    } else if (!id) {
      if (e.type !== 'patch' || top === 'mesa') put(data, top, data);
      else for (const k in data) one(top, k, data[k]);
    } else one(top, id, data);
    if (b.talk) tableChat.show(b.chat);
    draw();
  };
  b.es.addEventListener('put', read);
  b.es.addEventListener('patch', read);
  b.es.addEventListener('cancel', () => say('A base de dados recusou o acesso.'));
}
// sinais esquecidos por browsers que fecharam sem avisar
function sweep(b, fids) {
  if (b.swept) return;
  b.swept = true;
  for (const [id, at] of Object.entries(b.here))
    if (!(now() - at < 600000)) call('/here/' + encodeURIComponent(id), 'DELETE').catch(() => {});
  for (const id in fids || {})
    if (gone(id)) call('/fid/' + encodeURIComponent(id), 'DELETE').catch(() => {});
  // do chat ficam só as últimas mensagens, e nada com mais de um dia
  // a música esquecida numa mesa vazia não recomeça no dia seguinte
  const song = b.music.M.now;
  if (
    song &&
    !(now() - song.at < 216e5) &&
    Object.keys(b.here).every((id) => id === b.id || gone(id))
  )
    b.music.change(() => silence());
  const keys = Object.keys(b.chat).sort(),
    old = keys.filter((k, i) => i < keys.length - CHAT_MAX || !(now() - b.chat[k]?.t < 864e5));
  for (const k of old) delete b.chat[k];
  if (old.length)
    call('/chat', 'PATCH', Object.fromEntries(old.map((k) => [k, null]))).catch(() => {});
}

// ---- chat ----
function openChat(b) {
  b.talk = true;
  tableChat.open({
    id: b.id,
    before: $('bjquit'),
    send: (m) => {
      const i = b.T.seats.indexOf(seatOf(b)),
        n = i < 0 ? myName() || 'A ver' : nameOf(i);
      return call('/chat', 'POST', { n, m, from: b.id, t: { '.sv': 'timestamp' } });
    },
    said,
  });
  tableChat.show(b.chat);
}
// quem está sentado também fala num balão junto ao seu lugar
function said(m) {
  const i = B ? B.T.seats.findIndex((p) => p && p.id === m.from) : -1;
  if (i < 0) return false;
  const plate = $('bjseats').children[i].querySelector('.bjplate'),
    e = el('div', 'bjtalk', m.m.slice(0, 120));
  e.setAttribute('aria-hidden', 'true'); // o painel do chat já anuncia a mensagem
  plate.querySelector('.bjtalk')?.remove();
  plate.append(e);
  setTimeout(() => e.remove(), TALK_MS);
  return true;
}

// ---- música ----
// como a mesa: lê, muda e só grava se ninguém mudou a música entretanto
function jukebox(b) {
  const t = {
    M: silence(),
    me: b.id,
    now,
    name: () => {
      const i = b.T ? b.T.seats.indexOf(seatOf(b)) : -1;
      return i < 0 ? myName() : nameOf(i);
    },
    change: async (f) => {
      for (let k = 0; k < 8 && B === b; k++) {
        try {
          const r = await call('/musica', 'GET', undefined, { 'X-Firebase-ETag': 'true' }),
            M = readMusic(await r.json()),
            n = f(M);
          if (!n) {
            musicHeard(t, M);
            return false;
          }
          const w = await call('/musica', 'PUT', JSON.stringify(n), {
            'if-match': r.headers.get('ETag'),
          });
          if (w.ok) {
            if (B === b) musicHeard(t, n);
            return true;
          }
          await pause(40 + Math.random() * 160);
        } catch {
          await pause(400 * (k + 1));
        }
      }
      if (B === b) toast('Sem ligação à mesa. Tenta outra vez.');
      return false;
    },
  };
  return t;
}

// ---- entrar e sair ----
// com o link da mesa no endereço, recarregar a página volta à mesa
function address(search) {
  try {
    history.replaceState(null, '', location.pathname + search);
  } catch {}
}
// só se descarrega o que desenha os cosméticos se houver algum equipado
const myLook = () => ['chip', 'table', 'bg'].map(wearing).join();
const PLAIN = [BASE.chip, BASE.table, BASE.bg].join();
async function dress(b) {
  const need = myLook() !== PLAIN || b.T?.seats.some((p) => (p?.chip || BASE.chip) !== BASE.chip),
    look = myLook() + need;
  if (b.look === look) return;
  b.look = look;
  if (!skins && !need) return;
  try {
    skins ||= await import('../skins/table.js');
    skins.skinOpen();
  } catch (e) {
    console.error(e);
  }
  if (B !== b) return;
  // as fichas que já cá estavam voltam a ser feitas com o aspeto novo
  for (const x of document.querySelectorAll('#bjtable .bjbet')) delete x.dataset.n;
  delete $('bjbar').dataset.key;
  draw();
}
// o que os outros veem de mim
const worn = () => ({ chip: wearing('chip'), toy: wearing('toy') });
// os fidgets de quem está sentado; só se descarregam se alguém tiver um
function fidgets(b) {
  const list = (b.T?.seats || [])
    .map(
      (p, seat) =>
        p &&
        !p.left && {
          id: p.id,
          seat,
          toy: p.id === b.id ? wearing('toy') : p.toy,
          chip: chipsBy(p),
        },
    )
    .filter((p) => p && p.toy && p.toy !== BASE.toy);
  $('bjfidget').hidden = !list.length;
  if (!fid) {
    if (!list.length || fidLoad) return;
    fidLoad = import('./fidget.js').then(
      (m) => (fid = m),
      (e) => console.error(e),
    );
    return;
  }
  $('bjfidget').textContent = fid.on() ? 'Fidgets: sim' : 'Fidgets: não';
  fid.sync(
    {
      el: $('bjtable'),
      screen: $('blackjack'),
      cards: '.bjcards',
      low: (c) => $('bjfelt').after(c),
      plate: (p) => $('bjseats').children[p.seat].querySelector('.bjplate'),
      side: (p) => (p.seat > 2 ? 1 : -1),
      busy: (e) => e.target.closest('.bjplate, button, a, input'),
    },
    list.filter((p) => fid.known(p.toy)),
    b.id,
    (x) => call('/fid/' + b.id, 'PUT', x),
  );
}
export function openBlackjack() {
  menu();
  show('blackjack');
  address('?modo=blackjack');
  $('stats').hidden = true;
  B = {
    id: myId(),
    T: null,
    here: {},
    chat: {},
    queue: Promise.resolve(),
    want: false, // voltar sozinho à cadeira onde já estava; nunca a outra
    chair: chair(),
    pick: 0,
    last: 0,
    beat: 0,
    bets: [],
  };
  B.music = jukebox(B);
  musicTable(B.music);
  for (const x of document.querySelectorAll('#bjtable .bjhands')) x.replaceChildren();
  for (const x of document.querySelectorAll('#bjtable .bjtalk')) x.remove();
  say('A chegar à mesa…');
  dress(B);
  beat(B);
  listen(B);
  draw();
}
function leave(b) {
  B = null;
  chair(null);
  address('');
  b.es?.close();
  clearOver();
  closeAsk();
  fid?.close();
  tableChat.close?.();
  musicLeave(b.music);
  const bye = () => {
    for (const p of ['/here/', '/fid/']) call(p + b.id, 'DELETE').catch(() => {});
  };
  if (!seatOf(b)) return bye();
  // tenta deixar o lugar livre; se não der, a mesa repara que já não há sinal
  (async () => {
    for (let k = 0; k < 6; k++)
      try {
        const r = await call('/mesa', 'GET', undefined, { 'X-Firebase-ETag': 'true' }),
          T = readTable(await r.json()),
          // voltou entretanto: o lugar continua a ser dele
          n = T && B?.id !== b.id && act(T, b.id, { t: 'leave' }, now());
        if (!n) break;
        const w = await call('/mesa', 'PUT', JSON.stringify(n), {
          'if-match': r.headers.get('ETag'),
        });
        if (w.ok) break;
      } catch {}
    if (B?.id !== b.id) bye();
  })();
}
async function takeSeat(b, i) {
  b.moving = true;
  await commit((T) =>
    act(T, b.id, { t: 'sit', i, name: myName(), ...worn(), cash: wallet() }, now(), gone),
  );
  b.moving = false;
  if (B === b) draw();
}
// tocar numa cadeira livre: senta-se nela, ou muda para ela
async function pickChair(i) {
  const b = B,
    me = seatOf(b);
  if (b.moving || b.busy) return;
  if (!me || me.left) await takeSeat(b, i);
  else if (me.hands.length) return toast('Mudas de cadeira quando a ronda acabar.');
  else await doAct({ t: 'move', i });
  if (B === b && b.T.seats[i]?.id !== b.id) toast('Essa cadeira já foi ocupada.');
}

// ---- o que se vê agora ----
// o estado já traz a ronda toda; as cartas aparecem à hora marcada de cada uma
function view(T) {
  const age = now() - T.at,
    hide = {},
    done = age >= T.dur;
  let left = T.shoe.length - (T.d.hole ? 1 : 0),
    shuffling = null,
    holeDown = true;
  for (const e of T.evs) {
    const due = age >= e.t;
    if (e.k === 's') {
      if (age >= e.t && age < e.t + SHUFFLE_MS) shuffling = e.t;
      // antes de baralhar só contam as que ainda estavam para sair
      if (!due) left = 0;
    } else if (e.k === 'h') {
      holeDown = due;
    } else if (!due) {
      const k = e.s + ':' + e.h;
      hide[k] = (hide[k] || 0) + 1;
    }
  }
  // cartas por dar antes do próximo baralhar ainda estão no baralho
  const next = T.evs.findIndex((e) => e.k === 's' && age < e.t);
  T.evs.forEach((e, i) => {
    if (age < e.t && e.k === 'c' && !e.r && (next < 0 || i < next)) left++;
  });
  const cut = (k, c) => c.slice(0, c.length - (hide[k] || 0)),
    dealer = cut('-1:0', T.d.c);
  return {
    age,
    done,
    left: Math.max(0, left),
    shuffling,
    dealer,
    hole: dealer.length === 1 && holeDown,
    cards: (s, h) => cut(s + ':' + h, T.seats[s].hands[h].c),
  };
}
function cardB(c) {
  const e = el('div', 'bjc' + ([1, 2].includes((c / 13) | 0) ? ' red' : '')),
    f = FACES[c % 13],
    s = SUITS[(c / 13) | 0];
  e.setAttribute('role', 'img');
  e.setAttribute('aria-label', f + s);
  const corner = el('b', '', f);
  corner.append(el('i', '', s));
  e.append(corner, el('span', '', c % 13 > 9 ? f : s));
  if (c % 13 > 9) e.classList.add('court');
  return e;
}
const cardName = (c) => FACES[c % 13] + SUITS[(c / 13) | 0];
function comeFrom(e, a) {
  const b = e.getBoundingClientRect();
  e.style.setProperty('--dx', `${a.left - b.left}px`);
  e.style.setProperty('--dy', `${a.top - b.top}px`);
  e.classList.add('deal');
}
// a carta ainda está com o dealer: só aparece quando ele a larga
async function arrive(e, from) {
  e.classList.add('held');
  const a = await from;
  e.classList.remove('held');
  if (!e.isConnected) return;
  e.classList.add('landed');
  if (a) comeFrom(e, a);
}
// só acrescenta o que falta, para não repetir a animação das cartas que já estão na mesa
function putCards(box, cards, hole, key, quick) {
  const want = [...cards.map(String), ...(hole ? ['x'] : [])],
    have = box.dataset.key === key ? [...box.children].map((e) => e.dataset.c) : [];
  box.dataset.key = key;
  box.style.setProperty('--k', Math.max(1, want.length - 1));
  let same = 0;
  while (same < have.length && have[same] === want[same]) same++;
  const flip = have[same] === 'x' && want[same] !== undefined;
  while (box.children.length > same) box.lastChild.remove();
  for (let i = same; i < want.length; i++) {
    const e = want[i] === 'x' ? el('div', 'bjc back') : cardB(cards[i]),
      name = want[i] === 'x' ? '' : cardName(cards[i]);
    e.dataset.c = want[i];
    box.append(e);
    if (quick || calm()) continue;
    if (flip && i === same) {
      const show = dealerTurns(e, name, i && cardName(cards[i - 1]));
      if (show) arrive(e, show);
      else e.classList.add('flip');
    } else {
      const from = dealerGives(e, name) || $('bjshoe').getBoundingClientRect();
      if (from.then) arrive(e, from);
      else comeFrom(e, from);
      const arm = $('bjdealer');
      arm.classList.remove('giving');
      void arm.offsetWidth;
      arm.classList.add('giving');
    }
  }
}
function chipsOf(n) {
  const out = [];
  for (const c of [...CHIPS].reverse()) while (n >= c && out.length < 6) (out.push(c), (n -= c));
  return out.reverse();
}
// cada jogador tem as suas fichas, e todos as veem
const chipsBy = (p) => (!p || p.id === B?.id ? wearing('chip') : p.chip || BASE.chip);
function chipEl(tag, cls, c, look = wearing('chip')) {
  const e = el(tag, `chip ${cls}c${c}`, chipText(c));
  skins?.dressChip(e, c, look);
  return e;
}
const chipText = (c) => (c >= 1e6 ? c / 1e6 + 'M' : c >= 1000 ? c / 1000 + 'k' : String(c));
// valores grandes encurtados (2,34M €), sempre para baixo, para caberem na mesa
const short = (n) => {
  if (n < 1e5) return euro(n);
  const [u, t] = n < 1e6 ? [1e3, 'k'] : [1e6, 'M'];
  return String(Math.floor((n / u) * 100) / 100).replace('.', ',') + t + ' €';
};
const plateCash = (n) => (innerWidth < 1000 ? short(n) : euro(n));
// as fichas que o dinheiro dá para usar e a seguinte, para não encher o ecrã
const chipsFor = (cash) => CHIPS.filter((c, i) => i < 9 || CHIPS[i - 1] <= cash);
function pile(box, n, look) {
  const key = n + look;
  if (box.dataset.n === key) return;
  box.dataset.n = key;
  box.replaceChildren();
  if (!n) return;
  const p = el('span', 'bjpile');
  for (const c of chipsOf(Math.floor(n))) {
    const d = chipEl('i', '', c, look);
    p.append(d);
  }
  box.append(p, el('b', '', short(n)));
}
// fichas a deslizar de um sítio da mesa para outro
function fly(from, to, n, size, look) {
  if (calm() || document.hidden || !from || !to) return;
  const a = from.getBoundingClientRect(),
    b = (to.querySelector('.bjpile') || to).getBoundingClientRect();
  if (!a.width && !a.height) return;
  chipsOf(Math.floor(n)).forEach((c, i) => {
    const d = chipEl('i', 'bjfly ', c, look),
      end = Math.min(size, 30);
    d.style.width = d.style.height = size + 'px';
    d.style.left = a.left + a.width / 2 - size / 2 + 'px';
    d.style.top = a.top + a.height / 2 - size / 2 + 'px';
    document.body.append(d);
    const dx = b.left + b.width / 2 - a.left - a.width / 2,
      dy = b.top + b.height / 2 - a.top - a.height / 2;
    d.animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 46}px) rotate(200deg) scale(1.1)`,
          offset: 0.55,
        },
        { transform: `translate(${dx}px, ${dy}px) rotate(360deg) scale(${end / size})` },
      ],
      { duration: 480, delay: i * 70, easing: 'ease-in-out', fill: 'both' },
    ).onfinish = () => {
      skins?.chipLands(d);
      d.remove();
    };
  });
}
const scoreText = (c) => {
  const t = total(c);
  return t.soft && t.n < 21 ? `${t.n - 10}/${t.n}` : String(t.n);
};
function say(text) {
  if ($('bjsay').textContent !== text) $('bjsay').textContent = text;
}
function line(T, v) {
  if (v.shuffling !== null) return 'Um momento, estou a baralhar os 2 baralhos…';
  if (T.ph === 'bet') {
    if (T.until) return 'Últimas apostas!';
    return T.seats.some(Boolean) ? 'Façam as vossas apostas.' : 'A mesa está livre. Senta-te!';
  }
  if (!v.done)
    return T.ph === 'end' && v.dealer.length > 1 ? 'Vez do dealer.' : 'Vou dar as cartas.';
  if (T.ph === 'ins') return 'Tenho um ás. Alguém quer seguro?';
  if (T.ph === 'play')
    return T.seats[T.turn[0]].id === B.id ? 'É a tua vez!' : `Vez de ${nameOf(T.turn[0])}.`;
  const d = total(T.d.c).n;
  return T.d.c.length === 2 && d === 21
    ? 'Blackjack do dealer!'
    : d > 21
      ? `Rebentei com ${d}!`
      : `O dealer tem ${d}.`;
}
function draw() {
  const b = B,
    T = b?.T;
  if (!T) return;
  const v = view(T);
  say(line(T, v));
  $('bjcount').textContent = v.left;
  $('bjshoe').style.setProperty('--n', v.left / 104);
  const viewers = Object.keys(b.here).filter(
    (id) => !gone(id) && !T.seats.some((p) => p?.id === id),
  );
  $('bjeyes').textContent = viewers.length ? `👁 ${viewers.length}` : '';
  // quem chega a meio não vê outra vez as cartas já dadas
  const stale = (k, h) => {
    const e = T.evs.filter((x) => x.k === 'c' && x.s === k && x.h === h && v.age >= x.t).pop();
    return !e || v.age - e.t > 900;
  };
  const fresh = T.evs.some((e) => e.k === 'h' && v.age >= e.t && v.age - e.t < 900);
  putCards($('bjdcards'), v.dealer, v.hole, 'd' + T.round, stale(-1, 0) && !fresh);
  const ds = $('bjdscore');
  ds.hidden = !v.dealer.length;
  ds.textContent = v.dealer.length ? scoreText(v.dealer) : '';
  for (let i = 0; i < SEATS; i++) drawSeat(T, v, i, stale);
  $('bjseats').classList.toggle('out-of-seat', !seatOf(b));
  shuffleShow(v.shuffling);
  drawBar(T, v);
  const me = seatOf(b);
  $('bjdev').hidden = !me || me.left || !shared.devOn;
  $('bjtally').hidden = !shared.devOn;
  if (shared.devOn) {
    const n = hiLo(T, v.age),
      e = $('bjtally').lastElementChild;
    e.textContent = n > 0 ? '+' + n : n < 0 ? '−' + -n : '0';
    e.className = n > 0 ? 'up' : n < 0 ? 'down' : '';
  }
}
function drawSeat(T, v, i, stale) {
  const box = $('bjseats').children[i],
    p = T.seats[i],
    mine = p?.id === B.id,
    shown = T.ph !== 'end' || v.done,
    turn = T.ph === 'play' && v.done && T.turn[0] === i;
  box.classList.toggle('free', !p);
  box.classList.toggle('mine', mine);
  box.classList.toggle('turn', turn);
  box.classList.toggle('away', !!p && (!!p.left || gone(p.id)));
  const hands = box.querySelector('.bjhands'),
    n = p?.hands.length || 0;
  while (hands.children.length > n) hands.lastChild.remove();
  while (hands.children.length < n) {
    const h = el('div', 'bjhand');
    h.append(el('div', 'bjcards'), el('span', 'bjscore'), el('em', ''));
    hands.append(h);
  }
  hands.classList.toggle('two', n > 1);
  for (let j = 0; j < n; j++) {
    const h = p.hands[j],
      e = hands.children[j],
      [cards, score, res] = e.children,
      c = v.cards(i, j);
    putCards(cards, c, false, `${T.round}:${i}:${j}:${n}`, stale(i, j));
    e.classList.toggle('now', turn && T.turn[1] === j);
    score.hidden = !c.length;
    score.textContent = c.length ? scoreText(c) : '';
    const bust = h.st === 'bust' && c.length === h.c.length,
      tag =
        shown && h.res
          ? RES[h.res]
          : bust
            ? RES.bust
            : h.st === 'bj' && c.length === 2
              ? RES.bj
              : '';
    if (tag === RES.bj && res.textContent !== tag && !stale(i, j)) skins?.skinWin();
    res.textContent = tag;
    res.className = shown && h.res ? h.res : bust ? 'bust' : tag ? 'bj' : '';
  }
  // as fichas que estou a escolher já aparecem no meu lugar
  const placed = p ? p.hands.reduce((s, h) => s + h.bet, 0) || p.bet : 0,
    picking = mine && T.ph === 'bet' && !placed,
    bet = picking ? B.pick : placed,
    spot = box.querySelector('.bjbet'),
    was = B.bets[i];
  spot.classList.toggle('picking', picking && bet > 0);
  const look = chipsBy(p);
  pile(spot, bet, look);
  B.bets[i] = { id: p?.id, n: placed, round: T.round, paid: T.ph === 'end' && v.done };
  if (was && was.id === p?.id && p) {
    const seat = box.querySelector('.bjplate'),
      house = $('bjdealer');
    if (placed > was.n && (!mine || was.n)) fly(seat, spot, placed - was.n, 30, look);
    if (B.bets[i].paid && !was.paid && was.round === T.round && p.net)
      p.net > 0 ? fly(house, spot, p.net, 30, look) : fly(spot, house, -p.net, 30, look);
  }
  const plate = box.querySelector('.bjplate'),
    [name, cash, net] = plate.children;
  plate.dataset.first = p ? [...nameOf(i)][0].toUpperCase() : '+';
  name.textContent = p ? nameOf(i) : seatOf(B) ? 'Livre' : 'Sentar';
  const can = !!p && !!seatOf(B) && !seatOf(B).left && others(T).includes(p);
  const open = !p || (!seatOf(B) && openSeats(T, now(), gone).includes(i));
  box.classList.toggle('open', open);
  if (box.classList.toggle('can', can) || open) {
    plate.tabIndex = 0;
    plate.setAttribute('role', 'button');
    plate.title = open ? 'Sentar nesta cadeira' : `Dar dinheiro a ${nameOf(i)}`;
  } else for (const x of ['tabindex', 'role', 'title']) plate.removeAttribute(x);
  cash.textContent = p ? plateCash(shown ? p.cash : p.cash - p.back) : '';
  const won = p?.hands.length && T.ph === 'end' && v.done ? p.net : null;
  net.textContent =
    won === null ? '' : won > 0 ? '+' + plateCash(won) : won < 0 ? '−' + plateCash(-won) : '±0 €';
  net.className = won > 0 ? 'up' : won < 0 ? 'down' : '';
}
function button(text, fn, main, off) {
  const b = el('button', 'big' + (main ? ' main' : ''), text);
  b.disabled = !!off;
  b.onclick = fn;
  return b;
}
// a barra de baixo só é refeita quando muda, para não perder o foco nem toques
function drawBar(T, v) {
  const b = B,
    bar = $('bjbar'),
    p = seatOf(b);
  if (p && T.ph === 'bet' && !p.bet) b.pick = Math.min(b.pick, Math.floor(p.cash));
  const can = v.done && moves(T, b.id),
    ask = T.ph === 'ins' && v.done && p?.bet && !p.asked,
    kind = !p
      ? 'out'
      : T.ph === 'bet' && !p.bet && p.cash >= CHIPS[0]
        ? 'bet'
        : can
          ? 'play'
          : ask
            ? 'ins'
            : 'wait';
  const text =
    kind === 'wait'
      ? T.ph === 'bet' && p.cash < CHIPS[0] && !p.bet
        ? 'Estás sem dinheiro. Ganha a bots nas Damas Clássicas ou no Xadrez, ou vence bosses da campanha.'
        : T.ph === 'bet'
          ? `Apostaste ${euro(p.bet)}. À espera dos outros…`
          : !p.hands.length
            ? 'Entras na próxima ronda.'
            : ''
      : '';
  const full = T.seats.every(Boolean);
  const key = JSON.stringify([
    kind,
    text,
    b.busy,
    b.pick,
    p?.cash,
    can,
    T.turn,
    T.round,
    full,
    b.want,
    full && openSeats(T, now(), gone).length,
  ]);
  if (bar.dataset.key === key) return;
  bar.dataset.key = key;
  const focus = [...bar.querySelectorAll('button')].indexOf(document.activeElement),
    row = el('div', 'bjrow');
  bar.replaceChildren(row);
  bar.className = kind;
  if (kind === 'out') {
    row.append(
      el(
        'p',
        '',
        b.want
          ? 'A voltar à tua cadeira…'
          : !full
            ? 'Toca numa cadeira livre para te sentares.'
            : openSeats(T, now(), gone).length
              ? 'A mesa está cheia, mas há quem esteja parado. Toca na cadeira a brilhar para ficares com ela.'
              : 'A mesa está cheia. Quando vagar uma cadeira, toca nela para te sentares.',
      ),
    );
  } else if (kind === 'wait') row.append(el('p', '', text));
  else if (kind === 'ins') {
    row.append(
      el('p', '', `Seguro: ${euro(p.bet / 2)}. Paga 2 para 1 se o dealer tiver blackjack.`),
      button('Quero seguro', () => doAct({ t: 'ins', yes: true }), false, b.busy),
      button('Não, obrigado', () => doAct({ t: 'ins', yes: false }), true, b.busy),
    );
  } else if (kind === 'play') {
    const h = T.turn[1],
      go = (t) => () => doAct({ t, h, k: T.seats[T.turn[0]].hands[h].c.length });
    row.append(
      button('Pedir carta', go('hit'), true, b.busy),
      button('Parar', go('stand'), false, b.busy),
      button('Dobrar', go('double'), false, b.busy || !can.double),
      button('Dividir', go('split'), false, b.busy || !can.split),
    );
  } else {
    const chips = chipsFor(p.cash);
    row.classList.toggle('many', chips.length > 9);
    for (const c of chips) {
      const x = chipEl('button', '', c);
      x.setAttribute('aria-label', `Juntar ${euro(c)}`);
      x.disabled = b.busy || b.pick + c > p.cash;
      x.onclick = () => {
        const i = T.seats.indexOf(p);
        b.pick += c;
        draw();
        fly(x, $('bjseats').children[i].querySelector('.bjbet'), c, x.offsetWidth);
      };
      row.append(x);
    }
    const r2 = el('div', 'bjrow');
    const all = Math.floor(p.cash);
    r2.append(
      button('Limpar', () => ((b.pick = 0), draw()), false, b.busy || !b.pick),
      button(
        'All in',
        () => {
          const from = $('bjseats').children[T.seats.indexOf(p)];
          const n = all - b.pick;
          b.pick = all;
          draw();
          fly(from.querySelector('.bjplate'), from.querySelector('.bjbet'), n, 34);
        },
        false,
        b.busy || b.pick === all,
      ),
      button(
        b.pick ? `Apostar ${euro(b.pick)}` : 'Escolhe as fichas',
        () => {
          b.last = b.pick;
          doAct({ t: 'bet', n: b.pick });
        },
        true,
        b.busy || !b.pick,
      ),
    );
    bar.append(r2);
  }
  if (focus >= 0) bar.querySelectorAll('button')[focus]?.focus({ preventScroll: true });
}

// ---- dinheiro entre jogadores e modo dev ----
const others = (T) => T.seats.filter((p) => p && p.id !== B.id && !p.left && !gone(p.id));
function gift(T) {
  const { from, to, n } = T.gift,
    seats = $('bjseats').children;
  if (!T.seats[from] || !T.seats[to]) return;
  fly(
    seats[from].querySelector('.bjplate'),
    seats[to].querySelector('.bjplate'),
    n,
    34,
    chipsBy(T.seats[from]),
  );
  if (T.seats[to].id === B.id) toast(`${nameOf(from)} deu-te ${euro(n)}!`);
  else if (T.seats[from].id === B.id) toast(`Deste ${euro(n)} a ${nameOf(to)}.`);
  else toast(`${nameOf(from)} deu ${euro(n)} a ${nameOf(to)}.`);
}
// o que posso gastar sem revelar o resultado de uma ronda que ainda está a ser mostrada
const spare = (T, p) => p.cash - (T.ph === 'end' && now() < T.at + T.dur ? p.back || 0 : 0);
function ask(title, text, build, done) {
  const box = $('bjask'),
    form = el('form', ''),
    row = el('div', 'bjrow'),
    ok = button('Confirmar', null, true),
    back = button('Cancelar', closeAsk);
  back.type = 'button';
  box.setAttribute('aria-label', title);
  const body = build(ok);
  row.append(back, ok);
  form.append(el('h2', '', title), el('p', '', text), ...body, row);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (ok.disabled) return;
    done();
    closeAsk();
  };
  box.replaceChildren(form);
  box.hidden = false;
  box.onkeydown = (e) => {
    if (e.key === 'Escape') closeAsk();
  };
  form.querySelector('input, button:not(:disabled)').focus();
}
function closeAsk() {
  $('bjask').hidden = true;
  $('bjask').replaceChildren();
}
function askGive(to) {
  const p = B && seatOf(B);
  if (!p) return;
  const max = Math.floor(spare(B.T, p));
  let n = 0;
  if (max < 1) return toast('Não tens dinheiro para dar.');
  ask(
    `Dar dinheiro a ${nameOf(B.T.seats.findIndex((x) => x?.id === to))}`,
    `Sai do teu saldo. Tens ${euro(spare(B.T, p))}.`,
    (ok) => {
      const chips = el('div', 'bjrow'),
        fresh = () => {
          for (const x of chips.children) x.disabled = n + +x.dataset.n > max;
          ok.disabled = !n;
          ok.textContent = n ? `Dar ${euro(n)}` : 'Escolhe as fichas';
        };
      for (const c of chipsFor(max)) {
        const x = chipEl('button', '', c);
        x.type = 'button';
        x.dataset.n = c;
        x.setAttribute('aria-label', `Juntar ${euro(c)}`);
        x.onclick = () => ((n += c), fresh());
        chips.append(x);
      }
      fresh();
      return [chips];
    },
    () => doAct({ t: 'give', to, n, key: code(8) }),
  );
}
function askCash() {
  const p = B && seatOf(B);
  if (!p) return;
  const input = el('input', '');
  input.type = 'number';
  input.min = 0;
  input.max = 1e9;
  input.step = 0.5;
  input.required = true;
  input.value = spare(B.T, p);
  input.setAttribute('aria-label', 'O teu dinheiro');
  ask(
    '🛠 O teu dinheiro',
    'Só aparece com o modo dev ligado.',
    () => [input],
    () => doAct({ t: 'set', n: parseFloat(input.value) }),
  );
}

// ---- baralhar ----
function clearOver() {
  $('bjshuffle').hidden = true;
  $('bjshuffle').replaceChildren();
  $('bjdealer').classList.remove('shuffling');
}
function shuffleShow(t) {
  const box = $('bjshuffle');
  if (t === null) return box.hidden || clearOver();
  if (!box.hidden) return;
  box.hidden = false;
  $('bjdealer').classList.add('shuffling');
  dealerShuffles();
  // um monte de cada baralho; as cartas vão caindo à vez para o meio, duas vezes, e no fim juntam-se
  const n = 26;
  for (let i = 0; i < n; i++) {
    const c = el('i', 'bjc back' + (i % 2 ? ' blue' : ''));
    c.style.setProperty('--i', i);
    c.style.setProperty('--side', i % 2 ? 1 : -1);
    c.style.animationDelay = `${i * 26}ms`;
    box.append(c);
  }
}

// ---- relógio da mesa ----
function tick() {
  const b = B;
  document.body.classList.toggle('inbj', !!b);
  if (!b) return;
  if ($('blackjack').hidden) return leave(b);
  if (Date.now() - b.beat > BEAT) beat(b);
  dress(b);
  skins?.skinTick();
  fidgets(b);
  const T = b.T;
  if (!T || !b.loaded || !b.ok) return;
  const me = seatOf(b),
    gate = $('authgate');
  if (!b.talk && tableChat.open) openChat(b);
  // só volta sozinho à cadeira onde já estava (ao recarregar a página), e depois do login
  if (!b.seen) {
    b.seen = true;
    b.want = !!me || b.chair !== undefined;
  }
  if ((!me || me.left) && b.want && !b.moving && (!gate || gate.hidden)) {
    if (act(T, b.id, { t: 'sit', i: b.chair }, now(), gone)) takeSeat(b, b.chair);
    else {
      stand(b);
      toast('A tua cadeira foi ocupada. Escolhe outra.');
    }
  }
  const looks = worn(),
    changed =
      me &&
      ((myName() && me.name !== myName()) ||
        Object.keys(looks).some((k) => (me[k] || BASE[k]) !== looks[k]));
  if (changed && !me.left && !b.moving) {
    b.moving = true;
    commit((t) => act(t, b.id, { t: 'name', name: myName() || me.name, ...looks }, now())).then(
      () => (b.moving = false),
    );
  }
  // quando o tempo acaba, um browser faz de dealer; os outros só avançam se esse não responder
  if (advance(T, now(), gone)) {
    b.due ||= Date.now();
    const order = Object.keys(b.here)
      .filter((id) => !gone(id))
      .sort()
      .indexOf(b.id);
    if (!b.advancing && Date.now() - b.due > Math.max(0, order) * 700) {
      b.advancing = true;
      commit((t) => advance(t, now(), gone)).then(() => {
        b.advancing = false;
        b.due = 0;
      });
    }
  } else b.due = 0;
  draw();
  timer(T);
  dealerTick(T.ph === 'play' ? (T.turn[0] < 3 ? -1 : 1) : null);
}
function timer(T) {
  const full = { bet: BET_MS, ins: INS_MS, play: TURN_MS, end: END_MS }[T.ph],
    left = T.until - now(),
    on = T.until && T.ph !== 'end' && left < full;
  $('bjtimer').hidden = !on;
  if (!on) return;
  $('bjtimer').style.setProperty('--t', Math.max(0, left / full));
  $('bjtimer').textContent = Math.max(0, Math.ceil(left / 1000));
  $('bjtimer').classList.toggle('low', left < 6000);
}

// corre no arranque, chamado pelo main.js
export function init() {
  $('bjdealer').innerHTML = croupier();
  for (let i = 0; i < SEATS; i++) {
    const s = el('div', 'bjseat s' + i + (i > 2 ? ' right' : '')),
      plate = el('div', 'bjplate');
    plate.append(el('b', ''), el('span', ''), el('em', ''));
    s.append(el('div', 'bjhands'), el('div', 'bjbet'), plate);
    // tocar num jogador abre a caixa para lhe dar dinheiro; numa cadeira livre, senta
    s.onclick = () => {
      if (s.classList.contains('can')) askGive(B.T.seats[i].id);
      else if (s.classList.contains('open')) pickChair(i);
    };
    plate.onkeydown = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      s.click();
    };
    $('bjseats').append(s);
  }
  $('blackbtn').onclick = openBlackjack;
  $('bjdev').onclick = askCash;
  // esconde os fidgets de todos, só neste ecrã
  $('bjfidget').onclick = () => fid?.toggle();
  $('bjinvite').onclick = async () => {
    const u = new URL(location.href);
    u.search = '?modo=blackjack';
    u.hash = '';
    try {
      await navigator.clipboard.writeText(u.href);
      toast('Link da mesa copiado.');
    } catch {
      prompt('Copia o link da mesa:', u.href);
    }
  };
  $('bjquit').onclick = () => {
    const p = B && seatOf(B),
      b = $('bjquit');
    // a aposta de uma ronda a decorrer perde-se
    if (p?.hands.length && B.T.ph !== 'end' && !b.dataset.sure) {
      b.dataset.sure = 1;
      b.textContent = 'Perdes a aposta. Sair?';
      setTimeout(() => {
        delete b.dataset.sure;
        b.textContent = 'Sair';
      }, 3000);
      return;
    }
    menu();
  };
  every(tick, 100);
  addEventListener('pagehide', () => {
    if (B) fetch(roomURL(ROOM, '/here/' + B.id), { method: 'DELETE', keepalive: true });
  });
  addEventListener('pageshow', (e) => e.persisted && B && beat(B));
  if (invite.get('modo') === 'blackjack') openBlackjack();
}
