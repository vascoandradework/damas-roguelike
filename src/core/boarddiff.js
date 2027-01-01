/* Compara dois tabuleiros e diz o que se passou, para a cena animar a jogada.
   Um tabuleiro são 64 casas: null ou { b: lado, k: tipo }. Sem ecrã.
   Devolve { moves: [{ from, to, k, cap, also }], gone, born, crown } (casas). */
export function diff(a, z, chess) {
  const gone = [],
    born = [],
    crown = [];
  for (let i = 0; i < 64; i++) {
    const p = a[i],
      q = z[i],
      same = p && q && p.b === q.b;
    if (same && p.k === q.k) continue;
    // nas damas a peça passa a dama (ou deixa de o ser) sem sair do sítio
    if (same && !chess) crown.push(i);
    else {
      if (p) gone.push(i);
      if (q) born.push(i);
    }
  }
  const far = (i, j) => Math.hypot((i >> 3) - (j >> 3), (i % 8) - (j % 8)),
    moves = [],
    fresh = [];
  for (const to of born) {
    const q = z[to],
      // a que mais se parece; entre iguais, a mais próxima
      from = gone
        .filter((i) => a[i].b === q.b)
        .sort((i, j) => (a[j].k === q.k) - (a[i].k === q.k) || far(i, to) - far(j, to))[0];
    if (from === undefined) fresh.push(to);
    else {
      gone.splice(gone.indexOf(from), 1);
      moves.push({ from, to, k: q.k === a[from].k ? undefined : q.k, cap: [] });
    }
  }
  // roque: o rei joga e a torre vai com ele
  if (chess && moves.length === 2 && z[moves[0].to].b === z[moves[1].to].b) {
    const king = moves.findIndex((m) => z[m.to].k === 6);
    if (king >= 0) {
      const [rook] = moves.splice(king ^ 1, 1);
      moves[0].also = { from: rook.from, to: rook.to };
    }
  }
  let left = gone;
  if (moves.length === 1) {
    const mine = z[moves[0].to].b;
    moves[0].cap = gone.filter((i) => a[i].b !== mine);
    left = gone.filter((i) => a[i].b === mine);
  }
  return { moves, gone: left, born: fresh, crown };
}
