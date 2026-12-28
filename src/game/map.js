import { shared } from '../core/state.js';
import { shuffle } from '../core/rules.js';
import { BOSSES, STAKES, maxLives, randomFinal, stake } from './config.js';
import { firstBoss, here, persist, seeded } from './save.js';
import { markBuffNode, showPick } from '../ui/picks.js';
import { $, cardEl, el } from '../ui/ui.js';
import { chooseDeck } from './deckselect.js';
import { altar, altarRoll, chest, locked, prep, shop } from './rewards.js';
import { show, wideMap } from './screens.js';
import { levelName } from '../core/levels.js';
import { CARDS, COST, idOf, poolNames } from '../core/cards.js';
import { endFx } from '../ui/fx.js';

// cada mapa é gerado ao acaso: linhas de baixo para cima; next = índices na linha de cima
export const sample = (l) => l[(Math.random() * l.length) | 0],
  jitter = (n) => (Math.random() * 2 - 1) * n;
function makeMap(act) {
  const plan = ['start', 'boss', 'spot', 'mix', 'spot', 'one', 'mix', 'boss', 'spot', 'final'];
  let bag = [];
  const boss_ = () => {
    if (!bag.length) bag = shuffle([0, 1, 2, 3, 4, 5, 6, 8]);
    return { type: 'boss', boss: bag.pop() };
  };
  const spots = (n) =>
    shuffle(['chest', 'shop', 'heart'])
      .slice(0, n)
      .map((type) => ({ type }));
  const rows = plan.map((kind) => {
    if (kind === 'start') return [{ type: 'boss', boss: 0 }];
    if (kind === 'final') return [{ type: 'boss', boss: randomFinal(), rnd: true }];
    if (kind === 'one') return [boss_()];
    const n = sample([2, 3]);
    if (kind === 'boss') return Array.from({ length: n }, boss_);
    if (kind === 'spot') return spots(n);
    return shuffle([boss_(), ...spots(n - 1)]);
  });
  rows.forEach((row, r) => {
    const spread = row.length === 1 ? 16 : row.length === 2 ? 11 : 3.5;
    row.forEach((n, i) => {
      n.x = ((i + 0.5) / row.length) * 100 + jitter(spread);
      n.y = Math.round(jitter(30));
      n.next = [];
    });
    if (!r) return;
    // ligações em escada: todos os pontos ficam ligados e os caminhos não se cruzam
    const low = rows[r - 1];
    let i = 0,
      j = 0;
    low[0].next.push(0);
    while (i < low.length - 1 || j < row.length - 1) {
      const up = j < row.length - 1,
        side = i < low.length - 1,
        m = Math.random();
      if (up && side && m < 0.5) {
        i++;
        j++;
      } else if (up && (!side || m < 0.75)) j++;
      else i++;
      low[i].next.push(j);
    }
  });
  addAltar(rows);
  return rows;
}
// exatamente um Altar da Sorte por mapa, já visitado ou ainda ao alcance
function addAltar(rows, at, done = []) {
  let open = new Set(rows.flatMap((row, r) => row.map((n, i) => `${r}-${i}`)));
  if (at) {
    open = new Set();
    let next = [at];
    while (next.length) {
      const [r, i] = next.pop().split('-').map(Number);
      for (const j of rows[r][i].next) {
        const id = `${r + 1}-${j}`;
        if (!open.has(id)) {
          open.add(id);
          next.push(id);
        }
      }
    }
  }
  const all = rows.flatMap((row, r) => row.map((n, i) => ({ n, r, id: `${r}-${i}` })));
  if (all.some((a) => a.n.type === 'altar' && (open.has(a.id) || done.includes(a.id)))) return;
  // de preferência um ponto especial; se já não houver, o lugar de um boss (nunca o primeiro nem o final)
  const free = all.filter((a) => open.has(a.id) && a.r > 0 && a.r < rows.length - 1);
  const spots = free.filter((a) => a.n.type !== 'boss'),
    pick = spots.length ? spots : free;
  if (!pick.length) return;
  for (const a of all) if (a.n.type === 'altar') a.n.type = 'heart';
  const n = sample(pick).n;
  n.type = 'altar';
  delete n.boss;
}
export const nodeAt = (id) => {
  const [r, i] = id.split('-').map(Number);
  return shared.save.map[r][i];
};
function ensureMap() {
  if (!shared.save.map) {
    shared.save.map = seeded('map' + shared.save.act, () => makeMap(shared.save.act));
    shared.save.at = null;
    shared.save.path = [];
    shared.save.offers = {};
    persist();
  }
  // mapas guardados antes das regras novas: primeiro boss e boss final
  const first = shared.save.map[0][0],
    last = shared.save.map[shared.save.map.length - 1][0];
  if (!shared.save.path.includes('0-0')) first.boss = 0;
  if (!last.rnd && !shared.save.path.includes(`${shared.save.map.length - 1}-0`)) {
    last.boss = randomFinal();
    last.rnd = true;
  }
  // mapas guardados antes do altar existir
  seeded('altarmap' + shared.save.act, () =>
    addAltar(shared.save.map, shared.save.at, shared.save.path),
  );
  seeded('mark' + shared.save.act, markBuffNode);
  persist();
}
function available() {
  if (!shared.save.at) return ['0-0'];
  const r = +shared.save.at.split('-')[0];
  return nodeAt(shared.save.at).next.map((i) => `${r + 1}-${i}`);
}
// recompensa por boss, conforme a dificuldade (mana com que começa e força do baralho)
const COINS = [25, 30, 30, 40, 45, 45, 50, 75, 45];
export const coinsFor = (i) =>
  Math.round(
    ((BOSSES[i].final ? 75 : COINS[i]) + 10 * (shared.save.act - 1)) * (stake() >= 3 ? 0.75 : 1),
  );
export const manaFor = (i) =>
  BOSSES[i].mana -
  (firstBoss(i) ? 1 : 0) +
  Math.floor((shared.save.act - 1) / 2) +
  (stake() >= 2 ? 1 : 0);
const SPOTS = {
  altar: ['Altar da Sorte', 'Troca cartas'],
  chest: ['Baú', 'Uma carta ao acaso'],
  shop: ['Loja', 'Gasta as tuas moedas'],
  heart: ['Fonte', '+1 vida'],
};
const ICONS = {
  altar:
    '<svg viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#3b1d5e"/><ellipse cx="32" cy="30" rx="26" ry="20" fill="#8b4fd0" opacity=".45"/><path d="M12 58H52V52H47V42H50V36H14V42H17V52H12Z" fill="#b9b3c9" stroke="#f7f3ea" stroke-width="2" stroke-linejoin="round"/><path d="M28 42L32 39L36 42L32 49Z" fill="#59e0ff"/><g stroke="#f7f3ea" stroke-width="2"><rect x="15" y="10" width="14" height="20" rx="2" fill="#4a8fe0" transform="rotate(-14 22 20)"/><rect x="35" y="10" width="14" height="20" rx="2" fill="#e8b020" transform="rotate(14 42 20)"/></g><path d="M25 8Q32 2 39 8M39 8L33.500 8M39 8L39 2.500M39 31Q32 37 25 31M25 31L30.500 31M25 31L25 36" fill="none" stroke="#ffd257" stroke-width="2.500" stroke-linecap="round"/></svg>',
  get chest() {
    return shared.ART('Saque');
  },
  shop: '<svg viewBox="0 0 64 64"><path d="M10 30V56H54V30" fill="#b98545" stroke="#f7f3ea" stroke-width="3"/><path d="M4 28L12 8H52L60 28Q53 36 46 28Q39 36 32 28Q25 36 18 28Q11 36 4 28Z" fill="#ef5b5b" stroke="#f7f3ea" stroke-width="3"/><circle cx="32" cy="45" r="8" fill="#ffd257"/></svg>',
  heart:
    '<svg viewBox="0 0 64 64"><path d="M32 56C-6 32 14 2 32 20C50 2 70 32 32 56Z" fill="#e5383b" stroke="#f7f3ea" stroke-width="3"/><path d="M32 24V44M22 34H42" stroke="#fff" stroke-width="6"/></svg>',
};
export function stats() {
  const h = $('hearts');
  h.innerHTML = '';
  for (let i = 0; i < maxLives(); i++) h.append(el('span', i < shared.save.lives ? 'on' : '', '♥'));
  h.setAttribute('aria-label', `${shared.save.lives} de ${maxLives()} vidas`);
  $('coins').textContent = `🪙 ${shared.save.coins}`;
}
export const won = () =>
  !!shared.save.at && +shared.save.at.split('-')[0] === shared.save.map.length - 1;
export function map() {
  if (!shared.save.started) return chooseDeck();
  if (shared.save.chest) return chest();
  if (shared.save.altar) return altar();
  ensureMap();
  show('map');
  const wide = (shared.mapWide = wideMap()),
    M = shared.save.map,
    H = 178,
    total = wide ? Math.max(390, innerHeight - 228) : M.length * H;
  $('mtitle').textContent =
    `Mapa ${shared.save.act} · Ficha ${STAKES[stake() - 1][0]} · ${levelName(shared.save.level)}`;
  $('progress').textContent = won()
    ? 'Mapa concluído! Sobe para o próximo.'
    : `Escolhe o próximo passo${wide ? '' : ', de baixo para cima'} · Cartas: ${shared.save.unlocked.length}/${CARDS.length}`;
  const sb = $('seedbtn');
  sb.hidden = !shared.save.seed;
  sb.textContent = `🌱 Seed: ${shared.save.seed} · copiar`;
  sb.onclick = async () => {
    try {
      await navigator.clipboard.writeText(shared.save.seed);
      sb.textContent = `Seed ${shared.save.seed} copiada ✓`;
    } catch {
      sb.textContent = `Seed: ${shared.save.seed}`;
    }
  };
  $('nextmap').hidden = !won();
  $('restart').textContent = 'Nova campanha';
  const box = $('nodes'),
    open = available();
  box.style.height = total + 'px';
  box.classList.toggle('wide', wide);
  // posição de cada ponto: x em %, y em px
  const y = (r, n) =>
      wide
        ? (total *
            ({ 1: [38], 2: [22, 60], 3: [11, 41, 71] }[M[r].length] || []).at(M[r].indexOf(n))) /
            100 +
          (M[r].length < 3 ? n.y * 0.7 : n.y * 0.1)
        : total - (r * H + H / 2) + n.y,
    x = (r, n) => (wide ? ((r + 0.62) / (M.length + 0.12)) * 100 : n.x);
  let lines = '';
  M.forEach((row, r) =>
    row.forEach((n, i) =>
      n.next.forEach((j) => {
        const m = M[r + 1][j],
          walked =
            shared.save.path.includes(`${r}-${i}`) && shared.save.path.includes(`${r + 1}-${j}`);
        const x1 = x(r, n),
          y1 = y(r, n),
          x2 = x(r + 1, m),
          y2 = y(r + 1, m),
          bend = ((r * 7 + i * 3 + j * 5) % 2 ? 1 : -1) * 6;
        lines += `<path d="M${x1} ${y1}${wide ? `C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2}` : `Q${(x1 + x2) / 2 + bend} ${(y1 + y2) / 2}`} ${x2} ${y2}" class="${walked ? 'walked' : ''}" vector-effect="non-scaling-stroke"/>`;
      }),
    ),
  );
  box.innerHTML = `<svg viewBox="0 0 100 ${total}" preserveAspectRatio="none">${lines}</svg>`;
  M.forEach((row, r) =>
    row.forEach((n, i) => {
      const id = `${r}-${i}`,
        done = shared.save.path.includes(id),
        can = open.includes(id);
      const e = el(
        'button',
        'node' +
          (done ? ' done' : '') +
          (can ? ' next' : '') +
          (n.buff && !done ? ' buffnode' : '') +
          (n.type === 'boss' && BOSSES[n.boss].final && !done ? ' finalnode' : ''),
      );
      e.disabled = !can;
      e.style.left = x(r, n) + '%';
      e.style.top = y(r, n) + 'px';
      const face = el('span', 'face');
      face.innerHTML = n.type === 'boss' ? shared.ART(BOSSES[n.boss].icon) : ICONS[n.type];
      const [title, sub] =
        n.type === 'boss'
          ? [
              (BOSSES[n.boss].final ? '👑 ' : '') + BOSSES[n.boss].name,
              `${BOSSES[n.boss].final ? 'Final · ' : ''}${BOSSES[n.boss].style} · ${coinsFor(n.boss)} 🪙`,
            ]
          : SPOTS[n.type];
      e.append(face, el('b', '', title), el('small', '', done ? '✅ Feito' : sub));
      if (n.buff && !done) e.append(el('span', 'bufftag', '✨ DÁ BUFF'));
      if (n.type === 'boss' && BOSSES[n.boss].final && !done)
        e.append(el('span', 'bufftag finaltag', '👑 BOSS FINAL'));
      e.onclick = () => visit(id);
      box.append(e);
    }),
  );
  // mostra o ponto onde o jogador está
  (
    box.querySelector('.node.next') || [...box.querySelectorAll('.node.done')].pop()
  )?.scrollIntoView({ block: 'center' });
  showPick();
}
export function nextMap() {
  if (!won()) return;
  shared.save.act++;
  shared.save.map = null;
  map();
}
export function arrive(id) {
  shared.save.at = id;
  shared.save.path.push(id);
  persist();
}
export function popup(title, text, reward, then = map) {
  $('endtitle').textContent = title;
  $('endtext').textContent = text;
  $('endcard').innerHTML = '';
  if (reward) {
    const c = cardEl(idOf(reward));
    c.tabIndex = -1;
    $('endcard').append(c);
  }
  $('endok').onclick = then;
  $('end').hidden = false;
  stats();
  endFx(/Vitória|concluído|Baú/.test(title));
}
const LEGEND_CHANCE = 10;
export function bossCard(list) {
  const top = list.filter((n) => COST[idOf(n)] === 3),
    rest = list.filter((n) => COST[idOf(n)] < 3);
  const from = rest.length && (!top.length || Math.random() * 100 >= LEGEND_CHANCE) ? rest : top;
  return from[(Math.random() * from.length) | 0];
}
// carta bloqueada ao acaso, de preferência da lista dada
export function unlock(prefer) {
  const locked = poolNames().filter((n) => !shared.save.unlocked.includes(n));
  const some = prefer?.filter((n) => locked.includes(n)),
    from = some?.length ? some : locked;
  if (!from.length) return null;
  const n = bossCard(from);
  shared.save.unlocked.push(n);
  return n;
}
function visit(id) {
  if (!available().includes(id)) return;
  const n = nodeAt(id);
  shared.nodeId = id;
  if (n.type === 'boss') return prep(n.boss);
  arrive(id);
  if (n.type === 'shop') return shop();
  if (n.type === 'altar') {
    shared.save.altar = true;
    persist();
    return altar();
  }
  if (n.type === 'chest') {
    // as 3 opções ficam guardadas: recarregar a página não as muda
    // cada opção sorteia primeiro a raridade: 43% comum, 42% rara, 15% lendária
    let pool = locked();
    const options = [];
    seeded('chest' + here(), () => {
      while (options.length < 3 && pool.length) {
        const n = altarRoll(1, [[43, 42, 15]], pool);
        options.push(n);
        pool = pool.filter((x) => x !== n);
      }
    });
    if (options.length) {
      shared.save.chest = options;
      persist();
      return chest();
    }
    shared.save.coins += 40;
    persist();
    map();
    return popup('Baú aberto!', 'Já tens todas as cartas. Levas 40 moedas.', null);
  }
  const full = shared.save.lives >= maxLives() || stake() >= 8;
  if (full) shared.save.coins += 20;
  else shared.save.lives++;
  persist();
  map();
  popup(
    'Fonte',
    stake() >= 8
      ? 'Com a ficha Demónio a fonte não cura. Levas 20 moedas.'
      : full
        ? 'Já tens as vidas todas. Levas 20 moedas.'
        : 'Recuperaste 1 vida.',
  );
}
