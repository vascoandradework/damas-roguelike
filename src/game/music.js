import { QUEUE_MAX, addSong, dropSong, nextSong, silence, videoId } from '../core/music.js';
import { YT_KEY } from '../core/ytkey.js';
import { ls, toast } from '../online/account.js';
import { code } from '../online/net.js';
import { $, el } from '../ui/ui.js';

/* A música vem do leitor oficial do YouTube, que tem de estar sempre à vista e sem nada por cima.
   Por isso o painel fica no fim do body e nunca muda de sítio: mudar um iframe recarrega-o.
   src é de onde vem a música: a campanha (só neste browser) ou a mesa de blackjack (de todos).
   A música não se para, só se tira o som: cada um tem o seu volume e o seu mudo. O X encolhe o
   painel e deixa só o vídeo, porque as regras do YouTube não deixam tocar com ele escondido. */
const VOLUME = 'damas-volume',
  MINI = 'damas-musica-pequena',
  MUTE = 'damas-musica-muda',
  API = 'https://www.googleapis.com/youtube/v3/',
  DRIFT = 5, // segundos de diferença que se aceitam entre quem está na mesa
  JUMPS = 2, // acertos por música: cada um obriga o vídeo a carregar outra vez e corta o som
  CAMPAIGN = ['map', 'choose', 'prep', 'shop', 'chest', 'altar'],
  key = () => window.DAMAS_YT || YT_KEY;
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
let src = null,
  open = false,
  mini = false, // só o vídeo e o mudo
  broken = null, // o k de uma música que não toca neste browser
  api = null, // a promessa do código do YouTube, pedido só quando há música
  yt = null,
  ready = false,
  playing = null, // o k da música que está no leitor
  started = false, // já tocou desde que o painel abriu
  jumps = { k: null, n: 0, at: 0 }, // os acertos feitos na música que está a tocar
  found = null, // os resultados da pesquisa
  asked = 0;
const cache = new Map();

// ---- leitor ----
function loadApi() {
  return (api ||= new Promise((ok, no) => {
    if (window.YT?.Player) return ok();
    window.onYouTubeIframeAPIReady = ok;
    const s = el('script', '');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      api = null;
      s.remove();
      no(new Error('youtube'));
    };
    document.head.append(s);
  }));
}
const volume = () => {
  const v = parseInt(ls.get(VOLUME));
  return v >= 0 && v <= 100 ? v : 50;
};
function setVolume() {
  if (!ready) return;
  const v = volume();
  yt.setVolume(v);
  if (v && !ls.get(MUTE)) yt.unMute();
  else yt.mute();
}
// onde a música vai: na mesa conta-se desde a hora a que começou
const place = () =>
  src === campaign ? campaign.pos : Math.max(0, (src.now() - src.M.now.at) / 1000);
// o leitor só pode arrancar sozinho com mais de metade à vista
function inView() {
  const r = $('mplayer').getBoundingClientRect(),
    h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
  return r.height > 0 && h > r.height / 2;
}
async function follow() {
  const s = open && src?.M.now;
  if (!s) return halt();
  if (playing === s.k || (!started && !inView())) return;
  try {
    await loadApi();
  } catch {
    return note('Não deu para abrir o YouTube. Verifica a internet ou o bloqueador de anúncios.');
  }
  if (!open || src?.M.now?.k !== s.k || playing === s.k) return;
  if (!yt) {
    playing = s.k;
    yt = new window.YT.Player('mframe', {
      width: '100%',
      height: '100%',
      videoId: s.id,
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        playsinline: 1,
        rel: 0,
        start: Math.floor(place()),
        origin: location.origin,
      },
      events: {
        onReady: () => {
          ready = true;
          // pode ter mudado tudo enquanto o leitor abria
          const now = open && src?.M.now;
          if (!now) return halt(true);
          setVolume();
          drawNow();
          if (now.k !== playing) {
            playing = null;
            follow();
          } else yt.playVideo();
        },
        onStateChange: (e) => state(e.data),
        onError: (e) => failed(e.data),
      },
    });
  } else if (ready) {
    playing = s.k;
    yt.loadVideoById({ videoId: s.id, startSeconds: Math.floor(place()) });
    setVolume();
  }
}
function halt(force) {
  if (ready && (playing || force)) {
    if (src === campaign && campaign.M.now?.k === playing)
      campaign.pos = yt.getCurrentTime?.() || 0;
    yt.stopVideo();
  }
  if (ready || !yt) playing = null;
  started = false;
}
function state(x) {
  const s = src?.M.now;
  if (!s || s.k !== playing) return;
  if (x === window.YT.PlayerState.ENDED) return skip(s.k);
  // tocar no vídeo pausa-o: volta logo a tocar
  if (x === window.YT.PlayerState.PAUSED) {
    // (no fim de cada vídeo também há uma pausa, e essa fica)
    // os saltos e os anúncios também pausam por instantes: só se insiste se ficar mesmo parado
    setTimeout(() => {
      if (playing !== s.k || !started || yt.getPlayerState() !== x) return;
      if (yt.getDuration() - yt.getCurrentTime() > 1) yt.playVideo();
    }, 500);
    return;
  }
  if (x !== window.YT.PlayerState.PLAYING) return;
  started = true;
  note('');
  drawNow();
  // quem chega a meio, ou apanhou um anúncio, salta para onde os outros vão
  const long = yt.getDuration();
  if (src === campaign || !long || yt.getVideoData?.().isLive) return;
  const at = place();
  if (at > long + DRIFT) return skip(s.k);
  if (jumps.k !== s.k) jumps = { k: s.k, n: 0, at: 0 };
  // numa ligação lenta, acertar sempre era um ciclo: saltar, carregar, atrasar-se e saltar outra vez
  if (
    Math.abs(yt.getCurrentTime() - at) > DRIFT &&
    jumps.n < JUMPS &&
    Date.now() - jumps.at > 15000
  ) {
    jumps = { k: s.k, n: jumps.n + 1, at: Date.now() };
    yt.seekTo(at, true);
  }
}
function failed(n) {
  const s = src?.M.now;
  if (!s || s.k !== playing) return;
  const why = [101, 150].includes(n)
    ? 'O dono deste vídeo não o deixa tocar fora do YouTube.'
    : 'Este vídeo não dá para tocar aqui.';
  // só quem a pôs é que passa à frente: o erro pode ser só deste browser
  if (s.me !== src.me) {
    broken = s.k;
    drawNow();
    return note(why + ' Podes saltá-lo.');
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
// os títulos da API trazem &amp; e afins; lido assim, nada do texto corre como HTML
const plain = (t) => new DOMParser().parseFromString(t || '', 'text/html').body.textContent;
async function ask(path, params) {
  const r = await fetch(API + path + '?' + new URLSearchParams({ ...params, key: key() }));
  if (r.ok) return (await r.json()).items || [];
  const why = (await r.json().catch(() => null))?.error?.errors?.[0]?.reason || '';
  throw new Error(r.status === 429 || /quota|limit/i.test(why) ? 'quota' : 'rede');
}
async function search(q) {
  const hit = cache.get(q.toLowerCase());
  if (hit) return hit;
  const items = await ask('search', {
      part: 'snippet',
      type: 'video',
      videoEmbeddable: 'true',
      videoSyndicated: 'true',
      maxResults: 8,
      q,
    }),
    list = items
      .filter((x) => x.id?.videoId)
      .map((x) => ({
        id: x.id.videoId,
        t: plain(x.snippet.title),
        ch: plain(x.snippet.channelTitle),
        img: `https://i.ytimg.com/vi/${encodeURIComponent(x.id.videoId)}/default.jpg`,
      }));
  cache.set(q.toLowerCase(), list);
  return list;
}
// o título de um link colado; não gasta pesquisas
async function linkTitle(id) {
  if (!key()) return '';
  try {
    const [x] = await ask('videos', { part: 'snippet,status', id });
    if (!x) return null;
    return x.status?.embeddable === false ? null : plain(x.snippet.title);
  } catch {
    return '';
  }
}
async function put(id, t) {
  const from = src,
    s = { k: code(8), id, t: t.slice(0, 120), by: from.name().slice(0, 20), me: from.me };
  found = null;
  $('mq').value = '';
  note('');
  const idle = !from.M.now;
  if (idle && from === campaign) campaign.pos = 0;
  const ok = await from.change((M) => addSong(M, s, from.now()));
  if (src !== from) return;
  drawFound();
  if (!ok) note(`A fila está cheia (${QUEUE_MAX} músicas).`);
  else if (!idle) note('Ficou na fila.');
  draw();
}
async function submit() {
  const q = $('mq').value.trim(),
    n = ++asked,
    from = src;
  if (!q || !from) return;
  const mine = () => n === asked && src === from,
    id = videoId(q);
  found = null;
  drawFound();
  if (id) {
    const t = await linkTitle(id);
    if (!mine()) return;
    return t === null ? note('Esse vídeo não dá para tocar fora do YouTube.') : put(id, t);
  }
  if (!key()) return elsewhere(q, 'Procura no YouTube e cola aqui o link.');
  note('A procurar…');
  try {
    const list = await search(q);
    if (!mine()) return;
    found = list;
    note(list.length ? '' : 'Não encontrei nada com esse nome.');
    drawFound();
  } catch (e) {
    if (!mine()) return;
    if (e.message === 'quota') elsewhere(q, 'As pesquisas de hoje acabaram. Cola aqui um link.');
    else note('A pesquisa falhou. Tenta outra vez ou cola um link.');
  }
}
function elsewhere(q, text) {
  note(text + ' ');
  const a = el('a', '', 'Abrir no YouTube ↗');
  a.href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
  a.target = '_blank';
  a.rel = 'noopener';
  $('mnote').append(a);
}

// ---- painel ----
function note(text) {
  $('mnote').textContent = text;
}
function drawNow() {
  const s = src?.M.now;
  $('mnow').hidden = $('mplayer').hidden = !s;
  if (!s) return;
  const title =
    s.t || (playing === s.k && ready && yt.getVideoData?.().title) || 'Vídeo do YouTube';
  $('mtitulo').textContent = title;
  $('mpor').textContent = s.by ? `Posta por ${s.by}` : '';
  // saltar sem nada na fila era parar a música
  $('mskip').hidden = !src.M.q.length && broken !== s.k;
}
function row(s, label, onclick, extra) {
  const li = el('li', ''),
    b = el('button', '', label);
  b.type = 'button';
  b.onclick = onclick;
  li.append(...extra, b);
  return li;
}
function drawFound() {
  $('mfound').replaceChildren(
    ...(found || []).map((x) => {
      const b = el('button', 'mres'),
        img = el('img', ''),
        text = el('span', '', x.t);
      b.type = 'button';
      img.src = x.img;
      img.alt = '';
      text.append(el('small', '', x.ch));
      b.append(img, text);
      b.onclick = () => put(x.id, x.t);
      const li = el('li', '');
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
      const t = s.t || 'Vídeo do YouTube',
        li = row(s, '✕', () => from.change((M) => dropSong(M, s.k)), [el('span', '', t)]);
      li.lastChild.setAttribute('aria-label', `Tirar ${t} da fila`);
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
  // encolhido só há o vídeo: quando a música acaba, não fica nada para mostrar
  if (mini && !src?.M.now) open = false;
  const on = !!src && open;
  $('musica').hidden = !on;
  $('musica').classList.toggle('mini', mini);
  document.body.classList.toggle('musicon', on);
  document.body.classList.toggle('musicmini', on && mini);
  for (const b of document.querySelectorAll('.mbtn')) {
    b.hidden = !src;
    b.classList.toggle('on', !!src?.M.now);
    b.setAttribute('aria-expanded', on && !mini);
  }
  if (src) {
    $('mwho').textContent =
      src === campaign ? 'Só tu a ouves.' : 'Toda a mesa ouve a mesma. O volume é só teu.';
    drawNow();
    drawQueue();
  }
  follow();
}
function toggle(on, focus) {
  if (!src) return;
  // com música a tocar, o painel encolhe em vez de fechar
  mini = !on;
  open = on || !!src.M.now;
  ls.set(MINI, on ? null : '1');
  draw();
  if (!on || !focus) return;
  if (getComputedStyle($('musica')).position !== 'fixed')
    $('musica').scrollIntoView({ block: 'start' });
  if (!src.M.now || matchMedia('(pointer: fine)').matches) $('mq').focus({ preventScroll: true });
  follow();
}
function use(next) {
  if (src === next) return;
  halt();
  asked++;
  found = null;
  src = next;
  // abre sozinho se já houver música, do tamanho em que o deixaram
  open = !!src?.M.now;
  mini = !!ls.get(MINI);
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
  if (M.now && !open) {
    open = true;
    mini = !!ls.get(MINI);
  }
  if (M.now && M.now.k !== was?.k && M.now.me !== t.me) {
    draw();
    if (open && !started && !inView()) toast('🎵 Há música na mesa. Desce para a ouvires.');
    return;
  }
  draw();
}

// corre no arranque, chamado pelo main.js
export function init() {
  for (const b of document.querySelectorAll('.mbtn')) b.onclick = () => toggle(!open || mini, true);
  $('mclose').onclick = () => toggle(false);
  $('mbig').onclick = () => toggle(true, true);
  $('mmute').onclick = () => {
    ls.set(MUTE, ls.get(MUTE) ? null : '1');
    setVolume();
    drawMute();
  };
  drawMute();
  $('mskip').onclick = () => src?.M.now && skip(src.M.now.k);
  $('mform').onsubmit = (e) => {
    e.preventDefault();
    submit();
  };
  $('mvol').value = volume();
  $('mvol').oninput = (e) => {
    ls.set(VOLUME, e.target.value);
    ls.set(MUTE, null); // mexer no volume volta a pôr o som
    drawMute();
    setVolume();
  };
  if (!key()) $('mq').placeholder = 'Cola um link do YouTube';
  new IntersectionObserver(() => follow(), { threshold: [0.55] }).observe($('mplayer'));
}
