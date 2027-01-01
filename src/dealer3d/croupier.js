// O dealer em 3D: cabeça, corpo e mãos. Devolve as peças que a animação mexe.
import * as THREE from '../../assets/three.js';
import { U, ball, box, cut, egg, mix, sculpt, smooth, stick, wob } from './sculpt.js';
const { abs, sin, cos, hypot, max, PI } = Math;
const G = (...k) => {
  const g = new THREE.Group();
  if (k.length) g.add(...k);
  return g;
};

// ---- texturas de relevo, desenhadas em canvas ----
function bump(draw, rep, n = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, n, n);
  draw(g, n);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep, rep);
  t.anisotropy = 4;
  return t;
}
const grey = (v) => `rgb(${v},${v},${v})`;
const weave = (g, n) => {
  for (let y = 0; y < n; y += 4)
    for (let x = 0; x < n; x += 4) {
      g.fillStyle = grey((x + y) % 8 ? 92 : 168);
      g.fillRect(x, y, 3, 3);
    }
};
const pores = (g, n) => {
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = grey(105 + Math.random() * 46);
    g.beginPath();
    g.arc(Math.random() * n, Math.random() * n, 0.6 + Math.random() * 1.1, 0, 7);
    g.fill();
  }
};
const satin = (g, n) => {
  for (let x = 0; x < n; x += 16) {
    g.fillStyle = grey(150);
    g.fillRect(x, 0, 7, n);
  }
};
let tex;
const T = () =>
  (tex ||= { weave: bump(weave, 5), pores: bump(pores, 2.2), satin: bump(satin, 2.5) });

const M = (o) => new THREE.MeshPhysicalMaterial(o);
const skinM = (color) =>
  M({
    color: color || '#fff',
    vertexColors: !color,
    roughness: 0.52,
    bumpMap: T().pores,
    bumpScale: 0.5,
    sheen: 0.5,
    sheenRoughness: 0.5,
    sheenColor: '#ff9a78',
  });
const cloth = (color, s = 2) =>
  M({
    color,
    roughness: 0.86,
    bumpMap: T().weave,
    bumpScale: s,
    sheen: 0.35,
    sheenRoughness: 0.6,
    sheenColor: color,
  });
const silk = (color) =>
  M({
    color,
    roughness: 0.42,
    bumpMap: T().satin,
    bumpScale: 1,
    sheen: 1,
    sheenRoughness: 0.35,
    sheenColor: '#ffffff',
    clearcoat: 0.15,
  });
const gold = (color = '#e0a63c') => M({ color, metalness: 1, roughness: 0.24 });
const mesh = (g, m) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
};
const sph = (r, m, a = 28) => mesh(new THREE.SphereGeometry(r, a, (a * 0.7) | 0), m);

// ---- cabeça humana ----
function face(o) {
  const w = o.jaw ?? 1,
    fem = o.fem || 0;
  const f = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 0.34, z + 0.12, 0.86, 0.9, 0.96);
    d = U(d, egg(x, y + 0.42, z - 0.12, 0.6 * w, 0.62, 0.66), 0.42);
    d = U(d, ball(s - 0.4, y + 0.16, z - 0.5, 0.25 + (o.cheek || 0)), 0.34);
    d = U(d, stick(s, y, z, 0.16, 0.34, 0.8, 0.5, 0.36, 0.6, 0.1 - fem * 0.035, 0.08), 0.16);
    d = cut(d, egg(s - 0.34, y - 0.1, z - 0.98, 0.24, 0.17, 0.24), 0.16);
    d = U(
      d,
      stick(x, y, z, 0, 0.24, 0.84, 0, -0.16, 1.02 + (o.nose || 0), 0.075, 0.13 - fem * 0.03),
      0.13,
    );
    d = U(d, ball(s - 0.1, y + 0.19, z - 0.95, 0.075 - fem * 0.012), 0.08);
    d = cut(d, ball(s - 0.055, y + 0.275, z - 1.0, 0.03), 0.04);
    d = U(d, ball(x, y + 0.88, z - 0.5, 0.17 * w), 0.3);
    // lábios, com os cantos para cima
    const my = y + 0.5 - s * s * 0.55 * (o.smile ?? 1),
      mz = z - 0.845 + s * s * 1.1;
    d = U(d, egg(x, my - 0.045, mz, 0.27, 0.045 + fem * 0.012, 0.09), 0.05);
    d = U(d, egg(x, my + 0.05, mz - 0.005, 0.19, 0.055 + fem * 0.015, 0.09), 0.05);
    d = cut(d, egg(x, my - 0.002, mz - 0.09, 0.28, 0.009, 0.08), 0.02);
    // orelhas
    d = U(
      d,
      cut(
        egg(s - 0.9, y - 0.06, z + 0.08, 0.1, 0.25, 0.17),
        egg(s - 0.99, y - 0.08, z + 0.02, 0.07, 0.15, 0.09),
        0.05,
      ),
      0.06,
    );
    d = U(
      d,
      stick(x, y, z, 0, -0.5, -0.18, 0, -1.75, -0.32, 0.43 - fem * 0.09, 0.5 - fem * 0.11),
      0.2,
    );
    return o.more ? o.more(d, x, y, z, s) : d;
  };
  const base = new THREE.Color(o.skin),
    red = new THREE.Color(o.blush),
    lip = new THREE.Color(o.lip),
    dark = new THREE.Color(o.skin).multiplyScalar(0.62),
    c = new THREE.Color();
  const tint = (x, y, z) => {
    const s = abs(x);
    c.copy(base);
    c.lerp(
      red,
      0.55 * smooth(0.34, 0.05, hypot(s - 0.46, y + 0.14, z - 0.7)) +
        0.45 * smooth(0.2, 0.05, hypot(x, y + 0.14, z - 1.04)) +
        0.5 * smooth(0.82, 0.98, s),
    );
    c.lerp(dark, 0.42 * smooth(0.3, 0.12, hypot((s - 0.34) * 0.9, (y - 0.1) * 1.2, z - 0.8)));
    if (o.stubble)
      c.lerp(
        new THREE.Color('#6d5a52'),
        o.stubble * smooth(-0.3, -0.52, y) * smooth(-0.2, 0.3, z) * smooth(-1.05, -0.9, y),
      );
    const my = y + 0.5 - s * s * 0.55 * (o.smile ?? 1);
    c.lerp(lip, smooth(0.11, 0.075, abs(my)) * smooth(0.3, 0.23, s) * smooth(0.66, 0.74, z));
    return o.paint ? o.paint(c, x, y, z, s) : c;
  };
  const head = mesh(
    sculpt(f, o.lim || [-1.12, -1.85, -1.2, 1.12, 1.36, 1.3], 0.05, tint),
    o.mat || skinM(),
  );
  return gaze(G(head), o);
}
// olhos, pálpebras e sobrancelhas; eyeAt = [x, y, z, raio]
function gaze(g, o) {
  const fem = o.fem || 0,
    [ex, ey, ez, er] = o.eyeAt || [0.335, 0.11, 0.735, 0.2],
    eyes = [],
    lids = [],
    brows = [];
  for (const s of [-1, 1]) {
    const e = eye(o.iris, er, o.slit, o.white);
    e.position.set(s * ex, ey, ez);
    const lid = lidOf(er * 1.07, o.lid || o.skin, fem);
    lid.position.copy(e.position);
    const under = mesh(
      new THREE.SphereGeometry(er * 1.055, 24, 8, 0, PI * 2, 0, PI * 0.3),
      skinM(o.lid || o.skin),
    );
    under.rotation.x = PI * 0.97;
    under.position.copy(e.position);
    g.add(e, lid, under);
    eyes.push(e);
    lids.push(lid);
    if (!o.hairM) continue;
    const b = mesh(
      sculpt(
        (x, y, z) =>
          stick(x, y, z, -0.17, -0.02, 0.0, 0.03, 0.045, 0.03, 0.03, 0.05 - fem * 0.016) +
          0.004 * sin(x * 60 + y * 40),
        [-0.3, -0.12, -0.12, 0.3, 0.16, 0.14],
        0.022,
        null,
        -s * 1.15,
      ),
      o.hairM,
    );
    b.position.set(s * 0.36, 0.38 + fem * 0.03, 0.865 - fem * 0.03);
    b.rotation.y = s * 0.45;
    b.rotation.z = s * (o.frown || 0);
    g.add(b);
    brows.push(b);
  }
  return { g, eyes, lids, brows, by: brows[0]?.position.y };
}
function eye(iris, r, slit, white = '#f4efe8') {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = white;
  g.fillRect(0, 0, 256, 256);
  // o centro do olho fica em u=0.25 (virado para +z)
  const X = 64,
    Y = 128;
  g.save();
  g.translate(X, Y);
  g.scale(0.5, 1);
  const q = g.createRadialGradient(0, 0, 8, 0, 0, 40);
  q.addColorStop(0, '#0a0605');
  q.addColorStop(0.42, '#0a0605');
  q.addColorStop(0.47, iris);
  q.addColorStop(0.85, iris);
  q.addColorStop(1, '#1a0f0a');
  g.fillStyle = q;
  g.beginPath();
  g.arc(0, 0, 40, 0, 7);
  g.fill();
  if (slit) {
    g.fillStyle = iris;
    g.beginPath();
    g.arc(0, 0, 36, 0, 7);
    g.fill();
    g.fillStyle = '#0a0605';
    g.beginPath();
    g.ellipse(0, 0, 9, 34, 0, 0, 7);
    g.fill();
  }
  g.strokeStyle = '#ffffff40';
  for (let a = 0; a < 6.28; a += 0.22) {
    g.beginPath();
    g.moveTo(cos(a) * 20, sin(a) * 20);
    g.lineTo(cos(a) * 33, sin(a) * 33);
    g.stroke();
  }
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = mesh(
    new THREE.SphereGeometry(r, 32, 24),
    M({ map: t, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }),
  );
  m.castShadow = false;
  return G(m);
}
// pálpebra: roda para baixo ao piscar
function lidOf(r, skin, lash) {
  const g = G(mesh(new THREE.SphereGeometry(r, 28, 10, 0, PI * 2, 0, PI * 0.5), skinM(skin)));
  const e = mesh(
    new THREE.TorusGeometry(r, lash ? 0.018 : 0.011, 6, 30, PI),
    M({ color: '#1b0f0b', roughness: 0.6 }),
  );
  e.rotation.x = PI / 2;
  g.add(e);
  if (lash)
    for (const s of [-1, 1]) {
      const l = mesh(new THREE.ConeGeometry(0.018, 0.13, 5), e.material);
      l.position.set(s * r * 0.9, 0.0, r * 0.5);
      l.rotation.set(0.9, 0, -s * 1.1);
      g.add(l);
    }
  return g;
}

// ---- corpo: camisa esculpida, colete por cima, laço e botões ----
function torso(o) {
  const k = o.slim || 1,
    fem = o.fem || 0;
  const core = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 1.05, z, 1.28 * k, 1.15, 0.72);
    d = U(d, egg(x, y + 0.35, z, (0.98 - fem * 0.12) * k, 1.1, 0.6), 0.5);
    d = U(d, stick(s, y, z, 0.3, 1.95, -0.1, 1.32 * k, 1.68, -0.05, 0.3, 0.4), 0.3);
    if (fem) d = U(d, ball(s - 0.42, y - 1.02, z - 0.46, 0.4), 0.3);
    return d + 0.02 * wob(x * 2.4, y * 1.6, z * 2);
  };
  const shirt = mesh(sculpt(core, [-2, -0.9, -1.1, 2, 2.6, 1.25], 0.085), o.shirt);
  const g = G(shirt);
  if (o.vest) {
    // V aberto até meio do peito, e sem mangas
    const shell = (x, y, z) => {
      let d = core(x, y, z) - 0.07;
      d = cut(d, core(x, y, z) + 0.05, 0.02);
      const s = abs(x),
        v = z > -0.1 ? (o.deep || 0.52) * (y - (o.vee ?? 0.55)) - s : -1;
      d = cut(d, -v * 0.9, 0.03);
      if (!o.sleeves) d = cut(d, 1.12 * k + 0.1 * (y - 1.2) ** 2 - s, 0.05);
      // abertura à frente, abaixo dos botões
      return z > 0 ? cut(d, abs(x - 0.02) - 0.008 + (y > (o.vee ?? 0.55) ? 1 : 0), 0.02) : d;
    };
    g.add(mesh(sculpt(shell, [-2.1, -0.95, -1.2, 2.1, 2.6, 1.35], 0.05, o.vtint), o.vest));
    const front = (x, y) => {
      let z = 1.35;
      for (let i = 0; i < 60 && core(x, y, z) > 0.085; i++) z -= max(0.01, core(x, y, z) * 0.6);
      return z;
    };
    for (let i = 0; i < 3; i++) {
      const y = (o.vee ?? 0.55) - 0.2 - i * 0.36,
        b = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.05, 20), o.metal);
      b.rotation.x = PI / 2;
      b.position.set(0.13, y, front(0.13, y) + 0.01);
      g.add(b);
    }
  }
  if (o.collar)
    for (const s of [-1, 1]) {
      const c = mesh(
        sculpt(
          (x, y, z) => box(x + y * 0.35, y, z + 0.5 * x * x, 0.2, 0.17, 0.035, 0.03),
          [-0.4, -0.3, -0.2, 0.4, 0.3, 0.15],
          0.03,
          null,
          s,
        ),
        o.shirt,
      );
      c.position.set(s * 0.26, 2.13, 0.3);
      c.rotation.set(-0.55, s * 0.5, s * 0.15);
      g.add(c);
    }
  if (o.bow) {
    const b = mesh(
      sculpt(
        (x, y, z) => {
          const s = abs(x),
            w = 0.07 + s * 0.38;
          let d = box(s - 0.24, y, z, 0.2, w, 0.05 + s * 0.12, 0.04) * 0.8;
          d += 0.016 * sin(y * 42) * smooth(0.34, 0.08, s);
          return U(d, box(x, y, z - 0.03, 0.075, 0.085, 0.1, 0.04), 0.02);
        },
        [-0.56, -0.34, -0.25, 0.56, 0.34, 0.28],
        0.032,
      ),
      o.bow,
    );
    b.position.set(0, 2.02, 0.5);
    b.rotation.x = -0.25;
    g.add(b);
  }
  return g;
}

// ---- mangas: troço de L de comprimento ao longo de +Y, com rugas ----
function sleeve(L, r0, r1, m, folds = 1, seed = 0) {
  const g = new THREE.CylinderGeometry(1, 1, L, 30, 26, false).translate(0, L / 2, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      t = y / L,
      a = Math.atan2(p.getZ(i), p.getX(i)),
      c = hypot(p.getX(i), p.getZ(i));
    const r =
      mix(r0, r1, t) * (1 + 0.06 * sin(t * PI)) +
      folds * 0.028 * sin(t * 24 + 1.8 * sin(a + seed) + seed) * (0.35 + 0.65 * abs(t - 0.5) * 2);
    p.setX(i, cos(a) * r * c);
    p.setZ(i, sin(a) * r * c);
  }
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * L);
  g.computeVertexNormals();
  return G(mesh(g, m), at(sph(r0 * 1.03, m), 0, 0, 0));
}
const at = (o, x, y, z) => (o.position.set(x, y, z), o);

// ---- mão: dedos ao longo de +Z, palma para -Y, polegar para -side em X ----
function hand(side, o) {
  const g = G(),
    th = -side,
    fingers = [],
    k = o.thin || 1,
    m = o.skinM;
  g.add(
    mesh(
      sculpt(
        (x, y, z) => {
          let d = box(x, y - 0.015, z - 0.33, 0.27 * k, 0.1, 0.3, 0.1);
          d = U(d, stick(x, y, z, 0, 0, -0.15, 0, 0, 0.2, 0.17 * k, 0.18 * k), 0.12);
          d = U(d, egg(x - th * 0.17, y + 0.06, z - 0.22, 0.14, 0.1, 0.22), 0.1);
          for (let i = 0; i < 4; i++)
            d = U(d, ball(x - (i - 1.5) * 0.135 * k, y - 0.045, z - 0.58, 0.072 * k), 0.05);
          return d;
        },
        [-0.5, -0.3, -0.4, 0.5, 0.3, 0.75],
        0.042,
      ),
      m,
    ),
  );
  const R = 0.07 * k;
  const mk = (len, r, x, z, yaw, roll) => {
    const root = G();
    root.position.set(x, 0, z);
    root.rotation.set(0, yaw, roll || 0, 'YXZ');
    let cur = root;
    const js = [];
    len.forEach((l, i) => {
      const j = G();
      cur.add(j);
      const a = r * (1 - i * 0.09);
      const c = new THREE.CapsuleGeometry(a, l, 6, 14);
      c.rotateX(PI / 2).translate(0, 0, l / 2);
      j.add(mesh(c, m));
      if (i === len.length - 1 && o.nail) {
        const n = mesh(new THREE.SphereGeometry(a * 0.72, 12, 8), o.nail);
        n.scale.set(0.85, 0.35, 1.15);
        n.position.set(0, a * 0.78, l * 0.95);
        j.add(n);
      }
      js.push(j);
      const nx = G();
      nx.position.z = l;
      j.add(nx);
      cur = nx;
    });
    g.add(root);
    return js;
  };
  const Ls = [0.3, 0.34, 0.31, 0.24];
  for (let i = 0; i < 4; i++) {
    const n = th > 0 ? 3 - i : i; // o indicador fica do lado do polegar
    fingers.push(
      mk(
        [Ls[i], Ls[i] * 0.68, Ls[i] * 0.5],
        R,
        (n - 1.5) * 0.138 * k,
        0.6 - (i === 3 ? 0.05 : 0),
        (n - 1.5) * 0.06,
      ),
    );
  }
  const thumb = mk([0.27, 0.22, 0.17], R * 1.16, th * 0.2 * k, 0.16, th * 0.85, th * -0.7);
  return { g, fingers, thumb };
}
// braços completos: o esqueleto (ombro, cotovelo, pulso) é posto no sítio pela animação
function arms(o) {
  return [-1, 1].map((s) => {
    const upper = o.upper(s),
      fore = o.fore(s),
      h = hand(s, o.hand);
    return { side: s, upper, fore, hand: h };
  });
}
const cuffs = (m, metal) => (fore, L) => {
  const c = mesh(new THREE.CylinderGeometry(0.235, 0.255, 0.3, 30, 1, true), m.clone());
  c.material.side = THREE.DoubleSide;
  const b = at(mesh(new THREE.SphereGeometry(0.05, 14, 10), metal), 0.21, L - 0.06, 0.12);
  fore.add(at(c, 0, L - 0.08, 0), b);
  return fore;
};
export const UP = 1.72,
  FORE = 1.66;

// ---- cabelo: cada mecha é um sulco na superfície ----
const strands = (x, y, z, n = 34) =>
  0.022 * sin(Math.atan2(x, z + 0.3) * n + sin(y * 5) * 1.5) + 0.012 * sin(x * 31 + y * 9);

// ===== 1. croupier clássico =====
export function classic() {
  const hairM = M({
    color: '#3a2214',
    roughness: 0.55,
    sheen: 0.6,
    sheenColor: '#a8703c',
    sheenRoughness: 0.4,
  });
  const h = face({
    skin: '#e0a47c',
    blush: '#cc6a50',
    lip: '#b5604e',
    iris: '#6b4423',
    jaw: 1.08,
    stubble: 0.28,
    hairM,
    lid: '#d09470',
  });
  const hair = (x, y, z) => {
    let d = egg(x, y - 0.38, z + 0.16, 0.94, 0.95, 1.02) + strands(x, y, z);
    // testa, orelhas e nuca livres
    d = cut(d, box(x, y + 0.55, z - 0.95, 0.72, 1.28, 0.75, 0.2), 0.08);
    d = cut(d, y + 0.5, 0.06);
    d = cut(d, egg(abs(x) - 0.95, y - 0.0, z + 0.06, 0.2, 0.34, 0.24), 0.05);
    return U(d, egg(x + 0.15, y - 1.02, z - 0.5, 0.62, 0.22, 0.34) + strands(z, y, x, 20), 0.15);
  };
  const tache = (x, y, z) => {
    const s = abs(x);
    return (
      U(
        stick(s, y, z, 0.05, -0.375, 0.99, 0.2, -0.41, 0.92, 0.065, 0.06),
        stick(s, y, z, 0.2, -0.41, 0.92, 0.38, -0.3, 0.76, 0.055, 0.018),
        0.04,
      ) +
      0.01 * sin(s * 70 + y * 30)
    );
  };
  h.g.add(
    mesh(sculpt(hair, [-1.15, -0.9, -1.35, 1.15, 1.5, 1.05], 0.055), hairM),
    mesh(sculpt(tache, [-0.5, -0.55, 0.6, 0.5, -0.15, 1.15], 0.026), hairM),
  );
  // pala verde transparente, com fita
  const band = mesh(new THREE.TorusGeometry(0.965, 0.075, 12, 60), cloth('#1f6b41', 1));
  band.scale.set(0.98, 1.08, 1.7);
  band.rotation.x = PI / 2 - 0.1;
  band.position.set(0, 0.68, -0.11);
  const pala = new THREE.RingGeometry(0.96, 1.46, 60, 8, PI * 1.06, PI * 0.88),
    q = pala.attributes.position;
  for (let i = 0; i < q.count; i++) {
    // mais comprida ao meio, a acabar junto à fita
    const x = q.getX(i),
      z = -q.getY(i),
      R = hypot(x, z),
      w = (R - 0.96) * Math.sqrt(smooth(0.0, 0.75, z / R)),
      k = (0.96 + w) / R;
    q.setXYZ(i, x * k, -w * 0.38 - x * x * 0.06, z * k * 1.06);
  }
  pala.computeVertexNormals();
  const vis = new THREE.Mesh(
    pala,
    M({
      color: '#1fae62',
      roughness: 0.12,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    }),
  );
  vis.position.set(0, 0.64, -0.11);
  h.g.add(band, vis);
  const shirt = cloth('#f3ead9', 1.2),
    metal = gold(),
    cf = cuffs(shirt, metal);
  const garter = (u) => {
    const t = mesh(new THREE.TorusGeometry(0.38, 0.05, 10, 30), cloth('#7c1717'));
    t.rotation.x = PI / 2;
    u.add(at(t, 0, 1.0, 0));
    return u;
  };
  return {
    head: h,
    body: torso({ shirt, vest: cloth('#7a1a1a', 2.4), metal, collar: 1, bow: silk('#17141b') }),
    arms: arms({
      upper: (s) => garter(sleeve(UP, 0.38, 0.32, shirt, 1, s)),
      fore: (s) => cf(sleeve(FORE - 0.12, 0.32, 0.22, shirt, 1, s + 2), FORE - 0.12),
      hand: { skinM: skinM('#dca07a'), nail: M({ color: '#efc3a8', roughness: 0.3 }) },
    }),
  };
}
