// A diva do casino: vestido de gala, luvas compridas e diamantes.
import * as THREE from '../../../assets/three.js';
import { FORE, G, M, T, UP, V, arms, at, face, mesh, skinM, sleeve, sph, tube } from './people.js';
import { U, ball, clamp, cut, egg, mix, sculpt, smooth, stick } from '../../dealer3d/sculpt.js';
const { abs, sin, cos, hypot, max, min, PI, atan2 } = Math;
// junta muitos fios afilados numa só malha; cada fio é { p: [[x, y, z]...], r, c }
function threads(all, seg, sides) {
  const P = [],
    C = [],
    I = [],
    up = V(0.3, 0.1, 1).normalize(),
    a = V(),
    b = V(),
    t = V();
  for (const { p, r, c } of all) {
    const q = new THREE.CatmullRomCurve3(p.map((v) => V(...v))),
      pts = q.getPoints(seg),
      o = P.length / 3;
    pts.forEach((v, i) => {
      const u = i / seg,
        w = r * Math.min(1, 0.55 + u * 5) * (1 - 0.94 * smooth(0.6, 1, u) ** 1.5);
      t.copy(pts[min(seg, i + 1)])
        .sub(pts[max(0, i - 1)])
        .normalize();
      a.crossVectors(up, t).normalize();
      b.crossVectors(t, a);
      for (let k = 0; k < sides; k++) {
        const f = (k / sides) * 2 * PI,
          x = cos(f) * w,
          y = sin(f) * w;
        P.push(v.x + a.x * x + b.x * y, v.y + a.y * x + b.y * y, v.z + a.z * x + b.z * y);
        const l = 0.82 + 0.3 * smooth(0.25, 1, u);
        C.push(c.r * l, c.g * l, c.b * l);
      }
      if (i)
        for (let k = 0; k < sides; k++) {
          const n = o + (i - 1) * sides + k,
            m = o + (i - 1) * sides + ((k + 1) % sides);
          I.push(n, m, n + sides, m, m + sides, n + sides);
        }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
// cabelo comprido: risco ao lado, passa por cima das orelhas e cai em ondas largas
function mane() {
  const all = [],
    c1 = new THREE.Color('#7a3514'),
    c2 = new THREE.Color('#d98a45'),
    n = 84;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const s of [-1, 1])
    for (let j = 0; j < n; j++) {
      const u = (j + rnd() * 0.6) / n,
        z0 = mix(0.6, -1.0, u),
        bk = smooth(0.5, 1, u),
        deep = rnd(),
        p = [],
        sz = clamp((z0 + 0.18) / 1.02, -0.96, 0.9),
        cz = Math.sqrt(1 - sz * sz),
        R = 0.965 + 0.085 * deep;
      const t0 = Math.asin(clamp(0.3 / cz, -0.9, 0.9));
      for (let i = 0; i < 5; i++) {
        const v = i / 4,
          th = mix(t0, s * (PI / 2 - 0.02), v ** 0.9);
        p.push([
          sin(th) * cz * R * 1.0,
          0.42 + cos(th) * cz * R,
          -0.18 + sz * 1.02 * R - 0.12 * v * (1 - bk) + 0.1 * sin(v * PI) * (1 - u) * (1 - bk),
        ]);
      }
      // daqui para baixo anda à volta do centro da madeixa
      const ph = mix(1.9, -1.9, u) + (rnd() - 0.5) * 0.9,
        len = mix(-2.5, -2.05, bk) + (rnd() - 0.5) * 0.5,
        f = s * 0.5 + rnd() * 0.5;
      for (let i = 1; i <= 7; i++) {
        const v = i / 7,
          y = mix(0.3, len, v),
          rr = (0.25 + 0.2 * sin(v * PI * 0.85)) * (0.45 + 0.6 * deep),
          w = smooth(0, 0.35, v),
          cx = mix(0.98 + 0.06 * sin(v * 3), 0.38, bk),
          cz2 = mix(mix(-0.02, 0.42, v * v), -0.72, bk);
        p.push([
          s * (cx + 0.3 * rr * Math.cos(ph) + 0.17 * w * sin(y * 3.9 + f)),
          y,
          cz2 + rr * sin(ph) * 1.2 + 0.14 * w * cos(y * 3.9 + f),
        ]);
      }
      all.push({ p, r: 0.056 + 0.022 * rnd(), c: c1.clone().lerp(c2, rnd() ** 1.6) });
    }
  return threads(all, 44, 6);
}
const brow = () =>
  threads(
    [
      {
        p: [
          [-0.17, 0, 0.0],
          [-0.06, 0.05, 0.03],
          [0.06, 0.06, 0.02],
          [0.2, -0.015, -0.05],
        ],
        r: 0.03,
        c: new THREE.Color('#fff'),
      },
    ],
    20,
    8,
  );
export function diva() {
  const skin = '#eab48f',
    hairM = M({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.42,
      sheen: 0.6,
      sheenColor: '#ffcf92',
      sheenRoughness: 0.35,
    });
  const line = new THREE.Color('#2a1214'),
    shade = new THREE.Color('#a8584e');
  const h = face({
    fem: 1,
    step: 0.031,
    mouth: 0.016,
    jaw: 0.92,
    cheek: -0.01,
    nose: -0.09,
    brow: brow(),
    skin,
    blush: '#e08470',
    lip: '#b00c2a',
    iris: '#2f8f86',
    hairM: M({ color: '#4a2716', roughness: 0.6 }),
    lid: '#b0685c',
    under: '#eab08c',
    smile: 1.35,
    frown: 0.06,
    eyeAt: [0.335, 0.11, 0.645, 0.232],
    // sombra nos olhos, com o canto puxado para fora
    paint: (c, x, y, z, s) =>
      c
        .lerp(
          shade,
          0.6 * smooth(0.25, 0.1, hypot((s - 0.42) * 0.75, (y - 0.24) * 1.3)) * (z > 0.3 ? 1 : 0),
        )
        .lerp(
          line,
          0.85 *
            smooth(0.03, 0.012, abs(y - 0.13 - (s - 0.5) * 0.55)) *
            smooth(0.5, 0.54, s) *
            smooth(0.7, 0.64, s),
        ),
  });
  h.g.add(mesh(mane(), hairM));
  const cap = (x, y, z) => {
    const d = U(
      egg(x, y - 0.4, z + 0.2, 0.93, 0.93, 0.96),
      stick(x, y, z, 0, 0.1, -0.7, 0, -1.3, -0.62, 0.66, 0.4),
      0.3,
    );
    return cut(d, egg(x - 0.04, y + 0.12, z - 1.0, 0.7, 1.0, 0.88), 0.07);
  };
  h.g.add(
    mesh(
      sculpt(cap, [-1.2, -1.9, -1.5, 1.2, 1.5, 1.0], 0.06),
      M({ color: '#4a2210', roughness: 0.7 }),
    ),
  );
  const ice = M({
      color: '#f4fbff',
      roughness: 0.02,
      metalness: 0.15,
      clearcoat: 1,
      iridescence: 1,
      iridescenceIOR: 1.8,
      envMapIntensity: 3,
      emissive: '#a9cbe6',
      emissiveIntensity: 0.28,
      flatShading: true,
    }),
    silver = M({ color: '#e4e8ee', metalness: 1, roughness: 0.16 });
  const gem = (s) => mesh(new THREE.OctahedronGeometry(s, 0), ice);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      h.g.add(at(gem(0.07 + (i === 2 ? 0.05 : 0)), s * 0.84, -0.3 - i * 0.16, 0.34));
  // corpo: ombros à mostra, vestido de cetim com lantejoulas
  const core = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 1.1, z, 1.02, 1.05, 0.64);
    d = U(d, egg(x, y + 0.3, z, 0.74, 1.0, 0.52), 0.45);
    d = U(d, stick(s, y, z, 0.25, 1.95, -0.1, 1.12, 1.72, -0.05, 0.24, 0.31), 0.3);
    d = U(d, ball(s - 0.4, y - 1.0, z - 0.42, 0.4), 0.28);
    return U(d, egg(x, y + 1.1, z + 0.2, 1.05, 0.8, 0.44), 0.4);
  };
  const body = G(mesh(sculpt(core, [-1.7, -0.9, -1, 1.7, 2.5, 1.2], 0.07), skinM(skin)));
  const satin = M({
    color: '#0c5a46',
    roughness: 0.34,
    sheen: 1,
    sheenColor: '#6fe0b8',
    sheenRoughness: 0.3,
    clearcoat: 0.3,
    bumpMap: T().satin,
    bumpScale: 0.5,
  });
  const neckY = (x) => 1.5 - 0.1 * cos(x * 3.4);
  const dress = (x, y, z) => {
    const d = core(x, y, z) - 0.055 + 0.018 * sin(x * 9 + y * 5) * smooth(0.9, 0.2, y);
    return cut(cut(d, core(x, y, z) + 0.04, 0.02), neckY(x) - y, 0.03);
  };
  body.add(mesh(sculpt(dress, [-1.75, -0.95, -1.05, 1.75, 1.75, 1.25], 0.05), satin));
  const front = (x, y) => {
    let z = 1.3;
    for (let i = 0; i < 70 && core(x, y, z) > 0.075; i++) z -= max(0.008, core(x, y, z) * 0.6);
    return z;
  };
  // debrum de brilhantes no decote e colar
  for (let i = -11; i <= 11; i++) {
    const x = i * 0.078,
      y = neckY(x) - 0.02;
    body.add(at(gem(0.042), x, y, front(x, y) + 0.02));
  }
  for (let i = -8; i <= 8; i++) {
    const a = i * 0.17,
      x = sin(a) * 0.47,
      y = 2.06 - 0.2 * cos(a) ** 2,
      z = front(x, min(y, 1.95));
    body.add(at(gem(0.05 + 0.03 * (1 - abs(i) / 8)), x, y, max(z, cos(a) * 0.4) + 0.04));
  }
  const drop = gem(0.12);
  drop.scale.set(0.8, 1.35, 0.6);
  body.add(at(drop, 0, 1.7, front(0, 1.7) + 0.05));
  const bare = skinM(skin),
    glove = M({
      color: '#0b4a3a',
      roughness: 0.38,
      sheen: 1,
      sheenColor: '#6fe0b8',
      sheenRoughness: 0.35,
    });
  const fore = (s) => {
    const g = sleeve(FORE, 0.245, 0.17, glove, 0.45, s);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2;
      g.add(at(gem(0.036), cos(a) * 0.19, FORE - 0.2, sin(a) * 0.19));
    }
    return g;
  };
  const upper = (s) => {
    const g = sleeve(UP, 0.27, 0.235, bare, 0, s),
      q = sleeve(0.62, 0.262, 0.256, glove, 0.5, s);
    q.position.y = UP - 0.62;
    q.children[1].visible = false;
    const t = mesh(new THREE.TorusGeometry(0.262, 0.03, 10, 34), silver);
    t.rotation.x = PI / 2;
    g.add(q, at(t, 0, UP - 0.62, 0));
    return g;
  };
  return {
    head: h,
    slim: 0.84,
    body,
    arms: arms({ upper, fore, hand: { thin: 0.8, skinM: glove } }),
  };
}
