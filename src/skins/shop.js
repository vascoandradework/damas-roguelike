// O ecrã da loja e dos cosméticos. Há uma só cena de pré-visualização, que mostra o cosmético em jogo.
import { shared } from '../core/state.js';
import {
  BACK,
  BASE,
  BOX_PRICE,
  ODDS,
  PRICE,
  buy,
  equip,
  equipped,
  has,
  keyOf,
  openBox,
  remove,
} from '../core/shop.js';
import { bag, pay, saveBag } from '../game/cosmetics.js';
import { menu } from '../game/screens.js';
import { euro, howToEarn, wallet } from '../game/wallet.js';
import { toast } from '../online/account.js';
import { KINDS, RANKS, find } from './shaders.js';
import { Scene, calm, dealerReady, ok, tile, warm } from './engine.js';
import { Scene as Board, tile as corner, warm as prepare } from './tabuleiros/motor.js';
import { BOXES, drawBox } from './boxes.js';
import { Show, ready } from './hits.js';

const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)];
const screen = $('#loja'),
  root = $('#lojabox');
const pct = (n) => n.toLocaleString('pt-PT') + '%';
const ONE = {
    dealer: 'Dealer',
    chip: 'Ficha',
    table: 'Mesa',
    bg: 'Fundo',
    toy: 'Fidget',
    damas: 'Conjunto de damas',
    xadrez: 'Conjunto de xadrez',
  },
  MANY = {
    dealer: 'dealers',
    chip: 'fichas',
    table: 'mesas',
    bg: 'fundos',
    toy: 'fidgets',
    damas: 'damas',
    xadrez: 'xadrez',
  };
// um separador por jogo; o do blackjack tem as suas próprias secções
const GAMES = { damas: 'Damas', xadrez: 'Xadrez', blackjack: 'Blackjack' },
  KINDS_OF = {
    damas: ['damas'],
    xadrez: ['xadrez'],
    blackjack: ['dealer', 'chip', 'table', 'bg', 'toy'],
  };
const HALF = 'Nas partidas, a tua metade do tabuleiro e as tuas peças ficam assim para os dois.';
const SEEN = {
  damas: HALF.replace('partidas', 'Damas Clássicas'),
  xadrez: HALF,
  chip: 'Toda a gente na mesa vê as tuas fichas.',
  toy: 'Toda a gente na mesa o vê. Também dá para usar nas Damas Clássicas e no xadrez.',
};
// sec: a secção aberta em cada jogo
const S = {
  game: 'damas',
  mode: 'loja',
  sec: { damas: 'damas', xadrez: 'xadrez', blackjack: 'box' },
};

// ---- desenhar só o que se vê ----
const cv = document.createElement('canvas');
cv.className = 'live';
cv.setAttribute('role', 'img');
const scene = new Scene(cv);
// as damas e o xadrez têm a sua cena: uma partida a jogar-se sozinha
const cv2 = document.createElement('canvas');
cv2.className = 'live';
cv2.setAttribute('role', 'img');
const board = new Board(cv2);
const tiles = new Map();
let raf = 0,
  last = 0,
  turn = 0,
  slow = 0,
  seen = true;
const io = new IntersectionObserver(
  (es) =>
    es.forEach((e) => {
      const t = tiles.get(e.target);
      if (t) Object.assign(t, { on: e.isIntersecting, done: 0 });
    }),
  { rootMargin: '80px' },
);
const watch = new IntersectionObserver((es) => {
  for (const e of es) if (e.target.isConnected) seen = e.isIntersecting;
});
watch.observe(cv);
watch.observe(cv2);

function fit(c, most = 1.5) {
  const d = Math.min(devicePixelRatio || 1, most),
    w = Math.round(c.clientWidth * d),
    h = Math.round(c.clientHeight * d);
  if (w && h && (c.width !== w || c.height !== h)) Object.assign(c, { width: w, height: h });
}
function paintBox(c, t, now) {
  const g = c.getContext('2d'),
    { width: w, height: h } = c;
  if (!w || !h) return false;
  t.u = (t.u || 0) + ((t.hot ? 0.9 : 0) - (t.u || 0)) * 0.16;
  g.clearRect(0, 0, w, h);
  drawBox(g, t.it.id, w / 2, h * 0.5, Math.min(w, h) * 1.12, { t: calm ? 2 : now + t.p, u: t.u });
  return true;
}
function frame(now) {
  raf = 0;
  if (screen.hidden) {
    if (dlg.open) dlg.close();
    return;
  }
  raf = requestAnimationFrame(frame);
  const dt = (now - last) / 1000;
  last = now;
  if (dlg.open) return; // a caixa a abrir tapa tudo
  // se o aparelho não acompanha, baixa a resolução da cena
  if (dt < 0.2) {
    slow = slow * 0.96 + dt * 0.04;
    const s = cv2.isConnected ? board : scene;
    if (slow > 0.03 && s.q > 0.45) {
      s.q -= 0.1;
      slow = 0.018;
    }
  }
  const live = [...tiles].filter(([, t]) => t.on && !(calm && t.done)),
    n = Math.min(live.length, slow > 0.024 ? 3 : 8);
  for (let i = 0; i < n; i++) {
    const [c, t] = live[(turn + i) % live.length];
    fit(c);
    const drawn =
      t.it.kind === 'box'
        ? paintBox(c, t, now / 1000)
        : t.it.game
          ? corner(c, t.it, calm ? 6.4 : now / 1000 + t.p)
          : tile(c, t.it, calm ? 6.4 : now / 1000 + t.p, 0, t.hot);
    if (drawn) t.done = 1;
  }
  turn = live.length ? (turn + n) % live.length : 0;
  if (cv.isConnected && seen) {
    fit(cv);
    scene.frame(dt);
    const w = $('.wait', root);
    if (w) w.hidden = dealerReady();
  } else if (cv2.isConnected && seen) {
    fit(cv2);
    board.frame(dt);
    const w = $('.wait', root);
    if (w) w.hidden = !!board.ready;
  }
}

// ---- abrir uma loot box: o prémio já está sorteado e guardado, a roleta só o mostra ----
const dlg = document.createElement('dialog');
dlg.id = 'lootbox';
dlg.setAttribute('aria-label', 'Abrir a loot box');
document.body.append(dlg);
let run = 0;
async function play(kind) {
  const r = openBox(bag(), wallet(), KINDS[kind][1]);
  if (!r) return;
  pay(r);
  const me = ++run,
    { it, gain } = r;
  dlg.innerHTML =
    '<canvas></canvas><div class="res" aria-live="polite"></div><button class="act skip">Saltar</button>';
  if (!dlg.open) dlg.showModal();
  const c = $('canvas', dlg);
  fit(c);
  await ready(kind);
  if (me !== run || !dlg.open) return;
  let shown = false;
  const result = () => {
    shown = true;
    $('.skip', dlg)?.remove();
    $('.res', dlg).innerHTML = `<p class="rank r${it.rank}">${RANKS[it.rank]}</p><h2>${it.name}</h2>
      <p>${gain ? `Já tinhas. Recebes 75% do preço: <b>+${euro(gain)}</b>` : 'Novo! Já está nos teus cosméticos.'}</p>
      <div class="acts">${gain ? '' : '<button class="cta" data-do="eq">Equipar</button>'}<button class="${gain ? 'cta' : 'act'}" data-do="again" ${wallet() < BOX_PRICE ? 'disabled' : ''}>Abrir outra por ${euro(BOX_PRICE)}</button><button class="act" data-do="x">Fechar</button></div>`;
    $('.res button:not(:disabled)', dlg).focus();
  };
  const s = new Show(c, { boxId: BOXES.find((b) => b.of === kind).id, it, onReveal: result });
  let before = performance.now();
  if (calm) s.skip();
  const f = (n) => {
    if (me !== run || !dlg.open) return;
    fit(c);
    s.frame((n - before) / 1000);
    before = n;
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
  // a tecla Esc a meio salta para o prémio em vez de o esconder
  dlg.oncancel = (e) => {
    if (shown) return;
    e.preventDefault();
    s.skip();
  };
  dlg.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('skip')) s.skip();
    else if (b.dataset.do === 'x') dlg.close();
    else if (b.dataset.do === 'again') play(kind);
    else {
      const on = equip(bag(), it);
      if (on) saveBag(on);
      b.textContent = 'Equipado';
      b.disabled = true;
    }
  };
  dlg.onclose = () => {
    run++;
    if (screen.hidden) return;
    paint();
    $(`[data-box=${kind}]`, root)?.focus({ preventScroll: true });
  };
}

// ---- fidgets: experimentam-se com o rato ou o dedo em cima da pré-visualização ----
let toys;
async function loadToys() {
  try {
    toys ||= import('./fidgets/stage.js');
    const { Preview } = await toys;
    if (scene.toy) return;
    scene.toy = new Preview();
    if (scene.mode === 'toy') scene.toy.set(scene.eq.toy, scene.eq.chip.id);
  } catch (e) {
    console.error(e);
    toys = null;
  }
}
for (const [name, c] of [
  ['pointerdown', 'd'],
  ['pointermove', 'm'],
  ['pointerup', 'u'],
  ['pointercancel', 'u'],
])
  cv.addEventListener(name, (e) => {
    if (!cv.classList.contains('play') || !scene.toy || e.button > 0) return;
    if (c === 'd') {
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
    }
    const r = cv.getBoundingClientRect();
    scene.toy.touch(c, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });

// ---- a loja ----
const ACTS = {
  dealer: [
    ['Dar cartas', () => scene.act('deal')],
    ['Virar carta', () => scene.act('flip')],
    ['Baralhar', () => scene.act('shuffle')],
  ],
  chip: [
    ['Apostar', () => scene.bet()],
    ['Apostar tudo', () => scene.bet(5)],
  ],
  table: [['Fazer blackjack', () => scene.win()]],
  bg: [
    ['Só o fundo', () => (scene.mode = scene.mode === 'solo' ? 'bg' : 'solo')],
    ['Fazer blackjack', () => scene.win()],
  ],
  toy: [['Ver a mexer', () => scene.toy?.again()]],
  damas: [
    ['Ver peças de perto', () => (board.near = !board.near)],
    ['Fazer uma captura', () => board.capture()],
    ['Fazer uma dama', () => board.big()],
  ],
  xadrez: [
    ['Ver peças de perto', () => (board.near = !board.near)],
    ['Fazer uma captura', () => board.capture()],
    ['Fazer xeque-mate', () => board.big()],
  ],
};
const art = (it) =>
  it.kind === 'dealer' || it.kind === 'toy'
    ? `<img class="art" src="assets/skins/${it.kind === 'toy' ? 'toy' : 'thumb'}/${it.id}.jpg" alt="" loading="lazy">`
    : `<canvas class="art" data-t="${keyOf(it)}"></canvas>`;
function adopt() {
  $$('canvas[data-t]', root).forEach((c, i) => {
    const [k, id] = c.dataset.t.split(':');
    tiles.set(c, {
      it: k === 'box' ? BOXES.find((b) => b.id === id) : find(k, id),
      on: 0,
      p: 5 + i * 1.7,
      hot: 0,
    });
    io.observe(c);
  });
}
const about = (it) => `<h3>${it.name}</h3>
  <p class="meta"><span class="rank r${it.rank}">${RANKS[it.rank]}</span> <span>${ONE[it.kind]}</span></p>
  <p>${it.about}</p>${it.cap ? `<p class="win"><b>Captura:</b> ${it.cap}</p>` : ''}${it.win ? `<p class="win"><b>${{ damas: 'Nova dama', xadrez: 'Xeque-mate' }[it.kind] || 'Blackjack'}:</b> ${it.win}</p>` : ''}`;

function paint() {
  tiles.forEach((_, c) => io.unobserve(c));
  tiles.clear();
  const own = S.mode === 'cosmeticos',
    { game } = S,
    list = KINDS_OF[game],
    kind = own && S.sec[game] === 'box' ? list[0] : S.sec[game],
    // as loot boxes primeiro no blackjack, que tem várias; nos outros, o conjunto
    secs = own ? list : list.length > 1 ? ['box', ...list] : [...list, 'box'],
    label = (k) =>
      k === 'box'
        ? list.length > 1
          ? 'Loot boxes'
          : 'Loot box'
        : k in GAMES
          ? 'Conjuntos'
          : KINDS[k][0];
  const press = (on) => `aria-pressed="${on}"`;
  root.innerHTML = `<header><button class="act" data-back>Menu</button><h1>${own ? 'Cosméticos' : 'Loja'}</h1>
    <div class="sw" role="group" aria-label="Loja ou cosméticos"><button data-mode="loja" ${press(!own)}>Loja</button><button data-mode="cosmeticos" ${press(own)}>Cosméticos</button></div>
    <div class="cash"><i></i><span>${euro(wallet())}</span><div class="how"><button data-how aria-label="Como ganhar dinheiro" aria-expanded="false" aria-describedby="howto">i</button><div id="howto" role="tooltip">${howToEarn()}</div></div></div></header>
    <nav class="games" aria-label="Jogos">${Object.entries(GAMES)
      .map(([k, n]) => `<button data-game="${k}" ${press(k === game)}>${n}</button>`)
      .join('')}</nav>
    ${secs.length > 1 ? `<nav class="tabs" aria-label="Secções">${secs.map((k) => `<button data-kind="${k}" ${press(k === kind)}>${label(k)}</button>`).join('')}</nav>` : ''}
    ${ok ? '' : '<p class="nogl">Este browser não consegue mostrar as animações. Experimenta o Chrome ou o Edge atualizado.</p>'}`;
  kind === 'box' ? paintBoxes() : paintItems(kind, own);
}
// com o rato abre ao passar por cima (CSS); ao toque abre e fecha
function how(on) {
  $('[data-how]', root)?.setAttribute('aria-expanded', on);
}
document.addEventListener('pointerdown', (e) => e.target.closest('.how') || how(false));
document.addEventListener('keydown', (e) => e.key === 'Escape' && how(false));
// separadores e botão de voltar, iguais em todas as abas
function nav(b) {
  const go = (k, v) => {
    S[k] = v;
    paint();
    $(`[data-${k}=${v}]`, root).focus({ preventScroll: true });
  };
  if ('back' in b.dataset) menu();
  else if ('how' in b.dataset) how(b.getAttribute('aria-expanded') === 'false');
  else if (b.dataset.game) {
    go('game', b.dataset.game);
  } else if (b.dataset.kind) {
    S.sec[S.game] = b.dataset.kind;
    paint();
    $(`[data-kind=${b.dataset.kind}]`, root).focus({ preventScroll: true });
  } else if (b.dataset.mode) go('mode', b.dataset.mode);
  else return false;
  return true;
}
function paintBoxes() {
  const poor = wallet() < BOX_PRICE,
    list = KINDS_OF[S.game];
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="lb${list.length > 1 ? '' : ' one'}">${list
      .map((k) => {
        const b = BOXES.find((x) => x.of === k);
        return `<article style="--g:${b.glow}"><canvas data-t="box:${b.id}"></canvas><h3>Caixa de ${MANY[k]}</h3><p>${KINDS[k][1].filter((i) => i.rank).length} cosméticos possíveis</p><button class="cta" data-box="${k}" ${poor ? 'disabled' : ''}>Abrir por ${euro(BOX_PRICE)}</button></article>`;
      })
      .join('')}</div>
    <div class="odds"><h3>Chances em cada caixa</h3><ul>${[1, 2, 3, 4].map((r) => `<li class="r${r}"><b>${pct(ODDS[r])}</b><span class="rank">${RANKS[r]}</span><small>Repetido: ${euro(PRICE[r] * BACK)}</small></li>`).join('')}</ul><p>Se te sair um cosmético que já tens, recebes 75% do preço dele.${poor ? ` Faltam-te ${euro(BOX_PRICE - wallet())} para abrires uma.` : ''}</p></div>`,
  );
  adopt();
  for (const a of $$('.lb article', root)) {
    const t = tiles.get($('canvas', a));
    a.onpointerenter = () => (t.hot = 1);
    a.onpointerleave = () => (t.hot = 0);
  }
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || nav(b) || !b.dataset.box) return;
    play(b.dataset.box);
  };
}
function paintItems(kind, own) {
  const items = KINDS[kind][1].filter((i) => (own ? has(bag(), i) : i.rank)),
    flat = [4, 3, 2, 1, 0].flatMap((r) => items.filter((i) => i.rank === r));
  let sel = own ? find(kind, equipped(bag(), kind)) || find(kind, BASE[kind]) : flat[0],
    now = null,
    wait;
  const worn = (i) => equipped(bag(), kind) === i.id,
    tag = (i) => (worn(i) ? 'Equipado' : has(bag(), i) ? 'Já é teu' : euro(PRICE[i.rank]));
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="list"><div class="hero"><div class="view"><p class="wait">${kind in GAMES ? 'A preparar o tabuleiro…' : 'O dealer está a chegar…'}</p></div>
      <div class="detail"><div class="info" aria-live="polite"></div><div class="buyrow"></div><div class="acts">${ACTS[kind].map(([n], i) => `<button class="act" data-act="${i}">${n}</button>`).join('')}</div></div></div>
      ${flat.map((i) => `<button class="it r${i.rank}" data-i="${i.id}">${art(i)}<span class="nm">${i.name}</span><small></small></button>`).join('')}</div>
    ${own && flat.length === 1 ? `<p class="none">${kind === 'toy' ? 'Ainda não tens nenhum fidget' : `Ainda só tens ${kind === 'bg' || kind in GAMES ? 'o de origem' : kind === 'dealer' ? 'o dealer de origem' : 'a de origem'}`}. Há mais na loja.</p>` : ''}`,
  );
  const live = kind in GAMES ? cv2 : cv;
  $('.view', root).prepend(live);
  seen = true;
  adopt();
  const refresh = () => {
    $('.cash span', root).textContent = euro(wallet());
    for (const x of $$('.it', root)) {
      const i = find(kind, x.dataset.i);
      x.classList.toggle('on', worn(i));
      x.setAttribute('aria-pressed', i === sel);
      $('small', x).textContent = tag(i);
    }
  };
  const look = (it) => {
    now = it;
    if (kind === 'toy') loadToys();
    if (live === cv2) board.set(it);
    else scene.set(kind, it);
    cv.classList.toggle('play', kind === 'toy' && it.rank > 0);
    live.setAttribute('aria-label', `${ONE[kind]} ${it.name} em jogo`);
    root.dataset.r = it.rank;
    $('.info', root).innerHTML = about(it);
    const have = has(bag(), it),
      short = have ? 0 : PRICE[it.rank] - wallet();
    $('.buyrow', root).innerHTML =
      `<button class="cta" ${worn(it) || short > 0 ? 'disabled' : ''}>${worn(it) ? 'Equipado' : have ? 'Equipar' : `Comprar por ${euro(PRICE[it.rank])}`}</button>${own && shared.devOn && it.id !== BASE[kind] ? '<button class="rm" data-rm>🛠 Remover</button>' : ''}<span>${have ? SEEN[kind] || 'Só tu vês o que equipas.' : short > 0 ? `Faltam-te ${euro(short)}.` : ''}</span>`;
  };
  // passar por cima mostra; clicar fixa
  const go = (it, ms) => {
    clearTimeout(wait);
    wait = setTimeout(() => root.contains(list) && now !== it && look(it), ms);
  };
  const list = $('.list', root),
    of = (e) => {
      const b = e.target.closest?.('[data-i]');
      return b && find(kind, b.dataset.i);
    };
  list.onpointerover = (e) => {
    const it = e.pointerType === 'mouse' && of(e);
    if (it) go(it, kind === 'dealer' ? 260 : 90);
  };
  list.onpointerout = (e) => {
    if (e.pointerType !== 'mouse' || !of(e) || e.relatedTarget?.closest?.('[data-i]')) return;
    // a caminho dos botões da pré-visualização, fica o que se estava a ver
    if (e.relatedTarget?.closest?.('.hero')) {
      clearTimeout(wait);
      sel = now;
      refresh();
    } else go(sel, 500);
  };
  root.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || nav(b)) return;
    if (b.dataset.i) {
      sel = find(kind, b.dataset.i);
      clearTimeout(wait);
      if (now !== sel) look(sel);
      refresh();
      const r = live.getBoundingClientRect();
      if (r.bottom < 200 || r.top > innerHeight - 120)
        live.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    } else if (b.dataset.act) ACTS[kind][b.dataset.act][1]();
    else if ('rm' in b.dataset) {
      const s = remove(bag(), now);
      if (s) saveBag(s);
      toast(`${now.name} removido.`);
      paint();
      $('.cta', root)?.focus({ preventScroll: true });
    } else if (b.classList.contains('cta')) {
      sel = now;
      if (has(bag(), sel)) saveBag(equip(bag(), sel));
      else {
        const r = buy(bag(), wallet(), sel);
        if (r) pay(r);
      }
      look(sel);
      refresh();
      $('.cta', root).focus({ preventScroll: true });
    }
  };
  look(sel);
  refresh();
}

let warmed = false;
export function openShop(mode) {
  S.mode = mode;
  // a cena começa com o que está equipado
  for (const k of KINDS_OF.blackjack) scene.eq[k] = find(k, equipped(bag(), k)) || find(k, BASE[k]);
  paint();
  last = performance.now();
  if (!raf) raf = requestAnimationFrame(frame);
  if (warmed) return;
  warmed = true;
  // prepara os desenhos todos aos poucos, para a pré-visualização ser imediata
  const q = ['damas', 'xadrez', 'chip', 'table', 'bg'].flatMap((k) => KINDS[k][1]);
  const prep = () => {
    const it = q.shift();
    if (!it) return;
    it.game ? prepare(it) : warm(it);
    setTimeout(prep, 120);
  };
  setTimeout(prep, 1500);
}
