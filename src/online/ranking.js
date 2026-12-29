import { shared } from '../core/state.js';
import { START, played, rate } from '../core/rating.js';
import { $, el, every } from '../ui/ui.js';
import { show } from '../game/screens.js';
import { ls, myUid, token } from './account.js';
import { DB, dbCall, netClose } from './net.js';

/* Leaderboard e ratings. Cada conta só escreve a sua linha: ranking/<uid> = { name, damas, xadrez } */
const MODES = { damas: 'Damas', xadrez: 'Xadrez' },
  KEY = 'damas-ranked', // partidas por registar, por sala
  MIN_PLIES = 2, // sem uma jogada de cada lado, a partida é anulada
  LOST_MS = 120000; // sem sinal há tanto tempo: a página fechou a meio
const url = (path = '') => DB.replace(/salas\/$/, 'ranking') + path + '.json';
const write = async (path, body) =>
  dbCall(url(path) + '?auth=' + encodeURIComponent(await token()), 'PUT', body);

const num = (x, or) => (Number.isFinite(x) ? x : or);
// o que vem da base de dados pode estar incompleto
const clean = (x) =>
  Object.fromEntries(
    Object.entries(START).map(([k, v]) => [k, k === 'last' ? String(x?.[k] || v) : num(x?.[k], v)]),
  );
const nameOf = (x) => String(x?.name || '?').slice(0, 20);

// ---- nome no leaderboard ----
let saved = '';
export async function publishName() {
  const uid = myUid(),
    name = shared.profile?.name;
  if (!uid || !name || saved === uid + name) return;
  try {
    await write(`/${uid}/name`, name);
    saved = uid + name;
  } catch {} // volta a tentar no ciclo
}

// ---- partidas a contar ----
const pending = () => {
  try {
    return JSON.parse(ls.get(KEY)) || {};
  } catch {
    return {};
  }
};
function keep(room, x) {
  const all = pending();
  if (x) all[room] = x;
  else delete all[room];
  ls.set(KEY, Object.keys(all).length ? JSON.stringify(all) : null);
}
let active = null;
const live = (g) => g.ready && g.plies() >= MIN_PLIES;

// uids: [lugar 0, lugar 1]; seat: o meu; plies: quantas jogadas já houve
export function startRanked(mode, room, uids, seat, plies) {
  if (!uids[0] || !uids[1] || uids[0] === uids[1] || uids[seat] !== myUid()) return null;
  const g = { mode, room, seat, plies, me: uids[seat], now: [null, null], ready: false, seen: 0 };
  active = g;
  (async () => {
    for (let k = 0; k < 4 && active === g; k++) {
      try {
        const got = await Promise.all(
          uids.map((u) => dbCall(url(`/${encodeURIComponent(u)}/${mode}`))),
        );
        if (active !== g) return;
        g.now = got.map(clean);
        g.ready = true;
        g.token = await token();
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 1000 * (k + 1)));
      }
    }
  })();
  return g;
}
const entry = (g, res) => ({
  uid: g.me,
  mode: g.mode,
  foe: g.now[g.seat ^ 1],
  res,
  seen: Date.now(),
});
// res: 1 ganhei, 0.5 empate, 0 perdi
export function endRanked(g, res) {
  if (!g || g.over) return;
  g.over = true;
  if (active === g) active = null;
  if (!live(g)) return keep(g.room, null);
  keep(g.room, entry(g, res));
  const old = g.now;
  g.now = old.map((p, s) => ({ ...p, ...rate(p, old[s ^ 1], s === g.seat ? res : 1 - res) }));
  g.diff = g.now.map((p, s) => p.r - old[s].r);
  settle();
}
const signed = (n) => (n < 0 ? '−' + -n : '+' + n);
// [valor, legenda, diferença] para o cartão de cada jogador
export const rankStats = (g, seat) => {
  if (!g?.ready) return null;
  const p = g.now[seat];
  return [
    [p.r, 'rating', g.diff && signed(g.diff[seat])],
    // com empates são quatro colunas: só cabem abreviadas
    ...(p.d
      ? [
          [p.w, 'vit.'],
          [p.l, 'der.'],
          [p.d, 'emp.'],
        ]
      : [
          [p.w, p.w === 1 ? 'vitória' : 'vitórias'],
          [p.l, p.l === 1 ? 'derrota' : 'derrotas'],
        ]),
  ];
};
export const rankNote = (g) =>
  g?.diff
    ? `Rating de ${MODES[g.mode].toLowerCase()}: ${g.now[g.seat].r} (${signed(g.diff[g.seat])})`
    : '';

// guarda os resultados pela ordem em que ficaram; se a rede falhar, ficam para a próxima
let settling = false;
async function settle() {
  const uid = myUid();
  if (!uid || settling) return;
  settling = true;
  try {
    for (const [room, x] of Object.entries(pending())) {
      if (x.uid !== uid || !MODES[x.mode] || room === active?.room) continue;
      if (x.res === null) {
        if (Date.now() - x.seen < LOST_MS) continue;
        x.res = 0;
      }
      const path = `/${uid}/${x.mode}`,
        old = clean(await dbCall(url(path)));
      if (old.last !== room)
        await write(path, {
          ...rate(old, clean(x.foe), x.res),
          at: { '.sv': 'timestamp' },
          last: room,
        });
      keep(room, null);
    }
  } catch {}
  settling = false;
}

// ---- ecrã ----
let tab = 'damas',
  es = null,
  rows = null,
  wake = 0;
const LIMIT = 100;
function drawBoard() {
  for (const b of $('ranktabs').children) b.setAttribute('aria-pressed', b.dataset.mode === tab);
  const box = $('ranklist');
  if (!rows) return;
  const all = Object.entries(rows)
    .filter(([, x]) => x?.name)
    .map(([uid, x]) => ({ uid, name: nameOf(x), ...clean(x[tab]) }))
    // quem ainda não jogou fica no fim
    .sort(
      (a, b) =>
        !!played(b) - !!played(a) || b.r - a.r || b.w - a.w || a.name.localeCompare(b.name, 'pt'),
    );
  if (!all.length) return box.replaceChildren(el('p', '', 'Ainda não há jogadores.'));
  const table = el('table', ''),
    head = el('tr', ''),
    body = el('tbody', ''),
    top = el('thead', '');
  for (const [text, full] of [
    ['#', 'Lugar'],
    ['Jogador'],
    ['Rating'],
    ['V', 'Vitórias'],
    ['D', 'Derrotas'],
    ['E', 'Empates'],
  ]) {
    const h = el('th', '', text);
    h.scope = 'col';
    if (full) h.setAttribute('aria-label', (h.title = full));
    head.append(h);
  }
  top.append(head);
  all.forEach((p, n) => {
    const mine = p.uid === myUid();
    if (n >= LIMIT && !mine) return;
    const tr = el('tr', (mine ? 'mine' : '') + (played(p) ? '' : ' fresh'));
    for (const v of [played(p) ? n + 1 : '–', p.name + (mine ? ' (tu)' : ''), p.r, p.w, p.l, p.d])
      tr.append(el('td', '', v));
    body.append(tr);
  });
  table.append(top, body);
  box.replaceChildren(table);
}
async function loadBoard() {
  try {
    rows = (await dbCall(url())) || {};
    drawBoard();
  } catch {
    if (!rows)
      $('ranklist').replaceChildren(
        el('p', '', 'Não foi possível abrir o leaderboard. Tenta outra vez daqui a pouco.'),
      );
  }
}
function openBoard() {
  netClose();
  show('ranking');
  rows = null;
  $('ranklist').replaceChildren(el('p', '', 'A carregar…'));
  $('rankhint').hidden = !!myUid();
  drawBoard();
  loadBoard();
  // a base de dados avisa quando um nome ou um rating muda
  es?.close();
  es = new EventSource(url());
  const again = () => {
    clearTimeout(wake);
    wake = setTimeout(loadBoard, 300);
  };
  es.addEventListener('put', again);
  es.addEventListener('patch', again);
}

// corre no arranque, chamado pelo main.js
export function init() {
  $('rankbtn').onclick = openBoard;
  for (const [mode, name] of Object.entries(MODES)) {
    const b = el('button', 'big', name);
    b.dataset.mode = mode;
    b.onclick = () => {
      tab = mode;
      drawBoard();
    };
    $('ranktabs').append(b);
  }
  let round = 0;
  every(() => {
    if (es && $('ranking').hidden) {
      es.close();
      es = null;
    }
    // sinal de vida: se a página fechar a meio, a partida conta como derrota
    if (active && live(active)) keep(active.room, entry(active, null));
    if (round++ % 6) return;
    publishName();
    settle();
  }, 5000);
  addEventListener('pagehide', () => {
    const g = active;
    if (!g || !live(g)) return;
    g.over = true;
    active = null;
    keep(g.room, entry(g, 0));
    const [p, foe] = [g.now[g.seat], g.now[g.seat ^ 1]];
    fetch(url(`/${g.me}/${g.mode}`) + '?auth=' + encodeURIComponent(g.token), {
      method: 'PUT',
      keepalive: true,
      body: JSON.stringify({ ...rate(p, foe, 0), at: { '.sv': 'timestamp' }, last: g.room }),
    }).catch(() => {});
  });
}
