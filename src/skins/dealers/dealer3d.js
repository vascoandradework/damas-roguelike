// Palco do dealer: luzes, mesa, cartas e movimento. Uso: const d = stage(canvas); d.pick('robo'); d.deal();
import * as THREE from '../../../assets/three.js';
import { FIRST, FORE, UP } from './people.js';
import { MORE } from './people2.js';
import { MYTH } from './myth.js';
import { clamp, finish, mix, smooth } from '../../dealer3d/sculpt.js';
import { moves } from './moves.js';
import { sparks } from './sparks.js';
export const DEALERS = [...MYTH, ...MORE, ...FIRST];
export const NEW = MORE.length;
const { abs, sin, cos, hypot, max, min, PI } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0),
  CW = 0.86,
  CH = 1.2,
  CT = 0.0075;

// posição que persegue um alvo como uma mola: dá peso e balanço ao movimento
class Spring {
  constructor(p, w = 11, z = 0.78) {
    this.x = p.clone();
    this.to = p.clone();
    this.v = V();
    this.w = w;
    this.z = z;
  }
  step(dt) {
    const { x, v, to, w, z } = this;
    for (const k of 'xyz') {
      v[k] += (w * w * (to[k] - x[k]) - 2 * z * w * v[k]) * dt;
      x[k] += v[k] * dt;
    }
  }
}
// poses da mão, do indicador ao mindinho: dobra da base, dobra do meio, abertura; depois o polegar
const same = (a, b, sp, t0, t1) => [
  a,
  a,
  a,
  a,
  b,
  b,
  b,
  b,
  -1.5 * sp,
  -0.5 * sp,
  0.5 * sp,
  1.5 * sp,
  t0,
  t1,
];
const GRIP = {
  rest: same(0.28, 0.35, 0.05, 0.2, 0.25),
  open: same(0.02, 0.08, 0.16, -0.15, 0.1),
  hold: same(0.42, 1.02, 0.03, 0.42, 0.45),
  pinch: same(0.72, 0.5, 0.02, 0.62, 0.35),
  side: same(0.55, 0.75, 0.05, 0.35, 0.3),
  cast: same(0.12, 0.42, 0.14, -0.1, 0.25),
  fist: same(1.3, 1.45, 0, 0.75, 0.7),
  blade: same(0.02, 0.05, -0.03, 0.3, 0.45),
  paw: same(0.35, 1.25, 0.02, 0.3, 0.5),
  claw: same(-0.12, 1.0, 0.17, -0.1, 0.75),
  two: [0.03, 0.03, 1.2, 1.3, 0.05, 0.05, 1.35, 1.35, 0.02, -0.02, 0, 0, 0.75, 0.7],
  gun: [0.02, 1.25, 1.3, 1.3, 0.04, 1.4, 1.4, 1.4, 0, 0, 0, 0, -0.35, 0.02],
  vulcan: [0.02, 0.02, 0.02, 0.02, 0.05, 0.05, 0.05, 0.05, -0.2, -0.16, 0.16, 0.2, -0.3, 0.05],
};
function aim(f, n, out = new THREE.Quaternion()) {
  const z = f.clone().normalize(),
    y = n.clone().negate();
  y.addScaledVector(z, -y.dot(z)).normalize();
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z));
}

// ---- cartas ----
function cardTex(draw) {
  const c = document.createElement('canvas');
  c.width = 180;
  c.height = 252;
  const g = c.getContext('2d');
  g.fillStyle = '#fffaf0';
  g.fillRect(0, 0, 180, 252);
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const backTex = () =>
  cardTex((g) => {
    g.fillStyle = '#8c1f1b';
    g.beginPath();
    g.roundRect(10, 10, 160, 232, 10);
    g.fill();
    g.strokeStyle = '#e9b9a0';
    g.lineWidth = 2;
    for (let i = -260; i < 260; i += 15) {
      g.save();
      g.beginPath();
      g.rect(18, 18, 144, 216);
      g.clip();
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 252, 252);
      g.moveTo(i + 252, 0);
      g.lineTo(i, 252);
      g.stroke();
      g.restore();
    }
    g.fillStyle = '#8c1f1b';
    g.beginPath();
    g.arc(90, 126, 34, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = '#f6d9b0';
    g.font = '44px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♛', 90, 128);
  });
const faceTex = (r, s) =>
  cardTex((g) => {
    g.fillStyle = '♥♦'.includes(s) ? '#b3211b' : '#1e1a1a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const k of [0, 1]) {
      g.save();
      if (k) {
        g.translate(180, 252);
        g.rotate(PI);
      }
      g.font = '700 46px Georgia,serif';
      g.fillText(r, 30, 34);
      g.font = '40px serif';
      g.fillText(s, 30, 76);
      g.restore();
    }
    g.font = '104px serif';
    g.fillText(s, 90, 132);
  });
// retângulo de cantos redondos, com segmentos para poder dobrar; deitado, face para cima
function cardGeo() {
  const g = new THREE.BoxGeometry(CW, CT, CH, 10, 1, 1),
    p = g.attributes.position;
  return ((p.needsUpdate = true), g);
}
const bendy = (m, faces) => {
  m.onBeforeCompile = (s) => {
    if (faces)
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aFace;')
        .replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\nvMapUv = vMapUv * vec2(.25, 1. / 3.) + aFace;',
        );
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aBend;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      float q = transformed.x / ${(CW / 2).toFixed(3)};
      transformed.y += aBend.x * (1. - q * q) + aBend.y * (q + 1.) * (q + 1.) * .25;`,
      );
  };
  return m;
};

const CARDS = ['A♠', 'K♥', '9♣', 'Q♦', '7♠', '8♥', 'J♣', '5♦', '10♠', '3♥', '6♣', '4♦'];

export function stage(canvas, { quality = 1, bare = false } = {}) {
  const R = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.08;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  const S = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(27, 1, 1, 60);
  // reflexos: uma sala feita de painéis de luz
  {
    const env = new THREE.Scene(),
      lamp = (c, k, x, y, z, w, h) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 }),
        );
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        env.add(m);
      };
    env.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(20, 16, 12),
        new THREE.MeshBasicMaterial({ color: '#2a1a12', side: 1 }),
      ),
    );
    lamp('#ffdcae', 9, -5, 7, 6, 5, 4);
    lamp('#ffe9cf', 5, 6, 5, 7, 3, 5);
    lamp('#6fa8ff', 5, 8, 3, -6, 3, 8);
    lamp('#ff9a4a', 3, -9, 1, -4, 3, 7);
    lamp('#123a63', 2.2, 0, -5, 3, 12, 9);
    S.environment = new THREE.PMREMGenerator(R).fromScene(env, 0.03).texture;
    S.environmentIntensity = 0.55;
  }
  S.add(new THREE.HemisphereLight('#ffe8cc', '#3a2a3a', 0.55));
  const key = new THREE.SpotLight('#ffe2b8', 420, 40, 0.4, 0.7, 1.9);
  key.position.set(-3.4, 11, 9.5);
  key.target.position.set(0, 1.6, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(quality > 0.7 ? 2048 : 1024);
  key.shadow.camera.near = 5;
  key.shadow.camera.far = 24;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  const rim = new THREE.SpotLight('#7db4ff', 260, 40, 0.6, 0.8, 1.9);
  rim.position.set(6.5, 7.5, -6.5);
  rim.target.position.set(0, 3, -1);
  const warm = new THREE.PointLight('#ff8a3c', 40, 20, 1.9);
  warm.position.set(-6, 3.5, -4);
  S.add(key, key.target, rim, rim.target, warm);

  // ---- mesa: feltro com fibra, filete dourado e borda almofadada ----
  {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d'),
      im = g.createImageData(256, 256);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = 105 + Math.random() * 70;
      im.data.set([v, v, v, 255], i);
    }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.1, 1.1);
    const A = 8.4,
      B = 5.2,
      oval = (a, b, n = 120) =>
        Array.from({ length: n }, (_, i) =>
          V(cos((i / n) * 2 * PI) * a, 0, sin((i / n) * 2 * PI) * b),
        );
    const sh = new THREE.Shape(oval(A, B).map((p) => new THREE.Vector2(p.x, p.z)));
    const top = new THREE.Mesh(
      new THREE.ShapeGeometry(sh),
      new THREE.MeshPhysicalMaterial({
        color: '#123f70',
        roughness: 0.95,
        bumpMap: t,
        bumpScale: 1.6,
        sheen: 0.5,
        sheenColor: '#2f74b8',
        sheenRoughness: 0.5,
        side: 2,
      }),
    );
    top.rotation.x = PI / 2;
    const ring = (a, b, r, m, y, sy = 1) => {
      const q = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(oval(a, b, 60), true), 160, r, 16, true),
        m,
      );
      q.scale.y = sy;
      q.position.y = y;
      q.castShadow = q.receiveShadow = true;
      table.add(q);
    };
    const table = new THREE.Group();
    top.receiveShadow = true;
    table.add(top);
    const hide = new THREE.MeshPhysicalMaterial({
        color: '#3a2118',
        roughness: 0.5,
        clearcoat: 0.35,
        clearcoatRoughness: 0.4,
        bumpMap: t,
        bumpScale: 1.2,
      }),
      brass = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.25 });
    ring(A + 0.3, B + 0.3, 0.42, hide, -0.02, 0.8);
    ring(A - 0.16, B - 0.16, 0.05, brass, 0.03);
    ring(
      A - 1.5,
      B - 1.15,
      0.018,
      new THREE.MeshStandardMaterial({ color: '#cfe0f4', roughness: 0.9 }),
      0.004,
      0.4,
    );
    // bare: a mesa nao se ve, so tapa o que esta atras dela
    if (bare)
      table.traverse((m) => {
        if (m.material) {
          m.material.colorWrite = false;
          m.renderOrder = -1;
        }
      });
    table.position.z = 4.55;
    S.add(table);
  }

  // ---- cartas soltas ----
  const edge = new THREE.MeshStandardMaterial({ color: '#efe4cc', roughness: 0.7 }),
    backM = new THREE.MeshPhysicalMaterial({
      map: backTex(),
      roughness: 0.38,
      clearcoat: 0.3,
      clearcoatRoughness: 0.3,
    }),
    geo = cardGeo();
  const faces = {},
    faceM = (k) =>
      (faces[k] ||= new THREE.MeshPhysicalMaterial({
        map: faceTex(k.slice(0, -1), k.slice(-1)),
        roughness: 0.38,
        clearcoat: 0.3,
        clearcoatRoughness: 0.3,
      }));
  // lombo do baralho: uma risca por carta
  const sides = edge.clone();
  {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 84;
    const g = c.getContext('2d');
    for (let y = 0; y < 84; y += 4) {
      g.fillStyle = '#f4ead2';
      g.fillRect(0, y, 4, 3);
      g.fillStyle = '#9c8c6c';
      g.fillRect(0, y + 3, 4, 1);
    }
    sides.map = new THREE.CanvasTexture(c);
    sides.map.colorSpace = THREE.SRGBColorSpace;
  }
  // 12 caras numa só textura, para o baralho inteiro se desenhar de uma vez
  const allFaces = () => {
    const c = document.createElement('canvas');
    c.width = 720;
    c.height = 756;
    CARDS.forEach((k, i) =>
      c
        .getContext('2d')
        .drawImage(faceTex(k.slice(0, -1), k.slice(-1)).image, (i % 4) * 180, ((i / 4) | 0) * 252),
    );
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return new THREE.MeshPhysicalMaterial({
      map: t,
      roughness: 0.38,
      clearcoat: 0.3,
      clearcoatRoughness: 0.3,
    });
  };
  const mkCard = (k) => {
    const m = new THREE.Mesh(geo, [edge, edge, faceM(k), backM, edge, edge]);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const deckOf = (n) => {
    const h = n * CT,
      d = new THREE.Mesh(new THREE.BoxGeometry(CW, h, CH).translate(0, h / 2, 0), [
        sides,
        sides,
        backM,
        backM,
        sides,
        sides,
      ]);
    d.castShadow = d.receiveShadow = true;
    return d;
  };
  const deck = deckOf(34);
  S.add(deck);
  // baralho a baralhar: 44 cartas que dobram
  const N = 44,
    ig = geo.clone(),
    aB = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2),
    many = new THREE.InstancedMesh(
      ig,
      [edge, edge, backM, allFaces(), edge, edge].map((m, i) => bendy(m.clone(), i === 3)),
      N,
    );
  ig.setAttribute(
    'aFace',
    new THREE.InstancedBufferAttribute(
      new Float32Array(
        Array.from({ length: N }, (_, i) => [((i * 5) % 4) / 4, ((i * 7) % 3) / 3]).flat(),
      ),
      2,
    ),
  );
  ig.setAttribute('aBend', aB);
  many.customDepthMaterial = bendy(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
  );
  many.castShadow = many.receiveShadow = true;
  many.frustumCulled = false;
  many.visible = false;
  S.add(many);
  const dust = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({
      color: '#8fe6ff',
      size: 0.07,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  dust.geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(new Float32Array(240), 3),
  );
  dust.frustumCulled = false;
  const spell = new THREE.PointLight('#4cc8ff', 0, 9, 1.8);
  spell.position.set(0, 1.2, 2);
  S.add(dust, spell);
  const fx = sparks(S),
    gold = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.04, 30),
      new THREE.MeshStandardMaterial({
        color: '#f7c94f',
        metalness: 0.75,
        roughness: 0.28,
        emissive: '#8a5a10',
        emissiveIntensity: 0.7,
      }),
    );
  gold.castShadow = true;
  gold.visible = false;
  S.add(gold);

  // ---- a pessoa ----
  const people = {},
    body = new THREE.Group();
  S.add(body);
  let who = null,
    def = DEALERS[0];
  const moods = () => ({
    jaw: 0,
    headLift: 0,
    hat: 0,
    roll: 0,
    pitch: 0,
    hop: 0,
    wink: 0,
    sleep: 0,
    wing: 0,
    brow: 0,
    pow: 0,
  });
  const X = {
    to: moods(),
    x: moods(),
    v: moods(),
    add: { headYaw: 0 },
    yaw: 0,
    chatter: 0,
    reset() {
      Object.assign(X.to, moods());
    },
    jump(k, v) {
      X.x[k] = X.to[k] = v;
      X.v[k] = 0;
    },
  };
  const SH = { x: 1.34, y: 1.72 },
    home = (s) => ({
      p: V(s * 1.15, 0.5, 0.35),
      f: V(-s * 0.55, -0.12, 1),
      n: V(0, -1, 0),
      g: 'rest',
    });
  const lean = new Spring(V(), 6, 0.9),
    twist = new Spring(V(), 6.5, 0.75),
    look = new Spring(V(0, 1.5, 9), 9, 0.9),
    bodyAt = V(0, 0.62, -1.15);
  const H = [-1, 1].map((s) => {
    const h = home(s);
    return {
      s,
      pos: new Spring(h.p, 12, 0.76),
      q: aim(h.f, h.n),
      want: aim(h.f, h.n),
      g: [...GRIP.rest],
      grip: 'rest',
      wrist: V(),
    };
  });
  // um par de mãos soltas, para quem tem quatro
  const home2 = (s) => ({
    p: V(s * 2.5, 2.35, 0.75),
    f: V(s * 0.3, 1, 0.3),
    n: V(-s * 0.25, 0.1, 1),
    g: 'open',
  });
  const H2 = [-1, 1].map((s) => {
    const h = home2(s);
    return {
      s,
      pos: new Spring(h.p, 8, 0.72),
      q: aim(h.f, h.n),
      want: aim(h.f, h.n),
      g: [...GRIP.open],
      grip: 'open',
      wrist: V(),
    };
  });
  const [RH, LH] = H; // a direita do dealer fica à esquerda do ecrã
  const set = (h, { p, f, n, g, w }) => {
    if (p) h.pos.to.copy(p);
    if (f || n) aim(f || V(0, 0, 1), n || V(0, -1, 0), h.want);
    if (g) h.grip = g;
    h.pos.w = w || 12;
  };
  const rest = () => {
    for (const h of H) set(h, home(h.s));
    for (const h of H2) set(h, { ...home2(h.s), w: 7 });
    hold();
  };
  const hold = () =>
    set(LH, { p: V(1.02, 0.78, 0.55), f: V(-0.62, 0.1, 0.8), n: V(-0.25, 1, 0.1), g: 'hold' });
  let held = true,
    stowed = false,
    blink = 2,
    next = 1.5,
    time = 0,
    nod = 0,
    shake = 0,
    drum = 0,
    quiet = 0;
  const lookAt = (x, y, z) => {
    look.to.set(x, y, z);
    next = 1.2 + Math.random() * 2;
  };

  // as formas enchem-se aos poucos para a página não parar
  async function build(d) {
    const w = d.make(),
      g = new THREE.Group(),
      nk = new THREE.Group();
    nk.add(w.head.g);
    w.head.g.position.set(0, 1.0, 0.22);
    nk.position.set(0, 2.42, -0.02);
    w.neck = nk;
    w.root = g;
    g.add(w.body, nk);
    w.limbs = new THREE.Group();
    for (const a of w.arms) w.limbs.add(a.upper, a.fore, a.hand.g);
    if (w.extra) for (const h of w.extra) w.limbs.add(h.g);
    if (w.things) w.limbs.add(w.things);
    w.world ||= new THREE.Group();
    await finish();
    only(w, false);
    S.add(w.world, w.limbs);
    body.add(g);
    return w;
  }
  const only = (w, on) => (w.root.visible = w.limbs.visible = w.world.visible = on);
  // devolve false se entretanto escolheram outro
  let wish;
  async function pick(id) {
    const d = (wish = DEALERS.find((x) => x.id === id) || DEALERS[0]);
    // guarda-se a promessa: pedir o mesmo duas vezes seguidas não pode pôr dois em cena
    people[d.id] ||= build(d);
    let w;
    try {
      w = await people[d.id];
    } catch (e) {
      delete people[d.id];
      throw e;
    }
    if (wish !== d) return false;
    if (who) only(who, false);
    def = d;
    who = w;
    only(who, true);
    clear();
    X.yaw = X.add.headYaw = 0;
    dust.material.color.set(def.glow || '#8fe6ff');
    spell.color.set(def.glow || '#4cc8ff');
    run(script(def.id, 'HELLO'));
    spell.intensity = 0;
    return true;
  }

  // ---- guiões: cada yield é uma espera em segundos ----
  let acts = [];
  const run = (it, idle) => {
    acts.push({ it, t: 0, idle });
  };
  const step = (dt) => {
    for (const a of [...acts]) {
      a.t -= dt;
      while (a.t <= 0) {
        const r = a.it.next();
        if (r.done) {
          acts = acts.filter((x) => x !== a);
          break;
        }
        a.t += r.value;
      }
    }
  };
  const table = []; // { m, slot }
  const flying = [];
  const fly = (
    m,
    p,
    q,
    {
      dur = 0.5,
      spin = 2,
      up = 0.25,
      ease = (t) => 1 - (1 - t) ** 3,
      tumble = 0,
      flap = 0,
      grow = 0,
      shrink = 0,
      done,
    } = {},
  ) => {
    for (let i = flying.length; i--;) if (flying[i].m === m) flying.splice(i, 1);
    m.visible = true;
    flying.push({
      m,
      tumble,
      flap,
      grow,
      shrink,
      a: m.position.clone(),
      qa: m.quaternion.clone(),
      p,
      q,
      dur,
      spin,
      up,
      ease,
      done,
      t: 0,
    });
  };
  const flat = (face, ry = 0) =>
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, face ? 0 : PI, 'YXZ'));
  const SPOT = (k, i) =>
    k === 3
      ? V(-0.62 + i * 1.02, 0.02, 2.15)
      : V((k - 1) * 3 + i * 0.44 - 0.2, 0.02 + i * 0.016, 3.85 - abs(k - 1) * 0.5 + i * 0.1);
  let used = 0;

  function* script(id, kind, ...a) {
    yield* M[kind][id](...a);
    calm();
    if (kind !== 'IDLE') yield 0.3;
  }
  function calm() {
    stowed = false;
    gold.visible = false;
    drum = 0;
    ghost(false);
    who.calm?.();
    M.calmDown();
    quiet = 0;
  }
  function ghost(on) {
    body.visible = who.limbs.visible = !on;
  }
  function* deal() {
    yield* clearing();
    for (let n = 0; n < 8; n++) {
      const k = n % 4,
        i = (n / 4) | 0,
        c = mkCard(CARDS[used++ % CARDS.length]);
      c.visible = false;
      S.add(c);
      table.push(c);
      yield* M.DEAL[def.id](c, SPOT(k, i), flat(n !== 7, (Math.random() - 0.5) * 0.06), n);
    }
    calm();
    X.to.brow = 0.6;
    yield 0.5;
    X.to.brow = 0;
  }
  function* flipHole() {
    if (!table[7]) yield* deal();
    const m = table[7],
      p = m.position.clone();
    lookAt(p.x, 0, p.z);
    lean.to.set(0.2, 0, 0);
    X.to.brow = 1;
    yield* M.FLIP[def.id](m, p);
    nod = 1;
    yield 0.15;
    hold();
    lean.to.set(0, 0, 0);
    X.reset();
    lookAt(0, 3.5, 12);
    set(RH, { p: V(-1.5, 0.8, 1.25), f: V(-0.5, 0.1, 1), n: V(-0.3, 0.95, 0.35), g: 'open', w: 9 });
    yield 0.75;
    calm();
    yield 0.3;
  }
  // varre as cartas da mesa com o braço
  function* clearing() {
    if (!table.length) return;
    lookAt(0, 0, 3);
    lean.to.set(0.24, 0, 0);
    twist.to.set(0, -0.2, 0);
    set(RH, {
      p: V(-2.5, 0.42, 1.75),
      f: V(-0.1, -0.2, 1),
      n: V(0.95, -0.35, 0),
      g: 'rest',
      w: 13,
    });
    yield 0.34;
    set(RH, { p: V(0.9, 0.42, 1.95), f: V(0.35, -0.2, 1), n: V(0.95, -0.35, 0), g: 'rest', w: 8 });
    twist.to.set(0, 0.24, 0);
    look.to.set(2.5, 0, 2.5);
    const all = table.splice(0).sort((a, b) => a.position.x - b.position.x);
    all.forEach((m, i) =>
      fly(m, V(3.9 + i * 0.012, 0.03 + i * CT, 1.15), flat(false, 0.5 + i * 0.03), {
        dur: 0.5 + i * 0.05,
        spin: 0,
        up: 0.12 + i * 0.03,
        ease: (t) => smooth(0, 1, t),
        done: () => gone.push(m),
      }),
    );
    yield 0.9;
    twist.to.set(0, 0, 0);
    lean.to.set(0, 0, 0);
  }
  const gone = []; // monte das cartas usadas
  function clear() {
    acts = [];
    flying.length = 0;
    for (const m of [...table.splice(0), ...gone.splice(0)]) S.remove(m);
    held = true;
    deck.visible = true;
    many.visible = false;
    shuf = null;
    X.chatter = shake = 0;
    sparkT = 0;
    fx.stop();
    if (who) calm();
  }
  // ---- baralhar ----
  let shuf = null; // { f(i, out), t }
  const C0 = V(0, 0, 1.25);
  const O = { p: V(), e: new THREE.Euler(), arch: 0, lift: 0, m: null, k: 1 };
  const placeMany = (t) => {
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      one = V(1, 1, 1);
    for (let i = 0; i < N; i++) {
      O.p.set(0, 0, 0);
      O.e.set(0, 0, 0, 'YXZ');
      O.arch = O.lift = 0;
      O.m = null;
      O.k = 1;
      shuf.f(i, t, O);
      many.setMatrixAt(
        i,
        m.compose(O.p, O.m ? q.identity().slerp(O.m, O.k) : q.setFromEuler(O.e), one),
      );
      aB.setXY(i, O.arch, O.lift);
    }
    many.instanceMatrix.needsUpdate = aB.needsUpdate = true;
  };
  const showMany = (f) => {
    shuf = { f, t: 0 };
    many.visible = true;
    deck.visible = false;
    placeMany(0);
  };
  const pile = (i) => 0.02 + i * CT;
  // riffle: dois montes, as pontas levantam e caem à vez; depois juntam-se e fazem ponte
  const riffle = (i, t, o) => {
    const side = i % 2 ? 1 : -1,
      k = (i / 2) | 0,
      h = N / 2,
      drop = 0.55 + (i / N) * 0.85 + sin(i * 7.3) * 0.012;
    const split = smooth(0, 0.42, t),
      fell = smooth(drop - 0.07, drop + 0.05, t),
      push = smooth(1.55, 1.95, t),
      up = smooth(2.0, 2.3, t),
      fall = smooth(2.42 + (i / N) * 0.42, 2.58 + (i / N) * 0.42, t);
    const y0 = pile(side < 0 ? k : k + h),
      y1 = pile(k) + split * (1 - fell) * 0.05,
      y2 = pile(i);
    o.p.x = C0.x + side * mix(0, mix(0.66, 0.34, fell), split) * (1 - push);
    o.p.y = mix(mix(y0, y1, split), y2, fell);
    o.p.y += sin(split * PI) * 0.25 * (side > 0 ? 1 : 0.1) * (t < 0.42);
    o.p.z = C0.z;
    o.e.y = side * 0.16 * split * (1 - push);
    const liftA = split * (1 - fell) * (0.42 + k * 0.006) * smooth(0.36, 0.55, t);
    // a ponta de dentro é +x no monte da esquerda e -x no da direita
    if (side < 0) o.lift = liftA;
    else {
      o.e.y += PI;
      o.lift = liftA;
      o.e.y -= 0;
    }
    o.arch = up * (1 - fall) * 0.42;
    o.p.y += up * (1 - fall) * 0.1;
  };
  const hands = (x, y, z, out) => {
    for (const h of H)
      set(h, {
        p: V(h.s * x, y, z),
        f: V(-h.s * 0.85, -0.42, 0.55),
        n: V(-h.s * 0.35, -1, 0.1),
        g: out || 'side',
        w: 15,
      });
  };
  // entra e sai do monte: 1 enquanto a carta anda no ar
  const away = (u, t, a, b) =>
    smooth(a + u * 0.35, a + u * 0.35 + 0.45, t) *
    (1 - smooth(b + u * 0.35, b + u * 0.35 + 0.45, t));
  const back = (i, k, o) => {
    o.p.x *= k;
    o.p.y = mix(pile(i), o.p.y, k);
    o.p.z = mix(C0.z, o.p.z, k);
    o.e.x *= k;
    o.e.y *= k;
    o.e.z *= k;
    o.arch *= k;
    o.k = k;
  };
  // carta em pétala: comprida para fora, com as costas para quem vê
  const petal = (a, tip) => {
    const z = V(cos(a) * sin(tip), sin(a) * sin(tip), cos(tip)),
      y = V(-cos(a) * cos(tip), -sin(a) * cos(tip), sin(tip));
    return new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z),
    );
  };
  function* shuffle() {
    yield* clearing();
    for (const m of gone.splice(0))
      fly(m, C0.clone(), flat(false), { dur: 0.35, spin: 0, up: 0.4, done: () => S.remove(m) });
    held = false;
    lean.to.set(0.17, 0, 0);
    lookAt(0, 0, 2);
    hands(0.95, 0.5, 0.72);
    yield 0.3;
    yield* M.SHUFFLE[def.id]();
    shuf = null;
    many.visible = false;
    deck.visible = true;
    deck.position.copy(C0);
    deck.quaternion.identity();
    nod = 1;
    X.reset();
    set(LH, { p: V(0.75, 0.42, 0.75), f: V(-0.7, 0, 0.7), n: V(-0.2, 1, 0), g: 'hold', w: 14 });
    yield 0.16;
    held = true;
    take = 0;
    calm();
    lookAt(0, 3.5, 12);
    yield 0.5;
  }
  // luzes: sem tipo é a magia da própria cor; fogo sai da boca do dragão ou da ponta do dedo
  let take = 1,
    sparkT = 0,
    laid = false;
  const spark = (t, kind, to = C0) => {
    if (!kind) {
      sparkT = t;
      return;
    }
    const mouth = kind === 'fire' && who.wings;
    fx.emit(
      kind,
      t,
      () =>
        mouth
          ? who.head.g.localToWorld(V(0, -0.38, 1.35))
          : RH.pos.x.clone().add(V(0, 0, kind === 'kiss' ? 0.5 : 0.95).applyQuaternion(RH.q)),
      to,
      kind === 'soul' || kind === 'star'
        ? 1
        : kind === 'smoke'
          ? t > 0.8 && to.z < 1
            ? 2.2
            : 0.8
          : mouth
            ? 1
            : 0.45,
    );
  };
  const M = moves({
    V,
    set,
    RH,
    LH,
    H,
    H2,
    who: () => who,
    lookAt,
    look,
    lean,
    twist,
    X,
    fly,
    flat,
    rest,
    hold,
    show: showMany,
    pile,
    back,
    away,
    spark,
    aim,
    hands,
    N,
    CT,
    CH,
    C0,
    riffle,
    table,
    petal,
    ghost,
    top: () => deck.getWorldPosition(V()).add(V(0, 0.12, 0)),
    grab: (c) => {
      c.visible = true;
      c.userData.held = true;
    },
    drop: (c) => {
      c.userData.held = false;
    },
    put: (c, p, face) => {
      c.userData.held = false;
      c.visible = true;
      c.position.copy(p);
      c.quaternion.copy(flat(face));
    },
    nod: () => (nod = 1),
    shake: (a) => (shake = a),
    stow: (on) => (stowed = on),
    drum: (t) => (drum = t),
    quat: (x, y, z, a) => new THREE.Quaternion().setFromAxisAngle(V(x, y, z), a),
    coin: (p, a) => {
      if ((gold.visible = !!p)) {
        gold.position.copy(p);
        gold.rotation.set(a, 0, 0.2);
      }
    },
  });

  const busy = () => acts.some((a) => !a.idle);
  const go = (f) => {
    if (busy() || !who) return false;
    if (acts.length) {
      acts = [];
      calm();
    }
    run(f());
    return true;
  };
  const idle = () => {
    if (acts.length || !who) return false;
    run(script(def.id, 'IDLE'), true);
    return true;
  };

  // ---- à mesa do jogo: as cartas verdadeiras ----
  // Cada carta faz aqui o número do dealer e, quando cai, a página leva-a até ao jogador.
  let jobs = [],
    dealt = 0,
    rush = 1,
    side = null;
  const landing = [];
  const spot = (p) => {
    const q = p.clone().project(cam);
    return [(q.x + 1) / 2, (1 - q.y) / 2];
  };
  const queue = (rate, f) => new Promise((ok) => jobs.push({ rate, f: () => f(ok) }));
  // tudo dado: volta à pose de espera
  function* settle() {
    yield 0.2;
    if (!jobs.length) {
      calm();
      dealt = 0;
    }
  }
  const give = (label, x, z) =>
    queue(1.8, function* (ok) {
      const c = mkCard(label || 'A♠');
      c.visible = false;
      S.add(c);
      yield* M.DEAL[def.id](c, V(x * 3, 0.02, 2.3 + z * 1.4), flat(!!label, 0), dealt++);
      landing.push({ c, ok });
      yield* settle();
    });
  const reveal = (label, up) =>
    queue(1.7, function* (ok) {
      const p = SPOT(3, 1),
        m = mkCard(label),
        o = mkCard(up || 'K♥');
      for (const [c, i] of [
        [o, 0],
        [m, 1],
      ]) {
        c.position.copy(SPOT(3, i));
        c.quaternion.copy(flat(!i));
      }
      S.add(m);
      table.push(m);
      // este usa a outra carta como alavanca
      if (def.id === 'casino') {
        S.add(o);
        table[3] = o;
      }
      lookAt(p.x, 0, p.z);
      lean.to.set(0.2, 0, 0);
      yield* M.FLIP[def.id](m, p);
      landing.push({ c: m, ok });
      table.length = 0;
      S.remove(o);
      nod = 1;
      yield* settle();
    });
  const game = {
    rim: 0.69,
    give,
    reveal,
    frame: (dt) => {
      if (jobs.length && !busy()) {
        if (acts.length) {
          acts = [];
          calm();
        }
        const j = jobs.shift();
        rush = j.rate;
        run(j.f());
      }
      if (!busy()) rush = 1;
      frame(dt);
      for (const l of [...landing])
        if (!flying.some((f) => f.m === l.c)) {
          landing.splice(landing.indexOf(l), 1);
          l.ok(spot(l.c.position));
          S.remove(l.c);
        }
    },
    size: (w, h, dpr) => size(w, h, dpr),
    shuffle: () =>
      queue(1, function* () {
        yield* shuffle();
      }),
    hello: () => {},
    watch: (x) => {
      if (x !== side) {
        side = x;
        next = 0;
      }
    },
    free: () => {
      R.dispose();
      R.forceContextLoss();
    },
  };

  // ---- cada imagem ----
  const tmp = V(),
    tmp2 = V(),
    q1 = new THREE.Quaternion(),
    pole = V();
  function frame(dt, draw = true) {
    if (!who) return;
    dt = min(dt, 0.05);
    const fast = dt * (def.speed || 1) * rush;
    time += dt;
    step(fast);
    // sem nada para fazer, cada um entretém-se à sua maneira
    if (acts.length) quiet = 0;
    else if ((quiet += dt) > 7) {
      quiet = 0;
      idle();
    }
    for (const k in X.x) {
      X.v[k] += (256 * (X.to[k] - X.x[k]) - 26 * X.v[k]) * dt * 0.8;
      X.x[k] += X.v[k] * dt;
    }
    X.yaw = mix(X.yaw, X.add.headYaw, 1 - Math.exp(-dt * 5));
    const E = X.x,
      brow = clamp(E.brow, 0, 1.2);
    for (let i = 0; i < 4; i++) {
      for (const s of [lean, twist, look, RH.pos, LH.pos, H2[0].pos, H2[1].pos]) s.step(fast / 4);
    }
    // respirar e mudar o peso de um lado para o outro
    const br = sin(time * 1.7),
      sway = sin(time * 0.62);
    body.position
      .copy(bodyAt)
      .add(tmp.set(sway * 0.035 + twist.x.y * 0.5, br * 0.012 - lean.x.x * 0.5, lean.x.x * 1.1));
    body.position.y += E.hop;
    body.rotation.set(lean.x.x, twist.x.y + sway * 0.015, twist.x.z + sway * 0.012, 'YXZ');
    who.body.scale.set(1 + br * 0.006, 1, 1 + br * 0.014);
    body.updateMatrixWorld();
    // cabeça segue o olhar; os olhos chegam primeiro
    if ((next -= dt) < 0 && !busy())
      lookAt(
        (side || 0) * 5 + (Math.random() - 0.5) * (side === null ? 7 : 2),
        1.5 + Math.random() * 2.5,
        9,
      );
    const nk = who.neck,
      hw = nk.localToWorld(tmp.set(0, 1, 0.2)),
      d = tmp2.copy(look.x).sub(hw);
    const yaw = Math.atan2(d.x, d.z),
      pit = -Math.atan2(d.y, hypot(d.x, d.z));
    nod = max(0, nod - dt * 2.2);
    const k = 1 - Math.exp(-dt * 9);
    nk.rotation.order = 'YXZ';
    nk.rotation.y = mix(nk.rotation.y, clamp(yaw * 0.75, -0.8, 0.8) - body.rotation.y * 0.5, k);
    nk.rotation.x = mix(
      nk.rotation.x,
      clamp(pit * 0.4, -0.3, 0.3) - lean.x.x * 0.55 + sin(nod * PI) * 0.2 + E.pitch,
      k,
    );
    nk.rotation.z = mix(nk.rotation.z, -yaw * 0.1 + sin(time * 0.9) * 0.02 - twist.x.z + E.roll, k);
    const ty = Math.atan2(look.to.x - hw.x, look.to.z - hw.z),
      tp = -Math.atan2(look.to.y - hw.y, hypot(look.to.x - hw.x, look.to.z - hw.z));
    const ey = clamp(ty - nk.rotation.y - body.rotation.y, -0.5, 0.5),
      ex = clamp(tp - nk.rotation.x - body.rotation.x, -0.3, 0.42);
    const h = who.head;
    h.g.rotation.y = X.yaw % (2 * PI);
    h.g.position.y = 1 + max(0, E.headLift);
    if (h.hat) {
      h.hat0 ||= h.hat.position.y;
      h.hat.position.y = h.hat0 + E.hat * 0.95;
    }
    if ((blink -= dt) < -0.16) blink = 1.6 + Math.random() * 3.2;
    const shut = max(blink < 0 ? sin((-blink / 0.16) * PI) : 0, clamp(E.sleep));
    for (const e of h.eyes) {
      if (h.lids.length) {
        e.rotation.y = mix(e.rotation.y, ey, 0.4);
        e.rotation.x = mix(e.rotation.x, ex, 0.4);
      } else {
        const [hx, hy] = e.userData.home;
        e.position.x = Math.sign(e.position.x) * hx + ey * 0.14;
        e.position.y = hy - ex * 0.14;
        e.scale.y = 1 - shut * 0.92;
      }
    }
    h.lids.forEach(
      (l, i) =>
        (l.rotation.x = mix(
          -0.5 + ex * 0.5 - brow * 0.05,
          0.62,
          i ? max(shut, clamp(E.wink)) : shut,
        )),
    );
    for (const b of h.brows || []) b.position.y = mix(b.position.y, h.by + brow * 0.07, k);
    X.chatter = max(0, X.chatter - dt);
    if (h.jaw)
      h.jaw.rotation.x = mix(
        h.jaw.rotation.x,
        X.chatter ? 0.16 + 0.15 * sin(time * 21) : 0.05 + max(0, E.jaw),
        0.4,
      );
    if (h.teeth)
      h.teeth.forEach(
        (t, i) =>
          (t.material.emissiveIntensity =
            0.5 + (busy() ? 2.6 : 0.8) * max(0, sin(time * 11 - i * 0.9))),
      );
    if (h.bulb) h.bulb.emissiveIntensity = busy() ? 2.6 + 2 * sin(time * 16) : 1 + sin(time * 2);
    if (who.dial) who.dial.rotation.z -= dt * (busy() ? 3.4 : 0.35);
    // braços: o cotovelo resolve-se por triângulo
    if (who.wings)
      who.wings.forEach(
        (w, i) =>
          (w.rotation.y =
            (i ? -1 : 1) *
            (0.1 - 0.45 * E.wing + (busy() ? 0.2 : 0.07) * sin(time * (busy() ? 5 : 1.5)))),
      );
    const limbs = who.arms,
      slim = who.slim || 1;
    for (let i = 0; i < 2; i++) {
      const a = limbs[i],
        c = H[i],
        s = a.side,
        sh = body.localToWorld(V(s * SH.x * slim, SH.y, 0)),
        w = c.pos.x;
      c.q.slerp(c.want, 1 - Math.exp(-dt * c.pos.w * 1.15));
      a.hand.g.quaternion.copy(c.q);
      // as mãos nunca estão mesmo paradas
      const wr = c.wrist
        .copy(w)
        .add(tmp.set(0.012 * sin(time * 1.3 + i), E.hop + 0.014 * sin(time * 1.7 + i * 2), 0));
      let L = sh.distanceTo(wr);
      const reach = (UP + FORE) * 0.985;
      if (L > reach) {
        wr.sub(sh)
          .multiplyScalar(reach / L)
          .add(sh);
        L = reach;
      }
      const dir = tmp.copy(wr).sub(sh).divideScalar(L),
        x = (L * L + UP * UP - FORE * FORE) / (2 * L),
        r = Math.sqrt(max(0, UP * UP - x * x));
      pole
        .set(s * 0.95, -0.55, -0.25)
        .addScaledVector(dir, -pole.dot(dir))
        .normalize();
      const el = sh.clone().addScaledVector(dir, x).addScaledVector(pole, r);
      a.upper.position.copy(sh);
      a.upper.quaternion.setFromUnitVectors(Y, tmp2.copy(el).sub(sh).normalize());
      a.fore.position.copy(el);
      a.fore.quaternion.setFromUnitVectors(Y, tmp2.copy(wr).sub(el).normalize());
      a.hand.g.position.copy(wr);
      const g = GRIP[c.grip],
        e = 1 - Math.exp(-dt * 16);
      for (let j = 0; j < 14; j++) c.g[j] = mix(c.g[j], g[j], e);
      a.hand.fingers.forEach((f, n) => {
        const j = s < 0 ? 3 - n : n,
          tap = drum > 0 && s < 0 ? max(0, sin(time * 17 - j * 1.1)) * 0.4 : 0;
        f[0].rotation.set(
          c.g[j] * (0.86 + j * 0.06) + 0.04 * sin(time * 1.4 + n * 0.8 + i) - tap,
          s * c.g[8 + j],
          0,
        );
        f[1].rotation.x = c.g[4 + j] * (0.92 + j * 0.05);
        f[2].rotation.x = c.g[4 + j] * 0.7;
      });
      a.hand.thumb[0].rotation.x = c.g[12];
      a.hand.thumb[1].rotation.x = c.g[13];
      a.hand.thumb[2].rotation.x = c.g[13] * 0.8;
      a.hand.g.updateMatrixWorld(true);
    }
    if (who.extra)
      who.extra.forEach((h, i) => {
        const c = H2[i],
          s = c.s,
          e = 1 - Math.exp(-dt * 12);
        c.q.slerp(c.want, 1 - Math.exp(-dt * c.pos.w * 1.15));
        h.g.quaternion.copy(c.q);
        h.g.position
          .copy(c.pos.x)
          .add(
            tmp.set(0.04 * sin(time * 0.9 + i * 2), E.hop + 0.08 * sin(time * 1.3 + i * 1.7), 0),
          );
        const g = GRIP[c.grip];
        for (let j = 0; j < 14; j++) c.g[j] = mix(c.g[j], g[j], e);
        h.fingers.forEach((f, n) => {
          const j = s < 0 ? 3 - n : n;
          f[0].rotation.set(c.g[j] + 0.07 * sin(time * 1.4 + n * 0.8 + i), s * c.g[8 + j], 0);
          f[1].rotation.x = c.g[4 + j];
          f[2].rotation.x = c.g[4 + j] * 0.7;
        });
        h.thumb[0].rotation.x = c.g[12];
        h.thumb[1].rotation.x = c.g[13];
        h.thumb[2].rotation.x = c.g[13] * 0.8;
      });
    who.tick?.(time, dt, { E, busy: busy(), body: body.position });
    drum -= dt;
    // baralho na mão esquerda; se ela tem mais que fazer, fica pousado na mesa
    if (held) {
      const hd = limbs[1].hand.g;
      tmp.set(0.0, -0.14, 0.44).applyMatrix4(hd.matrixWorld);
      q1.copy(hd.quaternion).multiply(
        new THREE.Quaternion().setFromEuler(new THREE.Euler(PI, 0.25, 0)),
      );
      const down = stowed || LH.grip !== 'hold';
      if (down !== laid) {
        laid = down;
        take = 0;
      }
      if (down) {
        tmp.set(1.95, 0.01, 1.35);
        q1.setFromAxisAngle(Y, -0.25);
      }
      take = min(1, take + dt * 4);
      if (take < 1) {
        deck.position.lerp(tmp, take);
        deck.quaternion.slerp(q1, take);
      } else {
        deck.position.copy(tmp);
        deck.quaternion.copy(q1);
      }
    }
    for (const c of S.children)
      if (c.userData.held) {
        const hd = limbs[0].hand.g;
        c.position.set(0.1, -0.3, 0.86).applyMatrix4(hd.matrixWorld);
        c.quaternion.copy(hd.quaternion).multiply(q1.setFromEuler(new THREE.Euler(0.12, 0.5, PI)));
      }
    for (const f of [...flying]) {
      f.t = min(1, f.t + fast / f.dur);
      const u = f.ease(f.t);
      f.m.position.lerpVectors(f.a, f.p, u);
      f.m.position.y += sin(u * PI) * f.up;
      f.m.quaternion
        .slerpQuaternions(f.qa, f.q, smooth(0, 0.85, f.t))
        .premultiply(q1.setFromAxisAngle(Y, (1 - u) * f.spin * 2 * PI));
      if (f.tumble)
        f.m.quaternion.premultiply(
          q1.setFromAxisAngle(tmp.set(1, 0, 0.35).normalize(), (1 - u) * f.tumble * 2 * PI),
        );
      if (f.flap)
        f.m.quaternion.multiply(
          q1.setFromAxisAngle(tmp.set(0, 0, 1), sin(time * 26) * 0.75 * sin(u * PI)),
        );
      if (f.grow) f.m.scale.setScalar(max(0.001, u));
      else if (f.shrink) f.m.scale.setScalar(max(0.001, 1 - u * u));
      if (f.t === 1) {
        flying.splice(flying.indexOf(f), 1);
        f.m.quaternion.copy(f.q);
        f.m.scale.setScalar(1);
        f.done?.();
      }
    }
    if (shuf) {
      shuf.t += fast;
      placeMany(shuf.t);
    }
    sparkT = max(0, sparkT - dt);
    const fire = fx.step(dt, R.domElement.height);
    spell.color.set(fire || def.glow || '#4cc8ff');
    const mg = sparkT > 0 ? 1 : 0,
      lit = fire ? 2.2 : mg;
    dust.material.opacity = mix(dust.material.opacity, mg * 0.9, 0.1);
    spell.intensity = mix(spell.intensity, lit * (11 + 3 * sin(time * 13)), 0.1);
    if (dust.material.opacity > 0.01) {
      const p = dust.geometry.attributes.position;
      for (let i = 0; i < 80; i++) {
        const a = i * 2.4 + time * (0.8 + (i % 5) * 0.25),
          r = 0.5 + (i % 9) * 0.24,
          y = (i * 0.37 + time * 0.7) % 2.8;
        p.setXYZ(i, cos(a) * r, 0.3 + y, 1.2 + sin(a) * r * 0.7);
      }
      p.needsUpdate = true;
    }
    if (shake > 0.002) {
      shake *= Math.exp(-dt * 7);
      cam.position.y = eyeY + sin(time * 70) * shake;
      cam.position.x = eyeX + cos(time * 57) * shake * 0.5;
    }
    if (draw) R.render(S, cam);
  }
  let orbitX = 0,
    orbitY = 0,
    eyeX = 0,
    eyeY = 0;
  function view() {
    const wide = clamp((cam.aspect - 0.6) / 0.9),
      D = mix(23, 16.2, wide),
      ty = mix(2.5, 2.72, wide);
    cam.position.set(sin(orbitX) * D, 4.6 + orbitY + mix(1.2, 0, wide), 0.6 + cos(orbitX) * D);
    cam.lookAt(0, ty, 0.9);
    eyeX = cam.position.x;
    eyeY = cam.position.y;
  }
  function size(w, h, dpr = 1) {
    R.setPixelRatio(min(dpr, 2));
    R.setSize(w, h, false);
    cam.aspect = w / h;
    view();
    cam.updateProjectionMatrix();
  }
  return {
    game,
    zoom: (y, D) => {
      cam.position.set(0, y + 0.6, D);
      cam.lookAt(0, y, 0);
    },
    pick,
    frame,
    sim: (dt) => frame(dt, false),
    size,
    busy,
    deal: () => go(deal),
    flip: () => go(flipHole),
    shuffle: () => go(shuffle),
    hello: () => go(() => script(def.id, 'HELLO')),
    idle,
    turn: (x, y) => {
      orbitX = clamp(x, -0.75, 0.75);
      orbitY = clamp(y, -1.6, 3.5);
      view();
    },
    info: R.info,
    cards: () => table.length,
  };
}
