import { shared } from '../core/state.js';
import { menu, show } from './screens.js';
import { $, hideTip } from '../ui/ui.js';
import { map, nextMap, popup } from './map.js';
import { newRun, persist, saveProgress } from './save.js';
import { LIFE_PRICE, maxLives } from './config.js';
import { drawAltar, prep, shop, trade } from './rewards.js';
import { drawEditor, editPool, editor, onDone } from './editor.js';
import { saveUnlocks } from './decks.js';
import { fight, keepCopies, loseLife, overText } from './match.js';
import { drawChallenges } from './deckselect.js';
import { shuffle } from '../core/rules.js';
import { netSend } from '../online/net.js';

function settings() {
  show('settings');
  $('speed').value = shared.save.speed;
  $('level').value = shared.save.level;
  $('wipe').textContent = 'Apagar progresso';
}

// dois toques em vez de uma caixa de confirmação

// desistir a meio conta como derrota

// recarregar a meio de um combate também

// corre no arranque, chamado pelo main.js
export function init() {
  $('play').onclick = map;
  $('opts').onclick = settings;
  for (const e of document.querySelectorAll('[data-menu]')) e.onclick = menu;
  for (const e of document.querySelectorAll('[data-map]')) e.onclick = map;
  $('speed').onchange = (e) => {
    shared.save.speed = e.target.value;
    persist();
  };
  $('level').onchange = (e) => {
    shared.save.level = e.target.value;
    persist();
  };
  $('buylife').onclick = () => {
    if (shared.save.lives < maxLives() && shared.save.coins >= LIFE_PRICE) {
      shared.save.coins -= LIFE_PRICE;
      shared.save.lives++;
      persist();
      shop();
    }
  };
  $('nextmap').onclick = nextMap;
  $('mapedit').onclick = () =>
    editor(
      'O teu baralho',
      shared.save.unlocked,
      shared.save.deck,
      (d) => {
        shared.save.deck = d;
        persist();
        map();
      },
      map,
    );
  $('restart').onclick = () => {
    const b = $('restart');
    if (b.textContent !== 'Toca outra vez para recomeçar') {
      b.textContent = 'Toca outra vez para recomeçar';
      return;
    }
    newRun();
    map();
  };
  $('wipe').onclick = () => {
    const b = $('wipe');
    if (b.textContent !== 'Toca outra vez para apagar') {
      b.textContent = 'Toca outra vez para apagar';
      return;
    }
    newRun();
    shared.unlocks = [];
    saveUnlocks();
    shared.progress = {};
    saveProgress();
    b.textContent = 'Progresso apagado';
  };
  $('edit').onclick = () =>
    editor(
      'O teu baralho',
      shared.save.unlocked,
      shared.save.deck,
      (d) => {
        shared.save.deck = d;
        persist();
        prep(shared.boss);
      },
      () => prep(shared.boss),
    );
  $('edone').onclick = () => onDone([...shared.editing]);
  $('fight').onclick = fight;
  $('diback').onclick = () => {
    $('deckinfo').hidden = true;
    hideTip();
  };
  $('chalbtn').onclick = drawChallenges;
  $('chalclose').onclick = () => {
    $('chal').hidden = true;
  };
  $('aboost').onclick = () => {
    shared.boosted = !shared.boosted;
    drawAltar();
  };
  $('atrade').onclick = trade;
  $('askip').onclick = () => {
    shared.save.altar = false;
    persist();
    map();
  };
  $('erandom').onclick = () => {
    shared.editing = shuffle([...editPool]).slice(0, 15);
    drawEditor();
  };
  $('eclear').onclick = () => {
    shared.editing = [];
    drawEditor();
  };
  $('giveup').onclick = () => {
    if (shared.net) {
      const b = $('giveup');
      if (!shared.ended && b.textContent !== 'Toca outra vez para sair') {
        b.textContent = 'Toca outra vez para sair';
        return;
      }
      if (!shared.ended) netSend({ t: 'quit' });
      shared.ended = true;
      return menu();
    }
    if (!shared.vsBot || shared.boss < 0) return menu();
    if (shared.ended) return map();
    const b = $('giveup');
    if (b.textContent !== 'Perder 1 vida e sair?') {
      b.textContent = 'Perder 1 vida e sair?';
      return;
    }
    keepCopies();
    shared.ended = true;
    const over = loseLife();
    map();
    if (over) popup('Fim da aventura', overText);
  };
  shared.left = shared.save.fighting;
  if (shared.left) loseLife();
  menu();
  if (shared.left)
    popup(
      'Partida abandonada',
      'Saíste a meio de um combate, o que conta como derrota.',
      null,
      menu,
    );
}
