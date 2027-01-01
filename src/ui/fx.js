import { shared } from '../core/state.js';
import { $, NAME, RPSN, cardEl, el, powersOf } from './ui.js';
import { matchNo } from '../game/match.js';
import { CARDS, COST } from '../core/cards.js';
import { DECKS } from '../game/decks.js';
import { settle, skinned } from '../game/board.js';

// animações 3D (CSS 3D + Web Animations)
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
function sprite(cls, html, x, y, size) {
  const e = document.createElement('div');
  e.className = 'spr ' + cls;
  e.innerHTML = html || '';
  e.style.left = x + 'px';
  e.style.top = y + 'px';
  if (size) {
    e.style.width = e.style.height = size + 'px';
    e.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
  }
  $('fxl').append(e);
  return e;
}
// anima e remove no fim
function fly(e, frames, ms, opts = {}) {
  const a = e.animate(frames, {
    duration: ms,
    easing: 'cubic-bezier(.25,.7,.3,1)',
    fill: 'both',
    ...opts,
  });
  a.onfinish = a.oncancel = () => e.remove();
  return a;
}
const centre = (r) => [r.left + r.width / 2, r.top + r.height / 2];
const squareEl = (i) => $('board').children[shared.flipped ? 63 - i : i];

// ---- armadilha disparada ----
const JAWS = (up) =>
  `<svg viewBox="0 0 100 50"><path d="M2 ${up ? 48 : 2}L8 ${up ? 22 : 28}L20 ${up ? 40 : 10}L32 ${up ? 8 : 42}L44 ${up ? 38 : 12}L50 ${up ? 4 : 46}L56 ${up ? 38 : 12}L68 ${up ? 8 : 42}L80 ${up ? 40 : 10}L92 ${up ? 22 : 28}L98 ${up ? 48 : 2}Z" fill="#c9ced6" stroke="#3a3f47" stroke-width="3" stroke-linejoin="round"/></svg>`;
let boomSeen = '';
export function trapFx(me) {
  const b = shared.S.boom;
  if (!b || $('match').hidden) return;
  const key = matchNo + ':' + b.n;
  if (key === boomSeen) return;
  boomSeen = key;
  const sq = squareEl(b.r * 8 + b.c);
  if (!sq) return;
  const rect = sq.getBoundingClientRect(),
    [x, y] = centre(rect),
    s = rect.width * 1.7,
    still = calm();
  const text =
    !shared.vsBot && !shared.net
      ? `As ${NAME[b.by]} caíram numa armadilha!`
      : b.by === me
        ? 'Caíste numa armadilha!'
        : 'O adversário caiu na tua armadilha!';
  const banner = sprite('trapmsg', `🪤 ${text}`, innerWidth / 2, innerHeight * 0.4);
  fly(
    banner,
    [
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.12)', opacity: 1, offset: 0.12 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.85 },
      { transform: 'translate(-50%,-80%) scale(1)', opacity: 0 },
    ],
    2300,
  );
  if (still) return;
  fly(
    sprite('trapring', '', x, y, s),
    [
      { transform: 'scale(.2)', opacity: 1 },
      { transform: 'scale(2)', opacity: 0 },
    ],
    900,
    { delay: 350 },
  );
  // as mandíbulas abrem e fecham sobre a casa
  for (const up of [true, false]) {
    const d = up ? 1 : -1,
      j = sprite('jaw', JAWS(up), x, y, s);
    fly(
      j,
      [
        { transform: `translateY(${d * 60}%)`, opacity: 0 },
        { transform: `translateY(${d * 65}%)`, opacity: 1, offset: 0.15 },
        { transform: `translateY(${d * 14}%)`, opacity: 1, offset: 0.28 },
        { transform: `translateY(${d * 14}%)`, opacity: 1, offset: 0.75 },
        { transform: `translateY(${d * 14}%) scale(1.15)`, opacity: 0 },
      ],
      1500,
    );
  }
  $('board').animate(
    [0, -9, 8, -6, 5, -3, 0].map((v) => ({ transform: `translateX(${v}px)` })),
    { duration: 450, delay: 380, composite: 'add' },
  );
}

// ---- tabuleiro: compara o antes e o depois ----

const snapshot = () => ({
  b: shared.S.b.flat().map((p) => p && { c: p.c, k: p.k, on: powersOf(p) }),
  walls: Object.keys(shared.S.walls),
});
let COLORS;
function shatter(i, c) {
  const r = squareEl(i).getBoundingClientRect(),
    [x, y] = centre(r);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 6.283,
      d = rand(0.6, 1.5) * r.width;
    fly(
      sprite('shard ' + c, '', x, y, r.width * 0.24),
      [
        { transform: 'translate3d(0,0,0) rotateX(0) rotateY(0)', opacity: 1 },
        {
          transform: `translate3d(${Math.cos(a) * d}px,${Math.sin(a) * d + r.width * 0.5}px,${rand(-60, 160)}px) rotateX(${rand(-540, 540)}deg) rotateY(${rand(-540, 540)}deg)`,
          opacity: 0,
        },
      ],
      750,
    );
  }
  ring(i, '#ff7a45');
}
function ring(i, color) {
  const r = squareEl(i).getBoundingClientRect(),
    [x, y] = centre(r),
    e = sprite('ring', '', x, y, r.width);
  e.style.borderColor = color;
  e.style.boxShadow = `0 0 18px ${color}`;
  fly(
    e,
    [
      { transform: 'rotateX(65deg) scale(.3)', opacity: 1 },
      { transform: 'rotateX(65deg) scale(2.1)', opacity: 0 },
    ],
    700,
  );
}
export function boardFx() {
  if ($('match').hidden || !shared.S) return;
  const now = snapshot(),
    old = shared.shot;
  shared.shot = now;
  if (!old || calm()) return;
  const skin = skinned($('board')); // as peças animam-se na tela
  const gone = [],
    born = [];
  for (let i = 0; i < 64; i++) {
    const a = old.b[i],
      b = now.b[i];
    if (a && !b) gone.push(i);
    else if (!a && b) born.push(i);
    else if (a && b) {
      if (a.c !== b.c && !skin)
        squareEl(i).firstElementChild?.animate(
          [
            { transform: 'rotateY(0) scale(1)' },
            { transform: 'rotateY(180deg) scale(1.6)' },
            { transform: 'rotateY(360deg) scale(1)' },
          ],
          800,
        );
      for (const k of b.on) if (!a.on.includes(k)) ring(i, COLORS[k]);
      if (b.k && !a.k) ring(i, '#ffd257');
    }
  }
  const dist = (i, j) => Math.hypot((i >> 3) - (j >> 3), (i % 8) - (j % 8));
  for (const j of born) {
    const p = now.b[j],
      el = squareEl(j).querySelector('.p');
    if (!el) continue;
    // a peça mais próxima da mesma cor que desapareceu é a que se mexeu
    const from = gone.filter((i) => old.b[i].c === p.c).sort((a, b) => dist(a, j) - dist(b, j))[0];
    if (from !== undefined) {
      gone.splice(gone.indexOf(from), 1);
      for (const k of p.on) if (!old.b[from].on.includes(k)) ring(j, COLORS[k]);
      if (skin) {
        settle(el);
        continue;
      }
      const a = centre(squareEl(from).getBoundingClientRect()),
        b = centre(squareEl(j).getBoundingClientRect()),
        dx = a[0] - b[0],
        dy = a[1] - b[1];
      el.animate(
        [
          { transform: `translate(${dx}px,${dy}px) scale(1) rotateX(0)`, zIndex: 5 },
          {
            transform: `translate(${dx / 2}px,${dy / 2 - 28}px) scale(1.45) rotateX(180deg)`,
            zIndex: 5,
          },
          { transform: 'translate(0,0) scale(1) rotateX(360deg)', zIndex: 5 },
        ],
        { duration: 480, easing: 'ease-in-out' },
      );
    } else {
      if (skin) settle(el);
      else
        el.animate(
          [
            { transform: 'translateY(-140px) scale(2.2) rotateX(720deg)', opacity: 0 },
            { transform: 'translateY(0) scale(.85) rotateX(0)', opacity: 1, offset: 0.8 },
            { transform: 'scale(1)' },
          ],
          { duration: 650, easing: 'ease-in' },
        );
      setTimeout(() => shared.shot && !$('match').hidden && ring(j, '#6fdc8c'), 480);
    }
  }
  if (!skin) for (const i of gone) shatter(i, old.b[i].c);
  for (const q of now.walls)
    if (!old.walls.includes(q)) {
      const [r, c] = q.split(',').map(Number);
      squareEl(r * 8 + c).animate(
        [
          { transform: 'perspective(300px) rotateX(90deg)', transformOrigin: 'bottom' },
          { transform: 'perspective(300px) rotateX(-12deg)', transformOrigin: 'bottom' },
          { transform: 'none', transformOrigin: 'bottom' },
        ],
        500,
      );
    }
}

// ---- comprar cartas: voam do baralho para a mão ----

export function drawFx(me) {
  const now = { w: shared.S.pl.w.hand.length, b: shared.S.pl.b.hand.length },
    old = shared.counts;
  shared.counts = now;
  if (calm()) return;
  for (const col of ['w', 'b']) {
    const n = now[col] - (old ? old[col] : 0);
    if (n <= 0) continue;
    const mine = col === me,
      hand = $(mine ? 'hand' : 'foehand'),
      deck = $(mine ? 'me' : 'foe').querySelector('.stack');
    if (!deck) continue;
    [...hand.children].slice(-n).forEach((target, k) => {
      const a = centre(deck.getBoundingClientRect()),
        r = target.getBoundingClientRect(),
        b = centre(r),
        dx = b[0] - a[0],
        dy = b[1] - a[1];
      const e = sprite('flyback', '', a[0], a[1]);
      target.style.visibility = 'hidden';
      const an = fly(
        e,
        [
          { transform: 'translate(-50%,-50%) rotateY(0) rotateZ(-24deg) scale(.6)' },
          {
            transform: `translate(calc(-50% + ${dx * 0.5}px),calc(-50% + ${dy * 0.5 - 90}px)) rotateY(180deg) rotateZ(0) scale(1.4)`,
          },
          {
            transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) rotateY(360deg) scale(1)`,
          },
        ],
        650,
        { delay: k * 160 },
      );
      an.addEventListener('finish', () => (target.style.visibility = ''));
    });
  }
}

// ---- jogar uma carta ----
// efeito de cada lendária
let THEME;
let GLYPH;
let TINT;
export function particles(theme) {
  const w = innerWidth,
    h = innerHeight,
    cx = w / 2,
    cy = h / 2,
    n = theme === 'bolt' ? 14 : 34;
  for (let k = 0; k < n; k++) {
    const e = sprite('glyph', GLYPH[theme], cx, cy);
    e.style.color = TINT[theme];
    e.style.fontSize = rand(20, 52) + 'px';
    const a = rand(0, 6.283),
      d = rand(0.25, 0.6) * Math.max(w, h),
      spin = rand(-540, 540);
    let from, to;
    if (['meteor', 'army', 'coin', 'ice', 'cards'].includes(theme)) {
      // cai do céu
      const x = rand(-0.5, 0.5) * w;
      from = `translate3d(${x + (theme === 'meteor' ? 260 : 0)}px,${-cy - 80}px,0) rotate(0)`;
      to = `translate3d(${x}px,${rand(0.1, 0.6) * h}px,${rand(-100, 200)}px) rotate(${theme === 'meteor' ? -30 : spin}deg) rotateY(${spin}deg)`;
    } else if (theme === 'bolt') {
      const x = rand(-0.45, 0.45) * w;
      from = `translate(${x}px,${-cy}px) scale(1,4)`;
      to = `translate(${x + rand(-30, 30)}px,${rand(-0.1, 0.4) * h}px) scale(1.6,2)`;
    } else if (theme === 'portal') {
      from = `rotate(${a}rad) translateX(${d}px) rotateY(0) scale(1.6)`;
      to = `rotate(${a + 7}rad) translateX(0px) rotateY(720deg) scale(.1)`;
    } else if (theme === 'speed' || theme === 'blades') {
      const y = rand(-0.4, 0.4) * h,
        s = k % 2 ? 1 : -1;
      from = `translate(${-s * cx}px,${y}px) rotateY(0)`;
      to = `translate(${s * cx}px,${y}px) rotateY(${theme === 'blades' ? 900 : 0}deg)`;
    } else {
      from = 'translate3d(0,0,0) scale(.3)';
      to = `translate3d(${Math.cos(a) * d}px,${Math.sin(a) * d}px,${rand(-150, 250)}px) rotateX(${spin}deg) rotateY(${spin}deg) scale(1.4)`;
    }
    fly(
      e,
      [
        { transform: 'translate(-50%,-50%) ' + from, opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%,-50%) ' + to, opacity: 0 },
      ],
      theme === 'bolt' ? rand(280, 500) : rand(800, 1300),
      { delay: rand(0, theme === 'bolt' ? 700 : 350) },
    );
  }
  if (theme === 'bolt' || theme === 'dark' || theme === 'boom') {
    const f = sprite('flash', '', 0, 0);
    f.style.background = theme === 'dark' ? '#000' : TINT[theme];
    fly(
      f,
      [
        { opacity: 0 },
        { opacity: 0.85, offset: 0.12 },
        { opacity: 0.1, offset: 0.3 },
        { opacity: 0.7, offset: 0.45 },
        { opacity: 0 },
      ],
      theme === 'dark' ? 1500 : 800,
    );
  }
  if (['quake', 'boom', 'meteor', 'skull'].includes(theme))
    $('match').animate(
      Array.from({ length: 14 }, (_, k) => ({
        transform: `translate(${k === 13 ? 0 : rand(-10, 10)}px,${k === 13 ? 0 : rand(-8, 8)}px)`,
      })),
      { duration: 900, delay: 200 },
    );
}
export async function castFx(i, who) {
  if (calm()) return;
  const tier = COST[i],
    theme = THEME[CARDS[i][0]] || 'angel',
    card = cardEl(i);
  card.tabIndex = -1;
  const stage = sprite('cast t' + tier, '', 0, 0),
    label = document.createElement('b');
  label.textContent = who;
  stage.append(label, card);
  const ms = tier === 3 ? 1900 : tier === 2 ? 1100 : 850;
  card.animate(
    [
      { transform: 'translateY(45vh) rotateY(-540deg) scale(.4)', opacity: 0 },
      {
        transform: `translateY(0) rotateY(0deg) scale(${tier === 3 ? 1.35 : 1.1})`,
        opacity: 1,
        offset: 0.42,
      },
      {
        transform: `translateY(0) rotateY(${tier === 3 ? 12 : 0}deg) scale(${tier === 3 ? 1.42 : 1.12})`,
        offset: 0.78,
      },
      { transform: 'translateY(-8vh) rotateX(75deg) scale(.5)', opacity: 0 },
    ],
    { duration: ms, fill: 'both', easing: 'ease-out' },
  );
  stage.animate(
    [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }],
    { duration: ms, fill: 'both' },
  );
  if (tier === 3) setTimeout(() => particles(theme), ms * 0.3);
  await wait(ms);
  stage.remove();
}

// ---- dado, moeda e mãos ----
function cube() {
  const d = document.createElement('div');
  d.className = 'cube';
  const PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  PIPS.forEach((on, f) => {
    const face = document.createElement('div');
    face.className = 'cf f' + (f + 1);
    for (let k = 0; k < 9; k++) {
      const p = document.createElement('i');
      if (on.includes(k)) p.className = 'on';
      face.append(p);
    }
    d.append(face);
  });
  return d;
}
let FACE_ROT;
export async function rollCube(stage, face) {
  const d = cube(),
    [x, y] = FACE_ROT[face - 1],
    end = `translateY(0) rotateX(${x - 18}deg) rotateY(${y + 22}deg)`;
  stage.append(d);
  d.animate(
    [
      { transform: 'translateY(-120px) rotateX(0) rotateY(0) rotateZ(0)' },
      {
        transform: 'translateY(20px) rotateX(540deg) rotateY(400deg) rotateZ(180deg)',
        offset: 0.45,
      },
      {
        transform: 'translateY(-45px) rotateX(760deg) rotateY(620deg) rotateZ(300deg)',
        offset: 0.7,
      },
      {
        transform: `translateY(0) rotateX(${1080 + x - 18}deg) rotateY(${720 + y + 22}deg) rotateZ(360deg)`,
      },
    ],
    { duration: 1500, easing: 'ease-out' },
  );
  d.style.transform = end;
  await wait(1550);
}
export function coin3d(heads) {
  const c = document.createElement('div');
  c.className = 'coin3d';
  for (let z = -6; z <= 6; z += 1.5) {
    const e = document.createElement('i');
    e.style.transform = `translateZ(${z}px)`;
    c.append(e);
  }
  c.insertAdjacentHTML(
    'beforeend',
    '<span class="face-a">Cara</span><span class="face-b">Coroa</span>',
  );
  const end = heads ? 1800 : 1980;
  c.style.transform = `rotateY(${end}deg)`;
  c.animate(
    [
      { transform: 'translateY(60px) rotateY(0) rotateX(0)' },
      { transform: 'translateY(-90px) rotateY(900deg) rotateX(720deg) scale(1.3)', offset: 0.45 },
      { transform: `translateY(0) rotateY(${end}deg) rotateX(1440deg)` },
    ],
    { duration: 1600, easing: 'ease-out' },
  );
  return c;
}
export async function rpsReveal(stage, a, b) {
  stage.innerHTML = '';
  const hands = [0, 1].map(() => {
    const h = document.createElement('div');
    h.className = 'hand3d';
    h.textContent = '✊';
    return h;
  });
  const vs = document.createElement('b');
  vs.textContent = 'vs';
  stage.append(hands[0], vs, hands[1]);
  hands.forEach((h, k) =>
    h.animate(
      [0, 1, 0, 1, 0, 1, 0].map((u) => ({
        transform: `translateY(${u ? -34 : 6}px) rotateX(${u ? -35 : 10}deg) rotateY(${k ? -28 : 28}deg)`,
      })),
      { duration: 1100 },
    ),
  );
  await wait(1100);
  hands.forEach((h, k) => {
    h.textContent = RPSN[k ? b : a][0];
    h.animate(
      [
        { transform: 'rotateY(90deg) scale(.4)' },
        { transform: `rotateY(${k ? -360 : 360}deg) scale(1.35)` },
        { transform: 'none' },
      ],
      { duration: 600 },
    );
  });
  await wait(650);
}

// ---- vidas, baús e fim de jogo ----
export function heartFx() {
  if (calm()) return;
  const x = innerWidth / 2,
    y = innerHeight * 0.3;
  for (const s of [-1, 1])
    fly(
      sprite('halfheart ' + (s < 0 ? 'l' : 'r'), '♥', x, y),
      [
        { transform: 'translate(-50%,-50%) scale(.2)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1.4)', opacity: 1, offset: 0.3 },
        { transform: 'translate(-50%,-50%) scale(1.2)', offset: 0.55 },
        {
          transform: `translate(calc(-50% + ${s * 90}px),calc(-50% + 160px)) rotate(${s * 70}deg) rotateY(${s * 180}deg)`,
          opacity: 0,
        },
      ],
      1500,
    );
}
export function revealFx(box) {
  if (calm()) return;
  [...box.children].forEach((w, k) =>
    w.animate(
      [
        { transform: 'perspective(800px) translateY(90px) rotateY(180deg) scale(.3)', opacity: 0 },
        {
          transform: 'perspective(800px) translateY(-14px) rotateY(-12deg) scale(1.06)',
          opacity: 1,
          offset: 0.75,
        },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 800, delay: k * 220, fill: 'backwards', easing: 'ease-out' },
    ),
  );
}
// ecrã inteiro de vitória, derrota ou empate; um toque salta
export function outcomeFx(kind, title) {
  const box = $('outcome'),
    g = shared.gen,
    still = calm();
  box.className = kind + (still ? ' still' : '');
  box.hidden = false;
  box.innerHTML = `<div class="rays"></div><div class="emblem">${{ win: '👑', lose: '💀', draw: '🤝' }[kind]}</div><div class="word">${title || { win: 'VITÓRIA', lose: 'DERROTA', draw: 'EMPATE' }[kind]}</div>`;
  if (!still) {
    const [, emblem, word] = box.children;
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    if (kind === 'lose') {
      emblem.animate(
        [
          { transform: 'translateY(-70vh) rotate(-30deg)' },
          { transform: 'translateY(0) rotate(8deg)', offset: 0.45 },
          { transform: 'translateY(-30px) rotate(-4deg)', offset: 0.6 },
          { transform: 'none' },
        ],
        { duration: 1100, easing: 'ease-in' },
      );
      for (let k = 0; k < 50; k++) {
        const e = el('span', 'ash');
        e.style.left = Math.random() * 100 + '%';
        box.append(e);
        e.animate(
          [
            { transform: 'translateY(-5vh)', opacity: 0 },
            { opacity: 0.9, offset: 0.2 },
            { transform: `translate(${Math.random() * 80 - 40}px,105vh)`, opacity: 0 },
          ],
          { duration: 1600 + Math.random() * 1400, delay: Math.random() * 600, fill: 'both' },
        );
      }
    } else {
      emblem.animate(
        [
          { transform: 'perspective(700px) scale(0) rotateY(-720deg)' },
          { transform: 'perspective(700px) scale(1.35) rotateY(0)', offset: 0.75 },
          { transform: 'none' },
        ],
        { duration: 1200, easing: 'ease-out' },
      );
      if (kind === 'win')
        for (let k = 0; k < 70; k++) {
          const e = el('span', 'spark');
          e.style.background = ['#ffd257', '#ef5b5b', '#59b4ff', '#6fdc8c', '#c58bff'][k % 5];
          box.append(e);
          const a = Math.random() * Math.PI * 2,
            r = 150 + Math.random() * 350;
          e.animate(
            [
              { transform: 'translate(0,0) rotateX(0)', opacity: 1 },
              {
                transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotateX(720deg)`,
                opacity: 1,
                offset: 0.6,
              },
              {
                transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 250}px) rotateX(1200deg)`,
                opacity: 0,
              },
            ],
            { duration: 2000, delay: 600 + Math.random() * 300, fill: 'both', easing: 'ease-out' },
          );
        }
    }
    word.animate(
      [
        { transform: 'perspective(700px) translateZ(500px)', opacity: 0 },
        { transform: 'perspective(700px) translateZ(-60px)', opacity: 1, offset: 0.7 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 700, delay: 500, fill: 'backwards' },
    );
  }
  return new Promise((done) => {
    let timer;
    const end = () => {
      clearTimeout(timer);
      box.onclick = null;
      if (g !== shared.gen) return;
      box.hidden = true;
      done();
    };
    timer = setTimeout(end, still ? 1200 : 2800);
    box.onclick = end;
  });
}
// revelação 3D de um baralho novo (um toque continua)
export async function unlockFx(names) {
  for (const name of names) {
    const box = $('unlock'),
      g = shared.gen,
      d = DECKS.find((d) => d.name === name),
      still = calm();
    box.innerHTML = `<div class="urays"></div><h2>Baralho desbloqueado!</h2><div class="uscene"><div class="ucard"><div class="uface">${shared.ART(d.icon)}<b></b><span></span></div><div class="uback">🔒</div></div></div><button class="big main">Continuar</button>`;
    box.querySelector('.uface b').textContent = d.name;
    box.querySelector('.uface span').textContent = d.desc;
    box.hidden = false;
    if (!still) {
      const card = box.querySelector('.ucard');
      card.animate(
        [
          { transform: 'translateY(60vh) rotateY(180deg) scale(.4)' },
          { transform: 'translateY(0) rotateY(180deg)', offset: 0.25 },
          { transform: 'rotateY(180deg) rotate(-7deg)', offset: 0.32 },
          { transform: 'rotateY(180deg) rotate(7deg)', offset: 0.39 },
          { transform: 'rotateY(180deg) rotate(-7deg)', offset: 0.46 },
          { transform: 'rotateY(180deg)', offset: 0.52 },
          { transform: 'rotateY(720deg) scale(1.18)', offset: 0.85 },
          { transform: 'rotateY(720deg)' },
        ],
        { duration: 2200, easing: 'ease-in-out' },
      );
      for (const q of ['h2', '.urays', 'button'])
        box.querySelector(q).animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 400,
          delay: 1600,
          fill: 'backwards',
        });
      for (let k = 0; k < 50; k++) {
        const e = el('span', 'spark');
        box.append(e);
        const a = Math.random() * Math.PI * 2,
          r = 140 + Math.random() * 280;
        e.style.background = ['#ffd257', '#fff', '#59b4ff', '#c58bff'][k % 4];
        e.animate(
          [
            { transform: 'translate(0,0) scale(0)', opacity: 0 },
            { opacity: 1, offset: 0.1 },
            {
              transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) rotate(720deg) scale(1)`,
              opacity: 0,
            },
          ],
          { duration: 1400, delay: 1500 + Math.random() * 300, fill: 'both', easing: 'ease-out' },
        );
      }
    }
    await new Promise((done) => {
      box.querySelector('button').onclick = () => {
        box.hidden = true;
        done();
      };
    });
    if (g !== shared.gen) return;
  }
}
export function endFx(won) {
  if (calm()) return;
  $('end').firstElementChild.animate(
    [
      { transform: 'perspective(700px) rotateX(-90deg) scale(.5)', opacity: 0 },
      { transform: 'perspective(700px) rotateX(12deg) scale(1.04)', opacity: 1, offset: 0.7 },
      { transform: 'none' },
    ],
    { duration: 600 },
  );
  if (won)
    for (let k = 0; k < 60; k++) {
      const e = sprite('confetti', '', rand(0, innerWidth), -20, rand(7, 13));
      e.style.background = ['#ffd257', '#ef5b5b', '#59b4ff', '#6fdc8c', '#c58bff'][k % 5];
      fly(
        e,
        [
          { transform: 'translate3d(0,0,0) rotateX(0) rotateY(0)' },
          {
            transform: `translate3d(${rand(-120, 120)}px,${innerHeight + 60}px,0) rotateX(${rand(-900, 900)}deg) rotateY(${rand(-900, 900)}deg)`,
          },
        ],
        rand(1400, 2600),
        { delay: rand(0, 500), easing: 'linear' },
      );
    }
}

// corre no arranque, chamado pelo main.js
export function init() {
  shared.shot = null;
  COLORS = {
    shield: '#3fa9ff',
    fort: '#e8e0c8',
    bomb: '#ff4141',
    bounty: '#ffd257',
    heir: '#ff8fd0',
    backCap: '#c58bff',
    backStep: '#c58bff',
    frozen: '#aef1ff',
    pacified: '#ff9f43',
    heavy: '#9aa0aa',
    recruit: '#6fdc8c',
  };
  shared.counts = null;
  THEME = {
    'Jogada dupla': 'speed',
    Raio: 'bolt',
    Nevasca: 'ice',
    Glaciar: 'ice',
    Milícia: 'army',
    'Exército sombrio': 'army',
    Reforço: 'army',
    'Segunda oportunidade': 'army',
    Ressurreição: 'angel',
    Clone: 'angel',
    Detonar: 'boom',
    Meteoro: 'meteor',
    'Chuva de meteoros': 'meteor',
    Terramoto: 'quake',
    'Marcha forçada': 'quake',
    Falange: 'shield',
    Bênção: 'shield',
    Teletransporte: 'portal',
    Permuta: 'portal',
    Conversão: 'portal',
    Sacrifício: 'skull',
    Execução: 'skull',
    'Roleta russa': 'skull',
    'Golpe de estado': 'skull',
    Destino: 'coin',
    'Cofre real': 'coin',
    'Ladrão de mana': 'coin',
    Arquivista: 'cards',
    Apagão: 'dark',
    'Campo minado': 'boom',
    'Golpe crítico': 'bolt',
    Duelo: 'blades',
    Julgamento: 'blades',
  };
  GLYPH = {
    speed: '⏩',
    bolt: '⚡',
    ice: '❄',
    army: '♟',
    angel: '✨',
    boom: '✸',
    meteor: '☄',
    quake: '⬣',
    shield: '🛡',
    portal: '◎',
    skull: '💀',
    coin: '🪙',
    cards: '🂠',
    dark: '●',
    blades: '⚔',
  };
  TINT = {
    speed: '#ffd257',
    bolt: '#fff36b',
    ice: '#aef1ff',
    army: '#6fdc8c',
    angel: '#fff6c2',
    boom: '#ff8a3d',
    meteor: '#ff6a2b',
    quake: '#c9a36a',
    shield: '#59b4ff',
    portal: '#c58bff',
    skull: '#ff4141',
    coin: '#ffd257',
    cards: '#f7f3ea',
    dark: '#7a5cff',
    blades: '#e8e8f0',
  };
  FACE_ROT = [
    [0, 0],
    [0, -90],
    [-90, 0],
    [90, 0],
    [0, 90],
    [0, 180],
  ];
}
