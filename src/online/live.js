import { shared } from '../core/state.js';
import { DB, code, dbCall, netClose } from './net.js';
import {
  $,
  NAME,
  POWERS,
  cardEl,
  clearSquares,
  el,
  every,
  hideTip,
  lookOf,
  powersOf,
  showTip,
  tipOn,
} from '../ui/ui.js';
import { Sound } from '../audio/sound.js';
import { toast } from './account.js';
import { TINT4, left4, over4 } from '../core/four.js';
import { dress } from '../game/board.js';
import { cleanLook } from '../game/cosmetics.js';
import { playToys, stopToys } from '../game/boardtoys.js';
import { G4, driver4, pack4, see4, spec4 } from '../game/four.js';
import { GX, packX, seeX, specX } from '../game/chess.js';
import { dark, has, result } from '../core/rules.js';
import { CARDS, COST } from '../core/cards.js';
import { matchNo } from '../game/match.js';
import { show } from '../game/screens.js';
import { buffTip } from '../core/buffs.js';

/* jogos com ecrã próprio (4 jogadores e xadrez): como se publicam e como se assistem */
const KINDS = {
  four: {
    screen: 'four',
    game: () => G4,
    info: (q) => ({
      w: q.seats
        .map((s) => s.name)
        .join(', ')
        .slice(0, 80),
      b: '',
      title: 'Damas para 4',
    }),
    driver: (q) => driver4(q),
    pack: (q) => pack4(q),
    over: (q) => (over4(q.f) ? { res: q.f.draw ? 'draw' : String(left4(q.f)[0]), quit: '' } : null),
    // se ficarem outros jogadores, a partida continua sem mim
    goesOn: (q) => !over4(q.f) && q.net && q.seats.some((s) => s.kind === 'net'),
    spec: () => spec4(),
    see: (i, age) => see4(i, age),
    ending(i) {
      const r = i.over.res,
        s = G4?.spec && G4.seats[+r],
        n = r !== '' && r !== 'draw' && s ? s.name : '';
      return [
        r === 'draw' ? '🤝 Empate!' : n ? `🏆 Vitória de ${n}!` : 'A partida terminou.',
        n
          ? `As ${TINT4[+r].toLowerCase()} foram as últimas em jogo.`
          : r === 'draw'
            ? ''
            : 'Os jogadores saíram.',
      ];
    },
  },
  chess: {
    screen: 'xadrez',
    game: () => GX,
    info: (q) => ({ w: q.seats[0].name, b: q.seats[1].name, title: 'Xadrez' }),
    driver: (q) => !q.net || q.net.host,
    pack: (q) => packX(q),
    over: (q) => (q.f.end ? { res: String(q.f.end.res), quit: '' } : null),
    goesOn: () => false,
    spec: (id) => specX(id),
    see: (i, age) => seeX(i, age),
    ending() {
      const e = GX?.spec && GX.f.end;
      if (!e) return ['A partida terminou.', 'Os jogadores saíram.'];
      return [e.res === 'draw' ? '🤝 Empate!' : `🏆 Vitória de ${GX.seats[e.res].name}!`, e.why];
    },
  },
};
const kindOf = (info) => Object.keys(KINDS).find((k) => info?.[k]);

/* jogos ao vivo, espetadores e chat. Fica em salas/_live para usar as regras que já existem. */

// corre no arranque, chamado pelo main.js
// o chat da mesa de blackjack usa este painel; as mensagens vêm por lá
export const tableChat = {};

export function init() {
  (() => {
    const LIVE = DB + '_live';
    const url = (p) => LIVE + p + '.json';
    const SV = { '.sv': 'timestamp' };
    const me = code(10),
      EMOTES = ['👍', '😂', '😮', '😢', '😡', '🔥', '👑', 'Boa jogada!', 'GG'];
    let offset = 0,
      game = null,
      watching = null,
      table = null, // { id, before, send, said, all }
      seen = new Set(),
      first = true,
      unread = 0,
      open = false,
      listTimer = null;
    const now = () => Date.now() + offset;
    const sync = (at) => {
      if (typeof at === 'number') offset = at - Date.now();
    };
    const myName = () => shared.profile?.name || 'Jogador';
    const count = (spec) => Object.values(spec || {}).filter((t) => now() - t < 12000).length;

    // --- elementos ---
    const make = (tag, id, parent = document.body) => {
      const e = el(tag, '');
      e.id = id;
      parent.append(e);
      return e;
    };
    $('topbar').prepend($('stats'));
    const eyes = make('div', 'eyes'),
      chatBtn = make('button', 'chatbtn'),
      chat = make('div', 'chat');
    $('topbar').prepend(eyes);
    const chatHead = el('h3', '', 'Chat'),
      bellBtn = el('button', '');
    const headBtns = el('span', ''),
      closeBtn = el('button', 'chatclose', '✕');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Fechar o chat');
    closeBtn.onclick = () => chatBtn.onclick();
    headBtns.append(bellBtn, closeBtn);
    chatHead.append(headBtns);
    chat.append(chatHead);
    const bellLabel = () => {
      const m = Sound.muted();
      bellBtn.textContent = m ? '🔕' : '🔔';
      bellBtn.setAttribute('aria-pressed', !m);
      bellBtn.setAttribute(
        'aria-label',
        (bellBtn.title = m ? 'Ligar som do chat' : 'Desligar som do chat'),
      );
    };
    bellBtn.type = 'button';
    bellBtn.onclick = async () => {
      const p = Sound.toggle();
      bellLabel();
      await p;
    };
    bellLabel();
    const msgs = make('div', 'chatmsgs', chat),
      emotes = make('div', 'emotes', chat),
      form = make('form', 'chatform', chat),
      input = make('input', 'chatin', form);
    const sendBtn = el('button', '', 'Enviar');
    form.append(sendBtn);
    input.maxLength = 120;
    input.placeholder = 'Escreve…';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Mensagem');
    msgs.setAttribute('aria-live', 'polite');
    for (const e of EMOTES) {
      const b = el('button', '', e);
      b.type = 'button';
      b.onclick = () => send(e);
      emotes.append(b);
    }
    const label = () => (chatBtn.textContent = unread ? `💬 ${unread}` : '💬 Chat');
    chatBtn.onclick = () => {
      open = !open;
      chat.hidden = !open;
      if (open) {
        unread = 0;
        label();
        msgs.scrollTop = 1e6;
      }
    };
    const room = () => game?.id || watching?.id;
    function ui(on) {
      chatBtn.hidden = !on;
      eyes.hidden = !on || !!table;
      if (!on) {
        chat.hidden = true;
        open = false;
      }
    }
    function resetChat() {
      seen = new Set();
      first = true;
      unread = 0;
      open = innerWidth >= 1200;
      chat.hidden = !open;
      msgs.innerHTML = '';
      label();
      if (table?.all) showChat(table.all);
    }
    function showChat(all) {
      const mine = table?.id || me;
      for (const k of Object.keys(all || {})
        .sort()
        .slice(-50)) {
        if (seen.has(k)) continue;
        seen.add(k);
        const m = all[k];
        if (!m || typeof m.m !== 'string') continue;
        const line = el('div', m.from === mine ? 'mine' : '');
        line.append(
          el('b', '', String(m.n || '?').slice(0, 20) + ': '),
          el('span', '', m.m.slice(0, 120)),
        );
        msgs.append(line);
        msgs.scrollTop = 1e6;
        const said = !first && table?.said(m);
        if (!first && m.from !== mine) {
          Sound.chat();
          if (!open) {
            unread++;
            label();
          }
          if (!said && EMOTES.includes(m.m)) bubble(String(m.n).slice(0, 20) + ' ' + m.m);
        }
      }
      first = false;
    }
    function bubble(text) {
      const b = el('div', 'emote', text);
      document.body.append(b);
      setTimeout(() => b.remove(), 2500);
    }
    async function send(text) {
      const id = room();
      text = text.trim().slice(0, 120);
      if ((!id && !table) || !text) return;
      try {
        if (table) await table.send(text);
        else await dbCall(url(`/${id}/chat`), 'POST', { n: myName(), m: text, from: me, t: SV });
      } catch {
        toast('Não foi possível enviar.');
      }
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      send(input.value);
      input.value = '';
    };

    // --- quem está a jogar publica a partida ---
    const playing = () =>
      !$('match').hidden &&
      !shared.ended &&
      (shared.net ? shared.net.started : shared.vsBot && shared.boss >= 0);
    // partida de 4 ou de xadrez no ecrã (as que estou a jogar, não as que estou a ver)
    const special = () =>
      Object.keys(KINDS).find((k) => {
        const q = KINDS[k].game();
        return q && !q.spec && !$(KINDS[k].screen).hidden;
      });
    function picture() {
      const side = (c) => ({
        hand: shared.S.pl[c].hand,
        mana: shared.S.pl[c].mana,
        deck: shared.S.pl[c].deck.length,
        buffs: shared.S.pl[c].buffs,
      });
      const used = shared.playLog[shared.playLog.length - 1];
      return JSON.stringify({
        turn: shared.S.turn,
        classic: shared.classic,
        looks: [lookOf('w'), lookOf('b')],
        result: result(shared.S) || '',
        pl: { w: side('w'), b: side('b') },
        plays: shared.playLog.length,
        card: used ? used.i : null,
        walls: Object.keys(shared.S.walls || {}).filter((k) => shared.S.walls[k] > 0),
        b: shared.S.b.map((r) =>
          r.map((p) => (p ? [p.c, p.k || has(p, 'tempKing') ? 1 : 0, powersOf(p)] : 0)),
        ),
        traps: Object.entries(shared.S.traps || {}),
        log: shared.playLog.map((e) => [e.i, e.col, e.res, e.buff || '']),
        last: shared.playLog.length
          ? `${NAME[shared.playLog[shared.playLog.length - 1].col]} jogaram ${CARDS[shared.playLog[shared.playLog.length - 1].i][0]}`
          : '',
      });
    }
    async function beat() {
      const g = game;
      if (!g) return;
      if (g.kind) {
        // publica quem trata dos bots ou criou a sala; se sair, passa ao seguinte
        const k = KINDS[g.kind],
          q = g.q;
        if (k.driver(q) || g.stale) {
          const info = k.info(q),
            state = k.pack(q),
            over = k.over(q),
            key = state + info.w + info.b;
          if (key !== g.last || Date.now() - g.sent > 5000) {
            const r = await dbCall(url(`/${g.id}/info`), 'PATCH', {
              [g.kind]: 1,
              ...info,
              at: SV,
              state,
              clk: q.clk,
              ...(over && { over }),
            });
            sync(r.at);
            g.last = key;
            g.sent = Date.now();
          }
        }
      } else if (g.host) {
        const info = {
          w: myName(),
          b: g.net ? g.guest || 'Adversário' : shared.foeName,
          title: g.net ? (shared.classic ? '1x1 Damas Clássicas' : '1x1 Poderes') : 'Campanha',
          at: SV,
        };
        const state = picture(),
          key = state + info.b;
        if (key !== g.last || Date.now() - g.sent > 5000) {
          const r = await dbCall(url(`/${g.id}/info`), 'PATCH', { ...info, state });
          sync(r.at);
          g.last = key;
          g.sent = Date.now();
        }
      } else {
        await dbCall(url(`/${g.id}/guest`), 'PUT', myName());
        // quem criou a sala deixou de dar sinal (separador escondido, por exemplo): publica o convidado
        if (g.stale) {
          const r = await dbCall(url(`/${g.id}/info`), 'PATCH', {
            ...(g.stale === 2 && {
              w: 'Adversário',
              b: myName(),
              title: shared.classic ? '1x1 Damas Clássicas' : '1x1 Poderes',
            }),
            state: picture(),
            at: SV,
          });
          sync(r.at);
        }
      }
      if (Date.now() - g.polled < 1200) return;
      g.polled = Date.now();
      const node = await dbCall(url('/' + g.id));
      if (game !== g) return;
      // anunciada há mais de 8 s, ou nunca: outro jogador passa a anunciar
      const at = node?.info?.at;
      if (at > (g.seenAt || 0)) {
        g.seenAt = at;
        g.seenMs = Date.now();
      }
      g.stale =
        Date.now() - (g.seenMs || (g.seenMs = Date.now())) > 8000 ? (node?.info?.w ? 1 : 2) : 0;
      if (!node) return;
      if (typeof node.guest === 'string') g.guest = node.guest.slice(0, 20);
      eyes.textContent = `👁 ${count(node.spec)}`;
      showChat(node.chat);
    }
    function stopGame() {
      const g = game;
      game = null;
      if (!g) return;
      if (g.kind) {
        const k = KINDS[g.kind];
        if (k.goesOn(g.q)) return;
        dbCall(url(`/${g.id}/info`), 'PATCH', {
          over: k.over(g.q) || { res: '', quit: 'x' },
          state: k.pack(g.q),
          at: SV,
        }).catch(() => {});
        setTimeout(() => dbCall(url('/' + g.id), 'DELETE').catch(() => {}), 20000);
        return;
      }
      if (!g.host) return;
      // como acabou: resultado, adversário que saiu ou quem estava a jogar a abandonar
      const e = shared.lastEnd?.no === g.no ? shared.lastEnd : null,
        same = g.no === matchNo;
      const over = e
        ? { res: e.res, quit: e.quit ? (e.res === 'w' ? 'b' : 'w') : '' }
        : same && result(shared.S)
          ? { res: result(shared.S), quit: '' }
          : { res: g.net ? 'b' : '', quit: 'w' };
      dbCall(url(`/${g.id}/info`), 'PATCH', { over, ...(same ? { state: picture() } : {}), at: SV })
        .catch(() => {})
        .finally(() => setTimeout(() => dbCall(url('/' + g.id), 'DELETE').catch(() => {}), 20000));
    }

    // --- lista de jogos ---
    async function list() {
      clearTimeout(listTimer);
      if ($('live').hidden) return;
      const box = $('livelist');
      try {
        // um sinal meu primeiro, para acertar o relógio com o do servidor
        sync((await dbCall(url('/_clock'), 'PUT', { at: SV })).at);
        const all = (await dbCall(url(''))) || {};
        if ($('live').hidden) return;
        box.innerHTML = '';
        let n = 0;
        for (const [id, g] of Object.entries(all)) {
          if (id === '_clock') continue;
          const age = g.info ? now() - g.info.at : Infinity;
          if (age > 150000) {
            dbCall(url('/' + id), 'DELETE').catch(() => {});
            continue;
          }
          if (age > 75000 || game?.id === id || g.info.over) continue;
          const kind = kindOf(g.info);
          n++;
          const b = el(
            'button',
            'big',
            kind === 'four'
              ? String(g.info.w).slice(0, 80)
              : `${String(g.info.w).slice(0, 20)} vs ${String(g.info.b).slice(0, 20)}`,
          );
          b.append(
            el('small', '', `${String(g.info.title).slice(0, 30)} · 👁 ${count(g.spec)} · Assistir`),
          );
          b.onclick = () => watch(id, kind);
          box.append(b);
        }
        if (!n) box.append(el('p', '', 'Ninguém está a jogar agora.'));
      } catch {
        box.innerHTML = '';
        box.append(el('p', '', 'Não foi possível ligar. Verifica a internet.'));
      }
      listTimer = setTimeout(list, 4000);
    }
    function openLive() {
      netClose();
      show('live');
      $('livelist').innerHTML = '<p>A procurar jogos…</p>';
      list();
    }

    // --- assistir ---
    const off = (w) => {
      const k = KINDS[w.kind];
      return k ? $(k.screen).hidden || !k.game()?.spec : $('watch').hidden;
    };
    function announce(i) {
      const k = KINDS[kindOf(i)];
      if (k) return endBox(...k.ending(i));
      const names = { w: String(i.w).slice(0, 20), b: String(i.b).slice(0, 20) },
        { res, quit } = i.over;
      const title =
        res === 'draw'
          ? '🤝 Empate!'
          : names[res]
            ? `🏆 Vitória de ${names[res]}!`
            : 'A partida terminou.';
      const why = names[quit]
        ? `${names[quit]} saiu da partida.`
        : res === 'draw'
          ? `${names.w} e ${names.b} empataram.`
          : names[res]
            ? `${names[res]} (${NAME[res].toLowerCase()}) venceu ${names[res === 'w' ? 'b' : 'w']}.`
            : '';
      $('wstatus').textContent = title;
      endBox(title, why);
    }
    function endBox(title, text) {
      $('wend')?.remove();
      const w = watching;
      if (!w || off(w)) return;
      $('wstatus').textContent = title;
      const box = el('div', ''),
        card = el('div', '');
      box.id = 'wend';
      box.setAttribute('role', 'alertdialog');
      box.setAttribute('aria-label', title);
      const back = el('button', 'big main', '👁 Ver outros jogos'),
        stay = el('button', 'big', 'Ver o tabuleiro final');
      back.onclick = () => {
        box.remove();
        openLive();
      };
      stay.onclick = () => box.remove();
      card.append(el('h2', '', title), el('p', '', text), back, stay);
      box.append(card);
      document.body.append(box);
    }
    function watch(id, kind) {
      window.watchLog = null;
      watching = { id, kind, plays: null, board: null, moved: [], hands: {} };
      resetChat();
      if (kind) KINDS[kind].spec(id);
      else show('watch');
      for (const x of ['wboard', 'wtop', 'wbottom']) $(x).innerHTML = '';
      $('wtitle').textContent = 'A ligar…';
      $('wstatus').textContent = '';
      eyes.textContent = '👁 1';
      const w = watching;
      // avisos em tempo real da base de dados; a cada aviso volta a ler a partida
      w.es = new EventSource(url('/' + id));
      for (const t of ['put', 'patch']) w.es.addEventListener(t, () => refresh(w));
      hello(w);
      refresh(w);
    }
    async function hello(w) {
      if (watching !== w || off(w) || w.over) return;
      try {
        sync(await dbCall(url(`/${w.id}/spec/${me}`), 'PUT', SV));
      } catch {}
      setTimeout(() => {
        refresh(w);
        hello(w);
      }, 3000);
    }
    async function refresh(w) {
      if (watching !== w || w.over) return;
      if (w.busy) {
        w.again = true;
        return;
      }
      w.busy = true;
      try {
        const node = await dbCall(url('/' + w.id));
        if (watching === w) {
          if (!node?.info) {
            w.over = true;
            w.es.close();
            endBox('A partida terminou.', 'Os jogadores saíram.');
          } else {
            draw_(w, node);
            if (node.info.over) {
              w.over = true;
              w.es.close();
              announce(node.info);
            }
          }
        }
      } catch {
        $('wstatus').textContent = 'Ligação instável, a tentar outra vez…';
      }
      w.busy = false;
      if (w.again) {
        w.again = false;
        refresh(w);
      }
    }
    function side(w, boxId, name, col, s) {
      const box = $(boxId),
        p = s.pl[col],
        key = JSON.stringify([name, p, s.turn === col, s.classic]);
      if (w.hands[col] === key) return;
      w.hands[col] = key;
      box.innerHTML = '';
      hideTip();
      box.classList.toggle('active', s.turn === col);
      box.append(el('b', '', `${name} (${NAME[col].toLowerCase()})`));
      if (s.classic) return;
      box.append(
        el(
          'span',
          'winfo',
          `💎 ${p.mana} de mana · 🂠 ${p.deck} no baralho · ${p.hand.length} na mão`,
        ),
      );
      const hand = el('div', 'whand');
      for (const i of p.hand)
        if (CARDS[i]) {
          const c = cardEl(i, p.buffs?.[i]),
            [n, d] = CARDS[i];
          tipOn(c, buffTip(i, p.buffs?.[i], `Custa ${COST[i]} de mana. `));
          c.onclick = () => showTip(c, c.tipLines);
          hand.append(c);
        }
      box.append(hand);
    }
    function draw_(w, node) {
      if (w.kind) {
        KINDS[w.kind].see(node.info, now() - node.info.at);
        eyes.textContent = `👁 ${Math.max(1, count(node.spec))}`;
        return showChat(node.chat);
      }
      const i = node.info,
        s = JSON.parse(i.state),
        names = { w: String(i.w).slice(0, 20), b: String(i.b).slice(0, 20) };
      $('wtitle').textContent = `${String(i.title).slice(0, 30)}: ${names.w} vs ${names.b}`;
      w.result = s.result;
      $('wstatus').textContent =
        s.result === 'draw'
          ? 'Empate!'
          : s.result
            ? `Vitória de ${names[s.result] || ''}!`
            : `Vez de ${names[s.turn] || ''}${s.last ? ' · ' + s.last : ''}`;
      side(w, 'wtop', names.b, 'b', s);
      side(w, 'wbottom', names.w, 'w', s);
      const flat = s.b.flat().map((p) => (p ? p.join('') : ''));
      if (w.board && flat.some((v, n) => v !== w.board[n]))
        w.moved = flat.map((v, n) => (v !== w.board[n] ? n : -1)).filter((n) => n >= 0);
      w.board = flat;
      window.watchLog = { id: w.id, log: s.log || [] };
      const board = $('wboard'),
        cells = Array(64).fill(null);
      clearSquares(board);
      const after = board.firstChild;
      hideTip();
      for (let n = 0; n < 64; n++) {
        const r = n >> 3,
          c = n % 8,
          q = el('div', 'sq' + (dark(r, c) ? ' d' : '') + (w.moved.includes(n) ? ' moved' : '')),
          p = s.b[r]?.[c];
        const tips = [];
        if (s.walls.includes(r + ',' + c)) {
          q.classList.add('wall');
          tips.push(['Muralha', 'Casa bloqueada durante mais alguns turnos.', 'Muralha']);
        }
        const trap = (s.traps || []).find((t) => t[0] === r + ',' + c);
        if (trap) {
          const t = el('span', 'tr');
          t.innerHTML = shared.ART('Armadilha');
          q.append(t);
          tips.push([
            `Armadilha das ${NAME[trap[1]] || ''}`,
            'Destrói a peça inimiga que aqui parar.',
            'Armadilha',
          ]);
        }
        if (p) {
          cells[(7 - r) * 8 + c] = { b: p[0] === 'b' ? 1 : 0, k: p[1] ? 1 : 0 };
          const on = (Array.isArray(p[2]) ? p[2] : []).filter((k) => POWERS[k]),
            d = el(
              'span',
              'p ' + (p[0] === 'w' ? 'w' : 'b') + (on.length ? ' powered' : ''),
              p[1] ? '♛' : '',
            );
          if (on.length) {
            const f = el('span', 'badges');
            for (const k of on.slice(0, 3)) {
              const x = el('i', '');
              x.innerHTML = shared.ART(POWERS[k][0]);
              f.append(x);
            }
            d.append(f);
          }
          for (const k of on) tips.push([POWERS[k][0], POWERS[k][1], POWERS[k][0]]);
          q.append(d);
        }
        if (tips.length) {
          tipOn(q, tips);
          q.onclick = () => showTip(q, tips);
        }
        board.insertBefore(q, after);
      }
      w.looks = [0, 1].map((k) => cleanLook(s.looks?.[k], 'damas'));
      dress(board, {
        game: 'damas',
        pair: w.looks.map((l) => l.s),
        low: 0,
        key: 'w' + w.id,
        cells,
      });
      // carta acabada de jogar, em grande, durante um instante
      if (w.plays !== null && s.plays > w.plays && s.card !== null && CARDS[s.card]) {
        const f = el('div', 'wflash');
        f.append(cardEl(s.card));
        document.body.append(f);
        setTimeout(() => f.remove(), 2000);
      }
      w.plays = s.plays;
      eyes.textContent = `👁 ${Math.max(1, count(node.spec))}`;
      showChat(node.chat);
    }
    function leaveWatch() {
      const w = watching;
      watching = null;
      window.watchLog = null;
      hideTip();
      $('wend')?.remove();
      if (!w) return;
      stopToys($('wboard'));
      w.es?.close();
      dbCall(url(`/${w.id}/spec/${me}`), 'DELETE').catch(() => {});
    }
    $('livebtn').onclick = openLive;
    $('wback').onclick = openLive;

    // --- ciclo ---
    let busy = false;
    async function tick() {
      if (watching && off(watching)) leaveWatch();
      if (watching?.looks)
        playToys({
          board: $('wboard'),
          screen: $('watch'),
          flip: false,
          me: null,
          room: watching.id,
          list: watching.looks.map((l, k) => ({
            id: 'wb'[k],
            toy: l.t,
            chip: l.c,
            plate: () => $(k ? 'wtop' : 'wbottom'),
          })),
        });
      const kind = special(),
        q = kind && KINDS[kind].game(),
        on = q || playing(),
        key = q ? kind + q.id : 'm' + matchNo;
      if (game && (!on || game.net !== shared.net || game.key !== key)) {
        stopGame();
        resetChat();
      }
      if (on && !game) {
        resetChat();
        game = {
          id: q?.net ? q.net.room : shared.net ? shared.net.room : code(8),
          net: shared.net,
          kind,
          q,
          key,
          no: matchNo,
          host: !shared.net || shared.net.color === 'w',
          sent: 0,
          polled: 0,
          last: '',
        };
        eyes.textContent = '👁 0';
      }
      ui(!!game || !!watching || !!table);
      if (game && !busy) {
        busy = true;
        try {
          await beat();
        } catch {}
        busy = false;
      }
    }
    tableChat.open = (t) => {
      table = t;
      t.before.before(chatBtn);
      resetChat();
      ui(true);
    };
    tableChat.show = (all) => {
      if (!table) return;
      table.all = all;
      showChat(all);
    };
    tableChat.close = () => {
      if (!table) return;
      table = null;
      document.body.append(chatBtn);
      resetChat();
      ui(false);
    };
    ui(false);
    label();
    every(tick, 300);
    addEventListener('pagehide', () => {
      if (game && (game.kind ? !game.q.seats.some((s) => s.kind === 'net') : game.host))
        fetch(url('/' + game.id), { method: 'DELETE', keepalive: true });
      if (watching) fetch(url(`/${watching.id}/spec/${me}`), { method: 'DELETE', keepalive: true });
    });
  })();
}
