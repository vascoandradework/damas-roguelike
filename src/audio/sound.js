import { ls } from '../online/account.js';

/* som do chat: dois toques em madeira */
export const Sound = (() => {
  let ctx = null,
    buf = null,
    last = 0;
  // os browsers só deixam tocar depois de um toque ou tecla na página
  async function wake() {
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') await ctx.resume();
      buf ||= await ctx.decodeAudioData(
        await (await fetch('assets/sounds/knock.mp3')).arrayBuffer(),
      );
    } catch {}
  }
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, { passive: true });
  const muted = () => ls.get('damas-mute') === '1';
  // várias mensagens seguidas tocam só uma vez
  function chat(force) {
    if (
      (muted() && !force) ||
      !ctx ||
      !buf ||
      ctx.state !== 'running' ||
      (!force && Date.now() - last < 1500)
    )
      return false;
    last = Date.now();
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.connect(ctx.destination);
    s.start();
    return true;
  }
  return {
    chat,
    muted,
    wake,
    async toggle() {
      ls.set('damas-mute', muted() ? '0' : '1');
      if (!muted()) {
        await wake();
        chat(true);
      }
      return muted();
    },
  };
})();
