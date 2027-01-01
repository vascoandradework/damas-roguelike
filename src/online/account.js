import { shared } from '../core/state.js';
import { fresh } from '../game/save.js';
import { idOf } from '../core/cards.js';
import { CHALLENGES } from '../game/decks.js';
import { $, el } from '../ui/ui.js';
import { menu } from '../game/screens.js';
import { publishName } from './ranking.js';

/* contas Google (Firebase Auth) e perfis com progresso na nuvem */
// Sem configuração o jogo funciona como antes, sem login.
const FIREBASE_CONFIG = window.DAMAS_AUTH || {
  apiKey: 'AIzaSyDtwQFn07hF3NFl__TmRKwBj61iyGOHyRk',
  authDomain: 'damas-roguelike.firebaseapp.com',
  projectId: 'damas-roguelike',
};
const USERS = 'https://damas-roguelike-default-rtdb.europe-west1.firebasedatabase.app/users/';
const PKEYS = [
  'damas-save',
  'damas-unlocks2',
  'damas-progress',
  'damas-blackjack',
  'damas-cosmeticos',
];
export const ls = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    } catch {}
  },
};
const localData = () =>
  Object.fromEntries(PKEYS.map((k) => [k, ls.get(k)]).filter(([, v]) => v != null));
let me = null;
// só conta como sessão iniciada depois de haver perfil
export const myUid = () => (shared.profile && me?.uid) || '';
export const token = () => me.getIdToken();

let synced = '';
let pushing = false;
// volta a ler o progresso guardado, sem recarregar a página
function reloadState() {
  shared.save = fresh();
  try {
    const x = JSON.parse((ls.get('damas-save') || 'null').replaceAll('Críptida', 'Espelho'));
    if (x && x.v === 2) {
      shared.save = { ...fresh(), ...x };
      if (!x.copies)
        shared.save.copies = Object.entries(x.extra || {})
          .flatMap(([n, k]) => Array(k).fill(n))
          .filter((n) => idOf(n) >= 0);
      delete shared.save.extra;
      const ok = (n) => idOf(n) >= 0;
      shared.save.unlocked = shared.save.unlocked.filter(ok);
      shared.save.deck = shared.save.deck.filter(ok);
    }
  } catch {}
  try {
    shared.progress = JSON.parse(ls.get('damas-progress')) || {};
  } catch {
    shared.progress = {};
  }
  try {
    shared.unlocks = JSON.parse(ls.get('damas-unlocks2')).filter((n) => CHALLENGES[n]);
  } catch {
    shared.unlocks = [];
  }
}
async function cloud(method, body) {
  const r = await fetch(USERS + me.uid + '.json?auth=' + (await me.getIdToken()), {
    method,
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
async function pushProgress(force) {
  if (!me || !shared.profile || pushing) return;
  const data = JSON.stringify(localData());
  if (!force && data === synced) return;
  pushing = true;
  try {
    const updated = Date.now();
    await cloud('PUT', { name: shared.profile.name, data, updated });
    synced = data;
    ls.set('damas-stamp', String(updated));
    shared.profile.failed = false;
  } catch {
    shared.profile.failed = true;
  }
  pushing = false;
}
function authBox() {
  let box = $('authgate');
  if (!box) {
    box = el('div', '');
    box.id = 'authgate';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    document.body.append(box);
  }
  box.innerHTML = '';
  box.hidden = false;
  return box;
}
function message(title, text, ...extra) {
  const box = authBox();
  box.append(el('h1', '', title), el('p', '', text), ...extra);
  return box;
}
function action(label, fn, main) {
  const b = el('button', 'big' + (main ? ' main' : ''), label);
  b.onclick = fn;
  return b;
}
// botão da própria Google: não passa pela página do firebaseapp.com, que falha no iPhone
const GOOGLE_CLIENT = '516288787298-ls86v7pmbc3qeiq3imp4gjtdqmbuh5ac.apps.googleusercontent.com';
let gsiReady = null;
function loadGoogle() {
  return (gsiReady ||= (
    window.google?.accounts?.id
      ? Promise.resolve()
      : Promise.race([
          loadScript('https://accounts.google.com/gsi/client'),
          new Promise((_, no) => setTimeout(no, 6000)),
        ])
  ).then(() =>
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT,
      callback: (r) =>
        firebase
          .auth()
          .signInWithCredential(firebase.auth.GoogleAuthProvider.credential(r.credential))
          .catch((e) =>
            loginScreen(
              'Não deu para entrar (' + e.code + '). Tenta outra vez ou entra como visitante.',
            ),
          ),
    }),
  ));
}
// se o script da Google não carregar, fica o botão antigo
function googleButton() {
  const box = el('div', 'gbtn', 'A carregar o login…');
  loadGoogle()
    .then(() => {
      box.textContent = '';
      google.accounts.id.renderButton(box, {
        theme: 'filled_black',
        size: 'large',
        text: 'signin_with',
        shape: 'rectangular',
        locale: 'pt-PT',
        width: 270,
      });
    })
    .catch(() => {
      gsiReady = null;
      box.textContent = '';
      box.append(action('Entrar com Google', signIn, true));
    });
  return box;
}
const signIn = () =>
  firebase
    .auth()
    .signInWithPopup(new firebase.auth.GoogleAuthProvider())
    .catch((e) => {
      if (e.code !== 'auth/popup-closed-by-user')
        loginScreen(
          'Não deu para entrar (' +
            e.code +
            '). Se abriste o link dentro de outra app, abre-o no browser.',
        );
    });
// visitante: joga sem conta, o progresso fica só neste browser
function guest() {
  ls.set('damas-guest', '1');
  ready();
}
const guestButton = () => action('Entrar como visitante', guest);
function guestPanel() {
  message(
    'Visitante',
    'O teu progresso fica só neste browser. Se entrares numa conta que já tem progresso, é esse que fica.',
    ...(window.firebase ? [googleButton()] : []),
    action('Fechar', ready),
  );
}
function loginScreen(error) {
  message(
    'Damas RogueLike',
    error || 'Entra com a tua conta Google para guardar o teu progresso.',
    googleButton(),
    guestButton(),
  );
}
const cleanName = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 20);
function nameScreen() {
  const input = el('input', '');
  input.maxLength = 20;
  input.placeholder = 'Nome do perfil';
  input.setAttribute('aria-label', 'Nome do perfil');
  input.value = (me.displayName || '').split(' ')[0];
  const ok = action(
    'Começar a jogar',
    async () => {
      const n = cleanName(input.value);
      if (!n) return input.focus();
      shared.profile = { name: n };
      await pushProgress(true);
      if (shared.profile.failed) {
        shared.profile = null;
        return errorScreen();
      }
      ready();
    },
    true,
  );
  message('Escolhe o teu nome', 'É o nome do teu perfil. Podes mudá-lo depois.', input, ok);
  input.focus();
}
function errorScreen() {
  message(
    'Sem ligação ao perfil',
    'Não foi possível ler ou guardar o teu progresso. Tenta outra vez.',
    action('Tentar outra vez', loadProfile, true),
    action('Terminar sessão', logout),
  );
}
async function loadProfile() {
  message('Damas RogueLike', 'A carregar o teu perfil…');
  let remote;
  try {
    remote = await cloud('GET');
  } catch {
    return errorScreen();
  }
  const owner = ls.get('damas-owner');
  // progresso de outra conta neste browser não passa para esta
  if (owner && owner !== me.uid) {
    PKEYS.forEach((k) => ls.set(k, null));
    ls.set('damas-stamp', null);
    reloadState();
  }
  ls.set('damas-owner', me.uid);
  ls.set('damas-guest', null);
  if (!remote || !remote.name) return nameScreen();
  shared.profile = { name: remote.name };
  if (remote.updated > Number(ls.get('damas-stamp') || 0) || owner !== me.uid) {
    let data = {};
    try {
      data = JSON.parse(remote.data) || {};
    } catch {}
    PKEYS.forEach((k) => ls.set(k, data[k] ?? null));
    ls.set('damas-stamp', String(remote.updated));
    reloadState();
    synced = JSON.stringify(localData());
    if (
      !shared.net &&
      $('match').hidden &&
      $('four').hidden &&
      $('xadrez').hidden &&
      $('blackjack').hidden
    )
      menu();
  }
  await pushProgress();
  ready();
}
function ready() {
  $('authgate').hidden = true;
  const b = $('profilebtn');
  b.hidden = false;
  b.textContent = '👤 ' + (shared.profile?.name || 'Visitante');
  document.body.classList.add('hasprofile');
  publishName();
}
function profilePanel() {
  const won = Object.values(shared.progress).reduce((s, p) => s + (p.won || 0), 0),
    wins = Object.values(shared.progress).reduce((s, p) => s + (p.wins || 0), 0);
  const input = el('input', '');
  input.maxLength = 20;
  input.value = shared.profile.name;
  input.setAttribute('aria-label', 'Nome do perfil');
  message(
    'Perfil',
    me.email || '',
    input,
    el(
      'p',
      '',
      `Combates ganhos: ${wins} · Fichas: ${won} · Baralhos desbloqueados: ${shared.unlocks.length}/${Object.keys(CHALLENGES).length}`,
    ),
    el(
      'p',
      '',
      shared.profile.failed
        ? '⚠️ O progresso ainda não foi guardado na nuvem.'
        : '☁️ Progresso guardado na tua conta.',
    ),
    action(
      'Guardar nome',
      async () => {
        const n = cleanName(input.value);
        if (!n) return input.focus();
        shared.profile.name = n;
        await pushProgress(true);
        ready();
      },
      true,
    ),
    action('Terminar sessão', logout),
    action('Fechar', ready),
  );
}
async function logout() {
  // sai da mesa de blackjack antes de limpar o saldo deste browser
  menu();
  await pushProgress();
  if (shared.profile?.failed) return errorScreen();
  me = null;
  shared.profile = null;
  PKEYS.forEach((k) => ls.set(k, null));
  ls.set('damas-stamp', null);
  ls.set('damas-owner', null);
  await firebase.auth().signOut();
  location.reload();
}
const loadScript = (src) =>
  new Promise((ok, no) => {
    const s = el('script', '');
    s.src = src;
    s.onload = ok;
    s.onerror = no;
    document.head.append(s);
  });
async function startAccounts() {
  if (!FIREBASE_CONFIG.apiKey) return;
  const b = el('button', '');
  b.id = 'profilebtn';
  b.hidden = true;
  b.onclick = () => (shared.profile ? profilePanel() : guestPanel());
  $('topbar').append(b);
  message('Damas RogueLike', 'A carregar…');
  try {
    if (!window.firebase)
      for (const f of ['app', 'auth'])
        await loadScript(`https://www.gstatic.com/firebasejs/10.14.1/firebase-${f}-compat.js`);
    firebase.initializeApp(FIREBASE_CONFIG);
    firebase.auth().onAuthStateChanged((u) => {
      if (u) {
        me = u;
        loadProfile();
      } else {
        me = null;
        shared.profile = null;
        if (ls.get('damas-guest')) return ready();
        $('profilebtn').hidden = true;
        loginScreen();
      }
    });
  } catch {
    message(
      'Sem ligação',
      'Não foi possível carregar o login. Verifica a internet.',
      action('Tentar outra vez', () => location.reload(), true),
      guestButton(),
    );
    if (ls.get('damas-guest')) ready();
    return;
  }
  setInterval(pushProgress, 3000);
  addEventListener('visibilitychange', () => {
    if (document.hidden) pushProgress();
  });
}

// modo dev escondido: 5 toques no título do menu
let taps;
export function toast(text) {
  const t = el('div', '', text);
  t.id = 'toast';
  t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.remove(), 2200);
}

// modo noturno: botão no canto superior esquerdo

// corre no arranque, chamado pelo main.js
export function init() {
  shared.profile = null;
  startAccounts();
  taps = [];
  $('menu').querySelector('h1').onclick = () => {
    const now = Date.now();
    taps = [...taps.filter((t) => now - t < 3000), now];
    if (taps.length < 5) return;
    taps = [];
    shared.devOn = !shared.devOn;
    ls.set('damas-dev', shared.devOn ? '1' : '0');
    toast(shared.devOn ? '🛠 Modo dev ligado' : '🛠 Modo dev desligado');
  };
  (() => {
    const b = el('button', '');
    b.id = 'nightbtn';
    $('topbar').append(b);
    const dark = () =>
      (ls.get('damas-theme') ||
        (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light')) === 'dark';
    const apply = () => {
      const d = dark();
      document.documentElement.dataset.theme = d ? 'dark' : 'light';
      b.textContent = d ? '☀️' : '🌙';
      b.setAttribute('aria-label', d ? 'Desligar modo noturno' : 'Ligar modo noturno');
      b.setAttribute('aria-pressed', d);
    };
    b.onclick = () => {
      ls.set('damas-theme', dark() ? 'light' : 'dark');
      apply();
    };
    apply();
  })();
}
