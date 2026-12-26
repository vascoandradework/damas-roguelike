import { shared } from '../core/state.js';
import { shuffle } from '../core/rules.js';
import { CARDS } from '../core/cards.js';
import { won } from './map.js';
import { prog, saveProgress, topStake } from './save.js';
import { STAKES, stake } from './config.js';
import { $, el } from '../ui/ui.js';
import { unlockFx } from '../ui/fx.js';
import { chooseDots } from './deckselect.js';

// baralhos iniciais; o primeiro é sorteado
export const DECKS = [
  {
    name: 'Sorte',
    icon: 'Reciclar',
    desc: '15 cartas ao acaso de todo o jogo, de qualquer raridade.',
    cards: null,
  },
  {
    name: 'Legião',
    icon: 'Milícia',
    desc: 'Exército: enche o tabuleiro de peças novas.',
    cards: [
      'Recruta',
      'Alistamento',
      'Treino',
      'Herança',
      'Oferenda',
      'Investimento',
      'Salto em frente',
      'Último fôlego',
      'Paraquedista',
      'Herdeiro',
      'Estandarte',
      'Reforço incerto',
      'Cavalaria',
      'Milícia',
      'Reforço',
    ],
  },
  {
    name: 'Muralha de Ferro',
    icon: 'Escudo',
    desc: 'Defesa: protege as tuas peças e trava o adversário.',
    cards: [
      'Muralha',
      'Herança',
      'Desarmar',
      'Retirada',
      'Purificação',
      'Rendição',
      'Escudo',
      'Fortaleza',
      'Trégua',
      'Barricada',
      'Formação',
      'Herdeiro',
      'Honra',
      'Falange',
      'Bênção',
    ],
  },
  {
    name: 'Lâmina',
    icon: 'Investida',
    desc: 'Ataque: força capturas e destrói peças.',
    cards: [
      'Recuo tático',
      'Salto fantasma',
      'Sangue-frio',
      'Escolha livre',
      'Saque',
      'Puxão',
      'Empurrão',
      'Salto em frente',
      'Espólio',
      'Investida',
      'Desafio',
      'Raio',
      'Jogada dupla',
      'Golpe crítico',
      'Sacrifício',
    ],
  },
  {
    name: 'Miragem',
    icon: 'Teletransporte',
    desc: 'Movimento: as peças aparecem onde ninguém espera.',
    cards: [
      'Troca',
      'Passo lateral',
      'Salto em frente',
      'Salto fantasma',
      'Retirada',
      'Recuo tático',
      'Empurrão',
      'Puxão',
      'Ilusão',
      'Exílio',
      'Salto de fé',
      'Teletransporte',
      'Permuta',
      'Jogada dupla',
      'Marcha forçada',
    ],
  },
  {
    name: 'Inverno',
    icon: 'Nevasca',
    desc: 'Controlo: congela o adversário e estilhaça-o.',
    cards: [
      'Desarmar',
      'Peso de chumbo',
      'Moeda viciada',
      'Destronar',
      'Dreno',
      'Investimento',
      'Congelar',
      'Estilhaçar',
      'Dado gelado',
      'Correntes',
      'Trégua',
      'Dissipar',
      'Nevasca',
      'Glaciar',
      'Golpe de estado',
    ],
  },
  {
    name: 'Casino',
    icon: 'Tudo ou nada',
    desc: 'Gambling: moedas, dados e pedra-papel-tesoura.',
    cards: [
      'Cara ou coroa',
      'Moeda da sorte',
      'Dobro ou nada',
      'Moeda viciada',
      'Dado de mana',
      'Lance de sorte',
      'Aposta',
      'Tudo ou nada',
      'Salto de fé',
      'Sorte grande',
      'Reforço incerto',
      'Desafio',
      'Golpe crítico',
      'Execução',
      'Duelo',
    ],
  },
  {
    name: 'Alquimia',
    icon: 'Detonar',
    desc: 'Ciladas: bombas, armadilhas e explosões.',
    cards: [
      'Muralha',
      'Herança',
      'Oferenda',
      'Tributo',
      'Puxão',
      'Empurrão',
      'Peça-bomba',
      'Armadilha',
      'Fosso',
      'Barricada',
      'Herdeiro',
      'Detonar',
      'Campo minado',
      'Meteoro',
      'Exército sombrio',
    ],
  },
  {
    name: 'Ladrão',
    icon: 'Ladrão de mana',
    desc: 'Roubo: tira mana e cartas ao adversário.',
    cards: [
      'Dreno',
      'Aposta',
      'Saque',
      'Espólio',
      'Investimento',
      'Sangue-frio',
      'Carteirista',
      'Braço de ferro',
      'Amnésia',
      'Estudo',
      'Ladrão de mana',
      'Apagão',
      'Julgamento',
      'Conversão',
      'Raio',
    ],
  },
  {
    name: 'Oráculo',
    icon: 'Arquivista',
    desc: 'Saber: muitas cartas e muita mana para as jogar.',
    cards: [
      'Investimento',
      'Biblioteca',
      'Dobro ou nada',
      'Cara ou coroa',
      'Dado de mana',
      'Reciclar',
      'Oferenda',
      'Estudo',
      'Colheita',
      'Tudo ou nada',
      'Sorte grande',
      'Arquivista',
      'Cofre real',
      'Jogada dupla',
      'Ressurreição',
    ],
  },
  {
    name: 'Cataclismo',
    icon: 'Chuva de meteoros',
    desc: 'Destruição: só as cartas mais devastadoras.',
    cards: [
      'Investimento',
      'Saque',
      'Cara ou coroa',
      'Dado de mana',
      'Desarmar',
      'Estudo',
      'Chuva de meteoros',
      'Meteoro',
      'Terramoto',
      'Execução',
      'Roleta russa',
      'Duelo',
      'Destino',
      'Golpe de estado',
      'Raio',
    ],
  },
];
export const randomStart = () => shuffle(CARDS.map((c) => c[0])).slice(0, 15);
// desafios: contam dentro de uma campanha; o desbloqueio fica para sempre
export const CHALLENGES = {
  Legião: { text: 'Vence 2 combates.', goal: 2, now: (r) => r.wins },
  'Muralha de Ferro': { text: 'Vence um combate perdendo no máximo 4 peças.' },
  Lâmina: { text: 'Elimina 50 peças inimigas.', goal: 50, now: (r) => r.caps },
  Miragem: { text: 'Joga 30 cartas.', goal: 30, now: (r) => r.cards },
  Inverno: { text: 'Vence 7 combates.', goal: 7, now: (r) => r.wins },
  Casino: {
    text: 'Joga 20 cartas de sorte (moeda, dado ou pedra-papel-tesoura).',
    goal: 20,
    now: (r) => r.luck || 0,
  },
  Alquimia: {
    text: 'Termina um combate com 300 moedas ou mais.',
    goal: 300,
    now: () => shared.save.coins,
  },
  Ladrão: {
    text: 'Vence 7 combates sem perder nenhuma vida.',
    goal: 7,
    now: (r) => (r.hurt ? 0 : r.wins),
  },
  Oráculo: { text: 'Conclui o mapa 2.' },
  Cataclismo: { text: 'Conclui o mapa 3.' },
};

export const saveUnlocks = () => {
  try {
    localStorage.setItem('damas-unlocks2', JSON.stringify(shared.unlocks));
  } catch {}
};
export const isOpen = (d) => !CHALLENGES[d.name] || shared.unlocks.includes(d.name);
// chamado no fim de cada combate; devolve os baralhos acabados de desbloquear
export function trackRun(res) {
  const r = shared.save.run,
    w = res === 'w';
  r.cards = (r.cards || 0) + shared.S.pl.w.played.length;
  r.luck = (r.luck || 0) + shared.S.pl.w.played.filter((i) => CARDS[i][4]?.game).length;
  r.caps += shared.S.pl.b.lost;
  if (w) r.wins++;
  if (res === 'b') r.hurt = true;
  const met = {
    'Muralha de Ferro': w && shared.S.pl.w.lost <= 4,
    Oráculo: w && won() && shared.save.act >= 2,
    Cataclismo: w && won() && shared.save.act >= 3,
  };
  const got = Object.entries(CHALLENGES)
    .filter(([n, c]) => !shared.unlocks.includes(n) && (c.goal ? c.now(r) >= c.goal : met[n]))
    .map(([n]) => n);
  if (got.length) {
    shared.unlocks.push(...got);
    saveUnlocks();
  }
  return got;
}
// progresso do baralho em uso, depois de um combate ganho
export function trackDeck() {
  if (!DECKS.some((d) => d.name === shared.save.deckName)) return '';
  const p = prog(shared.save.deckName);
  p.wins++;
  p.best = Math.max(p.best, shared.save.act);
  let note = '';
  if (shared.save.act === 1 && won() && stake() > p.won) {
    p.won = stake();
    note =
      stake() < STAKES.length
        ? ` Ficha ${STAKES[stake()][0]} desbloqueada para ${shared.save.deckName}!`
        : ` Completaste todas as fichas de ${shared.save.deckName}!`;
  }
  saveProgress();
  return note;
}
export const chipDot = (k, on) => {
  const s = el('i', 'pchip' + (on ? ' on' : '') + (k === 7 ? ' demon' : ''));
  s.style.setProperty('--p', STAKES[k][1]);
  return s;
};

export function devToggle(name, redraw) {
  const b = el(
    'button',
    'devlock',
    shared.unlocks.includes(name) ? '🛠 Bloquear (dev)' : '🛠 Desbloquear (dev)',
  );
  b.onclick = () => {
    const had = shared.unlocks.includes(name);
    shared.unlocks = had ? shared.unlocks.filter((n) => n !== name) : [...shared.unlocks, name];
    saveUnlocks();
    redraw();
    if (!had) unlockFx([name]);
  };
  return b;
}
function devStakes(d) {
  const dev = $('ddev');
  dev.innerHTML = '';
  if (!shared.devOn) return;
  const p = prog(d.name);
  for (const [label, step] of [
    ['🛠 − ficha (dev)', -1],
    ['🛠 + ficha (dev)', 1],
  ]) {
    const b = el('button', 'devlock', label);
    b.onclick = () => {
      p.won = Math.max(0, Math.min(STAKES.length, p.won + step));
      saveProgress();
      shared.chosenStake = topStake(d.name);
      drawStakes(d);
      chooseDots();
    };
    dev.append(b);
  }
}
export function drawStakes(d) {
  const p = prog(d.name),
    top = topStake(d.name),
    box = $('dstakes');
  box.innerHTML = '';
  STAKES.forEach(([name], k) => {
    const open = k < top,
      b = el('button', 'stake' + (k + 1 === shared.chosenStake ? ' sel' : ''));
    b.disabled = !open;
    b.append(chipDot(k, open), el('small', '', open ? name : '🔒'));
    b.setAttribute('aria-pressed', k + 1 === shared.chosenStake);
    b.setAttribute(
      'aria-label',
      `Ficha ${name}${p.won > k ? ', vencida' : open ? '' : ', bloqueada'}`,
    );
    if (p.won > k) b.append(el('em', '', '✓'));
    b.onclick = () => {
      shared.chosenStake = k + 1;
      drawStakes(d);
    };
    box.append(b);
  });
  $('drules').innerHTML = '';
  const rules = STAKES.slice(1, shared.chosenStake).map((s) => s[2]);
  for (const r of rules.length ? rules : [STAKES[0][2]]) $('drules').append(el('li', '', r));
  $('drecord').textContent =
    `Fichas ${p.won}/${STAKES.length} · Combates ganhos ${p.wins} · Melhor mapa ${p.best || '—'}`;
  devStakes(d);
}
// pontos nas caixas do ecrã de escolha

// corre no arranque, chamado pelo main.js
export function init() {
  shared.unlocks = [];
  try {
    shared.unlocks = JSON.parse(localStorage.getItem('damas-unlocks2')).filter(
      (n) => CHALLENGES[n],
    );
  } catch {}
  shared.chosenStake = 1;
  shared.devOn = false;
  try {
    shared.devOn = localStorage.getItem('damas-dev') === '1';
  } catch {}
}
