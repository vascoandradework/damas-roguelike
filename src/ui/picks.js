import { shared } from '../core/state.js';
import { bossCard, map, sample, stats } from '../game/map.js';
import { persist } from '../game/save.js';
import { BUFFS, FINAL_ODDS, MID_ODDS, NO_BUFF, buffFits, rollBuff } from '../core/buffs.js';
import { MYTHIC, TIER, idOf } from '../core/cards.js';
import { locked } from '../game/rewards.js';
import { $, cardEl, el } from './ui.js';
import { calm } from './fx.js';

/* recompensas com buff: boss marcado a meio do mapa (buff para uma carta tua) e boss final (3 cartas novas) */
export function markBuffNode() {
  const M = shared.save.map;
  if (!M || M.some((row) => row.some((n) => n.buff !== undefined))) return;
  const list = M.flatMap((row, r) =>
    r >= 3 && r <= 6
      ? row
          .map((n, i) => ({ n, id: `${r}-${i}` }))
          .filter((x) => x.n.type === 'boss' && !shared.save.path.includes(x.id))
      : [],
  );
  if (list.length) {
    sample(list).n.buff = true;
    persist();
  }
}
const freeCards = (id) =>
  shared.save.unlocked.filter((n) => !shared.save.buffs[n] && buffFits(id, idOf(n)));
export function buffOffer() {
  const got = [];
  for (let k = 0; k < 3; k++) {
    const id = rollBuff(MID_ODDS, [
      ...got,
      ...Object.keys(BUFFS).filter((x) => !freeCards(x).length),
    ]);
    if (id) got.push(id);
  }
  return got.length ? { type: 'buff', options: got } : null;
}
export function cardOffer() {
  let left = locked();
  const names = [];
  while (names.length < 3 && left.length) {
    const n = bossCard(left);
    names.push(n);
    left = left.filter((x) => x !== n);
  }
  const used = [],
    options = names.map((n) => {
      if (Math.random() * 100 < NO_BUFF) return { n, buff: null };
      for (let k = 0; k < 40; k++) {
        const id = rollBuff(FINAL_ODDS, used);
        if (id && buffFits(id, idOf(n))) {
          used.push(id);
          return { n, buff: id };
        }
      }
      return { n, buff: null };
    });
  const free = MYTHIC.filter((n) => !shared.save.unlocked.includes(n));
  if (free.length && Math.random() * 100 < 3)
    options[(Math.random() * Math.max(1, options.length)) | 0] = { n: sample(free), buff: null };
  return options.length ? { type: 'cards', options } : null;
}
// resumo curto para o ecrã de escolha
const SHORT = {
  polida: '−1 mana',
  reciclada: 'Volta ao baralho',
  madrugadora: 'Na mão inicial',
  curiosa: '+1 carta',
  dourada: '+10 moedas',
  trevo: 'Mais sorte',
  blindada: '+ escudo',
  gelida: '+ congela 1',
  vampira: 'Rouba 1 mana',
  ladra: 'Rouba 1 carta',
  negativa: 'Fora do limite',
  eco: 'Jogas 2 vezes',
  fantasma: 'Grátis 1 vez',
  recrutadora: '+1 peça',
  holografica: 'Efeito a dobrar',
};
export function showPick(chosen) {
  let box = $('pick');
  if (!box) {
    box = el('div', '');
    box.id = 'pick';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    document.body.append(box);
  }
  const p = shared.save.pick;
  box.innerHTML = '';
  box.hidden = !p;
  if (!p) return;
  const done = () => {
    shared.save.pick = null;
    persist();
    box.hidden = true;
    stats();
    map();
  };
  const row = el('div', 'pickrow');
  if (p.type === 'cards') {
    box.append(el('h2', '', '👑 Escolhe 1 carta'));
    for (const { n, buff } of p.options) {
      const w = el('div', 'ware'),
        c = cardEl(idOf(n), buff),
        b = el('button', 'buy', 'Escolher');
      b.onclick = c.onclick = () => {
        if (!shared.save.pick) return;
        if (!shared.save.unlocked.includes(n)) shared.save.unlocked.push(n);
        if (buff) shared.save.buffs[n] = buff;
        done();
      };
      w.append(
        c,
        el('b', 'buffdesc', buff ? `${BUFFS[buff][1]} ${BUFFS[buff][0]}` : 'Sem buff'),
        b,
      );
      row.append(w);
    }
    box.append(row);
  } else if (!chosen) {
    box.append(el('h2', '', '✨ Escolhe 1 buff'));
    p.options.forEach((id, k) => {
      const [name, icon, r, desc] = BUFFS[id],
        b = el('button', 'bufftile r' + r),
        card = el('span', 'bcard bx-' + id),
        fx = el('span', 'edition');
      b.setAttribute('aria-label', `${name}, ${TIER[r]}: ${desc}`);
      card.style.animationDelay = k * 0.18 + 's';
      card.append(el('span', 'bicon', icon), fx);
      b.append(card, el('b', '', name), el('small', '', SHORT[id]));
      b.onpointermove = (e) => {
        if (calm()) return;
        const q = b.getBoundingClientRect();
        card.style.setProperty('--ry', ((e.clientX - q.left) / q.width - 0.5) * 50 + 'deg');
        card.style.setProperty('--rx', -((e.clientY - q.top) / q.height - 0.5) * 34 + 'deg');
      };
      b.onpointerleave = () => {
        card.style.removeProperty('--ry');
        card.style.removeProperty('--rx');
      };
      b.onclick = () => showPick(id);
      row.append(b);
    });
    box.append(row);
  } else {
    const [name, icon, , desc] = BUFFS[chosen];
    box.append(el('h2', '', `${icon} ${name}: escolhe a carta`), el('p', '', desc));
    for (const n of freeCards(chosen)) {
      const c = cardEl(idOf(n));
      c.onclick = () => {
        if (!shared.save.pick) return;
        shared.save.buffs[n] = chosen;
        done();
      };
      row.append(c);
    }
    const back = el('button', 'big', '← Voltar aos buffs');
    back.onclick = () => showPick();
    box.append(back, row);
  }
}
