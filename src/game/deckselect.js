import { shared } from '../core/state.js';
import { $, el, hideTip, tipOn } from '../ui/ui.js';
import { cleanSeed, newRun, newSeed, persist, prog, seeded, topStake } from './save.js';
import { STAKES, maxLives } from './config.js';
import { CHALLENGES, DECKS, chipDot, devToggle, drawStakes, isOpen, randomStart } from './decks.js';
import { calm } from '../ui/fx.js';
import { CARDS, COST, idOf } from '../core/cards.js';
import { map, popup } from './map.js';
import { show } from './screens.js';
import { askLevel } from './levels.js';

export function chooseDots() {
  for (const e of $('decks').querySelectorAll('[data-deck]')) {
    const p = prog(e.dataset.deck);
    e.innerHTML = '';
    STAKES.forEach((s, k) => e.append(chipDot(k, k < p.won)));
    e.setAttribute('aria-label', `${p.won} de ${STAKES.length} fichas vencidas`);
  }
}
export function drawChallenges() {
  const box = $('challist');
  box.innerHTML = '';
  for (const [name, c] of Object.entries(CHALLENGES)) {
    const done = shared.unlocks.includes(name),
      row = el('div', 'crow' + (done ? ' done' : ''));
    row.append(el('b', '', done ? `✅ ${name}` : '🔒 Baralho escondido'), el('span', '', c.text));
    if (!done && c.goal && shared.save.started) {
      const n = Math.min(c.now(shared.save.run), c.goal),
        p = el('progress');
      p.max = c.goal;
      p.value = n;
      row.append(p, el('small', '', `${n}/${c.goal} nesta campanha`));
    }
    if (shared.devOn) row.append(devToggle(name, drawChallenges));
    box.append(row);
  }
  $('chal').hidden = false;
}
// caixa de baralho em 3D: capa com a arte, lombada e o monte de cartas em cima
function deckBox(d, open) {
  const box = el('span', 'box3d'),
    n = DECKS.indexOf(d);
  box.style.setProperty('--h', open ? (n * 67 + 28) % 360 : 0);
  const front = el('span', 'bface front');
  front.innerHTML = open ? shared.ART(d.icon) : '🔒';
  box.append(
    el('span', 'bshadow'),
    el('span', 'bface rear'),
    el('span', 'bface side'),
    el('span', 'bface lid'),
    front,
  );
  return box;
}
// a caixa segue o rato
function boxTilt(target, box) {
  target.onpointermove = (e) => {
    if (calm()) return;
    const r = target.getBoundingClientRect();
    box.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 55 - 14 + 'deg');
    box.style.setProperty('--rx', -((e.clientY - r.top) / r.height - 0.5) * 30 + 6 + 'deg');
  };
  target.onpointerleave = () => {
    box.style.removeProperty('--ry');
    box.style.removeProperty('--rx');
  };
}
function deckInfo(d) {
  const panel = $('deckinfo'),
    stage = $('distage'),
    box = deckBox(d, true);
  stage.innerHTML = '';
  stage.append(box);
  boxTilt(stage, box);
  $('diname').textContent = d.name;
  $('didesc').textContent = d.desc;
  const chips = $('dicards');
  chips.innerHTML = '';
  for (const n of d.cards || []) {
    const s = el('span', 'chip t' + COST[idOf(n)], n);
    s.tabIndex = 0;
    tipOn(s, [[n, CARDS[idOf(n)][1], n]]);
    chips.append(s);
  }
  shared.chosenStake = topStake(d.name);
  drawStakes(d);
  $('digo').onclick = () => {
    hideTip();
    askLevel(
      shared.save.level,
      (level) => {
        panel.hidden = true;
        startRun(d, level);
      },
      null,
      'Com qualquer dificuldade, cada boss dá 10 € para o blackjack e o final 50 €.',
    );
  };
  panel.hidden = false;
  if (!calm())
    box.animate(
      [
        { transform: 'rotateX(20deg) rotateY(-374deg) scale(.5)' },
        { transform: 'rotateX(6deg) rotateY(-14deg) scale(1)' },
      ],
      { duration: 800, easing: 'ease-out' },
    );
}
export function startRun(d, level) {
  const seed = cleanSeed($('seedin').value) || newSeed();
  $('seedin').value = '';
  newRun();
  shared.save.seed = seed;
  shared.save.level = level;
  const cards = d.cards ? [...d.cards] : seeded('start', randomStart);
  shared.save.stake = shared.chosenStake;
  shared.save.lives = maxLives();
  Object.assign(shared.save, {
    started: true,
    deckName: d.name,
    unlocked: cards,
    deck: [...cards],
  });
  persist();
  map();
  if (!d.cards)
    popup('O teu baralho', cards.join(' · '), null, () => {
      $('end').hidden = true;
    });
}
export function chooseDeck() {
  show('choose');
  const box = $('decks');
  box.innerHTML = '';
  DECKS.forEach((d) => {
    const wrap = el('div', 'deckwrap'),
      open = isOpen(d),
      b = deckBox(d, open),
      e = el(open ? 'button' : 'div', 'deck' + (open ? '' : ' locked'));
    box.append(wrap);
    e.append(b, el('b', '', open ? d.name : '???'));
    if (open) {
      const dots = el('span', 'dots');
      dots.dataset.deck = d.name;
      e.append(dots);
      e.onclick = () => deckInfo(d);
      boxTilt(e, b);
    } else e.append(el('small', '', CHALLENGES[d.name].text));
    wrap.append(e);
    if (shared.devOn && CHALLENGES[d.name]) wrap.append(devToggle(d.name, chooseDeck));
  });
  chooseDots();
}
