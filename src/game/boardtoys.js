import { BASE } from '../core/shop.js';
import { dbCall, roomURL } from '../online/net.js';

/* Os fidgets nas damas e no xadrez. Não interferem no jogo: um clique só é do fidget quando a casa
   não serve para jogar. Online, cada um escreve os seus gestos em salas/<sala>/fid/<w ou b>. */
let fid = null, // src/game/fidget.js, só se alguém tiver um
  loading = false,
  line = null, // { room, es }
  now = null; // o tabuleiro em uso

function listen(room) {
  if (line?.room === room) return;
  line?.es.close();
  line = null;
  if (!room) return;
  const es = new EventSource(roomURL(room, '/fid'));
  line = { room, es };
  // só interessam os gestos novos, um de cada vez; o que já lá estava é antigo
  es.addEventListener('put', (e) => {
    const x = JSON.parse(e.data),
      id = x?.path?.slice(1);
    if (line?.es === es && now && ['w', 'b'].includes(id) && typeof x.data === 'string')
      fid?.heard(id, x.data);
  });
}
// um clique que joga, escolhe uma peça ou mostra um poder é do jogo
const busy = (board) => (e) => {
  const sq = e.target.closest('.sq');
  return (
    (sq && (sq.matches('.mine, .can, .to, .sel') || sq.tipLines)) ||
    !!board.querySelector(':scope > :is(.sel, .to)')
  );
};
/* chama-se várias vezes por segundo enquanto se joga.
   o: { board, screen, button, flip, me: 'w' | 'b' | null, room, list: [{ id, toy, chip, plate }] } */
export function playToys(o) {
  const list = o.list.filter((p) => p.toy !== BASE.toy);
  if (o.button) o.button.hidden = !list.length;
  if (!list.length && now !== o.board) return;
  if (!fid) {
    if (loading || !list.length) return;
    loading = true;
    import('./fidget.js').then(
      (m) => (fid = m),
      (e) => console.error(e),
    );
    return;
  }
  now = o.board;
  // com um só fidget no meu lado não há nada para ouvir
  listen(o.room && list.some((p) => p.id !== o.me) ? o.room : null);
  if (o.button) {
    o.button.textContent = fid.on() ? 'Fidgets: sim' : 'Fidgets: não';
    o.button.onclick = () => fid.toggle();
  }
  fid.sync(
    {
      el: o.board,
      screen: o.screen,
      board: true,
      flip: !!o.flip,
      cards: '.p, .xp',
      low: (c) => o.board.append(c),
      plate: (p) => p.plate(),
      busy: busy(o.board),
    },
    list.filter((p) => fid.known(p.toy)),
    o.me,
    o.room && o.me ? (x) => dbCall(roomURL(o.room, '/fid/' + o.me), 'PUT', x) : null,
  );
}
export function stopToys(board) {
  if (now !== board) return;
  now = null;
  listen(null);
  fid?.close();
}
