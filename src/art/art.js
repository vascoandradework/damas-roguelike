import { shared } from '../core/state.js';

// ilustrações originais em SVG, uma por carta (viewBox 0 0 64 64)

// corre no arranque, chamado pelo main.js
export function init() {
  shared.ART = (() => {
    const G = '#ffd257',
      W = '#f7f3ea',
      K = '#26211d',
      R = '#ef5b5b',
      B = '#59b4ff',
      V = '#6fdc8c';
    const pc = (x, y, r = 10, f = W) => {
      const dark = f === K;
      return `<ellipse cx="${x}" cy="${y + r * 0.28}" rx="${r}" ry="${r * 0.96}" fill="${dark ? '#050403' : '#8d7c5c'}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${dark ? '#c9b9a5' : '#fff'}" stroke-width="1"/><circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="${dark ? '#000' : '#a8956f'}" stroke-width="1.5"/><ellipse cx="${x - r * 0.3}" cy="${y - r * 0.45}" rx="${r * 0.34}" ry="${r * 0.16}" fill="#fff" opacity="${dark ? 0.35 : 0.8}" transform="rotate(-35 ${x - r * 0.3} ${y - r * 0.45})"/>`;
    };
    const path = (d, f = 'none', s = 'none', w = 3) =>
      `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const arrow = (x1, y1, x2, y2, c = G, w = 4) => {
      const a = Math.atan2(y2 - y1, x2 - x1),
        p = (t) =>
          `${(x2 - 9 * Math.cos(a + t)).toFixed(1)} ${(y2 - 9 * Math.sin(a + t)).toFixed(1)}`;
      return path(`M${x1} ${y1}L${x2} ${y2}M${p(0.6)}L${x2} ${y2}L${p(-0.6)}`, 'none', c, w);
    };
    const crown = (x, y, s = 1, c = G) =>
      path(
        `M${x - 14 * s} ${y + 8 * s}L${x - 16 * s} ${y - 9 * s}L${x - 6 * s} ${y - 1 * s}L${x} ${y - 12 * s}L${x + 6 * s} ${y - 1 * s}L${x + 16 * s} ${y - 9 * s}L${x + 14 * s} ${y + 8 * s}Z`,
        c,
        '#8a6a10',
        1.5,
      );
    const shield = (c = B) =>
      path('M32 5L54 13V30C54 46 44 55 32 60C20 55 10 46 10 30V13Z', c, W, 2.5);
    const drop = (x, y, s = 1, c = B) =>
      path(
        `M${x} ${y - 10 * s}L${x + 7 * s} ${y}L${x} ${y + 10 * s}L${x - 7 * s} ${y}Z`,
        c,
        W,
        1.5,
      );
    const flake = (x, y, s, c = B) =>
      [0, 60, 120]
        .map(
          (a) =>
            `<g transform="rotate(${a} ${x} ${y})">${path(`M${x} ${y - s}V${y + s}M${x - s * 0.3} ${y - s * 0.7}L${x} ${y - s * 0.45}L${x + s * 0.3} ${y - s * 0.7}M${x - s * 0.3} ${y + s * 0.7}L${x} ${y + s * 0.45}L${x + s * 0.3} ${y + s * 0.7}`, 'none', c, 2.5)}</g>`,
        )
        .join('');
    const card = (x, y, a = 0, f = W) =>
      `<rect x="${x}" y="${y}" width="20" height="28" rx="3" fill="${f}" stroke="#555" stroke-width="2" transform="rotate(${a} ${x + 10} ${y + 14})"/>`;
    const x = (a, b, s = 8, c = R) =>
      path(
        `M${a - s} ${b - s}L${a + s} ${b + s}M${a + s} ${b - s}L${a - s} ${b + s}`,
        'none',
        c,
        5,
      );
    const art = {
      Escudo: shield() + pc(32, 30, 11),
      Fortaleza:
        path('M10 58V16H18V23H26V16H38V23H46V16H54V58Z', '#b7b0a3', W, 2) +
        path('M25 58V45Q32 34 39 45V58Z', K),
      'Peça-bomba':
        pc(28, 38, 19, K) +
        path('M40 24Q46 8 56 14', 'none', '#c9a36a', 4) +
        path('M56 4L58 11L64 14L58 17L56 24L53 17L47 14L53 11Z', G),
      Herança:
        path('M22 20Q4 38 14 54Q32 64 50 54Q60 38 42 20Z', '#b98545', W, 2) +
        path('M22 20L18 8L32 13L46 8L42 20Z', '#b98545', W, 2) +
        drop(32, 40, 1.2),
      Muralha: [0, 1, 2, 3]
        .map((r) =>
          [0, 1, 2]
            .map(
              (c) =>
                `<rect x="${4 + c * 20 - (r % 2) * 8}" y="${10 + r * 12}" width="18" height="10" fill="#c96f4a" stroke="${W}" stroke-width="1.5"/>`,
            )
            .join(''),
        )
        .join(''),
      Armadilha:
        path('M6 40Q32 64 58 40Z', '#777', W, 2) +
        path('M6 40L12 26L18 40L25 24L32 40L39 24L46 40L52 26L58 40', '#ddd', '#555', 2) +
        pc(32, 13, 9, K),
      Trégua:
        path('M16 60V6', 'none', '#c9a36a', 4) +
        path('M18 8Q32 2 40 10T58 10V34Q48 40 40 34T18 34Z', W, '#999', 1.5),
      'Recuo tático': pc(42, 18, 11) + arrow(42, 34, 14, 56) + pc(14, 32, 8, K),
      Retirada: pc(32, 17, 12) + arrow(32, 33, 32, 58),
      Investida: [14, 32, 50].map((a) => pc(a, 14, 8) + arrow(a, 26, a, 56, R)).join(''),
      'Salto fantasma':
        path('M36 58V34Q36 18 47 18T58 34V58L52 52L47 58L42 52Z', '#cfe8ff', B, 2) +
        `<circle cx="43" cy="32" r="3" fill="${K}"/><circle cx="52" cy="32" r="3" fill="${K}"/>` +
        pc(20, 46, 9) +
        path('M8 34Q18 6 36 14', 'none', G, 4),
      'Passo lateral': pc(32, 32, 11) + arrow(18, 32, 3, 32) + arrow(46, 32, 61, 32),
      'Salto em frente':
        pc(32, 50, 10) + path('M20 40Q32 26 44 40', 'none', W, 2) + arrow(32, 36, 32, 5),
      Teletransporte:
        [24, 16, 8]
          .map(
            (r, i) =>
              `<ellipse cx="32" cy="34" rx="${r + 4}" ry="${r}" fill="none" stroke="${['#8a5cff', B, '#cfe8ff'][i]}" stroke-width="4"/>`,
          )
          .join('') +
        pc(32, 34, 6) +
        drop(10, 10, 0.6, G) +
        drop(55, 54, 0.6, G),
      Troca: pc(14, 18, 10) + pc(50, 46, 10) + arrow(28, 14, 52, 28) + arrow(36, 50, 12, 36),
      Permuta:
        pc(14, 46, 11) + pc(50, 18, 11, K) + arrow(14, 30, 34, 14) + arrow(50, 34, 30, 50, R),
      'Jogada dupla': path('M6 14L28 32L6 50ZM34 14L58 32L34 50Z', G, '#8a6a10', 2),
      Coroação: crown(32, 18) + pc(32, 46, 14),
      'Rainha por um turno':
        path(
          'M14 6H50M14 58H50M18 6Q18 24 32 32Q46 40 46 58M46 6Q46 24 32 32Q18 40 18 58',
          'none',
          W,
          3,
        ) +
        path('M22 14H42L32 28Z', G) +
        crown(32, 52, 0.7),
      Reforço: pc(24, 36, 17) + path('M48 6V30M36 18H60', 'none', V, 7),
      Ressurreição:
        pc(32, 48, 11) +
        path('M22 46Q0 36 6 14Q14 30 26 34ZM42 46Q64 36 58 14Q50 30 38 34Z', W, '#aaa', 1.5) +
        `<ellipse cx="32" cy="14" rx="13" ry="5" fill="none" stroke="${G}" stroke-width="4"/>`,
      'Regresso real':
        crown(32, 32, 1.2) +
        path('M54 38A24 24 0 1 1 46 14', 'none', V, 4) +
        arrow(42, 11, 52, 19, V),
      Clone: `<g opacity=".55">${pc(22, 24, 15, B)}</g>` + pc(40, 40, 15),
      Congelar:
        `<rect x="12" y="12" width="40" height="40" rx="7" fill="#9bd8ff66" stroke="${B}" stroke-width="3"/>` +
        pc(32, 32, 13, K) +
        flake(50, 14, 11, W),
      Nevasca: flake(20, 20, 15) + flake(46, 30, 12, W) + flake(24, 48, 11, W) + flake(52, 54, 8),
      Desarmar:
        path('M14 10L46 42', 'none', '#ddd', 7) +
        path('M36 48L52 32M44 40L56 54', 'none', '#c9a36a', 6) +
        x(20, 46, 10),
      'Peso de chumbo':
        path('M24 20Q32 2 40 20', 'none', '#aaa', 5) +
        path('M20 20H44L56 58H8Z', '#666c75', W, 2) +
        crown(32, 42, 0.6),
      Destronar:
        `<g transform="rotate(35 42 18)">${crown(42, 18, 0.9)}</g>` +
        pc(24, 44, 14, K) +
        arrow(54, 30, 56, 56, R),
      Empurrão:
        pc(46, 18, 11, K) + arrow(8, 56, 34, 30) + path('M22 24L26 30M38 46L32 42', 'none', W, 3),
      Puxão:
        path('M18 8V30A14 14 0 0 0 46 30V8H36V30A4 4 0 0 1 28 30V8Z', R, W, 2) +
        path('M18 8H28V16H18ZM36 8H46V16H36Z', '#ddd') +
        pc(32, 54, 8, K),
      Raio: pc(32, 50, 11, K) + path('M36 2L16 34H29L24 54L48 24H34L44 2Z', G, '#fff', 1.5),
      Sacrifício:
        pc(16, 46, 11) +
        pc(48, 18, 11, K) +
        x(16, 46, 11) +
        x(48, 18, 11) +
        path('M26 36L38 28', 'none', G, 4),
      'Sangue-frio':
        path('M32 56C-6 32 14 2 32 20C50 2 70 32 32 56Z', '#7fc8ff', W, 2) + flake(32, 32, 12, W),
      'Escolha livre':
        pc(32, 50, 9) + arrow(28, 38, 8, 12) + arrow(32, 36, 32, 6, V) + arrow(36, 38, 56, 12, B),
      Saque:
        path('M10 30H54V56H10Z', '#a56b35', W, 2) +
        path('M10 30Q10 12 32 12T54 30Z', '#c58a4b', W, 2) +
        `<rect x="27" y="26" width="10" height="12" fill="${G}"/>` +
        drop(12, 10, 0.7) +
        drop(54, 8, 0.7),
      Estudo:
        path('M4 14Q20 8 32 18Q44 8 60 14V52Q44 46 32 56Q20 46 4 52Z', W, '#777', 2) +
        path('M32 18V56M10 24L25 27M10 34L25 37M39 27L54 24M39 37L54 34', 'none', '#777', 2),
      Reciclar:
        card(22, 18) +
        path('M10 38A22 22 0 0 1 46 14M54 26A22 22 0 0 1 18 50', 'none', V, 4) +
        arrow(40, 10, 49, 18, V) +
        arrow(24, 54, 15, 46, V),
      Carteirista:
        card(32, 6, 18) +
        path(
          'M4 60L8 40Q14 30 26 34L40 28Q46 30 40 36L30 42L44 40Q48 46 40 48L22 56Z',
          '#e0ac7e',
          K,
          2,
        ),
      Investimento:
        [52, 44, 36]
          .map(
            (y) =>
              `<ellipse cx="18" cy="${y}" rx="13" ry="5" fill="${G}" stroke="#8a6a10" stroke-width="2"/>`,
          )
          .join('') +
        path('M34 56L44 40L50 46L60 14', 'none', V, 4) +
        arrow(56, 26, 61, 10, V),
      Dreno:
        drop(16, 22, 1.6, R) +
        drop(50, 44, 1.6) +
        arrow(28, 22, 48, 26) +
        path('M22 40Q28 52 40 48', 'none', G, 3),
    };
    const sm = (a, b) => pc(a, b, 9);
    Object.assign(art, {
      Recruta: pc(32, 42, 15) + path('M20 16L32 6L44 16M20 26L32 16L44 26', 'none', V, 5),
      'Último fôlego': path('M32 40C8 24 18 2 32 16C46 2 56 24 32 40Z', R, W, 2) + pc(32, 50, 11),
      Paraquedista:
        path('M8 26Q10 4 32 4T56 26Q44 18 32 26Q20 18 8 26Z', R, W, 2) +
        path('M8 26L28 44M56 26L36 44M32 26V40', 'none', W, 2) +
        pc(32, 50, 10),
      Milícia: sm(16, 42) + sm(48, 42) + sm(32, 22) + path('M54 4V20M46 12H62', 'none', V, 5),
      Herdeiro: pc(22, 22, 15) + pc(46, 46, 11) + arrow(40, 16, 50, 32, V),
      Treino:
        path('M12 32H52', 'none', '#ddd', 5) +
        path('M8 18V46M16 14V50M48 14V50M56 18V46', 'none', '#aab', 6) +
        path('M22 58L32 50L42 58', 'none', V, 4),
      Estandarte:
        path('M14 60V4', 'none', '#c9a36a', 4) +
        path('M16 6H56L46 18L56 30H16Z', R, W, 2) +
        path('M28 10L38 14V20Q36 26 28 28Q20 26 18 20V14Z', B, W, 1.5),
      Formação: `<g transform="translate(0 14) scale(.6)">${shield()}</g><g transform="translate(26 8) scale(.6)">${shield(V)}</g>`,
      Oferenda:
        path('M10 40H54L48 56H16Z', '#8d8a99', W, 2) +
        pc(32, 28, 11) +
        drop(14, 16, 0.9) +
        drop(50, 16, 0.9) +
        arrow(32, 14, 32, 3),
      Tributo:
        drop(32, 16, 1.3) +
        drop(16, 32) +
        drop(48, 32) +
        path('M8 48Q32 66 56 48L50 42H14Z', G, '#8a6a10', 2),
      Detonar:
        path(
          'M32 2L39 20L58 10L48 30L62 40L43 42L46 62L32 48L18 62L21 42L2 40L16 30L6 10L25 20Z',
          '#ff8a3d',
          G,
          2,
        ) + pc(32, 33, 10, K),
      Estilhaçar:
        path(
          'M14 14L30 10L26 30L10 34ZM36 8L54 18L42 30ZM12 40L30 36L24 56ZM36 36L56 34L50 56L34 54Z',
          '#9bd8ff',
          W,
          2,
        ) + path('M32 4L28 24L38 34L30 60', 'none', R, 4),
      Barricada:
        path('M6 22H58V32H6ZM6 40H58V50H6Z', '#c9a36a', K, 2) +
        path('M14 12L22 58M50 12L42 58', 'none', '#a56b35', 6),
    });
    // cada família tem o seu cenário
    const FAMILY = {
      Defesa: [
        'Falange',
        'Bênção',
        'Fosso',
        'Campo minado',
        'Purificação',
        'Dissipar',
        'Escudo',
        'Fortaleza',
        'Peça-bomba',
        'Herança',
        'Muralha',
        'Armadilha',
        'Trégua',
        'Formação',
        'Herdeiro',
        'Barricada',
        'Estandarte',
      ],
      Movimento: [
        'Marcha forçada',
        'Ilusão',
        'Exílio',
        'Recuo tático',
        'Retirada',
        'Salto fantasma',
        'Passo lateral',
        'Salto em frente',
        'Teletransporte',
        'Troca',
        'Permuta',
        'Jogada dupla',
      ],
      Exército: [
        'Exército sombrio',
        'Segunda oportunidade',
        'Alistamento',
        'Colheita',
        'Conversão',
        'Reforço',
        'Ressurreição',
        'Clone',
        'Recruta',
        'Último fôlego',
        'Paraquedista',
        'Milícia',
        'Treino',
        'Oferenda',
      ],
      Controlo: [
        'Terramoto',
        'Glaciar',
        'Correntes',
        'Amnésia',
        'Apagão',
        'Congelar',
        'Nevasca',
        'Desarmar',
        'Peso de chumbo',
        'Destronar',
        'Empurrão',
        'Puxão',
        'Estilhaçar',
      ],
      Ataque: [
        'Meteoro',
        'Golpe de estado',
        'Investida',
        'Raio',
        'Sacrifício',
        'Detonar',
        'Sangue-frio',
        'Escolha livre',
      ],
      Sorte: [
        'Cara ou coroa',
        'Moeda da sorte',
        'Dobro ou nada',
        'Moeda viciada',
        'Tudo ou nada',
        'Salto de fé',
        'Destino',
        'Dado de mana',
        'Lance de sorte',
        'Biblioteca',
        'Reforço incerto',
        'Dado gelado',
        'Cavalaria',
        'Sorte grande',
        'Golpe crítico',
        'Execução',
        'Chuva de meteoros',
        'Roleta russa',
        'Aposta',
        'Rendição',
        'Braço de ferro',
        'Desafio',
        'Honra',
        'Duelo',
        'Julgamento',
      ],
      Fortuna: ['Saque', 'Estudo', 'Reciclar', 'Carteirista', 'Investimento', 'Dreno', 'Tributo'],
    };
    const SKY = {
      Defesa: ['#8fd0ff', '#1d4e89', '#0b1c36'],
      Movimento: ['#e0b3ff', '#6a2fa8', '#1c0a38'],
      Exército: ['#d8f7a6', '#3f7d3a', '#10240f'],
      Controlo: ['#eafcff', '#3b93b8', '#0a2638'],
      Sorte: ['#b9ffd0', '#0f7a55', '#04231b'],
      Ataque: ['#ffd08a', '#c2361f', '#2a0707'],
      Fortuna: ['#fff2a8', '#b9821c', '#2e1b03'],
    };
    const rays = Array.from(
      { length: 12 },
      (_, i) =>
        `<path d="M32 30L${(32 + 70 * Math.cos(i * 0.5236)).toFixed(1)} ${(30 + 70 * Math.sin(i * 0.5236)).toFixed(1)}L${(32 + 70 * Math.cos(i * 0.5236 + 0.2)).toFixed(1)} ${(30 + 70 * Math.sin(i * 0.5236 + 0.2)).toFixed(1)}Z" fill="#fff" opacity=".1"/>`,
    ).join('');
    const stars = [
      [-4, 8, 1.2],
      [6, 20, 0.7],
      [60, 7, 1],
      [68, 24, 1.4],
      [-7, 36, 0.8],
      [57, 33, 0.6],
      [15, 5, 0.6],
      [47, 13, 0.8],
    ]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".85"/>`)
      .join('');
    const LAND = {
      Sorte: 'M-14 64V52Q8 44 20 52T52 50T78 52V64Z',
      Defesa: 'M-14 64V44H-8V38H-2V44H4V50H60V42H66V36H72V42H78V64Z',
      Movimento: 'M-14 64V52Q8 40 30 54T78 46V64Z',
      Exército: 'M-14 64V50L-6 40L2 50L8 42L16 54H48L56 40L64 50L70 42L78 52V64Z',
      Controlo: 'M-14 64V46L-2 32L8 50L14 44L22 56H42L52 40L58 48L68 30L78 46V64Z',
      Ataque:
        'M-14 64V48Q-6 30 -4 46Q2 36 6 52Q14 44 18 56H46Q52 40 56 52Q60 30 66 46Q70 34 78 50V64Z',
      Fortuna: 'M-14 64V52Q2 42 14 54Q32 46 48 54Q62 40 78 52V64Z',
    };
    // gradientes partilhados, definidos uma única vez na página
    const grad = (id, a, b) =>
      `<radialGradient id="${id}" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`;
    const defs =
      grad('g-gold', '#fff6c2', '#b97f0a') +
      grad('g-ivory', '#ffffff', '#bfae8c') +
      grad('g-ebony', '#6d625a', '#0d0b0a') +
      grad('g-blue', '#c8eaff', '#1668c4') +
      grad('g-red', '#ffa596', '#98101c') +
      grad('g-green', '#c9ffd6', '#138a45') +
      Object.entries(SKY)
        .map(
          ([k, [a, b, c]]) =>
            `<radialGradient id="sky-${k}" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`,
        )
        .join('');
    document.body.insertAdjacentHTML(
      'afterbegin',
      `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}</defs></svg>`,
    );
    const paint = {
      '#ffd257': 'gold',
      '#f7f3ea': 'ivory',
      '#26211d': 'ebony',
      '#59b4ff': 'blue',
      '#ef5b5b': 'red',
      '#6fdc8c': 'green',
    };
    const family = (n) => Object.keys(FAMILY).find((k) => FAMILY[k].includes(n)) || 'Fortuna';
    const draw = (n) => {
      const f = family(n),
        body = (art[n] || '').replace(/fill="(#[0-9a-f]{6})"/g, (m, c) =>
          paint[c] ? `fill="url(#g-${paint[c]})"` : m,
        );
      return `<svg viewBox="-10 -2 84 66" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect x="-20" y="-10" width="104" height="84" fill="url(#sky-${f})"/>${rays}${stars}<path d="${LAND[f]}" fill="#000" opacity=".45"/><ellipse cx="32" cy="59" rx="26" ry="4" fill="#000" opacity=".4"/><g style="filter:drop-shadow(0 3px 2px #000b)">${body}</g></svg>`;
    };
    draw.family = family;
    draw.base = art;
    draw.add = (o) => Object.assign(art, o);
    return draw;
  })();
}
