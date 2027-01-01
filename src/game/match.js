import { shared } from '../core/state.js';
import { $, NAME, cover, el, histCount, render } from '../ui/ui.js';
import { here, newRun, persist, seeded } from './save.js';
import { arrive, coinsFor, manaFor, nodeAt, popup, stats, unlock, won } from './map.js';
import { drawAltar, shop } from './rewards.js';
import { menu, show } from './screens.js';
import { bossPay, botPay, earn } from './wallet.js';
import { BOSSES, stake } from './config.js';
import { draw, newGame, shuffle } from '../core/rules.js';
import { CARDS, copyOf, idOf, poolNames } from '../core/cards.js';
import { setupBuffs } from '../core/buffs.js';
import { editor } from './editor.js';
import { heartFx, outcomeFx, unlockFx } from '../ui/fx.js';
import { buffOffer, cardOffer } from '../ui/picks.js';
import { endRanked, rankNote } from '../online/ranking.js';
import { trackDeck, trackRun } from './decks.js';

export let matchNo = 0;

// modo dev: dois cliques nas moedas para escrever o valor

export function start() {
  matchNo++;
  shared.shot = null;
  shared.counts = null;
  shared.playLog = [];
  histCount();
  $('giveup').textContent = 'Sair da partida';
  document.body.classList.toggle('classic', shared.classic);
  devButtons();
  $('hand').innerHTML = '';
  shared.log = '';
  shared.flipped = false;
  shared.path = [];
  shared.card = null;
  shared.ended = false;
  show('match');
}
export function fight() {
  const b = BOSSES[shared.boss];
  shared.vsBot = true;
  shared.foeName = b.name;
  shared.level = shared.save.level;
  // a mesma seed dá a mesma ordem das cartas; muda se perderes uma vida e voltares a tentar
  seeded(`fight${here()}:${shared.save.lives}`, () => {
    shared.S = newGame(
      [...shared.save.deck.map(idOf), ...shared.save.copies.map((n) => copyOf(idOf(n)))],
      b.deck.map(idOf),
    );
    setupBuffs(shared.S, shared.save.buffs);
  });
  shared.S.pl.b.mana = manaFor(shared.boss);
  if (stake() >= 6) draw(shared.S, 'b');
  if (stake() >= 7) shared.S.pl.w.mana = 0;
  shared.save.fighting = true;
  persist();
  start();
  render();
}
// duelo local: os dois escolhem entre todas as cartas
export function duel() {
  shared.classic = false;
  const all = CARDS.map((c) => c[0]),
    rnd = () => shuffle(poolNames()).slice(0, 15);
  editor(
    'Baralho das Brancas',
    all,
    rnd(),
    (w) =>
      editor(
        'Baralho das Pretas',
        all,
        rnd(),
        (b) => {
          shared.vsBot = false;
          shared.boss = -1;
          shared.S = newGame(w.map(idOf), b.map(idOf));
          start();
          $('stats').hidden = true;
          cover();
        },
        menu,
      ),
    menu,
  );
}
export function loseLife() {
  heartFx();
  shared.save.run.hurt = true;
  shared.save.lives--;
  shared.save.fighting = false;
  if (shared.save.lives > 0) {
    persist();
    return false;
  }
  newRun();
  return true;
}
export const overText = 'Ficaste sem vidas. Escolhe um baralho e começa uma campanha nova.';
// as cópias feitas num combate ficam no baralho até ao fim da run (até 60, para o jogo não encravar)
const COPY_CAP = 60;
export function keepCopies() {
  shared.save.copies = [
    ...shared.save.copies,
    ...(shared.S.pl.w.made || []).map((i) => CARDS[i][0]),
  ].slice(0, COPY_CAP);
  shared.S.pl.w.made = [];
}
// cópias agrupadas: [nome, quantas]
export const copyGroups = () =>
  Object.entries(shared.save.copies.reduce((o, n) => ((o[n] = (o[n] || 0) + 1), o), {}));
export const plural = (n) => (n === 1 ? '1 cópia' : `${n} cópias`);
export function finish(res) {
  if (shared.ended) return;
  shared.ended = true;
  shared.lastEnd = { no: matchNo, res };
  const mine = shared.net ? shared.net.color : shared.vsBot ? 'w' : null;
  const rated = shared.net?.rated;
  endRanked(rated, res === 'draw' ? 0.5 : res === mine ? 1 : 0);
  const kind = res === 'draw' ? 'draw' : !mine || res === mine ? 'win' : 'lose';
  let got = [];
  const then = (...a) =>
    outcomeFx(kind, !mine && res !== 'draw' ? `Vitória das ${NAME[res]}` : null)
      .then(() => unlockFx(got))
      .then(() => popup(...a));
  if (!shared.vsBot || shared.boss < 0)
    return then(
      res === 'draw'
        ? 'Empate'
        : !mine
          ? `Vitória das ${NAME[res]}`
          : res === mine
            ? 'Vitória!'
            : 'Derrota',
      // só as Damas Clássicas: no 1x1 Poderes escolhem-se as cartas todas
      shared.vsBot && shared.classic && res === 'w' ? earn(botPay(shared.level)) : rankNote(rated),
      null,
      menu,
    );
  keepCopies();
  const b = BOSSES[shared.boss];
  if (res === 'w') {
    shared.save.fighting = false;
    shared.save.coins += coinsFor(shared.boss);
    arrive(shared.nodeId);
    const node = shared.nodeId ? nodeAt(shared.nodeId) : {},
      gold = shared.S.pl.w.gold ? 10 : 0;
    shared.save.coins += gold;
    shared.save.pick = seeded('pick' + here(), () =>
      node.buff ? buffOffer() : b.final ? cardOffer() : null,
    );
    const reward = shared.save.pick ? null : seeded('win' + here(), () => unlock(b.deck));
    got = trackRun(res);
    const chip = trackDeck();
    persist();
    return then(
      won() ? `Mapa ${shared.save.act} concluído!` : 'Vitória!',
      `Derrotaste ${b.name}: +${coinsFor(shared.boss)} moedas.` +
        (gold ? ' Carta dourada: +10.' : '') +
        ` ${earn(bossPay(b))}` +
        chip +
        (reward ? ' E uma carta nova:' : shared.save.pick ? ' Agora escolhe a recompensa.' : ''),
      reward,
    );
  }
  got = trackRun(res);
  if (res === 'draw') {
    shared.save.fighting = false;
    persist();
    return then('Empate', 'Não perdes vida. Podes tentar outra vez.');
  }
  if (loseLife()) return then('Fim da aventura', overText);
  then('Derrota', `Perdeste 1 vida. Restam ${shared.save.lives}.`);
}
function devButtons() {
  $('devwin').hidden = $('devlose').hidden = !(shared.devOn && shared.vsBot && !shared.net);
}

// corre no arranque, chamado pelo main.js
export function init() {
  shared.lastEnd = null;
  $('coins').ondblclick = () => {
    if (!shared.devOn || $('coinsin')) return;
    const c = $('coins'),
      i = el('input', '');
    i.id = 'coinsin';
    i.type = 'number';
    i.min = 0;
    i.max = 999999;
    i.inputMode = 'numeric';
    i.value = shared.save.coins;
    i.setAttribute('aria-label', 'Moedas (dev)');
    let done = false;
    const close = (ok) => {
      if (done) return;
      done = true;
      const v = Math.floor(Number(i.value));
      i.remove();
      c.hidden = false;
      if (ok && shared.devOn && i.value !== '' && v >= 0) {
        shared.save.coins = Math.min(v, 999999);
        persist();
        stats();
        if (!$('shop').hidden) shop();
        if (!$('altar').hidden && !$('apick').hidden) drawAltar();
      }
    };
    i.onkeydown = (e) => {
      if (e.key === 'Enter') close(true);
      else if (e.key === 'Escape') close(false);
    };
    i.onblur = () => close(true);
    c.hidden = true;
    c.after(i);
    i.focus();
    i.select();
  };
  $('devwin').onclick = () => {
    if (!shared.devOn || !shared.vsBot || shared.net || shared.ended) return;
    shared.gen++;
    finish('w');
  };
  $('devlose').onclick = () => {
    if (!shared.devOn || !shared.vsBot || shared.net || shared.ended) return;
    shared.gen++;
    finish('b');
  };
}
