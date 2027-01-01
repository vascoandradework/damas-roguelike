// Os cinco dealers: cabeça, corpo e mãos. Cada um devolve as peças que a animação mexe.
import * as THREE from '../../../assets/three.js';
import {
  U,
  ball,
  box,
  clamp,
  cut,
  egg,
  mix,
  sculpt,
  shaped,
  smooth,
  stick,
  wob,
} from '../../dealer3d/sculpt.js';
const { abs, sin, cos, hypot, max, min, PI } = Math;
export const G = (...k) => {
  const g = new THREE.Group();
  if (k.length) g.add(...k);
  return g;
};
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- texturas de relevo, desenhadas em canvas ----
export function bump(draw, rep, n = 128) {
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
export const grey = (v) => `rgb(${v},${v},${v})`;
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
const scratch = (g, n) => {
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = grey(100 + Math.random() * 56);
    g.beginPath();
    const y = Math.random() * n;
    g.moveTo(0, y);
    g.lineTo(n, y + Math.random() * 3);
    g.stroke();
  }
};
let tex;
export const T = () =>
  (tex ||= {
    weave: bump(weave, 5),
    pores: bump(pores, 2.2),
    satin: bump(satin, 2.5),
    scratch: bump(scratch, 1),
  });

export const M = (o) => new THREE.MeshPhysicalMaterial(o);
export const skinM = (color) =>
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
export const cloth = (color, s = 2) =>
  M({
    color,
    roughness: 0.86,
    bumpMap: T().weave,
    bumpScale: s,
    sheen: 0.35,
    sheenRoughness: 0.6,
    sheenColor: color,
  });
export const silk = (color) =>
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
export const gold = (color = '#e0a63c') => M({ color, metalness: 1, roughness: 0.24 });
export const mesh = (g, m) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
};
export const sph = (r, m, a = 28) => mesh(new THREE.SphereGeometry(r, a, (a * 0.7) | 0), m);
export const tube = (pts, r, m, closed) =>
  mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        pts.map((p) => V(...p)),
        closed,
      ),
      40,
      r,
      10,
      closed,
    ),
    m,
  );

// ---- cabeça humana ----
export function face(o) {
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
    d = cut(d, egg(x, my - 0.002, mz - 0.09, 0.28, o.mouth || 0.009, 0.08), o.mouth ? 0.012 : 0.02);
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
    c.lerp(
      lip,
      (o.mouth ? smooth(0.104, 0.088, abs(my) + s * s * 0.55) : smooth(0.11, 0.075, abs(my))) *
        smooth(0.3, 0.23, s) *
        smooth(0.66, 0.74, z),
    );
    return o.paint ? o.paint(c, x, y, z, s) : c;
  };
  const head = mesh(
    sculpt(f, o.lim || [-1.12, -1.85, -1.2, 1.12, 1.36, 1.3], o.step || 0.05, tint),
    o.mat || skinM(),
  );
  return gaze(G(head), o);
}
// olhos, pálpebras e sobrancelhas; eyeAt = [x, y, z, raio]
export function gaze(g, o) {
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
      new THREE.SphereGeometry(er * 1.055, 24, 8, 0, PI * 2, 0, PI * (o.under ? 0.34 : 0.3)),
      skinM(o.under || o.lid || o.skin),
    );
    under.rotation.x = PI * 0.97;
    under.position.copy(e.position);
    if (o.under) ((under.castShadow = false), e.traverse((q) => (q.castShadow = false)));
    g.add(e, lid, under);
    eyes.push(e);
    lids.push(lid);
    if (!o.hairM) continue;
    const b = o.brow
      ? mesh(o.brow.clone(), o.hairM)
      : mesh(
          sculpt(
            (x, y, z) =>
              stick(x, y, z, -0.17, -0.02, 0.0, 0.03, 0.045, 0.03, 0.03, 0.05 - fem * 0.016) +
              0.004 * sin(x * 60 + y * 40),
            [-0.3, -0.12, -0.12, 0.3, 0.16, 0.14],
            0.022,
          ),
          o.hairM,
        );
    shaped(b.geometry, (q) => {
      q.scale(-s * 1.15, 1, 1);
      if (s > 0) flip(q);
    });
    b.position.set(s * 0.36, 0.38 + fem * 0.03, 0.865 - fem * 0.03);
    b.rotation.y = s * 0.45;
    b.rotation.z = s * (o.frown || 0);
    g.add(b);
    brows.push(b);
  }
  return { g, eyes, lids, brows, by: brows[0]?.position.y };
}
export function flip(g) {
  const i = g.index.array;
  for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
}
export function eye(iris, r, slit, white = '#f4efe8') {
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
export function lidOf(r, skin, lash) {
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
export function torso(o) {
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
    if (o.lapel)
      for (const s of [-1, 1]) {
        const top = V(s * 0.42, 1.95, 0.42),
          low = V(s * 0.06, (o.vee ?? 0.55) + 0.02, front(0.06, o.vee ?? 0.55)),
          out = V(s * 0.78, 1.28, front(0.78, 1.28) + 0.03);
        const sh = new THREE.BufferGeometry(),
          P = [],
          n = 14;
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            a = top.clone().lerp(low, t),
            b =
              t < 0.45 ? top.clone().lerp(out, t / 0.45) : out.clone().lerp(low, (t - 0.45) / 0.55);
          for (let j = 0; j <= 4; j++) {
            const p = a.clone().lerp(b, j / 4);
            p.z = max(front(p.x, min(p.y, 1.75)), 0.3) + 0.045 + 0.02 * sin((j / 4) * PI);
            P.push(...p.toArray());
          }
        }
        const I = [];
        for (let i = 0; i < n; i++)
          for (let j = 0; j < 4; j++) {
            const q = i * 5 + j;
            I.push(q, q + 1, q + 5, q + 1, q + 6, q + 5);
          }
        sh.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        sh.setAttribute(
          'uv',
          new THREE.Float32BufferAttribute(
            P.filter((_, i) => i % 3 < 2),
            2,
          ),
        );
        sh.setIndex(I);
        sh.computeVertexNormals();
        const l = mesh(sh, o.lapel);
        l.material.side = THREE.DoubleSide;
        g.add(l);
      }
  }
  g.core = core;
  if (o.collar)
    for (const s of [-1, 1]) {
      const c = mesh(
        sculpt(
          (x, y, z) => box(x + y * 0.35, y, z + 0.5 * x * x, 0.2, 0.17, 0.035, 0.03),
          [-0.4, -0.3, -0.2, 0.4, 0.3, 0.15],
          0.03,
        ),
        o.shirt,
      );
      shaped(c.geometry, (q) => {
        q.scale(s, 1, 1);
        if (s < 0) flip(q);
      });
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
export function sleeve(L, r0, r1, m, folds = 1, seed = 0) {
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
export const at = (o, x, y, z) => (o.position.set(x, y, z), o);

// ---- mão: dedos ao longo de +Z, palma para -Y, polegar para -side em X ----
export function hand(side, o) {
  const g = G(),
    th = -side,
    fingers = [],
    k = o.thin || 1,
    m = o.skinM;
  if (!o.bone && !o.metal) {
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
  } else if (o.bone) {
    for (let i = 0; i < 4; i++)
      g.add(bone([(i - 1.5) * 0.05, 0, 0.02], [(i - 1.5) * 0.135, 0, 0.58], 0.04, m));
    g.add(at(sph(0.12, m), 0, 0, 0));
  } else {
    const p = mesh(
      sculpt(
        (x, y, z) =>
          cut(
            box(x, y, z - 0.32, 0.29, 0.11, 0.3, 0.06),
            box(x, y - 0.13, z - 0.32, 0.17, 0.04, 0.18, 0.02),
            0.02,
          ),
        [-0.4, -0.25, -0.1, 0.4, 0.25, 0.75],
        0.04,
      ),
      m,
    );
    g.add(p, at(sph(0.17, o.dark), 0, 0, -0.02));
  }
  const R = 0.07 * k * (o.bone ? 0.62 : 1);
  const mk = (len, r, x, z, yaw, roll) => {
    const root = G();
    root.position.set(x, 0, z);
    root.rotation.set(0, yaw, roll || 0, 'YXZ');
    let cur = root;
    const js = [];
    len.forEach((l, i) => {
      const j = G();
      cur.add(j);
      const a = r * (1 - i * 0.09),
        b = r * (1 - (i + 1) * 0.09);
      if (o.bone) j.add(bone([0, 0, 0.02], [0, 0, l - 0.01], a, m));
      else if (o.metal) {
        const c = mesh(new THREE.CylinderGeometry(b, a, l * 0.72, 14), m);
        c.rotation.x = PI / 2;
        c.position.z = l * 0.52;
        j.add(c, at(sph(a * 0.95, o.dark, 14), 0, 0, 0));
      } else {
        const c = new THREE.CapsuleGeometry(a, l, 6, 14);
        c.rotateX(PI / 2).translate(0, 0, l / 2);
        j.add(mesh(c, m));
        if (i === len.length - 1 && o.claw) {
          const n = mesh(new THREE.ConeGeometry(a * 0.62, 0.2, 12).rotateX(PI / 2 + 0.25), o.nail);
          n.position.set(0, -0.01, l + a * 1.2);
          j.add(n);
        } else if (i === len.length - 1 && o.nail) {
          const n = mesh(new THREE.SphereGeometry(a * 0.72, 12, 8), o.nail);
          n.scale.set(0.85, 0.35, 1.15);
          n.position.set(0, a * 0.78, l * 0.95);
          j.add(n);
        }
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
function bone(a, b, r, m) {
  const A = V(...a),
    B = V(...b),
    l = A.distanceTo(B),
    prof = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16,
      e = max(0, 1 - min(t, 1 - t) * 6);
    prof.push(
      new THREE.Vector2(
        i % 16
          ? r *
              (0.62 +
                0.62 * Math.sqrt(1 - (1 - e) ** 2) * (e > 0) -
                (min(t, 1 - t) < 0.05 ? 0.35 : 0))
          : 0.001,
        t * l,
      ),
    );
  }
  const o = mesh(new THREE.LatheGeometry(prof, 12), m);
  o.position.copy(A);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize());
  return o;
}
// braços completos: o esqueleto (ombro, cotovelo, pulso) é posto no sítio pela animação
export function arms(o) {
  return [-1, 1].map((s) => {
    const upper = o.upper(s),
      fore = o.fore(s),
      h = hand(s, o.hand);
    return { side: s, upper, fore, hand: h };
  });
}
export const cuffs = (m, metal) => (fore, L) => {
  const c = mesh(new THREE.CylinderGeometry(0.235, 0.255, 0.3, 30, 1, true), m.clone());
  c.material.side = THREE.DoubleSide;
  const b = at(mesh(new THREE.SphereGeometry(0.05, 14, 10), metal), 0.21, L - 0.06, 0.12);
  fore.add(at(c, 0, L - 0.08, 0), b);
  return fore;
};
export const UP = 1.72,
  FORE = 1.66;

// ---- cabelo: cada mecha é um sulco na superfície ----
export const strands = (x, y, z, n = 34) =>
  0.022 * sin(Math.atan2(x, z + 0.3) * n + sin(y * 5) * 1.5) + 0.012 * sin(x * 31 + y * 9);

// ===== 1. croupier clássico =====
function classic() {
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
// ===== 2. croupier de casino =====
function lady() {
  const hairM = M({
    color: '#64200f',
    roughness: 0.5,
    sheen: 0.8,
    sheenColor: '#ff8a4a',
    sheenRoughness: 0.35,
  });
  const h = face({
    fem: 1,
    jaw: 0.95,
    cheek: 0.03,
    nose: -0.03,
    skin: '#eab592',
    blush: '#e0806c',
    lip: '#b01e2c',
    iris: '#2f7d55',
    hairM,
    lid: '#b57a6c',
    smile: 1.25,
  });
  const hair = (x, y, z) => {
    let d = egg(x, y - 0.4, z + 0.18, 0.97, 0.98, 1.04) + strands(x, y, z, 30);
    d = cut(d, egg(x - 0.1, y + 0.28, z - 1.02, 0.7, 1.12, 0.78), 0.1);
    d = cut(d, egg(abs(x) - 0.98, y + 0.06, z - 0.06, 0.2, 0.3, 0.24), 0.05);
    d = cut(d, y + 0.55, 0.1);
    // franja para o lado e carrapito
    d = U(
      d,
      stick(x, y, z, 0.42, 1.06, 0.62, -0.74, 0.5, 0.62, 0.2, 0.1) + strands(y, x, z, 20),
      0.14,
    );
    d = U(d, stick(x, y, z, -0.74, 0.5, 0.62, -0.88, -0.2, 0.34, 0.1, 0.03), 0.06);
    return U(
      d,
      ball(x, y - 1.3, z + 0.62, 0.48) +
        0.035 * sin(Math.atan2(y - 1.3, x) * 3 + hypot(x, y - 1.3) * 22),
      0.12,
    );
  };
  h.g.add(mesh(sculpt(hair, [-1.25, -0.75, -1.45, 1.25, 1.95, 1.1], 0.055), hairM));
  const metal = gold('#f0c468');
  for (const s of [-1, 1]) {
    h.g.add(
      at(sph(0.05, metal), s * 0.97, -0.2, 0.0),
      at(
        sph(0.085, M({ color: '#c01830', roughness: 0.05, clearcoat: 1, metalness: 0.2 })),
        s * 0.97,
        -0.38,
        0.0,
      ),
    );
  }
  const shirt = cloth('#fbf6ee', 1),
    black = cloth('#17151d', 2),
    cf = cuffs(shirt, metal);
  return {
    head: h,
    body: torso({
      fem: 1,
      slim: 0.86,
      shirt,
      vest: black,
      sleeves: 1,
      vee: 0.62,
      deep: 0.5,
      lapel: silk('#8e1226'),
      metal,
      collar: 1,
      bow: silk('#a3152c'),
    }),
    arms: arms({
      upper: (s) => sleeve(UP, 0.34, 0.28, black, 0.9, s),
      fore: (s) => cf(sleeve(FORE - 0.22, 0.28, 0.215, black, 0.9, s + 2), FORE - 0.14),
      hand: {
        thin: 0.84,
        skinM: skinM('#e8b18e'),
        nail: M({ color: '#c01830', roughness: 0.12, clearcoat: 1 }),
      },
    }),
    slim: 0.86,
  };
}
// ===== 3. robô =====
function robot() {
  const steel = M({
      color: '#c8ccd2',
      metalness: 1,
      roughness: 0.3,
      bumpMap: T().scratch,
      bumpScale: 0.3,
    }),
    brass = gold('#d49a3a'),
    dark = M({ color: '#24262b', metalness: 0.9, roughness: 0.42 }),
    red = M({
      color: '#9c1c1c',
      metalness: 0.55,
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
    });
  const skull = (x, y, z) => {
    let d = U(
      box(x, y - 0.18, z + 0.05, 0.82, 0.82, 0.8, 0.42),
      box(x, y + 0.6, z - 0.02, 0.6, 0.3, 0.62, 0.16),
      0.1,
    );
    d = cut(d, box(x, y - 0.16, z - 0.86, 0.66, 0.3, 0.2, 0.16), 0.04); // visor
    d = cut(d, max(abs(y + 0.28) - 0.016, -d - 0.04), 0.03);
    return cut(d, box(x, y + 0.62, z - 0.72, 0.38, 0.14, 0.16, 0.06), 0.03); // boca
  };
  const g = G(mesh(sculpt(skull, [-1, -1.05, -1, 1, 1.15, 1], 0.045), steel));
  const glass = mesh(
    sculpt(
      (x, y, z) => box(x, y - 0.16, z - 0.64, 0.64, 0.28, 0.12, 0.14),
      [-0.8, -0.3, 0.4, 0.8, 0.6, 0.9],
      0.05,
    ),
    M({ color: '#0c1016', roughness: 0.06, metalness: 0.3, clearcoat: 1 }),
  );
  const glow = new THREE.MeshStandardMaterial({
      color: '#000',
      emissive: '#37d6ff',
      emissiveIntensity: 1.5,
    }),
    eyes = [],
    lids = [],
    brows = [];
  for (const s of [-1, 1]) {
    const e = G(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.12, 6, 18), glow));
    e.position.set(s * 0.29, 0.17, 0.735);
    e.scale.z = 0.35;
    e.userData.home = [0.29, 0.17];
    eyes.push(e);
    const ear = mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.18, 30), brass);
    ear.rotation.z = PI / 2;
    const cap = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.26, 20), red);
    cap.rotation.z = PI / 2;
    g.add(e, at(ear, s * 0.88, 0.12, -0.05), at(cap, s * 0.9, 0.12, -0.05));
  }
  const teeth = [];
  for (let i = -3; i <= 3; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.15, 0.04), glow.clone());
    teeth.push(t);
    g.add(at(t, i * 0.095, -0.62, 0.585));
  }
  for (const x of [-0.7, 0.7])
    for (const y of [0.78, -0.12]) g.add(at(sph(0.045, brass, 12), x, y, 0.56));
  const ant = mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.4, 10), steel),
    bulb = at(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 18, 12),
        new THREE.MeshStandardMaterial({
          color: '#000',
          emissive: '#ff4a2a',
          emissiveIntensity: 2.5,
        }),
      ),
      0,
      1.38,
      -0.05,
    );
  for (let i = 0; i < 5; i++) {
    const r = mesh(new THREE.TorusGeometry(0.3, 0.06, 10, 30), i % 2 ? brass : dark);
    r.rotation.x = PI / 2;
    g.add(at(r, 0, -0.92 - i * 0.12, -0.15));
  }
  g.add(glass, at(ant, 0, 1.15, -0.05), bulb);
  const chest = (x, y, z) => {
    let d = box(x, y - 1.05, z, 1.28 - 0.14 * (1.9 - y), 1.0, 0.72, 0.4);
    d = U(d, box(x, y + 0.5, z, 0.72, 0.9, 0.5, 0.25), 0.16);
    d = cut(d, max(abs(y - 0.05) - 0.02, -d - 0.05), 0.03);
    return cut(d, box(x, y - 1.08, z - 0.76, 0.52, 0.5, 0.14, 0.12), 0.04);
  };
  const body = G(mesh(sculpt(chest, [-1.6, -1, -1, 1.6, 2.3, 1], 0.06), red));
  // mostrador no peito, com ponteiro e naipes
  const dial = document.createElement('canvas');
  dial.width = dial.height = 256;
  const c = dial.getContext('2d');
  c.fillStyle = '#f3e6c4';
  c.fillRect(0, 0, 256, 256);
  c.font = '84px serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  [
    ['♠', 70, 74],
    ['♥', 186, 74],
    ['♦', 70, 186],
    ['♣', 186, 186],
  ].forEach(([t, x, y]) => {
    c.fillStyle = '♥♦'.includes(t) ? '#b3211b' : '#1e1a1a';
    c.fillText(t, x, y);
  });
  const dt = new THREE.CanvasTexture(dial);
  dt.colorSpace = THREE.SRGBColorSpace;
  const gear = at(
    mesh(new THREE.CircleGeometry(0.36, 40), M({ map: dt, roughness: 0.5, clearcoat: 1 })),
    0,
    1.08,
    0.66,
  );
  body.add(gear, at(mesh(new THREE.TorusGeometry(0.38, 0.05, 12, 44), brass), 0, 1.08, 0.67));
  for (const x of [-1, 1])
    for (const y of [0.35, 1.8]) body.add(at(sph(0.06, brass, 12), x * 0.85, y, 0.64));
  const bow = mesh(
    sculpt(
      (x, y, z) => {
        const s = abs(x);
        return U(
          box(s - 0.24, y, z, 0.2, 0.06 + s * 0.4, 0.07, 0.04) * 0.8,
          ball(x, y, z - 0.03, 0.11),
          0.02,
        );
      },
      [-0.56, -0.34, -0.2, 0.56, 0.34, 0.25],
      0.035,
    ),
    dark,
  );
  body.add(at(bow, 0, 1.9, 0.62));
  const seg = (L, r, m) => {
    const a = G(at(sph(r * 1.28, brass), 0, 0, 0));
    const t = mesh(new THREE.CapsuleGeometry(r, L - r * 2.6, 8, 24), m);
    a.add(at(t, 0, L / 2, 0));
    for (const y of [0.34, 0.66]) {
      const k = mesh(new THREE.TorusGeometry(r * 1.0, 0.03, 8, 28), dark);
      k.rotation.x = PI / 2;
      a.add(at(k, 0, L * y, 0));
    }
    return a;
  };
  return {
    head: { g, eyes, lids, brows, teeth, bulb: bulb.material },
    body,
    dial: gear,
    arms: arms({
      upper: () => G(at(sph(0.44, steel), 0, 0, 0), seg(UP, 0.25, steel)),
      fore: () => seg(FORE, 0.24, red),
      hand: { metal: 1, skinM: steel, dark },
    }),
  };
}
// ===== 4. esqueleto =====
function bones() {
  const c = new THREE.Color(),
    ivory = new THREE.Color('#eadfc2'),
    brown = new THREE.Color('#8a7048');
  const boneM = M({
      color: '#fff',
      vertexColors: true,
      roughness: 0.6,
      bumpMap: T().pores,
      bumpScale: 1.2,
    }),
    plain = M({ color: '#e6dabb', roughness: 0.55, bumpMap: T().pores, bumpScale: 1 });
  const f = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 0.38, z + 0.14, 0.88, 0.9, 1.0);
    d = U(d, egg(x, y + 0.22, z - 0.42, 0.5, 0.42, 0.46), 0.28);
    d = U(d, stick(s, y, z, 0.3, -0.16, 0.74, 0.76, -0.04, 0.2, 0.1, 0.07), 0.14);
    d = U(d, stick(s, y, z, 0.12, 0.33, 0.84, 0.56, 0.3, 0.58, 0.1, 0.1), 0.12);
    d = cut(d, egg(s - 0.34, y - 0.08, z - 0.84, 0.25, 0.235, 0.42), 0.07);
    d = cut(d, egg(s - 0.07 - (y + 0.2) * -0.15, y + 0.2, z - 0.94, 0.07, 0.13, 0.2), 0.04);
    d = cut(d, egg(s - 0.86, y + 0.06, z - 0.1, 0.16, 0.34, 0.34), 0.12);
    // dentes de cima
    const t =
      box(x, y + 0.53, z - 0.62 + x * x * 0.9, 0.31, 0.11, 0.1, 0.04) +
      0.02 * smooth(0.5, 1, cos(x * 52));
    return U(d, t, 0.04) + 0.008 * wob(x * 6, y * 6, z * 6);
  };
  const tint = (x, y, z) =>
    c
      .copy(ivory)
      .lerp(
        brown,
        clamp(
          0.85 * smooth(0.36, 0.14, hypot(abs(x) - 0.34, y - 0.08, (z - 0.7) * 0.5)) +
            0.7 * smooth(0.2, 0.1, hypot(x, y + 0.2, (z - 0.86) * 0.6)) +
            0.3 * wob(x * 3, y * 3, z * 3) +
            0.2,
        ),
      );
  const g = G(mesh(sculpt(f, [-1.05, -0.8, -1.3, 1.05, 1.4, 1.1], 0.042, tint), boneM));
  const jawF = (x, y, z) => {
    const s = abs(x);
    let d = stick(s, y, z, 0.66, 0.5, -0.05, 0.56, -0.1, 0.1, 0.07, 0.1);
    d = U(d, stick(s, y, z, 0.56, -0.1, 0.1, 0.16, -0.26, 0.68, 0.1, 0.12), 0.1);
    d = U(d, stick(s, y, z, 0.16, -0.26, 0.68, 0, -0.27, 0.72, 0.13, 0.13), 0.06);
    const t =
      box(x, y + 0.08, z - 0.6 + x * x * 0.9, 0.28, 0.1, 0.085, 0.04) +
      0.02 * smooth(0.5, 1, cos(x * 52));
    return U(d, t, 0.04);
  };
  const jaw = mesh(
    sculpt(jawF, [-0.85, -0.5, -0.3, 0.85, 0.7, 0.98], 0.042, (x, y, z) =>
      c.copy(ivory).lerp(brown, clamp(0.25 + 0.3 * wob(x * 3, y * 3, z * 3))),
    ),
    boneM,
  );
  const jg = at(G(at(jaw, 0, -0.5, 0)), 0, -0.1, 0);
  const glow = new THREE.MeshStandardMaterial({
      color: '#000',
      emissive: '#25e87a',
      emissiveIntensity: 1.7,
    }),
    eyes = [];
  for (const s of [-1, 1]) {
    const e = at(
      G(new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), glow)),
      s * 0.33,
      0.08,
      0.62,
    );
    e.userData.home = [0.33, 0.08];
    eyes.push(e);
    g.add(e);
  }
  const neck = [];
  for (let i = 0; i < 5; i++)
    neck.push(
      at(
        mesh(new THREE.SphereGeometry(0.2, 16, 10).scale(1, 0.48, 1), plain),
        0,
        -0.72 - i * 0.2,
        -0.28,
      ),
    );
  // cartola com fita
  const felt = M({
      color: '#1a1620',
      roughness: 0.6,
      sheen: 0.9,
      sheenColor: '#6d6488',
      sheenRoughness: 0.4,
    }),
    prof = [
      [0, 1.42],
      [0.86, 1.42],
      [0.93, 1.38],
      [0.9, 1.1],
      [0.8, 0.5],
      [0.8, 0.12],
      [0.86, 0.06],
      [1.3, 0.1],
      [1.4, 0.17],
      [1.42, 0.12],
      [1.3, 0.02],
      [0.8, -0.02],
    ].map((p) => new THREE.Vector2(...p));
  const hat = G(
    mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof.reverse()).getPoints(70), 52), felt),
    at(
      mesh(new THREE.CylinderGeometry(0.83, 0.82, 0.26, 52, 1, true), silk('#7d1230')),
      0,
      0.27,
      0,
    ),
  );
  const card = at(
    mesh(new THREE.BoxGeometry(0.34, 0.48, 0.02), M({ color: '#fdf7e6', roughness: 0.4 })),
    0.55,
    0.5,
    0.66,
  );
  card.rotation.set(-0.08, 0.7, -0.3);
  hat.add(card);
  hat.position.set(0, 0.84, -0.14);
  hat.rotation.set(-0.06, 0, -0.1);
  hat.scale.set(1.02, 0.84, 1.1);
  g.add(jg, hat, ...neck);
  const coat = cloth('#201a2b', 2.2),
    shirt = cloth('#d9d0bd', 1.4),
    metal = gold('#b9b7a8'),
    cf = cuffs(shirt, metal);
  return {
    head: { g, eyes, lids: [], brows: [], jaw: jg, hat },
    body: torso({
      slim: 0.9,
      shirt,
      vest: coat,
      sleeves: 1,
      vee: 0.35,
      deep: 0.46,
      lapel: silk('#5d1030'),
      metal,
      collar: 1,
      bow: silk('#7d1230'),
    }),
    arms: arms({
      upper: (s) => sleeve(UP, 0.33, 0.27, coat, 1.3, s),
      fore: (s) => cf(sleeve(FORE - 0.24, 0.27, 0.215, coat, 1.3, s + 2), FORE - 0.16),
      hand: { bone: 1, skinM: plain },
    }),
    slim: 0.9,
  };
}
// ===== 5. feiticeiro =====
function wizard() {
  const hairM = M({
    color: '#e9e6e0',
    roughness: 0.6,
    sheen: 1,
    sheenColor: '#ffffff',
    sheenRoughness: 0.5,
  });
  const h = face({
    skin: '#d99e7e',
    blush: '#c8604c',
    lip: '#a65648',
    iris: '#3f8fe0',
    nose: 0.07,
    jaw: 1.02,
    hairM,
    lid: '#c48a6c',
    cheek: 0.03,
  });
  h.brows.forEach((b) => b.scale.set(1.25, 1.7, 1.5));
  const wave = (x, y, z) =>
    0.045 * sin(x * 19 + sin(y * 4.5 + x * 2) * 1.6) + 0.02 * sin(x * 41 + y * 8);
  const beard = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y + 0.75, z - 0.42, 0.68, 0.52, 0.5);
    d = U(d, stick(x, y, z, 0, -0.9, 0.55, 0.06 * sin(y * 3), -2.25, 0.72, 0.5, 0.06), 0.3);
    d = U(d, stick(s, y, z, 0.78, 0.1, 0.1, 0.56, -0.6, 0.38, 0.1, 0.2), 0.15);
    d += wave(x, y, z);
    d = cut(d, egg(x, y + 0.49, z - 0.95, 0.25, 0.1, 0.3), 0.06);
    const t =
      U(
        stick(s, y, z, 0.05, -0.36, 1.03, 0.26, -0.46, 0.92, 0.085, 0.085),
        stick(s, y, z, 0.26, -0.46, 0.92, 0.42, -0.86, 0.86, 0.085, 0.02),
        0.06,
      ) +
      wave(x * 1.3, y, z) * 0.35;
    return U(d, t, 0.03);
  };
  h.g.add(mesh(sculpt(beard, [-1, -2.4, -0.2, 1, 0.3, 1.3], 0.055), hairM));
  const back = (x, y, z) =>
    cut(
      U(egg(x, y - 0.2, z + 0.3, 0.98, 0.95, 0.92), egg(x, y + 0.8, z + 0.42, 0.8, 0.9, 0.5), 0.3) +
        wave(x, y, z),
      box(x, y, z - 0.9, 0.84, 3, 1.02, 0.1),
      0.06,
    );
  h.g.add(mesh(sculpt(back, [-1.15, -1.9, -1.4, 1.15, 1.3, 0.5], 0.065), hairM));
  // chapéu pontiagudo, dobrado e amachucado
  const robeC = '#33308f',
    felt = cloth(robeC, 3),
    hf = (x, y, z) => {
      const t = clamp(y / 2.5),
        bx = 0.55 * t * t * t,
        bz = -0.55 * t * t,
        r = hypot(x - bx, z - bz);
      let d =
        (r - mix(0.97, 0.05, t ** 0.8) + 0.05 * sin(y * 7 + Math.atan2(x, z)) * smooth(0, 0.5, t)) *
        0.85;
      d = max(d, y - 2.5, -y - 0.05);
      d = cut(d, egg(x, y + 0.1, z, 0.88, 0.5, 0.94), 0.03);
      const R = hypot(x, z * 0.96);
      return U(
        d,
        max(
          abs(y - 0.02 - 0.12 * sin(Math.atan2(x, z) * 2) * (R - 0.8) - 0.1 * (R - 1)) - 0.075,
          R - 1.62,
          0.9 - R,
        ),
        0.08,
      );
    };
  const hat = G(mesh(sculpt(hf, [-1.75, -0.25, -1.8, 1.75, 2.65, 1.8], 0.075), felt)),
    metal = gold('#e6b94e');
  const band = mesh(new THREE.TorusGeometry(0.95, 0.08, 10, 50), metal);
  band.rotation.x = PI / 2;
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5 + PI / 2,
      r = i % 2 ? 0.1 : 0.23;
    star[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r);
  }
  const st = (x, y, z, s, ry) => {
    const m = mesh(
      new THREE.ExtrudeGeometry(star, {
        depth: 0.04,
        bevelSize: 0.02,
        bevelThickness: 0.02,
        bevelSegments: 2,
      }),
      metal,
    );
    m.scale.setScalar(s);
    m.rotation.set(-0.3, ry, 0.2);
    return at(m, x, y, z);
  };
  hat.add(
    at(band, 0, 0.13, 0),
    st(0, 0.62, 0.72, 1, 0),
    st(-0.5, 1.02, 0.36, 0.55, -0.7),
    st(0.56, 1.1, 0.26, 0.55, 0.8),
  );
  hat.position.set(0, 0.66, -0.1);
  hat.rotation.x = -0.12;
  hat.scale.y = 0.86;
  h.g.add(hat);
  h.hat = hat;
  const robe = cloth(robeC, 3),
    inner = cloth('#171544', 2);
  const body = torso({
    shirt: inner,
    vest: robe,
    sleeves: 1,
    vee: -0.4,
    deep: 0.42,
    metal,
    lapel: silk('#c9962f'),
  });
  body.add(
    tube(
      [
        [-0.5, 1.75, 0.55],
        [-0.35, 1.2, 0.82],
        [0, 0.72, 0.92],
        [0.35, 1.2, 0.82],
        [0.5, 1.75, 0.55],
      ],
      0.03,
      metal,
    ),
    at(
      mesh(
        new THREE.OctahedronGeometry(0.16, 2).scale(1, 1.25, 0.6),
        M({
          color: '#2bd0ff',
          emissive: '#0b7fd0',
          emissiveIntensity: 1.2,
          roughness: 0.05,
          clearcoat: 1,
        }),
      ),
      0,
      0.6,
      0.98,
    ),
  );
  const wide = (L) => {
    const g = sleeve(L, 0.34, 0.5, robe, 1.2, 1);
    const r = mesh(new THREE.TorusGeometry(0.5, 0.055, 10, 40), metal);
    r.rotation.x = PI / 2;
    g.add(at(r, 0, L, 0), at(sleeve(FORE - L, 0.24, 0.2, inner, 0.6), 0, L, 0));
    return g;
  };
  return {
    head: h,
    body,
    arms: arms({
      upper: (s) => sleeve(UP, 0.4, 0.36, robe, 1.2, s),
      fore: () => wide(FORE - 0.36),
      hand: { skinM: skinM('#d59a7a'), nail: M({ color: '#ecc0a6', roughness: 0.35 }) },
    }),
    magic: 1,
  };
}

export const FIRST = [
  {
    id: 'croupier',
    name: 'Croupier clássico',
    about: 'Lança as cartas com o pulso e baralha à mão, com ponte no fim.',
    make: classic,
  },
  {
    id: 'casino',
    name: 'Croupier de casino',
    about: 'Faz vénia, desliza as cartas pelo pano e abre-as em leque antes de baralhar.',
    make: lady,
  },
  {
    id: 'robo',
    name: 'Robô',
    about: 'Dispara as cartas, roda a cabeça inteira e baralha em cascata.',
    make: robot,
  },
  {
    id: 'esqueleto',
    name: 'Esqueleto',
    about: 'Tira a própria cabeça. Atira o baralho todo ao ar e apanha-o.',
    make: bones,
  },
  {
    id: 'feiticeiro',
    name: 'Feiticeiro',
    about: 'Não toca nas cartas: levitam e rodam à volta dele.',
    make: wizard,
  },
];
