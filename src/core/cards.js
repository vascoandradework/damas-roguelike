import {
  DIRS,
  PERM,
  SQ,
  clone,
  crown,
  draw,
  free,
  fwd,
  has,
  home,
  inside,
  kill,
  last,
  man,
  other,
  ownHalf,
  shuffle,
} from './rules.js';
import { applyBuff, costOf } from './buffs.js';

// Cada carta: [nome, descrição, alvos(s,col,escolhidos) por passo, efeito(s,col,escolhidos)]
const pieces = (s, f) => SQ.filter(([r, c]) => s.b[r][c] && f(s.b[r][c], r, c));
const empties = (s, f = () => true) => SQ.filter(([r, c]) => free(s, r, c) && f(r, c));
export const at = (s, q) => s.b[q[0]][q[1]];
const mine =
  (f = () => true) =>
  (s, col) =>
    pieces(s, (p, r, c) => p.c === col && f(p, r, c, s));
export const foe =
  (f = () => true) =>
  (s, col) =>
    pieces(s, (p, r, c) => p.c !== col && f(p, r, c, s, col));
const buff =
  (name, turns = PERM) =>
  (s, col, [q]) => {
    at(s, q).fx[name] = turns;
  };
const move = (s, a, b) => {
  s.b[b[0]][b[1]] = s.b[a[0]][a[1]];
  s.b[a[0]][a[1]] = null;
  crown(s);
};
const swap = (s, a, b) => {
  const t = at(s, a);
  s.b[a[0]][a[1]] = at(s, b);
  s.b[b[0]][b[1]] = t;
  crown(s);
};
const turnFx = (name) => (s, col) => {
  s.pl[col].fx[name] = 1;
};
export const lacks = (n) => (p) => !has(p, n);
const near = (s, q, f = () => true) =>
  DIRS.map(([a, b]) => [q[0] + a, q[1] + b]).filter(([r, c]) => free(s, r, c) && f(r, c));
const rel =
  (deltas, who) =>
  (s, col, [q]) =>
    deltas(at(s, q), col)
      .map(([a, b]) => [q[0] + a, q[1] + b])
      .filter(([r, c]) => free(s, r, c) && (!who || r !== who(at(s, q))));
const none = [];
const spawn = (s, col, q, fx, t) => {
  const p = man(col);
  if (fx) p.fx[fx] = t;
  s.b[q[0]][q[1]] = p;
};
const count = (s, col) => mine()(s, col).length;
const diag = (q) => DIRS.map(([a, b]) => [q[0] + a, q[1] + b]).filter(([r, c]) => inside(r, c));
const allies = (s, q) => diag(q).filter((t) => at(s, t)?.c === at(s, q).c);
const victims = (s, q, col) =>
  diag(q).filter((t) => {
    const p = at(s, t);
    return p && p.c !== col && !p.k && !has(p, 'fort');
  });
const blessed = (s, col) =>
  mine((p) => ['shield', 'bomb', 'bounty', 'heir'].some((n) => has(p, n)))(s, col).length;
export const CARDS = [
  // Defesa
  ['Escudo', 'Uma peça tua aguenta a próxima captura.', [mine(lacks('shield'))], buff('shield')],
  [
    'Fortaleza',
    'Uma peça tua não pode ser capturada na próxima jogada do adversário.',
    [mine(lacks('fort'))],
    buff('fort', 2),
  ],
  ['Peça-bomba', 'Quem capturar esta peça tua é destruído.', [mine(lacks('bomb'))], buff('bomb')],
  [
    'Herança',
    'Se esta peça tua for capturada, ganhas 2 de mana.',
    [mine(lacks('bounty'))],
    buff('bounty'),
  ],
  [
    'Muralha',
    'Bloqueia uma casa vazia durante 4 turnos.',
    [(s) => empties(s)],
    (s, col, [q]) => {
      s.walls[q] = 4;
    },
  ],
  [
    'Armadilha',
    'Armadilha escondida numa casa vazia: destrói a peça inimiga que lá parar.',
    [(s, col) => empties(s, (r, c) => s.traps[r + ',' + c] !== col)],
    (s, col, [q]) => {
      s.traps[q] = col;
    },
  ],
  [
    'Trégua',
    'O adversário não pode capturar na próxima jogada.',
    none,
    (s, col) => {
      s.pl[other(col)].fx.peace = 2;
    },
  ],
  // Movimento
  [
    'Recuo tático',
    'Uma peça tua passa a poder capturar para trás.',
    [mine((p) => !p.k && !has(p, 'backCap'))],
    buff('backCap'),
  ],
  [
    'Retirada',
    'Uma peça tua passa a poder andar para trás.',
    [mine((p) => !p.k && !has(p, 'backStep'))],
    buff('backStep'),
  ],
  ['Investida', 'Neste turno todas as tuas peças capturam para trás.', none, turnFx('charge')],
  [
    'Salto fantasma',
    'Neste turno as tuas peças simples podem saltar por cima de aliadas.',
    none,
    turnFx('ghost'),
  ],
  [
    'Passo lateral',
    'Move uma peça tua 2 casas para o lado.',
    [
      mine(),
      rel(() => [
        [0, -2],
        [0, 2],
      ]),
    ],
    (s, col, [a, b]) => move(s, a, b),
  ],
  [
    'Salto em frente',
    'Move uma peça tua 2 casas a direito para a frente.',
    [mine(), rel((p) => [[2 * fwd(p.c), 0]])],
    (s, col, [a, b]) => move(s, a, b),
  ],
  [
    'Teletransporte',
    'Move uma peça tua para uma casa vazia da tua metade.',
    [mine(), (s, col) => empties(s, (r) => ownHalf(col, r))],
    (s, col, [a, b]) => move(s, a, b),
  ],
  [
    'Troca',
    'Troca a posição de duas peças simples tuas (damas não).',
    [
      mine((p) => !p.k),
      (s, col, [a]) => mine((p) => !p.k)(s, col).filter((q) => '' + q !== '' + a),
    ],
    (s, col, [a, b]) => swap(s, a, b),
  ],
  [
    'Permuta',
    'Troca uma peça tua com uma peça simples inimiga vizinha na diagonal.',
    [
      mine(),
      (s, col, [a]) =>
        DIRS.map(([x, y]) => [a[0] + x, a[1] + y]).filter(([r, c]) => {
          const t = inside(r, c) && s.b[r][c];
          return t && t.c !== col && !t.k && a[0] !== last(t.c);
        }),
    ],
    (s, col, [a, b]) => swap(s, a, b),
  ],
  ['Jogada dupla', 'Neste turno fazes duas jogadas.', none, turnFx('extra')],
  // Exército
  [
    'Reforço',
    'Coloca uma nova peça na tua última linha.',
    [(s, col) => empties(s, (r) => r === home(col))],
    (s, col, [q]) => {
      s.b[q[0]][q[1]] = man(col);
    },
  ],
  [
    'Ressurreição',
    'Recupera uma peça perdida numa casa vazia da tua metade.',
    [(s, col) => (s.pl[col].lost ? empties(s, (r) => ownHalf(col, r)) : [])],
    (s, col, [q]) => {
      s.pl[col].lost--;
      s.b[q[0]][q[1]] = man(col);
    },
  ],
  [
    'Clone',
    'Copia uma peça simples tua para uma casa vazia vizinha.',
    [
      mine((p, r, c, s) => !p.k && near(s, [r, c], (y) => y !== last(p.c)).length > 0),
      (s, col, [a]) => near(s, a, (r) => r !== last(col)),
    ],
    (s, col, [a, b]) => {
      s.b[b[0]][b[1]] = man(col);
    },
  ],
  // Ataque
  [
    'Congelar',
    'Uma peça inimiga não se mexe na próxima jogada.',
    [foe(lacks('frozen'))],
    buff('frozen', 2),
  ],
  [
    'Nevasca',
    'As peças inimigas na tua metade ficam congeladas uma jogada.',
    none,
    (s, col) => {
      for (const q of foe((p, r) => ownHalf(col, r))(s, col)) at(s, q).fx.frozen = 2;
    },
  ],
  [
    'Desarmar',
    'Uma peça inimiga não pode capturar na próxima jogada.',
    [foe(lacks('pacified'))],
    buff('pacified', 2),
  ],
  [
    'Peso de chumbo',
    'Uma dama inimiga só anda uma casa durante 3 jogadas dela.',
    [foe((p) => p.k && !has(p, 'heavy'))],
    buff('heavy', 6),
  ],
  [
    'Destronar',
    'Uma dama inimiga volta a peça simples.',
    [foe((p, r) => p.k && r !== last(p.c))],
    (s, col, [q]) => {
      at(s, q).k = false;
    },
  ],
  [
    'Empurrão',
    'Empurra uma peça inimiga 1 casa para trás (do lado dela).',
    [
      foe((p, r, c, s) => near(s, [r, c], (y) => y === r - fwd(p.c)).length > 0),
      (s, col, [a]) => near(s, a, (r) => r === a[0] - fwd(at(s, a).c)),
    ],
    (s, col, [a, b]) => move(s, a, b),
  ],
  [
    'Puxão',
    'Puxa uma peça inimiga 1 casa na tua direção.',
    [
      foe((p, r, c, s) => near(s, [r, c], (y) => y === r + fwd(p.c) && y !== last(p.c)).length > 0),
      (s, col, [a]) => near(s, a, (r) => r === a[0] + fwd(at(s, a).c) && r !== last(at(s, a).c)),
    ],
    (s, col, [a, b]) => move(s, a, b),
  ],
  [
    'Raio',
    'Destrói uma peça simples inimiga, em qualquer casa.',
    [foe((p) => !p.k && !has(p, 'fort'))],
    (s, col, [q]) => kill(s, q[0], q[1]),
  ],
  [
    'Sacrifício',
    'Destrói uma peça tua e uma simples inimiga vizinha.',
    [
      mine(),
      (s, col, [a]) =>
        DIRS.map(([x, y]) => [a[0] + x, a[1] + y]).filter(([r, c]) => {
          const t = inside(r, c) && s.b[r][c];
          return t && t.c !== col && !t.k && !has(t, 'fort');
        }),
    ],
    (s, col, [a, b]) => {
      kill(s, a[0], a[1]);
      kill(s, b[0], b[1]);
    },
  ],
  // Regras
  ['Sangue-frio', 'Neste turno capturar não é obrigatório.', none, turnFx('calm')],
  [
    'Escolha livre',
    'Neste turno podes escolher qualquer captura, não só a maior.',
    none,
    turnFx('anyCap'),
  ],
  ['Saque', 'A tua próxima captura neste turno dá +2 de mana extra.', none, turnFx('loot')],
  // Cartas e mana
  ['Estudo', 'Compra 2 cartas.', none, (s, col) => draw(s, col, 2)],
  [
    'Reciclar',
    'Baralha a tua mão no baralho e compra o mesmo número +1.',
    none,
    (s, col) => {
      const P = s.pl[col],
        n = P.hand.length;
      P.deck.push(...P.hand.splice(0));
      shuffle(P.deck);
      draw(s, col, n + 1);
    },
  ],
  [
    'Carteirista',
    'Rouba uma carta ao acaso da mão do adversário.',
    none,
    (s, col) => {
      const h = s.pl[other(col)].hand;
      if (h.length) s.pl[col].hand.push(...h.splice((Math.random() * h.length) | 0, 1));
    },
  ],
  [
    'Investimento',
    'No início do teu próximo turno ganhas 2 de mana.',
    none,
    (s, col) => {
      s.pl[col].fx.invest = 1;
    },
  ],
  [
    'Dreno',
    'Rouba 1 de mana ao adversário.',
    none,
    (s, col) => {
      const o = s.pl[other(col)];
      if (o.mana) {
        o.mana--;
        s.pl[col].mana++;
      }
    },
  ],
  // Peças novas
  [
    'Recruta',
    'Põe um recruta na tua última linha. Recrutas não capturam.',
    [(s, col) => empties(s, (r) => r === home(col))],
    (s, col, [q]) => spawn(s, col, q, 'recruit', PERM),
  ],
  [
    'Último fôlego',
    'Se tens menos peças que o adversário, ganhas uma na última linha.',
    [(s, col) => (count(s, col) < count(s, other(col)) ? empties(s, (r) => r === home(col)) : [])],
    (s, col, [q]) => spawn(s, col, q),
  ],
  [
    'Paraquedista',
    'Nova peça numa casa vazia da tua metade. Só se move no próximo turno.',
    [(s, col) => empties(s, (r) => ownHalf(col, r))],
    (s, col, [q]) => spawn(s, col, q, 'frozen', 1),
  ],
  [
    'Milícia',
    'Põe dois recrutas na tua última linha.',
    [
      (s, col) => empties(s, (r) => r === home(col)),
      (s, col, [a]) => empties(s, (r) => r === home(col)).filter((q) => '' + q !== '' + a),
    ],
    (s, col, [a, b]) => {
      spawn(s, col, a, 'recruit', PERM);
      spawn(s, col, b, 'recruit', PERM);
    },
  ],
  [
    'Herdeiro',
    'Se esta peça for capturada, nasce outra na tua última linha.',
    [mine(lacks('heir'))],
    buff('heir'),
  ],
  // Combinações
  [
    'Treino',
    'Todos os teus recrutas passam a peças normais.',
    none,
    (s, col) => {
      for (const q of mine((p) => has(p, 'recruit'))(s, col)) delete at(s, q).fx.recruit;
    },
  ],
  [
    'Estandarte',
    'Todos os teus recrutas ganham escudo.',
    none,
    (s, col) => {
      for (const q of mine((p) => has(p, 'recruit'))(s, col)) at(s, q).fx.shield = PERM;
    },
  ],
  [
    'Formação',
    'Dá escudo a uma peça tua. Moeda: se sair cara, a aliada vizinha ganha escudo por 1 ronda.',
    [mine((p, r, c, s) => allies(s, [r, c]).length > 0), (s, col, [a]) => allies(s, a)],
    (s, col, [a, b], r) => {
      at(s, a).fx.shield = PERM;
      if (r.win) at(s, b).fx.shield ||= 2;
    },
  ],
  [
    'Oferenda',
    'Sacrifica uma peça tua: ganhas 2 de mana e compras 1 carta.',
    [mine()],
    (s, col, [q]) => {
      kill(s, q[0], q[1]);
      s.pl[col].mana += 2;
      draw(s, col);
    },
  ],
  [
    'Tributo',
    'Ganhas 1 de mana por cada peça tua com escudo, bomba, herança ou herdeiro (máx. 3).',
    none,
    (s, col) => {
      s.pl[col].mana += Math.min(3, blessed(s, col));
    },
  ],
  [
    'Detonar',
    'Explode uma peça-bomba tua e destrói até 2 simples inimigas vizinhas.',
    [mine((p, r, c, s) => has(p, 'bomb') && victims(s, [r, c], p.c).length > 0)],
    (s, col, [q]) => {
      const v = shuffle(victims(s, q, col)).slice(0, 2);
      kill(s, q[0], q[1]);
      for (const [r, c] of v) kill(s, r, c);
    },
  ],
  [
    'Estilhaçar',
    'Destrói uma peça simples inimiga que esteja congelada.',
    [foe((p) => !p.k && has(p, 'frozen') && !has(p, 'fort'))],
    (s, col, [q]) => kill(s, q[0], q[1]),
  ],
  [
    'Barricada',
    'Bloqueia duas casas vazias durante 4 turnos.',
    [(s) => empties(s), (s, col, [a]) => empties(s).filter((q) => '' + q !== '' + a)],
    (s, col, [a, b]) => {
      s.walls[a] = 4;
      s.walls[b] = 4;
    },
  ],
];
// ---- 50 cartas novas ----
const gain = (s, col, n) => {
  s.pl[col].mana += n;
};
const foeMen = foe((p, r, c) => !p.k && !has(p, 'fort'));
const homeFree = (s, col) => empties(s, (r) => r === home(col));
export const anyOf = (l) => l[(Math.random() * l.length) | 0];
const discard = (s, col, n) => {
  const h = s.pl[col].hand;
  while (n-- > 0 && h.length) h.splice((Math.random() * h.length) | 0, 1);
};
export const spawnMany = (s, col, n, fx) => {
  for (const q of shuffle(homeFree(s, col)).slice(0, n)) spawn(s, col, q, fx, PERM);
};
const killMany = (s, col, n) => {
  for (const q of shuffle(foeMen(s, col)).slice(0, n)) kill(s, q[0], q[1]);
};
export const steal = (s, col) => {
  const h = s.pl[other(col)].hand;
  if (h.length) s.pl[col].hand.push(...h.splice((Math.random() * h.length) | 0, 1));
};
const pushable = (s, col) =>
  foe((p, r, c, s) => !p.k && near(s, [r, c], (y) => y === r - fwd(p.c)).length > 0)(s, col);
const marchable = (s, col) =>
  mine(
    (p, r, c, s) =>
      !p.k && !has(p, 'frozen') && near(s, [r, c], (y) => y === r + fwd(col)).length > 0,
  )(s, col);
const BAD = ['frozen', 'pacified', 'heavy'],
  GOOD = ['shield', 'fort', 'bomb', 'bounty', 'heir', 'backCap', 'backStep'];
const cursed = (s, col) => mine((p) => BAD.some((n) => has(p, n)))(s, col);
const two = (f) => [f, (s, col, [a]) => f(s, col).filter((q) => '' + q !== '' + a)];
export const COIN = { game: 'coin' },
  D = (need) => ({ game: 'dice', need }),
  RPS = { game: 'rps' };
CARDS.find((c) => c[0] === 'Formação')[4] = COIN;
const hasMen = (s, col) => foeMen(s, col).length > 0,
  hasDeck = (s, col) => s.pl[col].deck.length > 0,
  room = (s, col) => homeFree(s, col).length > 0,
  foeHand = (s, col) => s.pl[other(col)].hand.length > 0;

// resultados igualmente prováveis de cada jogo de sorte
export const outcomes = (g) =>
  g.game === 'dice'
    ? [1, 2, 3, 4, 5, 6].map((face) => ({ face, win: face >= g.need }))
    : [{ win: true }, { win: false }];
// 1 = comum (1 mana), 2 = rara (2), 3 = lendária (3)
let LEGEND;
let RARE;
// ---- míticas: só saem no boss final ----
export let MYTHIC;
export const isMythic = (n) => MYTHIC.includes(n);
export const poolNames = () => CARDS.map((c) => c[0]).filter((n) => !isMythic(n));
// alvos válidos ao acaso, para repetir uma carta
export function randomTargets(s, i, c = []) {
  if (c.length === CARDS[i][2].length) return c;
  for (const q of shuffle(targets(s, i, c))) {
    const r = randomTargets(s, i, [...c, q]);
    if (r) return r;
  }
  return null;
}
export function replay(s, col, i) {
  const can = CARDS[i][4]?.can,
    g = CARDS[i][4];
  if (can && !can(s, col)) return;
  const t = randomTargets(s, i);
  if (t) CARDS[i][3](s, col, t, g?.game ? anyOf(outcomes(g)) : undefined);
}
// a última carta jogada antes desta (no = posição a contar do fim)
const lastPlayed = (P, no = 1) => P.played[P.played.length - no];
const copyable = (i) => i !== undefined;
// limites só para o jogo não encravar: 20 cartas na mão e 5 repetições
const HAND_CAP = 20,
  ECHO_CAP = 5;
// a carta da mão que o jogador escolheu; o bot escolhe a mais cara
const fromHand = (P, ch) =>
  P.hand.includes(ch?.card) ? ch.card : [...P.hand].sort((a, b) => COST[b] - COST[a])[0];
// uma cópia é a mesma carta com o número negativo (-1-i): distingue-se no visual e fica no baralho da run
export const isCopy = (i) => i < 0,
  baseOf = (i) => (i < 0 ? -1 - i : i),
  copyOf = (i) => (i < 0 ? i : -1 - i);
const keep = (P, i) => {
  (P.made ||= []).push(baseOf(i));
};
const toHand = (P, ...l) => {
  for (const i of l.slice(0, Math.max(0, HAND_CAP - P.hand.length))) {
    P.hand.push(copyOf(i));
    keep(P, i);
  }
};

export let COST;

export let TIER;
export function targets(s, i, chosen) {
  return CARDS[i][2][chosen.length](s, s.turn, chosen);
}
// há pelo menos uma forma de completar os alvos?
export function playable(s, i, chosen = []) {
  if (chosen.length === CARDS[i][2].length) return true;
  return targets(s, i, chosen).some((q) => playable(s, i, [...chosen, q]));
}
export function canPlay(s, i) {
  const col = s.turn,
    P = s.pl[col],
    o = s.pl[other(col)];
  if (P.mana < costOf(s, col, i) || !playable(s, i)) return false;
  const can = CARDS[i][4]?.can;
  if (can && !can(s, col)) return false;
  const n = CARDS[i][0];
  if (
    (n === 'Estudo' && !P.deck.length) ||
    (n === 'Carteirista' && !o.hand.length) ||
    (n === 'Dreno' && !o.mana) ||
    (n === 'Investimento' && P.fx.invest) ||
    (n === 'Tributo' && blessed(s, col) < 2) ||
    ((n === 'Treino' || n === 'Estandarte') && !mine((p) => has(p, 'recruit'))(s, col).length)
  )
    return false;
  return true;
}
// repetição da Planta-mestra feita pelo jogador: alvos e sorte novos
export const canEcho = (s, i) =>
  (!CARDS[i][4]?.can || CARDS[i][4].can(s, s.turn)) && playable(s, i);
export function echoCard(s0, i, chosen, roll) {
  const s = clone(s0);
  CARDS[i][3](s, s.turn, chosen, roll);
  crown(s);
  return s;
}
// manual: as repetições são pedidas ao jogador depois (ver repeats)
export function playCard(s0, h, chosen, roll, manual) {
  const s = clone(s0),
    P = s.pl[s.turn],
    [i] = P.hand.splice(h, 1);
  const col = s.turn,
    buff = P.buffs?.[i];
  P.mana -= costOf(s, col, i);
  P.played.push(i);
  const g = CARDS[i][4];
  if (g?.game && !roll) {
    const l = outcomes(g);
    roll = l[(Math.random() * l.length) | 0];
  }
  // Planta-mestra repete, Mímico devolve à mão (contam só as que já estavam ativas)
  const echo = manual ? 0 : P.fx.echo || 0,
    back = P.fx.mimic > 0;
  CARDS[i][3](s, s.turn, chosen, roll);
  if (buff) applyBuff(s, col, i, buff, chosen);
  for (let k = 0; k < echo; k++) {
    if (!CARDS[i][2].length && !CARDS[i][4]?.game) {
      if (!CARDS[i][4]?.can || CARDS[i][4].can(s, col)) CARDS[i][3](s, col, chosen);
    } else replay(s, col, i);
  }
  if (back) P.hand.push(i);
  if (echo) crown(s);
  return s;
}

export const idOf = (n) => CARDS.findIndex((c) => c[0] === n);

// corre no arranque, chamado pelo main.js
export function init() {
  CARDS.push(
    // moeda ao ar
    [
      'Cara ou coroa',
      'Moeda: se sair cara, ganhas 2 de mana.',
      none,
      (s, col, c, r) => {
        if (r.win) gain(s, col, 2);
      },
      COIN,
    ],
    [
      'Moeda da sorte',
      'Moeda: se sair cara, uma peça tua ganha escudo.',
      [mine(lacks('shield'))],
      (s, col, [q], r) => {
        if (r.win) at(s, q).fx.shield = PERM;
      },
      COIN,
    ],
    [
      'Dobro ou nada',
      'Moeda: se sair cara, compras 2 cartas.',
      none,
      (s, col, c, r) => {
        if (r.win) draw(s, col, 2);
      },
      { ...COIN, can: hasDeck },
    ],
    [
      'Moeda viciada',
      'Moeda: cara congela a peça inimiga, coroa congela uma tua.',
      [foe(lacks('frozen')), mine(lacks('frozen'))],
      (s, col, [a, b], r) => {
        at(s, r.win ? a : b).fx.frozen = r.win ? 2 : 3;
      },
      COIN,
    ],
    [
      'Tudo ou nada',
      'Moeda: cara dá 5 de mana, coroa tira-te a mana toda.',
      none,
      (s, col, c, r) => {
        if (r.win) gain(s, col, 5);
        else s.pl[col].mana = 0;
      },
      COIN,
    ],
    [
      'Salto de fé',
      'Moeda: cara move a peça para qualquer casa vazia, coroa perde-la.',
      [mine(), (s, col) => empties(s, (r) => r !== last(col))],
      (s, col, [a, b], r) => {
        if (r.win) move(s, a, b);
        else kill(s, a[0], a[1]);
      },
      COIN,
    ],
    [
      'Destino',
      'Moeda: cara destrói a simples inimiga, coroa destrói a tua peça.',
      [foeMen, mine()],
      (s, col, [a, b], r) => {
        const q = r.win ? a : b;
        kill(s, q[0], q[1]);
      },
      COIN,
    ],
    // dados
    [
      'Dado de mana',
      'Dado: ganhas mana igual a metade do número (1 a 3).',
      none,
      (s, col, c, r) => gain(s, col, Math.ceil(r.face / 2)),
      D(1),
    ],
    [
      'Lance de sorte',
      'Dado 4+: uma peça tua ganha fortaleza e herança.',
      [mine()],
      (s, col, [q], r) => {
        if (r.win) {
          at(s, q).fx.fort = 2;
          at(s, q).fx.bounty = PERM;
        }
      },
      D(4),
    ],
    [
      'Biblioteca',
      'Dado 4+: compras 2 cartas. Senão, compras 1.',
      none,
      (s, col, c, r) => draw(s, col, r.win ? 2 : 1),
      { ...D(4), can: hasDeck },
    ],
    [
      'Reforço incerto',
      'Dado 3+: nova peça na tua última linha.',
      [homeFree],
      (s, col, [q], r) => {
        if (r.win) spawn(s, col, q);
      },
      D(3),
    ],
    [
      'Dado gelado',
      'Dado 3+: congela a peça inimiga e as inimigas vizinhas.',
      [foe()],
      (s, col, [q], r) => {
        if (r.win)
          for (const t of [q, ...diag(q)]) {
            const p = at(s, t);
            if (p && p.c !== col) p.fx.frozen = 2;
          }
      },
      D(3),
    ],
    [
      'Cavalaria',
      'Dado 3+: dois recrutas na tua última linha.',
      none,
      (s, col, c, r) => {
        if (r.win) spawnMany(s, col, 2, 'recruit');
      },
      { ...D(3), can: room },
    ],
    [
      'Sorte grande',
      'Dado: com 6 ganhas 6 de mana, senão ganhas 1.',
      none,
      (s, col, c, r) => gain(s, col, r.win ? 6 : 1),
      D(6),
    ],
    [
      'Golpe crítico',
      'Dado 3+: destrói uma simples inimiga.',
      [foeMen],
      (s, col, [q], r) => {
        if (r.win) kill(s, q[0], q[1]);
      },
      D(3),
    ],
    [
      'Execução',
      'Dado 4+: destrói qualquer peça inimiga, até uma dama.',
      [foe(lacks('fort'))],
      (s, col, [q], r) => {
        if (r.win) kill(s, q[0], q[1]);
      },
      D(4),
    ],
    [
      'Chuva de meteoros',
      'Dado: 3 a 5 destrói 1 simples inimiga ao acaso, 6 destrói 2.',
      none,
      (s, col, c, r) => killMany(s, col, r.face === 6 ? 2 : r.face >= 3 ? 1 : 0),
      { ...D(3), can: hasMen },
    ],
    [
      'Roleta russa',
      'Dado: com 1 perdes uma peça ao acaso, senão destróis uma simples inimiga.',
      none,
      (s, col, c, r) => {
        if (r.face === 1) {
          const q = anyOf(mine()(s, col));
          if (q) kill(s, q[0], q[1]);
        } else killMany(s, col, 1);
      },
      { ...D(2), can: hasMen },
    ],
    // pedra, papel, tesoura
    [
      'Aposta',
      'Pedra-papel-tesoura: ganhas e roubas 2 de mana, perdes e dás 1.',
      none,
      (s, col, c, r) => {
        const o = other(col),
          from = r.win ? o : col,
          n = Math.min(s.pl[from].mana, r.win ? 2 : 1);
        s.pl[from].mana -= n;
        gain(s, r.win ? col : o, n);
      },
      RPS,
    ],
    [
      'Rendição',
      'Pedra-papel-tesoura: se ganhares, o adversário não captura na próxima jogada.',
      none,
      (s, col, c, r) => {
        if (r.win) s.pl[other(col)].fx.peace = 2;
      },
      RPS,
    ],
    [
      'Braço de ferro',
      'Pedra-papel-tesoura: se ganhares, roubas 2 cartas.',
      none,
      (s, col, c, r) => {
        if (r.win) {
          steal(s, col);
          steal(s, col);
        }
      },
      { ...RPS, can: foeHand },
    ],
    [
      'Desafio',
      'Pedra-papel-tesoura: se ganhares, fazes duas jogadas neste turno.',
      none,
      (s, col, c, r) => {
        if (r.win) s.pl[col].fx.extra = 1;
      },
      { ...RPS, can: (s, col) => !s.pl[col].fx.extra },
    ],
    [
      'Honra',
      'Pedra-papel-tesoura: se ganhares, duas peças tuas ganham escudo.',
      two(mine(lacks('shield'))),
      (s, col, [a, b], r) => {
        if (r.win) {
          at(s, a).fx.shield = PERM;
          at(s, b).fx.shield = PERM;
        }
      },
      RPS,
    ],
    [
      'Duelo',
      'Pedra-papel-tesoura: se ganhares, destróis duas simples inimigas ao acaso.',
      none,
      (s, col, c, r) => {
        if (r.win) killMany(s, col, 2);
      },
      { ...RPS, can: hasMen },
    ],
    [
      'Julgamento',
      'Pedra-papel-tesoura: quem ganhar fica com a peça do outro.',
      [
        foe((p, r, c, s, col) => !p.k && !has(p, 'fort') && r !== last(col)),
        mine((p, r) => !p.k && r !== last(other(p.c))),
      ],
      (s, col, [a, b], r) => {
        at(s, r.win ? a : b).c = r.win ? col : other(col);
      },
      RPS,
    ],
    // ataque e controlo
    [
      'Conversão',
      'Uma simples inimiga vizinha de uma peça tua passa para o teu lado.',
      [
        foe(
          (p, r, c, s, col) =>
            !p.k &&
            !has(p, 'fort') &&
            r !== last(col) &&
            diag([r, c]).some((t) => at(s, t)?.c === col),
        ),
      ],
      (s, col, [q]) => {
        at(s, q).c = col;
      },
    ],
    [
      'Terramoto',
      'Todas as simples inimigas recuam 1 casa, se puderem.',
      none,
      (s, col) => {
        for (const q of pushable(s, col)) {
          const p = at(s, q),
            to = p && near(s, q, (r) => r === q[0] - fwd(p.c))[0];
          if (to) move(s, q, to);
        }
      },
      { can: (s, col) => pushable(s, col).length > 0 },
    ],
    [
      'Glaciar',
      'Congela três peças inimigas à tua escolha.',
      [
        foe(lacks('frozen')),
        (s, col, [a]) => foe(lacks('frozen'))(s, col).filter((q) => '' + q !== '' + a),
        (s, col, [a, b]) =>
          foe(lacks('frozen'))(s, col).filter((q) => '' + q !== '' + a && '' + q !== '' + b),
      ],
      (s, col, l) => {
        for (const q of l) at(s, q).fx.frozen = 2;
      },
    ],
    [
      'Meteoro',
      'Destrói uma simples inimiga e uma simples vizinha ao acaso, até tua.',
      [foeMen],
      (s, col, [q]) => {
        const by = shuffle(
          diag(q).filter((t) => {
            const p = at(s, t);
            return p && !p.k && !has(p, 'fort');
          }),
        )[0];
        for (const t of by ? [q, by] : [q]) kill(s, t[0], t[1]);
      },
    ],
    [
      'Golpe de estado',
      'Destrói uma dama inimiga.',
      [foe((p) => p.k && !has(p, 'fort'))],
      (s, col, [q]) => kill(s, q[0], q[1]),
    ],
    [
      'Ilusão',
      'Troca a posição de duas peças inimigas.',
      two(foe()),
      (s, col, [a, b]) => swap(s, a, b),
    ],
    [
      'Exílio',
      'Envia uma simples inimiga para uma casa vazia do lado dela.',
      [foeMen, (s, col) => empties(s, (r) => ownHalf(other(col), r))],
      (s, col, [a, b]) => move(s, a, b),
    ],
    [
      'Correntes',
      'Duas peças inimigas não podem capturar na próxima jogada.',
      two(foe(lacks('pacified'))),
      (s, col, l) => {
        for (const q of l) at(s, q).fx.pacified = 2;
      },
    ],
    [
      'Dissipar',
      'Retira todos os poderes bons de uma peça inimiga.',
      [foe((p) => GOOD.some((n) => has(p, n)))],
      (s, col, [q]) => {
        for (const n of GOOD) delete at(s, q).fx[n];
      },
    ],
    [
      'Fosso',
      'Coloca uma armadilha escondida numa casa vazia.',
      [(s, col) => empties(s, (r, c) => s.traps[r + ',' + c] !== col)],
      (s, col, [q]) => {
        s.traps[q] = col;
      },
    ],
    [
      'Campo minado',
      'Coloca duas armadilhas escondidas ao acaso no meio do tabuleiro.',
      none,
      (s, col) => {
        for (const q of shuffle(empties(s, (r) => r >= 2 && r <= 5)).slice(0, 2)) s.traps[q] = col;
      },
      {
        can: (s, col) =>
          empties(s, (r, c) => r >= 2 && r <= 5 && s.traps[r + ',' + c] !== col).length > 0,
      },
    ],
    // exército e defesa
    [
      'Exército sombrio',
      'Três recrutas na tua última linha.',
      none,
      (s, col) => spawnMany(s, col, 3, 'recruit'),
      { can: room },
    ],
    [
      'Falange',
      'Até 3 peças tuas na tua metade ganham escudo, ao acaso.',
      none,
      (s, col) => {
        for (const q of shuffle(mine((p, r) => ownHalf(p.c, r) && !has(p, 'shield'))(s, col)).slice(
          0,
          3,
        ))
          at(s, q).fx.shield = PERM;
      },
      { can: (s, col) => mine((p, r) => ownHalf(p.c, r) && !has(p, 'shield'))(s, col).length > 1 },
    ],
    [
      'Marcha forçada',
      'Todas as tuas simples avançam 1 casa, se puderem.',
      none,
      (s, col) => {
        for (const q of marchable(s, col).sort((a, b) => (a[0] - b[0]) * -fwd(col))) {
          const to = near(s, q, (r) => r === q[0] + fwd(col))[0];
          if (to) move(s, q, to);
        }
      },
      { can: (s, col) => marchable(s, col).length > 1 },
    ],
    [
      'Bênção',
      'Uma peça tua ganha escudo, fortaleza e herdeiro.',
      [mine()],
      (s, col, [q]) => {
        Object.assign(at(s, q).fx, { shield: PERM, fort: 2, heir: PERM });
      },
    ],
    [
      'Segunda oportunidade',
      'Recupera até 2 peças perdidas, na tua última linha.',
      none,
      (s, col) => {
        const P = s.pl[col],
          n = Math.min(2, P.lost, homeFree(s, col).length);
        spawnMany(s, col, n);
        P.lost -= n;
      },
      { can: (s, col) => s.pl[col].lost > 0 && room(s, col) },
    ],
    [
      'Alistamento',
      'Põe um recruta na tua última linha e compra 1 carta.',
      [homeFree],
      (s, col, [q]) => {
        spawn(s, col, q, 'recruit', PERM);
        draw(s, col);
      },
    ],
    [
      'Purificação',
      'Retira gelo, correntes e peso às tuas peças.',
      none,
      (s, col) => {
        for (const q of cursed(s, col)) for (const n of BAD) delete at(s, q).fx[n];
      },
      { can: (s, col) => cursed(s, col).length > 0 },
    ],
    // mana e cartas
    [
      'Espólio',
      'Ganhas 1 de mana por cada 3 peças que o adversário já perdeu, mais 1.',
      none,
      (s, col) => gain(s, col, 1 + Math.min(3, (s.pl[other(col)].lost / 3) | 0)),
      { can: (s, col) => s.pl[other(col)].lost >= 3 },
    ],
    [
      'Colheita',
      'Sacrifica os teus recrutas: 2 de mana e 1 carta por cada um.',
      none,
      (s, col) => {
        for (const q of mine((p) => has(p, 'recruit'))(s, col)) {
          kill(s, q[0], q[1]);
          gain(s, col, 2);
          draw(s, col);
        }
      },
      { can: (s, col) => mine((p) => has(p, 'recruit'))(s, col).length > 1 },
    ],
    ['Arquivista', 'Compra 4 cartas.', none, (s, col) => draw(s, col, 4), { can: hasDeck }],
    ['Cofre real', 'Ganhas 5 de mana.', none, (s, col) => gain(s, col, 5)],
    [
      'Ladrão de mana',
      'Roubas a mana toda ao adversário.',
      none,
      (s, col) => {
        const o = s.pl[other(col)];
        gain(s, col, o.mana);
        o.mana = 0;
      },
      { can: (s, col) => s.pl[other(col)].mana > 0 },
    ],
    [
      'Amnésia',
      'O adversário descarta 2 cartas ao acaso.',
      none,
      (s, col) => discard(s, other(col), 2),
      { can: foeHand },
    ],
    [
      'Apagão',
      'O adversário descarta 3 cartas ao acaso e tu compras 1.',
      none,
      (s, col) => {
        discard(s, other(col), 3);
        draw(s, col);
      },
      { can: (s, col) => s.pl[other(col)].hand.length > 1 },
    ],
  );
  LEGEND = [
    'Jogada dupla',
    'Raio',
    'Nevasca',
    'Milícia',
    'Detonar',
    'Reforço',
    'Clone',
    'Ressurreição',
    'Teletransporte',
    'Sacrifício',
    'Permuta',
    'Destino',
    'Golpe crítico',
    'Execução',
    'Chuva de meteoros',
    'Duelo',
    'Julgamento',
    'Roleta russa',
    'Conversão',
    'Terramoto',
    'Exército sombrio',
    'Falange',
    'Glaciar',
    'Meteoro',
    'Golpe de estado',
    'Arquivista',
    'Cofre real',
    'Marcha forçada',
    'Bênção',
    'Campo minado',
    'Segunda oportunidade',
    'Ladrão de mana',
    'Apagão',
  ];
  RARE = [
    'Peça-bomba',
    'Trégua',
    'Armadilha',
    'Investida',
    'Congelar',
    'Carteirista',
    'Paraquedista',
    'Herdeiro',
    'Formação',
    'Estandarte',
    'Estilhaçar',
    'Barricada',
    'Escudo',
    'Fortaleza',
    'Estudo',
    'Último fôlego',
    'Tudo ou nada',
    'Salto de fé',
    'Reforço incerto',
    'Dado gelado',
    'Cavalaria',
    'Sorte grande',
    'Braço de ferro',
    'Desafio',
    'Honra',
    'Ilusão',
    'Exílio',
    'Correntes',
    'Fosso',
    'Dissipar',
    'Amnésia',
    'Colheita',
    'Alistamento',
  ];
  MYTHIC = ['ADN', 'Planta-mestra', 'Espelho', 'Mímico', 'Perkeo'];
  CARDS.push(
    [
      'ADN',
      'Escolhe uma carta da tua mão: ganhas 1 cópia dela.',
      none,
      (s, col, ch) => {
        const P = s.pl[col],
          i = fromHand(P, ch);
        if (i !== undefined) toHand(P, i);
      },
      { pick: 1, can: (s, col) => s.pl[col].hand.length > 1 },
    ],
    [
      'Planta-mestra',
      'Até ao fim do combate, todas as cartas que jogares acontecem mais 1 vez. Acumula.',
      none,
      (s, col) => {
        const f = s.pl[col].fx;
        f.echo = Math.min(ECHO_CAP, (f.echo || 0) + 1);
      },
      { can: (s, col) => (s.pl[col].fx.echo || 0) < ECHO_CAP },
    ],
    [
      'Espelho',
      'Escolhe uma carta da tua mão: todas as outras tornam-se cópias dela.',
      none,
      (s, col, ch) => {
        const P = s.pl[col],
          i = fromHand(P, ch);
        if (i === undefined) return;
        P.hand = P.hand.map((c) => {
          if (baseOf(c) === baseOf(i)) return c;
          keep(P, i);
          return copyOf(i);
        });
      },
      { pick: 1, can: (s, col) => s.pl[col].hand.length > 1 },
    ],
    [
      'Mímico',
      'Neste turno, todas as cartas que jogares voltam à tua mão.',
      none,
      (s, col) => {
        s.pl[col].fx.mimic = 1;
      },
      { can: (s, col) => !s.pl[col].fx.mimic },
    ],
    [
      'Perkeo',
      'Escolhe uma carta da tua mão: ganhas 2 cópias e ela custa 0 até ao fim do combate.',
      none,
      (s, col, ch) => {
        const P = s.pl[col],
          i = fromHand(P, ch);
        if (i === undefined) return;
        toHand(P, i, i);
        (P.free ||= {})[baseOf(i)] = 1;
      },
      { pick: 1, can: (s, col) => s.pl[col].hand.length > 1 },
    ],
  );
  COST = CARDS.map((c) =>
    MYTHIC.includes(c[0]) ? 4 : LEGEND.includes(c[0]) ? 3 : RARE.includes(c[0]) ? 2 : 1,
  );
  CARDS.forEach((c, i) => {
    CARDS[-1 - i] = c;
    COST[-1 - i] = COST[i];
  });
  TIER = ['', 'Comum', 'Rara', 'Lendária', 'Mítica'];
}
