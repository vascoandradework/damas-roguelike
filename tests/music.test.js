import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUEUE_MAX,
  addSong,
  dropSong,
  nextSong,
  readMusic,
  silence,
  startQueue,
  stopSong,
  trackLink,
} from '../src/core/music.js';

const s = (k) => ({ k, id: 'ng9rl', t: 'T' + k, ar: 'Z', d: 90, by: 'Ana', me: 'x' });

test('links do Audius', () => {
  const ok = 'https://audius.co/bsdu/lofi-1';
  for (const u of [ok, 'audius.co/bsdu/lofi-1?x=1', ' https://www.audius.co/bsdu/lofi-1/ '])
    assert.equal(trackLink(u), ok, u);
  for (const u of ['lofi', 'daft punk', '', 'https://evil.com/a/b', 'https://audius.co/bsdu'])
    assert.equal(trackLink(u), null, u);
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

test('parar guarda a fila e tocar continua com a seguinte', () => {
  let M = addSong(addSong(addSong(silence(), s('a'), 1), s('b'), 1), s('c'), 1);
  assert.equal(startQueue(M, 2), null);
  M = stopSong(M);
  assert.equal(M.now, null);
  assert.deepEqual(
    M.q.map((x) => x.k),
    ['b', 'c'],
  );
  assert.equal(stopSong(M), null);
  // uma música nova toca logo, e a fila fica para depois dela
  assert.equal(addSong(M, s('d'), 3).q.length, 2);
  M = startQueue(M, 4);
  assert.equal(M.now.k, 'b');
  assert.equal(M.now.at, 4);
  assert.equal(M.q.length, 1);
  assert.equal(startQueue(silence(), 5), null);
});

test('a fila tem limite', () => {
  let M = addSong(silence(), s('a'), 0);
  for (let i = 0; i < QUEUE_MAX; i++) M = addSong(M, s('q' + i), 0);
  assert.equal(addSong(M, s('z'), 0), null);
});

test('lixo vindo da rede não passa', () => {
  assert.deepEqual(readMusic(null), silence());
  assert.deepEqual(readMusic('{'), silence());
  const bad = {
    now: { k: 'a', id: '"><script>', at: 1 },
    q: [s('b'), { k: 1, id: 'ng9rl' }, { ...s('c'), d: 'x' }, null],
  };
  const M = readMusic(JSON.stringify(bad));
  assert.equal(M.now, null);
  assert.deepEqual(M.q, [s('b')]);
});
