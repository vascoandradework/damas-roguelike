import { shared } from '../core/state.js';
import { CARDS } from '../core/cards.js';

// ilustrações das cartas novas: cenas compostas a partir das primeiras

// corre no arranque, chamado pelo main.js
export function init() {
  (() => {
    const base = shared.ART.base,
      use = (n, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${base[n] || ''}</g>`;
    const G = '#ffd257',
      W = '#f7f3ea';
    const coin = `<ellipse cx="24" cy="36" rx="20" ry="21" fill="#8a6a10"/><circle cx="24" cy="33" r="20" fill="#ffd257" stroke="#fff" stroke-width="1.5"/><circle cx="24" cy="33" r="13" fill="none" stroke="#8a6a10" stroke-width="2.5"/><path d="M24 23L27 30L34 31L29 36L30 43L24 39L18 43L19 36L14 31L21 30Z" fill="#8a6a10"/>`;
    const die = (n) => {
      const P = {
        1: [[0, 0]],
        2: [
          [-1, -1],
          [1, 1],
        ],
        3: [
          [-1, -1],
          [0, 0],
          [1, 1],
        ],
        4: [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ],
        5: [
          [-1, -1],
          [1, -1],
          [0, 0],
          [-1, 1],
          [1, 1],
        ],
        6: [
          [-1, -1],
          [1, -1],
          [-1, 0],
          [1, 0],
          [-1, 1],
          [1, 1],
        ],
      }[n];
      return `<g transform="rotate(-12 24 36)"><path d="M6 20L14 13H48L40 20Z" fill="#fff"/><path d="M40 20L48 13V46L40 54Z" fill="#a89a7d"/><rect x="6" y="20" width="34" height="34" rx="6" fill="#f7f3ea" stroke="#fff"/>${P.map(([x, y]) => `<circle cx="${23 + x * 9}" cy="${37 + y * 9}" r="3.5" fill="#26211d"/>`).join('')}</g>`;
    };
    const fist = `<path d="M6 30Q6 22 13 23Q14 16 22 19Q26 13 33 19Q42 17 42 28V42Q40 56 24 56Q8 54 6 40Z" fill="#e8b58a" stroke="#5a3418" stroke-width="2"/><path d="M13 23V34M22 19V33M33 19V34M8 40Q20 34 30 40" fill="none" stroke="#5a3418" stroke-width="2" stroke-linecap="round"/>`;
    const L = {
      'Cara ou coroa': 'Dreno',
      'Moeda da sorte': 'Escudo',
      'Dobro ou nada': 'Estudo',
      'Moeda viciada': 'Congelar',
      'Tudo ou nada': 'Tributo',
      'Salto de fé': 'Teletransporte',
      Destino: 'Sacrifício',
      'Dado de mana': 'Tributo',
      'Lance de sorte': 'Fortaleza',
      Biblioteca: 'Estudo',
      'Reforço incerto': 'Reforço',
      'Dado gelado': 'Nevasca',
      Cavalaria: 'Milícia',
      'Sorte grande': 'Saque',
      'Golpe crítico': 'Raio',
      Execução: 'Destronar',
      'Chuva de meteoros': 'Detonar',
      'Roleta russa': 'Peça-bomba',
      Aposta: 'Dreno',
      Rendição: 'Trégua',
      'Braço de ferro': 'Carteirista',
      Desafio: 'Jogada dupla',
      Honra: 'Formação',
      Duelo: 'Desarmar',
      Julgamento: 'Permuta',
    };
    const faces = {
      'Dado de mana': 3,
      'Lance de sorte': 4,
      Biblioteca: 2,
      'Reforço incerto': 3,
      'Dado gelado': 5,
      Cavalaria: 3,
      'Sorte grande': 6,
      'Golpe crítico': 5,
      Execução: 6,
      'Chuva de meteoros': 4,
      'Roleta russa': 1,
    };
    const art = {};
    CARDS.forEach((c) => {
      const g = c[4]?.game,
        n = c[0];
      if (g)
        art[n] =
          (g === 'coin' ? coin : g === 'dice' ? die(faces[n] || 5) : fist) + use(L[n], 30, 2, 0.55);
    });
    // [principal, secundária, extra]
    const mix = {
      Conversão: ['Permuta', 'Herdeiro'],
      Terramoto: ['Empurrão', 'Muralha'],
      Glaciar: ['Nevasca', 'Congelar'],
      Meteoro: ['Detonar', 'Raio'],
      'Golpe de estado': ['Destronar', 'Raio'],
      Ilusão: ['Troca', 'Salto fantasma'],
      Exílio: ['Teletransporte', 'Empurrão'],
      Correntes: ['Desarmar', 'Peso de chumbo'],
      Dissipar: ['Escudo', 'Desarmar'],
      Fosso: ['Armadilha', 'Armadilha'],
      'Campo minado': ['Armadilha', 'Peça-bomba'],
      'Exército sombrio': ['Milícia', 'Salto fantasma'],
      Falange: ['Formação', 'Estandarte'],
      'Marcha forçada': ['Salto em frente', 'Estandarte'],
      Bênção: ['Escudo', 'Ressurreição'],
      'Segunda oportunidade': ['Ressurreição', 'Reforço'],
      Alistamento: ['Recruta', 'Estudo'],
      Purificação: ['Sangue-frio', 'Reciclar'],
      Espólio: ['Saque', 'Herança'],
      Colheita: ['Oferenda', 'Recruta'],
      Arquivista: ['Estudo', 'Reciclar'],
      'Cofre real': ['Saque', 'Investimento'],
      'Ladrão de mana': ['Carteirista', 'Dreno'],
      Amnésia: ['Reciclar', 'Desarmar'],
      Apagão: ['Carteirista', 'Detonar'],
    };
    for (const [n, [a, b]] of Object.entries(mix))
      art[n] = use(a, -6, 8, 0.85) + use(b, 34, 0, 0.52);
    shared.ART.add(art);
  })();
}
