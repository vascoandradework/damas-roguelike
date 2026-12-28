/* Rating Glicko, o sistema do Chess.com: quem joga pouco sobe e desce depressa, quem joga muito estabiliza */
export const START = { r: 1200, rd: 350, w: 0, l: 0, d: 0, at: 0, last: '' };
const MIN_RD = 50,
  MAX_RD = 350,
  FLOOR = 100,
  MAX_STEP = 400, // o mesmo limite das regras da base de dados
  Q = Math.LN10 / 400,
  // ao fim de um ano sem jogar, a incerteza volta ao máximo
  DRIFT = (MAX_RD ** 2 - MIN_RD ** 2) / 365,
  DAY = 864e5;
const spread = (p, now) =>
  Math.min(MAX_RD, Math.sqrt(p.rd ** 2 + DRIFT * Math.max(0, p.at ? (now - p.at) / DAY : 0)));

// score: 1 vitória, 0.5 empate, 0 derrota. Devolve o registo novo de p
export function rate(p, foe, score, now = Date.now()) {
  const rd = spread(p, now),
    g = 1 / Math.sqrt(1 + (3 * Q ** 2 * spread(foe, now) ** 2) / Math.PI ** 2),
    e = 1 / (1 + 10 ** ((-g * (p.r - foe.r)) / 400)),
    info = 1 / rd ** 2 + Q ** 2 * g ** 2 * e * (1 - e),
    step = (Q / info) * g * (score - e);
  return {
    r: Math.max(FLOOR, Math.round(p.r + Math.max(-MAX_STEP, Math.min(MAX_STEP, step)))),
    rd: Math.max(MIN_RD, Math.round(Math.sqrt(1 / info))),
    w: p.w + (score === 1),
    l: p.l + (score === 0),
    d: p.d + (score === 0.5),
  };
}
export const played = (p) => p.w + p.l + p.d;
