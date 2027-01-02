import {
  QUEUE_MAX,
  addSong,
  dropSong,
  nextSong,
  silence,
  startQueue,
  stopSong,
  trackLink,
} from '../core/music.js';
import { ls, toast } from '../online/account.js';
import { code } from '../online/net.js';
import { $, el } from '../ui/ui.js';

/* A música vem do Audius (grátis, sem chave) e toca num <audio>: só som, por isso o painel pode
   fechar e a música continua. O volume e o mudo são de cada um; parar, na mesa, é para todos.
   src é de onde vem a música: a campanha (só neste browser) ou a mesa de blackjack (de todos). */
const VOLUME = 'damas-volume',
  MUTE = 'damas-musica-muda',
  API = 'https://api.audius.co/v1/',
  APP = 'DamasRoguelike',
  DRIFT = 2, // segundos de diferença que se aceitam entre quem está na mesa
  JUMPS = 3, // acertos por música: cada um pode cortar o som por instantes
  CAMPAIGN = ['map', 'choose', 'prep', 'shop', 'chest', 'altar'];
const campaign = {
  M: silence(),
  me: 'eu',
  name: () => '',
  now: () => Date.now(),
  pos: 0,
  change(f) {
    const n = f(campaign.M);
    if (n) campaign.M = n;
    if (src === campaign) draw();
    return Promise.resolve(!!n);
  },
};
const audio = new Audio();
let src = null,
  open = false,
  playing = null, // o k da música que está a tocar
  blocked = false, // o browser só deixa tocar depois de um toque na página
  broken = null, // o k de uma música que não toca neste browser
  jumps = 0,
  found = null, // os resultados da pesquisa
  asked = 0;
const cache = new Map();

// ---- som ----
const volume = () => {
  const v = parseInt(ls.get(VOLUME));
  return v >= 0 && v <= 100 ? v : 50;
};
function setVolume() {
  // o ouvido nota mais as diferenças nos volumes baixos
  audio.volume = (volume() / 100) ** 2;
  audio.muted = !!ls.get(MUTE);
}
// onde a música vai: na mesa conta-se desde a hora a que começou
const place = () =>
  src === campaign ? campaign.pos : Math.max(0, (src.now() - src.M.now.at) / 1000);
function follow() {
  const s = src?.M.now;
  if (!s) return halt();
  if (playing === s.k) return;
  halt();
  // a mesa esteve vazia e a música já acabou
  if (src !== campaign && place() > s.d) return skip(s.k);
  playing = s.k;
  jumps = 0;
  setVolume();
  audio.src = `${API}tracks/${s.id}/stream?app_name=${APP}`;
  if (place() > DRIFT) audio.currentTime = place();
  play();
}
function play() {
  const k = playing;
  audio.play().then(
    () => (blocked = false),
    (e) => {
      if (e.name !== 'NotAllowedError' || playing !== k) return;
      blocked = true;
      note('Toca no ecrã para ouvires a música.');
    },
  );
}
function halt() {
  if (!playing) return;
  if (src === campaign && campaign.M.now?.k === playing) campaign.pos = audio.currentTime;
  playing = null;
  blocked = false;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
}
const current = () => {
  const s = src?.M.now;
  return s && s.k === playing ? s : null;
};
// quem chega a meio, ou ficou sem rede, salta para onde os outros vão
function sync() {
  const s = current();
  if (!s) return;
  note('');
  if (src === campaign || jumps >= JUMPS) return;
  const at = place();
  if (at > s.d + DRIFT) return skip(s.k);
  if (Math.abs(audio.currentTime - at) > DRIFT && at < s.d) {
    jumps++;
    audio.currentTime = at;
  }
}
function failed() {
  const s = current();
  if (!s) return;
  const why = 'Esta música não dá para tocar.';
  // só quem a pôs é que passa à frente: o erro pode ser só deste browser
  if (s.me !== src.me) {
    broken = s.k;
    drawNow();
    return note(why + ' Podes saltá-la.');
  }
  toast(why);
  skip(s.k);
}
function skip(k) {
  const from = src;
  return from.change((M) => {
    const n = nextSong(M, k, from.now());
    if (n && from === campaign) campaign.pos = 0;
    return n;
  });
}

// ---- pesquisa ----
async function ask(path, params) {
  const r = await fetch(API + path + '?' + new URLSearchParams({ ...params, app_name: APP }));
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).data;
}
const track = (x) =>
  x?.is_streamable && !x.is_stream_gated && x.access?.stream !== false && x.duration > 0
    ? {
        id: x.id,
        t: String(x.title),
        ar: String(x.user?.name || ''),
        d: x.duration,
        img: x.artwork?.['150x150'],
      }
    : null;
async function search(q) {
  const hit = cache.get(q.toLowerCase());
  if (hit) return hit;
  const list = ((await ask('tracks/search', { query: q, limit: 15 })) || [])
    .map(track)
    .filter(Boolean)
    .slice(0, 10);
  cache.set(q.toLowerCase(), list);
  return list;
}
async function put(x) {
  const from = src,
    s = {
      k: code(8),
      id: x.id,
      t: x.t.slice(0, 120),
      ar: x.ar.slice(0, 60),
      d: x.d,
      by: from.name().slice(0, 20),
      me: from.me,
    };
  found = null;
  $('mq').value = '';
  note('');
  const idle = !from.M.now;
  if (idle && from === campaign) campaign.pos = 0;
  const ok = await from.change((M) => addSong(M, s, from.now()));
  if (src !== from) return;
  if (!ok) note(`A fila está cheia (${QUEUE_MAX} músicas).`);
  else if (!idle) note('Ficou na fila.');
  drawFound();
  draw();
}
async function submit() {
  const q = $('mq').value.trim(),
    n = ++asked,
    from = src;
  if (!q || !from) return;
  const mine = () => n === asked && src === from,
    link = trackLink(q);
  found = null;
  drawFound();
  note('A procurar…');
  try {
    if (link) {
      const x = track(await ask('resolve', { url: link }));
      if (!mine()) return;
      return x ? put(x) : note('Essa música não dá para tocar aqui.');
    }
    const list = await search(q);
    if (!mine()) return;
    found = list;
    note(list.length ? '' : 'Não encontrei nada com esse nome.');
    drawFound();
  } catch {
    if (mine()) note('A pesquisa falhou. Verifica a internet e tenta outra vez.');
  }
}

// ---- painel ----
function note(text) {
  $('mnote').textContent = text;
}
const time = (d) => `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, '0')}`;
function drawNow() {
  const s = src?.M.now;
  $('mnow').hidden = !s;
  $('mstop').hidden = !s && !src?.M.q.length;
  $('mstop').textContent = s ? '⏹ Parar' : '▶ Tocar';
  if (!s) return;
  $('mtitulo').textContent = s.t;
  $('mpor').textContent = s.ar + (s.by ? ` · posta por ${s.by}` : '');
  // sem nada na fila não há para onde saltar
  $('mskip').hidden = !src.M.q.length && broken !== s.k;
}
function drawFound() {
  $('mfound').replaceChildren(
    ...(found || []).map((x) => {
      const li = el('li', ''),
        b = el('button', 'mres'),
        text = el('span', '', x.t);
      b.type = 'button';
      if (/^https:\/\//.test(x.img || '')) {
        const img = el('img', '');
        img.alt = '';
        img.loading = 'lazy';
        img.onerror = () => img.remove();
        img.src = x.img;
        b.append(img);
      }
      text.append(el('small', '', `${x.ar} · ${time(x.d)}`));
      b.append(text);
      b.onclick = () => put(x);
      li.append(b);
      return li;
    }),
  );
}
function drawQueue() {
  const from = src,
    q = from?.M.q || [];
  $('mqueue').hidden = !q.length;
  $('mlist').replaceChildren(
    ...q.map((s) => {
      const li = el('li', ''),
        b = el('button', '', '✕');
      b.type = 'button';
      b.setAttribute('aria-label', `Tirar ${s.t} da fila`);
      b.onclick = () => from.change((M) => dropSong(M, s.k));
      li.append(el('span', '', s.t), b);
      return li;
    }),
  );
}
function drawMute() {
  const off = !!ls.get(MUTE);
  $('mmute').textContent = off ? '🔇' : '🔊';
  $('mmute').setAttribute('aria-pressed', off);
}
function draw() {
  const on = !!src && open;
  $('musica').hidden = !on;
  for (const b of document.querySelectorAll('.mbtn')) {
    b.hidden = !src;
    b.classList.toggle('on', !!src?.M.now);
    b.setAttribute('aria-expanded', on);
  }
  if (src) {
    $('mwho').textContent =
      src === campaign ? 'Só tu a ouves.' : 'Toda a mesa ouve a mesma. O volume é só teu.';
    drawNow();
    drawQueue();
  }
  follow();
}
// fechar o painel não mexe na música
function toggle(on) {
  open = on;
  draw();
  if (on && matchMedia('(pointer: fine)').matches) $('mq').focus({ preventScroll: true });
}
function use(next) {
  if (src === next) return;
  halt();
  asked++;
  found = null;
  src = next;
  open = false;
  note('');
  $('mq').value = '';
  drawFound();
  draw();
}

// ---- de onde vem ----
// a música da campanha continua entre o mapa, as lojas e os combates
export function musicScreen(id) {
  if (CAMPAIGN.includes(id)) use(campaign);
  else if (src === campaign && !['editor', 'match'].includes(id)) use(null);
}
// mesa: { M, me, name(), now(), change(f) }
export function musicTable(t) {
  use(t);
}
export function musicLeave(t) {
  if (src === t) use(null);
}
export function musicHeard(t, M) {
  const was = t.M.now;
  t.M = M;
  if (src !== t) return;
  draw();
  if (M.now && M.now.k !== was?.k && M.now.me !== t.me) toast(`🎵 ${M.now.t}`);
  // no fim da música ela acaba sozinha; antes disso, foi alguém que a parou
  if (was && !M.now && t.now() - was.at < (was.d - 5) * 1000) toast('A música foi parada.');
}

// corre no arranque, chamado pelo main.js
export function init() {
  audio.addEventListener('playing', sync);
  audio.addEventListener('ended', () => current() && skip(playing));
  audio.addEventListener('error', failed);
  // as teclas de média e os auscultadores também pausam: volta logo a tocar
  audio.addEventListener('pause', () => {
    if (current() && !audio.ended && !blocked) setTimeout(() => current() && play(), 300);
  });
  for (const e of ['pointerdown', 'keydown'])
    addEventListener(e, () => blocked && current() && play(), { passive: true });
  for (const b of document.querySelectorAll('.mbtn')) b.onclick = () => toggle(!open);
  $('mclose').onclick = () => toggle(false);
  $('mmute').onclick = () => {
    ls.set(MUTE, ls.get(MUTE) ? null : '1');
    setVolume();
    drawMute();
  };
  drawMute();
  $('mstop').onclick = () => {
    const from = src,
      on = !!from?.M.now;
    from?.change((M) => {
      const n = on ? stopSong(M) : startQueue(M, from.now());
      if (n && from === campaign) campaign.pos = 0;
      return n;
    });
  };
  $('mskip').onclick = () => src?.M.now && skip(src.M.now.k);
  $('mform').onsubmit = (e) => {
    e.preventDefault();
    submit();
  };
  $('mvol').value = volume();
  $('mvol').oninput = (e) => {
    ls.set(VOLUME, e.target.value);
    ls.set(MUTE, null); // mexer no volume volta a pôr o som
    setVolume();
    drawMute();
  };
}
