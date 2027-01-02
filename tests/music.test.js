import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUEUE_MAX,
  addSong,
  dropSong,
  nextSong,
  readMusic,
  silence,
  videoId,
} from '../src/core/music.js';

const A = 'dQw4w9WgXcQ',
  s = (k) => ({ k, id: A, t: 'T' + k, by: 'Ana', me: 'x' });

test('links do YouTube', () => {
  for (const u of [
    `https://www.youtube.com/watch?v=${A}&t=3s`,
    `https://youtu.be/${A}?si=abc`,
    `youtube.com/shorts/${A}`,
    `https://music.youtube.com/watch?v=${A}&list=RD`,
    ` https://m.youtube.com/live/${A} `,
  ])
    assert.equal(videoId(u), A, u);
  for (const u of [
    'lofi',
    'daft punk',
    '',
    'https://evil.com/watch?v=' + A,
    'youtube.com/watch?v=x',
  ])
    assert.equal(videoId(u), null, u);
});

test('a primeira toca logo, as outras ficam na fila', () => {
  let M = addSong(silence(), s('a'), 10);
  assert.equal(M.now.at, 10);
  M = addSong(addSong(M, s('b'), 20), s('c'), 20);
  assert.deepEqual(
    M.q.map((x) => x.k),
    ['b', 'c'],
  );
  M = dropSong(M, 'b');
  assert.equal(dropSong(M, 'b'), null);
  M = nextSong(M, 'a', 30);
  assert.equal(M.now.k, 'c');
  assert.equal(M.now.at, 30);
  // dois browsers a avisar que a mesma música acabou só passam uma à frente
  assert.equal(nextSong(M, 'a', 31), null);
  assert.equal(nextSong(M, 'c', 40).now, null);
});

test('a fila tem limite', () => {
  let M = addSong(silence(), s('a'), 0);
  for (let i = 0; i < QUEUE_MAX; i++) M = addSong(M, s('q' + i), 0);
  assert.equal(addSong(M, s('z'), 0), null);
});

test('lixo vindo da rede não passa', () => {
  assert.deepEqual(readMusic(null), silence());
  assert.deepEqual(readMusic('{'), silence());
  const bad = { now: { k: 'a', id: '"><script>', at: 1 }, q: [s('b'), { k: 1, id: A }, null] };
  const M = readMusic(JSON.stringify(bad));
  assert.equal(M.now, null);
  assert.deepEqual(M.q, [s('b')]);
});
