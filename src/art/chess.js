/* Peças de xadrez em SVG, da mesma madeira das damas. As cores vêm do CSS (--c, --e, --i). */
const BASE = '<path d="M12 41h24l-1.5-5h-21z"/><path d="M15 36h18l-2-4H17z"/>',
  SHAPES = [
    '',
    '<circle cx="24" cy="15" r="6.5"/><path d="M19 22h10l-1 3c1 4 3 6 4 8H16c1-2 3-4 4-8z"/>' +
      BASE,
    '<path d="M16 33c0-7 8-9 8-15-3 2-5 5-9 5-2.5 0-4.5-2.5-3.5-4.5L18 9.5 18.5 5l5 3.5C32 10 35 18 33.5 33z"/><circle class="x" cx="20.5" cy="13.5" r="1.3"/><path class="l" d="M27 12.5c3 4 4 10 3.5 17"/>' +
      BASE,
    '<circle cx="24" cy="6.5" r="2.5"/><path d="M24 9c5 4 8 8 8 12 0 3-2 5-4 6l2 6H18l2-6c-2-1-4-3-4-6 0-4 3-8 8-12z"/><path class="l" d="M24 14.5v8M20.5 18h7"/>' +
      BASE,
    '<path d="M13 8h5v4h3.5V8h5v4H30V8h5v9l-3 3 1 13H15l1-13-3-3z"/><path class="l" d="M16 20h16"/>' +
      BASE,
    '<path d="M11 14l5.5 8L18 9.5l6 11.5 6-11.5L31.5 22l5.5-8-4 19H15z"/><circle cx="10.5" cy="12" r="2.3"/><circle cx="18" cy="8" r="2.3"/><circle cx="30" cy="8" r="2.3"/><circle cx="37.5" cy="12" r="2.3"/><path class="l" d="M15.5 28.5h17"/>' +
      BASE,
    '<path d="M22.5 3h3v3.5H29v3h-3.5V14h-3V9.5H19v-3h3.5z"/><path d="M24 14c3-3 12-2 12 5 0 6-4 8-5 14H17c-1-6-5-8-5-14 0-7 9-8 12-5z"/><path class="l" d="M24 15v11M16.5 28.5h15"/>' +
      BASE,
  ].map((x) => `<svg viewBox="0 0 48 46" aria-hidden="true">${x}</svg>`);
export const chessArt = (k) => SHAPES[k] || '';
