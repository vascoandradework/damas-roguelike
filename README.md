# Damas RogueLike

Jogo de damas portuguesas com baralhos, em JavaScript puro (ES modules), sem passo de build.

Jogar: https://vascoandradework.github.io/damas-roguelike/

## Correr no computador

Os módulos não abrem com duplo clique no `index.html`; é preciso um servidor local:

    npm run dev        # ou: python3 -m http.server

Depois de `npm install`: `npm test`, `npm run lint`, `npm run format`.

## Onde está cada coisa

| Pasta | Conteúdo |
|---|---|
| `index.html` | só a estrutura dos ecrãs |
| `styles/base/` | layout, cartas, animações |
| `styles/tema/` | aspeto "Taverna", um ficheiro por área |
| `src/main.js` | ponto de entrada: importa e arranca os módulos |
| `src/core/` | regras, cartas, buffs, bots (`levels.js` tem as dificuldades, `shop.js` os preços e as chances da loja; pensam num worker), 4 jogadores, xadrez, blackjack e estado partilhado |
| `src/game/` | campanha, mapa, loja/baú/altar, editor, combate, 4 jogadores, xadrez, blackjack (uma só mesa, em `salas/_blackjack`) |
| `src/game/music.js` | música do YouTube na campanha e na mesa de blackjack; a chave da pesquisa vem do segredo `YT_KEY` do GitHub |
| `src/skins/` | loja, loot boxes e o desenho dos cosméticos (`shaders.js` tem os nomes, ranks e desenhos; `dealers/` os dealers em 3D) |
| `src/ui/` | desenho do tabuleiro, efeitos, painéis |
| `src/online/` | salas, ao vivo, contas, leaderboard (Firebase) |
| `database.rules.json` | regras da base de dados; ao mudá-las, cola-as na consola do Firebase |
| `src/art/`, `src/audio/` | ilustrações SVG e som |
| `assets/` | fontes, sons, imagens dos dealers e dos fidgets e `three.js` (feito com `esbuild --bundle --minify --format=esm`, só com o que se usa) |

A ordem dos `<link>` no `index.html` conta (os de baixo sobrepõem-se).

## Convenções

- Cada ficheiro declara o que usa com `import`.
- O que corre no arranque fica em `export function init()`, chamado pelo `main.js`.
- Valores alterados por vários módulos vivem em `shared` (`src/core/state.js`).

## Dívida conhecida

`core/` não depende de mais nada, mas `ui/`, `game/` e `online/` ainda se importam em ciclo.
O próximo passo é separar o estado do jogo do desenho no ecrã.
