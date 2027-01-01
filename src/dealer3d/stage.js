// O dealer vivo por cima do pano: luzes, baralho e movimento. Só desenha a pessoa; a mesa é do CSS.
import * as THREE from '../../assets/three.js';
import { FORE, UP, classic } from './croupier.js';
import { clamp, finish, mix, setDetail, smooth } from './sculpt.js';
const { sin, hypot, max, min, PI } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0),
  CW = 0.86,
  CH = 1.2,
  CT = 0.0075,
  N = 44; // cartas que se veem a baralhar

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
// poses da mão: dobra dos 4 dedos (base, meio), abertura e polegar
const GRIP = {
  rest: [0.28, 0.35, 0.05, 0.2, 0.25],
  open: [0.02, 0.08, 0.16, -0.15, 0.1],
  hold: [0.42, 1.02, 0.03, 0.42, 0.45],
  pinch: [0.72, 0.5, 0.02, 0.62, 0.35],
  side: [0.55, 0.75, 0.05, 0.35, 0.3],
};
function aim(f, n, out = new THREE.Quaternion()) {
  const z = f.clone().normalize(),
    y = n.clone().negate();
  y.addScaledVector(z, -y.dot(z)).normalize();
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z));
}

function picture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const backTex = () =>
  picture(180, 252, (g) => {
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, 180, 252);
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

// cartas que dobram: aBend = [arco, ponta levantada]
const bendy = (m) => {
  m.onBeforeCompile = (s) => {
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

// small: telemóveis, com menos pontos e sombras mais leves
export async function makeDealer(canvas, small) {
  setDetail(small ? 1.3 : 1);
  const who = classic();
  await finish();
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.12;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  const S = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(20, 1, 1, 60);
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
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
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
  // tampo invisível: recebe as sombras e esconde o que fica por baixo da mesa
  const EDGE = -0.62,
    top = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 8).rotateX(-PI / 2).translate(0, 0, EDGE + 4),
      new THREE.ShadowMaterial({ opacity: 0.5, depthWrite: true }),
    );
  top.receiveShadow = true;
  top.renderOrder = -1;
  S.add(top);

  // baralho na mão e baralho a baralhar
  const edge = new THREE.MeshStandardMaterial({ color: '#efe4cc', roughness: 0.7 }),
    backM = new THREE.MeshPhysicalMaterial({
      map: backTex(),
      roughness: 0.38,
      clearcoat: 0.3,
      clearcoatRoughness: 0.3,
    }),
    sides = new THREE.MeshStandardMaterial({
      roughness: 0.7,
      map: picture(4, 84, (g) => {
        for (let y = 0; y < 84; y += 4) {
          g.fillStyle = '#f4ead2';
          g.fillRect(0, y, 4, 3);
          g.fillStyle = '#9c8c6c';
          g.fillRect(0, y + 3, 4, 1);
        }
      }),
    });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(CW, 34 * CT, CH).translate(0, 17 * CT, 0), [
    sides,
    sides,
    backM,
    backM,
    sides,
    sides,
  ]);
  deck.castShadow = deck.receiveShadow = true;
  const card = new THREE.BoxGeometry(CW, CT, CH, 10, 1, 1),
    aB = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2),
    many = new THREE.InstancedMesh(
      card,
      [edge, edge, backM, edge, edge, edge].map((m) => bendy(m.clone())),
      N,
    );
  card.setAttribute('aBend', aB);
  many.customDepthMaterial = bendy(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
  );
  many.castShadow = many.receiveShadow = true;
  many.frustumCulled = many.visible = false;
  S.add(deck, many);

  // ---- a pessoa ----
  const body = new THREE.Group(),
    nk = new THREE.Group();
  nk.add(who.head.g);
  who.head.g.position.set(0, 1, 0.22);
  nk.position.set(0, 2.42, -0.02);
  nk.rotation.order = 'YXZ';
  body.add(who.body, nk);
  S.add(body);
  for (const a of who.arms) S.add(a.upper, a.fore, a.hand.g);
  const home = (s) => ({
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
      pos: new Spring(h.p, 12, 0.76),
      q: aim(h.f, h.n),
      want: aim(h.f, h.n),
      g: [...GRIP.rest],
      grip: 'rest',
      s,
      wrist: V(),
    };
  });
  const [RH, LH] = H; // a direita do dealer fica à esquerda do ecrã
  const set = (h, { p, f, n, g, w }) => {
    h.pos.to.copy(p);
    aim(f, n, h.want);
    h.grip = g;
    h.pos.w = w || 12;
  };
  const hold = () =>
    set(LH, { p: V(1.02, 0.78, 0.55), f: V(-0.62, 0.1, 0.8), n: V(-0.25, 1, 0.1), g: 'hold' });
  const rest = () => {
    set(RH, home(-1));
    hold();
    lean.to.set(0, 0, 0);
    twist.to.set(0, 0, 0);
  };
  let time = 0,
    next = 1,
    blink = 2,
    nod = 0,
    browUp = 0,
    held = true,
    take = 1,
    shuf = null,
    quiet = 0,
    side = null,
    eye = V(0, 3, 12);
  const lookAt = (x, y, z, t = 1.2) => {
    look.to.set(x, y, z);
    next = t + Math.random() * 2;
  };

  // ---- guiões: cada yield é uma espera em segundos; um guião novo interrompe o anterior ----
  let act = null,
    wait = 0;
  const run = (it) => {
    act = it;
    wait = 0;
  };
  // tira uma carta do topo e lança-a com o pulso; x vai de -1 (esquerda) a 1, z de 0 (perto dele) a 1
  function* toss(x, z) {
    hold();
    lookAt(x * 3.4, 0, 1 + z * 3);
    twist.to.set(0, x * 0.24, -x * 0.05);
    lean.to.set(0.16, 0, 0);
    set(RH, {
      p: V(0.42, 1.05, 0.5),
      f: V(0.75, -0.3, 0.55),
      n: V(0.1, -1, 0.1),
      g: 'pinch',
      w: 24,
    });
    yield 0.12;
    set(RH, {
      p: V(x * 1.9 - 0.25, 0.62, 0.95 + z * 0.55),
      f: V(x * 1.3, -0.12, 1),
      n: V(0.25, -1, 0),
      g: 'pinch',
      w: 18,
    });
    yield 0.13;
    RH.grip = 'open';
    aim(V(x * 1.5, -0.45, 1), V(-0.35, -1, 0), RH.want);
    yield 0.45;
    rest();
    lookAt(0, 3.5, 12);
  }
  // vira a carta tapada
  function* turn() {
    lookAt(0.3, 0, 2);
    browUp = 1;
    lean.to.set(0.22, 0, 0);
    set(RH, { p: V(-0.15, 0.42, 1.25), f: V(0.35, -0.38, 1), n: V(0.1, -1, 0), g: 'pinch', w: 20 });
    yield 0.14;
    set(RH, { p: V(0.15, 1.1, 1.2), f: V(0.2, -0.3, 1), n: V(1, -0.7, 0), g: 'pinch', w: 18 });
    yield 0.18;
    set(RH, { p: V(0.6, 0.5, 1.2), f: V(0.1, -0.3, 1), n: V(0.3, -1, 0), g: 'open', w: 16 });
    yield 0.3;
    browUp = 0;
    nod = 1;
    rest();
    lookAt(0, 3.5, 12);
  }
  // acena a quem chega
  function* hello() {
    lookAt(0, 4, 12, 3);
    browUp = nod = 1;
    const wave = (x) => ({
      p: V(-1.55, 1.9, 0.9),
      f: V(x, 1, 0.3),
      n: V(0.1, -0.2, 1),
      g: 'open',
      w: 9,
    });
    for (let i = 0; i < 7; i++) {
      set(RH, wave(i % 2 ? 0.25 : -0.5));
      yield 0.2;
    }
    browUp = 0;
    rest();
  }
  // enquanto espera, ajeita o laço
  function* tie() {
    set(RH, { p: V(-0.42, 2.25, 0.62), f: V(0.8, 0.6, -0.1), n: V(0.2, 0, -1), g: 'pinch', w: 9 });
    yield 1.1;
    rest();
  }
  const O = { p: V(), e: new THREE.Euler(), arch: 0, lift: 0 };
  const placeMany = (t) => {
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      one = V(1, 1, 1);
    for (let i = 0; i < N; i++) {
      O.p.set(0, 0, 0);
      O.e.set(0, 0, 0, 'YXZ');
      O.arch = O.lift = 0;
      shuf.f(i, t, O);
      many.setMatrixAt(i, m.compose(O.p, q.setFromEuler(O.e), one));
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
  const C0 = V(0, 0, 1.25);
  const pile = (i) => 0.02 + i * CT;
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
  function* doRiffle(n = 2) {
    for (let r = 0; r < n; r++) {
      showMany(riffle);
      hands(1.0, 0.55, 0.72, 'side');
      yield 0.1;
      hands(1.42, 0.6, 0.72, 'side');
      yield 0.42;
      hands(1.32, 0.74, 0.74, 'pinch');
      yield 0.3;
      for (let i = 0; i < 8; i++) {
        hands(1.3 - i * 0.012, 0.72 - i * 0.02 + (i % 2) * 0.03, 0.74, 'pinch');
        yield 0.09;
      }
      hands(1.02, 0.5, 0.72, 'side');
      yield 0.45;
      hands(0.98, 0.66, 0.72, 'hold');
      yield 0.34;
      hands(1.06, 0.62, 0.74, 'side');
      yield 0.55;
      hands(0.98, 0.5, 0.74, 'side');
      yield 0.3;
    }
  }
  function* shuffle() {
    held = false;
    lean.to.set(0.17, 0, 0);
    lookAt(0, 0, 2, 5);
    hands(0.95, 0.5, 0.72, 'side');
    yield 0.25;
    yield* doRiffle(1);
    many.visible = false;
    shuf = null;
    deck.visible = true;
    deck.position.copy(C0);
    deck.quaternion.identity();
    nod = 1;
    set(LH, { p: V(0.75, 0.42, 0.75), f: V(-0.7, 0, 0.7), n: V(-0.2, 1, 0), g: 'hold', w: 14 });
    yield 0.16;
    held = true;
    take = 0;
    rest();
    lookAt(0, 3.5, 12);
  }

  // ---- cada imagem ----
  const tmp = V(),
    tmp2 = V(),
    q1 = new THREE.Quaternion(),
    pole = V(),
    tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI, 0.25, 0));
  function frame(dt) {
    dt = min(dt, 0.05);
    time += dt;
    if (act) quiet = 0;
    else if ((quiet += dt) > 14) run(tie());
    if (act)
      for (wait -= dt; wait <= 0;) {
        const r = act.next();
        if (r.done) {
          act = null;
          break;
        }
        wait += r.value;
      }
    for (let i = 0; i < 4; i++) for (const s of [lean, twist, look, RH.pos, LH.pos]) s.step(dt / 4);
    // respirar e mudar o peso de um lado para o outro
    const br = sin(time * 1.7),
      sway = sin(time * 0.62);
    body.position
      .copy(bodyAt)
      .add(tmp.set(sway * 0.035 + twist.x.y * 0.5, br * 0.012 - lean.x.x * 0.5, lean.x.x * 1.1));
    body.rotation.set(lean.x.x, twist.x.y + sway * 0.015, twist.x.z + sway * 0.012, 'YXZ');
    who.body.scale.set(1 + br * 0.006, 1, 1 + br * 0.014);
    body.updateMatrixWorld();
    // cabeça segue o olhar; os olhos chegam primeiro
    if ((next -= dt) < 0 && !act)
      lookAt(eye.x + (Math.random() - 0.5) * 4, eye.y + Math.random() - 0.5, eye.z);
    const hw = nk.localToWorld(tmp.set(0, 1, 0.2)),
      d = tmp2.copy(look.x).sub(hw);
    const yaw = Math.atan2(d.x, d.z),
      pit = -Math.atan2(d.y, hypot(d.x, d.z));
    nod = max(0, nod - dt * 2.2);
    const k = 1 - Math.exp(-dt * 9);
    nk.rotation.y = mix(nk.rotation.y, clamp(yaw * 0.75, -0.8, 0.8) - body.rotation.y * 0.5, k);
    nk.rotation.x = mix(
      nk.rotation.x,
      clamp(pit * 0.4, -0.3, 0.3) - lean.x.x * 0.55 + sin(nod * PI) * 0.2,
      k,
    );
    nk.rotation.z = mix(nk.rotation.z, -yaw * 0.1 + sin(time * 0.9) * 0.02 - twist.x.z, k);
    const ty = Math.atan2(look.to.x - hw.x, look.to.z - hw.z),
      tp = -Math.atan2(look.to.y - hw.y, hypot(look.to.x - hw.x, look.to.z - hw.z));
    const ey = clamp(ty - nk.rotation.y - body.rotation.y, -0.5, 0.5),
      ex = clamp(tp - nk.rotation.x - body.rotation.x, -0.3, 0.42);
    const h = who.head;
    if ((blink -= dt) < -0.16) blink = 1.6 + Math.random() * 3.2;
    const shut = blink < 0 ? sin((-blink / 0.16) * PI) : 0;
    for (const e of h.eyes) {
      e.rotation.y = mix(e.rotation.y, ey, 0.4);
      e.rotation.x = mix(e.rotation.x, ex, 0.4);
    }
    for (const l of h.lids) l.rotation.x = mix(-0.5 + ex * 0.5 - browUp * 0.05, 0.62, shut);
    for (const b of h.brows || []) b.position.y = mix(b.position.y, h.by + browUp * 0.07, k);
    // braços: o cotovelo resolve-se por triângulo
    const limbs = who.arms,
      SH = { x: 1.34, y: 1.72 };
    for (let i = 0; i < 2; i++) {
      const a = limbs[i],
        c = H[i],
        s = a.side,
        sh = body.localToWorld(V(s * SH.x, SH.y, 0)),
        w = c.pos.x;
      c.q.slerp(c.want, 1 - Math.exp(-dt * c.pos.w * 1.15));
      a.hand.g.quaternion.copy(c.q);
      // as mãos nunca estão mesmo paradas
      const wr = c.wrist
        .copy(w)
        .add(tmp.set(0.012 * sin(time * 1.3 + i), 0.014 * sin(time * 1.7 + i * 2), 0));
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
      for (let j = 0; j < 5; j++) c.g[j] = mix(c.g[j], g[j], e);
      const [b0, b1, sp, t0, t1] = c.g;
      a.hand.fingers.forEach((f, n) => {
        const idle = 0.04 * sin(time * 1.4 + n * 0.8 + i);
        f[0].rotation.x = b0 * (0.86 + n * 0.09) + idle;
        f[1].rotation.x = b1 * (0.92 + n * 0.05);
        f[2].rotation.x = b1 * 0.7;
        f[0].rotation.y = (n - 1.5) * sp;
      });
      a.hand.thumb[0].rotation.x = t0;
      a.hand.thumb[1].rotation.x = t1;
      a.hand.thumb[2].rotation.x = t1 * 0.8;
      a.hand.g.updateMatrixWorld(true);
    }
    if (held) {
      const hd = who.arms[1].hand.g;
      tmp.set(0, -0.14, 0.44).applyMatrix4(hd.matrixWorld);
      q1.copy(hd.quaternion).multiply(tilt);
      take = min(1, take + dt * 5);
      if (take < 1) {
        deck.position.lerp(tmp, take);
        deck.quaternion.slerp(q1, take);
      } else {
        deck.position.copy(tmp);
        deck.quaternion.copy(q1);
      }
    }
    if (shuf) {
      shuf.t += dt;
      placeMany(shuf.t);
    }
    R.render(S, cam);
  }
  // onde um ponto cai no desenho, de 0 a 1
  const spot = (p) => {
    tmp.copy(p).project(cam);
    return [(tmp.x + 1) / 2, (1 - tmp.y) / 2];
  };
  cam.position.set(0, 7.2, 21);
  cam.lookAt(0, 2.05, 0);
  cam.updateMatrixWorld();
  rest();
  return {
    frame,
    size: (w, h, dpr) => {
      R.setPixelRatio(dpr);
      R.setSize(w, h, false);
    },
    rim: spot(V(0, 0, EDGE))[1],
    deck: () => spot(deck.position),
    toss: (x, z) => shuf || run(toss(x, z)),
    turn: () => shuf || run(turn()),
    shuffle: () => shuf || run(shuffle()),
    // para quem olha enquanto espera: x de -1 a 1, ou null para quem está a ver
    watch: (x) => {
      if (x === side) return;
      side = x;
      eye = x === null ? V(0, 3, 12) : V(x * 6, 0.9, 6);
      if (!act) lookAt(eye.x, eye.y, eye.z);
    },
    hello: () => act || run(hello()),
    free: () => R.dispose(),
  };
}
