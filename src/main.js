import * as rules from './core/rules.js';
import * as cards from './core/cards.js';
import * as buffs from './core/buffs.js';
import * as art from './art/art.js';
import * as art2 from './art/art2.js';
import * as mythic from './art/mythic.js';
import * as bot from './core/bot.js';
import * as fx from './ui/fx.js';
import * as ui from './ui/ui.js';
import * as config from './game/config.js';
import * as save from './game/save.js';
import * as screens from './game/screens.js';
import * as map from './game/map.js';
import * as decks from './game/decks.js';
import * as deckselect from './game/deckselect.js';
import * as rewards from './game/rewards.js';
import * as editor from './game/editor.js';
import * as match from './game/match.js';
import * as boot from './game/boot.js';
import * as net from './online/net.js';
import * as clock from './game/clock.js';
import * as account from './online/account.js';
import * as sound from './audio/sound.js';
import * as live from './online/live.js';
import * as ranking from './online/ranking.js';
import * as side from './ui/side.js';
import * as picks from './ui/picks.js';
import * as four from './game/four.js';
import * as chess from './game/chess.js';
import * as blackjack from './game/blackjack.js';
import * as cosmetics from './game/cosmetics.js';
import * as levels from './game/levels.js';
import * as music from './game/music.js';
import { shared } from './core/state.js';

// arranque: a ordem importa (ex.: a arte nova acrescenta-se à base)
for (const mod of [
  rules,
  cards,
  buffs,
  art,
  art2,
  mythic,
  bot,
  fx,
  ui,
  config,
  save,
  screens,
  map,
  decks,
  deckselect,
  rewards,
  editor,
  match,
  boot,
  net,
  clock,
  account,
  sound,
  live,
  ranking,
  side,
  picks,
  four,
  chess,
  music,
  blackjack,
  cosmetics,
  levels,
])
  mod.init?.();

// Só para os testes automáticos: volta a expor os nomes como globais.
if (window.DAMAS_TEST) {
  for (const mod of [
    rules,
    cards,
    buffs,
    art,
    art2,
    mythic,
    bot,
    fx,
    ui,
    config,
    save,
    screens,
    map,
    decks,
    deckselect,
    rewards,
    editor,
    match,
    boot,
    net,
    clock,
    account,
    sound,
    live,
    ranking,
    side,
    picks,
    four,
    chess,
    blackjack,
    cosmetics,
    levels,
    music,
  ])
    for (const name of Object.keys(mod))
      Object.defineProperty(window, name, { get: () => mod[name], configurable: true });
  for (const name of Object.keys(shared))
    Object.defineProperty(window, name, {
      get: () => shared[name],
      set: (v) => {
        shared[name] = v;
      },
      configurable: true,
    });
}
