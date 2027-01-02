/* A música: o que está a tocar e a fila. Na mesa de blackjack é a mesma para todos.
   now: { k, id, t, by, at } — k é único, id o vídeo do YouTube, t o título, by quem a pôs e
   at a hora a que começou. q: as que vêm a seguir. */
export const QUEUE_MAX = 20;
const ID = /^[\w-]{11}$/;
export const silence = () => ({ now: null, q: [] });

// o vídeo de um link do YouTube, ou null se o texto não for um
export function videoId(text) {
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : 'https://' + text.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, ''),
    [, a, b] = u.pathname.split('/');
  let id = null;
  if (host === 'youtu.be') id = a;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com')
    id = ['shorts', 'embed', 'live', 'v'].includes(a) ? b : u.searchParams.get('v');
  return ID.test(id || '') ? id : null;
}

// o que chega pela rede vem de outros browsers: só passa o que tiver a forma certa
function song(x) {
  if (!x || typeof x !== 'object' || !ID.test(x.id) || typeof x.k !== 'string') return null;
  const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  return {
    k: x.k.slice(0, 20),
    id: x.id,
    t: text(x.t, 120),
    by: text(x.by, 20),
    me: text(x.me, 20),
  };
}
export function readMusic(raw) {
  try {
    const x = JSON.parse(raw),
      now = song(x.now);
    if (now) now.at = Number.isFinite(x.now.at) ? x.now.at : 0;
    return {
      now,
      q: (Array.isArray(x.q) ? x.q : []).map(song).filter(Boolean).slice(0, QUEUE_MAX),
    };
  } catch {
    return silence();
  }
}

// cada mudança devolve o estado novo, ou null se não houver nada a mudar
export function addSong(M, s, at) {
  if (!M.now) return { now: { ...s, at }, q: M.q };
  return M.q.length >= QUEUE_MAX ? null : { now: M.now, q: [...M.q, s] };
}
// k diz qual a música que acabou: se outro browser já passou à frente, não se salta outra
export function nextSong(M, k, at) {
  if (M.now?.k !== k) return null;
  const [s, ...q] = M.q;
  return { now: s ? { ...s, at } : null, q };
}
export function dropSong(M, k) {
  const q = M.q.filter((s) => s.k !== k);
  return q.length === M.q.length ? null : { now: M.now, q };
}
