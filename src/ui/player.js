import { el } from './ui.js';

/* cartão de um jogador: peça, nome, tempo e, se a partida contar, rating e resultados */
export function playerCard({ icon, name, time, on, low, stats, extra }) {
  const card = el('div', 'pcard' + (on ? ' on' : '') + (low ? ' low' : ''));
  card.append(icon, el('b', 'pname', name), el('span', 'ptime', time));
  if (stats) {
    const row = el('div', 'pstats');
    for (const [value, label, note] of stats) {
      const s = el('span', '', value);
      if (note) s.append(el('em', '', note));
      s.append(el('small', '', label));
      row.append(s);
    }
    card.append(row);
  }
  if (extra) card.append(extra);
  return card;
}
