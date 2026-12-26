import { shared } from '../core/state.js';

/* arte das cartas míticas */

// corre no arranque, chamado pelo main.js
export function init() {
  (() => {
    const svg = (body) =>
      `<svg viewBox="0 0 100 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="80" fill="#6d0014"/><circle cx="50" cy="34" r="46" fill="#ff4b4b" opacity=".45"/>${body}</svg>`;
    let dna = '';
    for (let i = 0; i < 10; i++) {
      const x = 18 * Math.sin(i * 0.8),
        y = 8 + i * 7;
      dna += `<path d="M${50 + x} ${y}H${50 - x}" stroke="#fff8" stroke-width="1.5"/><circle cx="${50 + x}" cy="${y}" r="4" fill="#fff"/><circle cx="${50 - x}" cy="${y}" r="4" fill="#ffd24a"/>`;
    }
    const art = {
      ADN: svg(dna),
      'Planta-mestra': svg(
        '<g fill="none" stroke="#fff" stroke-width="2"><rect x="18" y="14" width="42" height="52" rx="4" stroke-dasharray="4 3"/><rect x="42" y="20" width="40" height="50" rx="4" fill="#fff2"/><path d="M50 34h24M50 44h24M50 54h16"/></g>',
      ),
      Espelho: svg(
        '<g stroke="#ffd24a" stroke-width="4" fill="#d9f1ff"><ellipse cx="50" cy="34" rx="20" ry="26"/></g><path d="M50 60v14M40 76h20" stroke="#ffd24a" stroke-width="5" stroke-linecap="round"/><path d="M40 26l12-10M42 38l20-17" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
      ),
      Mímico: svg(
        '<path d="M16 16Q34 8 48 20Q52 58 32 68Q14 56 16 16Z" fill="#fff"/><path d="M84 16Q66 8 52 20Q48 58 68 68Q86 56 84 16Z" fill="#ffd24a"/><g fill="#2a0008"><ellipse cx="26" cy="32" rx="5" ry="3"/><ellipse cx="40" cy="32" rx="5" ry="3"/><ellipse cx="60" cy="32" rx="5" ry="3"/><ellipse cx="74" cy="32" rx="5" ry="3"/></g><path d="M24 48q8 9 16 0M60 52q8-9 16 0" fill="none" stroke="#2a0008" stroke-width="3"/>',
      ),
      Perkeo: svg(
        '<path d="M30 20h40l-4 20q-4 14-16 14T34 40Z" fill="#ffd24a" stroke="#7a4b00" stroke-width="2"/><path d="M50 54v14M36 70h28" stroke="#ffd24a" stroke-width="5" stroke-linecap="round"/><ellipse cx="50" cy="24" rx="18" ry="5" fill="#8a0a2a"/><g fill="#fff"><circle cx="24" cy="18" r="2"/><circle cx="78" cy="14" r="3"/><circle cx="82" cy="44" r="2"/></g>',
      ),
    };
    const base = shared.ART;
    shared.ART = Object.assign((n) => art[n] || base(n), base);
    const family = shared.ART.family;
    shared.ART.family = (n) => (art[n] ? 'Mítica' : family(n));
  })();
}
