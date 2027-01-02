/* A música: o que está a tocar e a fila. Na mesa de blackjack é a mesma para todos.
   now: { k, id, t, ar, d, by, me, at } — k é único, id a faixa do Audius, t o título, ar o artista,
   d os segundos que dura, by e me quem a pôs e at a hora a que começou. q: as que vêm a seguir. */
export const QUEUE_MAX = 20;
const ID = /^[A-Za-z0-9]{3,12}$/;
export const silence = () => ({ now: null, q: [] });

// o endereço de uma faixa no Audius, ou null se o texto não for um
export function trackLink(text) {
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : 'https://' + text.trim());
  } catch {
    return null;
  }
  const path = u.pathname.split('/').filter(Boolean);
  return /^(www\.)?audius\.co$/.test(u.hostname) && path.length === 2
    ? 'https://audius.co/' + path.join('/')
    : null;
}

// o que chega pela rede vem de outros browsers: só passa o que tiver a forma certa
function song(x) {
  if (!x || !ID.test(x.id) || typeof x.k !== 'string' || !(x.d > 0 && x.d < 86400)) return null;
  const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  return {
    k: x.k.slice(0, 20),
    id: x.id,
    t: text(x.t, 120),
    ar: text(x.ar, 60),
    d: x.d,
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
// parar cala a atual e guarda a fila; tocar continua com a primeira que lá está
export const stopSong = (M) => (M.now ? { now: null, q: M.q } : null);
export function startQueue(M, at) {
  const [s, ...q] = M.q;
  return M.now || !s ? null : { now: { ...s, at }, q };
}
export function dropSong(M, k) {
  const q = M.q.filter((s) => s.k !== k);
  return q.length === M.q.length ? null : { now: M.now, q };
}
