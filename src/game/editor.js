import { shared } from '../core/state.js';
import { show } from './screens.js';
import { $, cardEl, el } from '../ui/ui.js';
import { CARDS, COST, copyOf, idOf } from '../core/cards.js';
import { copyGroups, plural } from './match.js';

export let onDone = null;
let editMin = 10;
export let editPool;
export function editor(title, pool, current, done, cancel) {
  show('editor');
  shared.editing = [...current];
  editPool = pool;
  onDone = done;
  $('etitle').textContent = title;
  $('eback').onclick = cancel;
  drawEditor();
}
// baralhos prontos do 1x1 Poderes: 8 comuns, 5 raras e 2 lendárias cada
let PRESETS;
export function drawEditor() {
  const pre = $('presets');
  pre.innerHTML = '';
  pre.hidden = editPool.length !== CARDS.length;
  if (!pre.hidden)
    for (const [name, cards] of PRESETS) {
      const b = el(
        'button',
        cards.every((n) => shared.editing.includes(n)) && shared.editing.length === cards.length
          ? 'main'
          : '',
        name,
      );
      b.onclick = () => {
        shared.editing = [...cards];
        drawEditor();
      };
      pre.append(b);
    }
  const mine_ =
      onDone && shared.boss >= 0 && !$('editor').hidden && editPool === shared.save.unlocked,
    extra = mine_ ? shared.editing.filter((n) => shared.save.buffs[n] === 'negativa').length : 0;
  $('ecount').textContent =
    `${shared.editing.length - extra}/15 escolhidas${extra ? ` + ${extra} negativa${extra > 1 ? 's' : ''}` : ''}${mine_ && shared.save.copies.length ? ' + ' + plural(shared.save.copies.length) : ''} (mínimo 10) · toca numa carta para a pôr ou tirar`;
  $('edone').disabled = shared.editing.length < 10;
  const box = $('pool');
  box.innerHTML = '';
  let tier = 0;
  if (mine_ && shared.save.copies.length) {
    box.append(el('h3', '', 'Cópias — ficam até ao fim da run'));
    for (const [n, k] of copyGroups()) {
      const w = el('div', 'copywrap'),
        c = cardEl(copyOf(idOf(n)), shared.save.buffs[n]);
      c.tabIndex = -1;
      w.append(c);
      if (k > 1) w.append(el('b', 'times', '×' + k));
      box.append(w);
    }
  }
  editPool
    .map(idOf)
    .sort((a, b) => COST[a] - COST[b])
    .forEach((i) => {
      if (COST[i] !== tier) {
        tier = COST[i];
        box.append(
          el(
            'h3',
            '',
            `${['', 'Comuns', 'Raras', 'Lendárias', 'Míticas'][tier]} — ${tier} de mana`,
          ),
        );
      }
      const n = CARDS[i][0],
        buff = editPool === shared.save.unlocked ? shared.save.buffs[n] : null,
        e = cardEl(i, buff);
      if (shared.editing.includes(n)) e.classList.add('on');
      else e.disabled = buff !== 'negativa' && shared.editing.length - extra >= 15;
      e.onclick = () => {
        shared.editing = shared.editing.includes(n)
          ? shared.editing.filter((x) => x !== n)
          : [...shared.editing, n];
        drawEditor();
      };
      box.append(e);
    });
}

// corre no arranque, chamado pelo main.js
export function init() {
  shared.editing = [];
  editPool = [];
  PRESETS = [
    [
      '🛡️ Muralha',
      [
        'Moeda da sorte',
        'Herança',
        'Tributo',
        'Desarmar',
        'Muralha',
        'Retirada',
        'Recuo tático',
        'Investimento',
        'Escudo',
        'Fortaleza',
        'Formação',
        'Herdeiro',
        'Peça-bomba',
        'Falange',
        'Detonar',
      ],
    ],
    [
      '🪖 Exército',
      [
        'Recruta',
        'Treino',
        'Investimento',
        'Cara ou coroa',
        'Salto em frente',
        'Retirada',
        'Passo lateral',
        'Oferenda',
        'Alistamento',
        'Cavalaria',
        'Estandarte',
        'Colheita',
        'Último fôlego',
        'Milícia',
        'Exército sombrio',
      ],
    ],
    [
      '❄️ Gelo',
      [
        'Dreno',
        'Empurrão',
        'Puxão',
        'Desarmar',
        'Peso de chumbo',
        'Moeda viciada',
        'Purificação',
        'Investimento',
        'Congelar',
        'Dado gelado',
        'Estilhaçar',
        'Correntes',
        'Armadilha',
        'Glaciar',
        'Raio',
      ],
    ],
    [
      '⚔️ Assalto',
      [
        'Saque',
        'Salto fantasma',
        'Escolha livre',
        'Recuo tático',
        'Passo lateral',
        'Espólio',
        'Investimento',
        'Destronar',
        'Investida',
        'Exílio',
        'Paraquedista',
        'Estudo',
        'Desafio',
        'Jogada dupla',
        'Golpe crítico',
      ],
    ],
    [
      '🎲 Sorte',
      [
        'Aposta',
        'Biblioteca',
        'Cara ou coroa',
        'Dado de mana',
        'Dobro ou nada',
        'Moeda da sorte',
        'Lance de sorte',
        'Rendição',
        'Honra',
        'Cavalaria',
        'Reforço incerto',
        'Tudo ou nada',
        'Braço de ferro',
        'Duelo',
        'Execução',
      ],
    ],
  ];
}
