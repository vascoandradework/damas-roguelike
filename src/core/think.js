import { bestMove, choosePlay } from './bot.js';
import { best4 } from './four.js';
import { botMove } from './chess.js';

const JOBS = { move: bestMove, card: choosePlay, four: best4, chess: botMove };
export const work = (job, args) => JOBS[job](...args);

// os bots pensam num worker, para a página não parar enquanto eles fazem contas
let worker = null,
  broken = typeof Worker === 'undefined',
  count = 0;
const waiting = new Map();
function giveUp() {
  // sem worker (browser antigo) pensam na própria página
  broken = true;
  worker?.terminate();
  for (const w of waiting.values()) w.done(work(w.job, w.args));
  waiting.clear();
}
export function think(job, ...args) {
  if (broken) return Promise.resolve(work(job, args));
  return new Promise((done) => {
    const id = ++count;
    waiting.set(id, { job, args, done });
    try {
      if (!worker) {
        worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        worker.onerror = giveUp;
        worker.onmessage = ({ data }) => {
          waiting.get(data.id)?.done(data.out);
          waiting.delete(data.id);
        };
      }
      worker.postMessage({ id, job, args });
    } catch {
      giveUp();
    }
  });
}
