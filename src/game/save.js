import { shared } from '../core/state.js';
import { LIVES, STAKES, STARTER } from './config.js';
import { idOf } from '../core/cards.js';
import { isLevel } from '../core/levels.js';

export const saveProgress = () => {
  try {
    localStorage.setItem('damas-progress', JSON.stringify(shared.progress));
  } catch {}
};
export const prog = (name) => (shared.progress[name] ||= { won: 0, wins: 0, best: 0 });
export const topStake = (name) => Math.min(STAKES.length, prog(name).won + 1);
export const fresh = () => ({
  v: 2,
  seed: '',
  copies: [],
  buffs: {},
  pick: null,
  stake: 1,
  started: false,
  deckName: '',
  chest: null,
  act: 1,
  map: null,
  unlocked: [...STARTER],
  deck: [...STARTER],
  lives: LIVES,
  coins: 0,
  at: null,
  path: [],
  offers: {},
  fighting: false,
  speed: 'normal',
  level: 'normal', // dificuldade desta campanha
  botLevel: 'normal', // a última escolhida fora da campanha
  run: { wins: 0, caps: 0, cards: 0, luck: 0, hurt: false },
});

export const persist = () => {
  try {
    localStorage.setItem('damas-save', JSON.stringify(shared.save));
  } catch {}
};
// seeds: o acaso da campanha sai da seed + o sítio onde acontece (recarregar não muda nada)
export function seeded(key, fn) {
  if (!shared.save.seed) return fn();
  let h = 2166136261;
  for (const c of `${shared.save.seed}|${key}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const real = Math.random;
  Math.random = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = real;
  }
}
export const here = () => `${shared.save.act}:${shared.nodeId ?? shared.save.at}`;
export const cleanSeed = (v) =>
  v
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
export const newSeed = () =>
  Array.from(
    { length: 8 },
    () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[(Math.random() * 32) | 0],
  ).join('');
export const newRun = () => {
  const { speed, level, botLevel } = shared.save;
  shared.save = { ...fresh(), speed, level, botLevel };
  persist();
};
// o Guardião do primeiro mapa é mais brando: começa sem mana
export const firstBoss = (i) => i === 0 && shared.save.act === 1;
// corre no arranque, chamado pelo main.js
export function init() {
  shared.progress = {};
  try {
    shared.progress = JSON.parse(localStorage.getItem('damas-progress')) || {};
  } catch {}
  shared.save = fresh();
  shared.boss = 0;
  shared.nodeId = null;
  shared.level = 'normal';
  shared.foeName = 'O bot';
  shared.ended = true;
  try {
    const x = JSON.parse(
      (localStorage.getItem('damas-save') || 'null').replaceAll('Críptida', 'Espelho'),
    );
    if (x && x.v === 2) {
      shared.save = { ...fresh(), ...x };
      if (!x.copies)
        shared.save.copies = Object.entries(x.extra || {})
          .flatMap(([n, k]) => Array(k).fill(n))
          .filter((n) => idOf(n) >= 0);
      delete shared.save.extra;
      if (x.started === undefined && x.path?.length) shared.save.started = true;
      const ok = (n) => idOf(n) >= 0;
      shared.save.unlocked = shared.save.unlocked.filter(ok);
      shared.save.deck = shared.save.deck.filter(ok);
    } else if (x) {
      shared.save.speed = x.speed || 'normal';
      shared.save.level = x.level || 'normal';
    }
  } catch {}
  if (!isLevel(shared.save.level)) shared.save.level = 'normal';
  if (!isLevel(shared.save.botLevel)) shared.save.botLevel = shared.save.level;
}
