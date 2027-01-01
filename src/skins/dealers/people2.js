// Mais dez dealers, feitos com as peças de people.js.
import * as THREE from '../../../assets/three.js';
import {
  FORE,
  G,
  M,
  T,
  UP,
  V,
  arms,
  at,
  bump,
  cloth,
  cuffs,
  face,
  flip,
  gaze,
  gold,
  grey,
  mesh,
  silk,
  skinM,
  sleeve,
  sph,
  strands,
  torso,
  tube,
} from './people.js';
import { diva } from './diva.js';
import {
  U,
  ball,
  box,
  clamp,
  cut,
  egg,
  mix,
  sculpt,
  smooth,
  stick,
  wob,
} from '../../dealer3d/sculpt.js';
const { abs, sin, cos, hypot, max, min, PI, atan2 } = Math;
const C = (c) => new THREE.Color(c);
const turn = (o, x = 0, y = 0, z = 0) => (o.rotation.set(x, y, z), o);

let more;
const B = () =>
  (more ||= {
    fur: bump((g, n) => {
      for (let i = 0; i < 2600; i++) {
        const x = Math.random() * n,
          y = Math.random() * n;
        g.strokeStyle = grey(90 + Math.random() * 90);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.random() * 3 - 1.5, y - 7);
        g.stroke();
      }
    }, 2),
    scale: bump((g, n) => {
      for (let r = 8; r >= 0; r--)
        for (let k = 0; k < 8; k++) {
          const x = k * 16 + (r % 2) * 8,
            y = r * 16;
          for (const dx of [-n, 0, n]) {
            const q = g.createRadialGradient(x + dx, y - 3, 1, x + dx, y, 12);
            q.addColorStop(0, grey(190));
            q.addColorStop(0.75, grey(130));
            q.addColorStop(1, grey(50));
            g.fillStyle = q;
            g.beginPath();
            g.arc(x + dx, y, 11.5, 0, 7);
            g.fill();
          }
        }
    }, 2.2),
    wrap: bump((g, n) => {
      for (let y = 0; y < n; y += 16) {
        const q = g.createLinearGradient(0, y, 0, y + 16);
        q.addColorStop(0, grey(40));
        q.addColorStop(0.16, grey(165));
        q.addColorStop(1, grey(125));
        g.fillStyle = q;
        g.fillRect(0, y, n, 16);
      }
      g.globalAlpha = 0.35;
      for (let i = 0; i < 900; i++) {
        g.fillStyle = grey(Math.random() * 255);
        g.fillRect(Math.random() * n, Math.random() * n, 2, 1);
      }
    }, 1.5),
    plaid: bump(() => {}, 1),
  });
// padrão de cor repetido a cada w x h unidades
const pattern = (w, h, draw, rep = true) => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  draw(c.getContext('2d'), 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (rep) t.repeat.set(1 / w, 1 / h);
  return t;
};
const hide = (tex, o) => M({ roughness: 0.62, bumpMap: B()[tex], bumpScale: 2, ...o });
// colarinho/gola à volta do pescoço: perfil [raio, altura] rodado num arco
const collar = (prof, from, len, m, seg = 48) =>
  mesh(
    new THREE.LatheGeometry(
      prof.map((p) => new THREE.Vector2(...p)),
      seg,
      from,
      len,
    ),
    m,
  );
const slick = (o) => (x, y, z) => {
  let d = egg(x, y - 0.38, z + 0.16, 0.93, 0.94, 1.02) + (o.ridge || 1) * strands(x, y, z);
  d = cut(d, box(x, y + 0.55, z - 0.95, 0.72, 1.28 + (o.line || 0), 0.75, 0.2), 0.08);
  d = cut(d, y + 0.5, 0.06);
  return cut(d, egg(abs(x) - 0.95, y, z + 0.06, 0.2, 0.34, 0.24), 0.05);
};
const HL = [-1.15, -0.9, -1.35, 1.15, 1.5, 1.05];

// ===== pirata =====
function pirate() {
  const hairM = M({
      color: '#1f1512',
      roughness: 0.6,
      sheen: 0.7,
      sheenColor: '#7a5a48',
      sheenRoughness: 0.4,
    }),
    brass = gold('#d9a441');
  const h = face({
    skin: '#c98a62',
    blush: '#b4553c',
    lip: '#9a5142',
    iris: '#3c7ea8',
    jaw: 1.1,
    nose: 0.03,
    hairM,
    lid: '#b57a56',
    frown: 0.12,
  });
  const wave = (x, y, z) =>
    0.035 * sin(x * 21 + sin(y * 6) * 1.5) + 0.018 * sin(x * 39 + y * 9 + z * 5);
  const beard = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y + 0.74, z - 0.42, 0.68, 0.48, 0.5);
    d = U(d, stick(s, y, z, 0.78, 0.15, 0.1, 0.56, -0.6, 0.38, 0.09, 0.2), 0.15);
    // três tranças
    for (const [a, l] of [
      [0, 1.75],
      [0.33, 1.5],
    ])
      d = U(
        d,
        stick(s, y, z, a, -0.9, 0.62, a * 1.1, -l, 0.72, 0.17, 0.07) + 0.03 * sin(y * 24),
        0.08,
      );
    d = cut(d + wave(x, y, z), egg(x, y + 0.49, z - 0.95, 0.27, 0.1, 0.3), 0.05);
    const t =
      U(
        stick(s, y, z, 0.04, -0.37, 1.02, 0.28, -0.42, 0.93, 0.08, 0.075),
        stick(s, y, z, 0.28, -0.42, 0.93, 0.52, -0.22, 0.72, 0.07, 0.02),
        0.05,
      ) +
      wave(x, y, z) * 0.3;
    return U(d, t, 0.03);
  };
  h.g.add(mesh(sculpt(beard, [-1, -1.95, -0.2, 1, 0.4, 1.3], 0.05), hairM));
  const locks = (x, y, z) => {
    let d = egg(x, y - 0.1, z + 0.42, 0.98, 1.15, 0.72);
    d = U(d, stick(abs(x), y, z, 0.86, 0.2, -0.2, 0.98, -1.35, 0.05, 0.2, 0.12), 0.2);
    return (
      cut(d, box(x, y, z - 0.95, 0.8, 3, 1.0, 0.1), 0.08) +
      0.05 * sin(atan2(x, z) * 17 + sin(y * 5) * 2)
    );
  };
  h.g.add(mesh(sculpt(locks, [-1.3, -1.7, -1.35, 1.3, 1.1, 0.5], 0.065), hairM));
  // chapéu de três bicos com debrum dourado
  const lim = (a) => mix(1.78, 1.5, 0.5 - 0.5 * cos(3 * a)),
    up = (a, R) => (R - 0.9) * mix(0.2, 1.5, smooth(0, 1, 0.5 - 0.5 * cos(3 * a)));
  const hf = (x, y, z) => {
    const R = hypot(x, z),
      a = atan2(x, z);
    const brim = max(abs(y - 0.05 - up(a, R)) * 0.62 - 0.05, R - lim(a), 0.84 - R);
    return U(
      cut(egg(x, y - 0.1, z, 0.97, 0.75, 1.0), egg(x, y + 0.1, z, 0.9, 0.62, 0.94), 0.03),
      brim,
      0.1,
    );
  };
  const goldC = C('#d9a441'),
    red = C('#8c1c1c');
  const hat = G(
    mesh(
      sculpt(hf, [-1.9, -0.25, -1.9, 1.9, 1.35, 1.9], 0.065, (x, y, z) => {
        const R = hypot(x, z),
          a = atan2(x, z);
        return C('#241c26')
          .lerp(red, smooth(1.06, 0.98, R) * smooth(0.34, 0.26, y))
          .lerp(goldC, smooth(lim(a) - 0.14, lim(a) - 0.06, R));
      }),
      M({ vertexColors: true, roughness: 0.75, bumpMap: T().weave, bumpScale: 1.2 }),
    ),
  );
  const ivory = M({ color: '#efe6cf', roughness: 0.5 });
  const skull = mesh(
    sculpt(
      (x, y, z) => {
        const s = abs(x);
        let d = U(
          egg(x, y - 0.05, z, 0.17, 0.16, 0.1),
          box(x, y + 0.11, z, 0.09, 0.07, 0.07, 0.03),
          0.05,
        );
        d = cut(d, ball(s - 0.07, y - 0.03, z - 0.09, 0.05), 0.02);
        for (const k of [1, -1])
          d = min(
            d,
            stick(x, y, z, -0.25, -0.2 * k - 0.05, -0.04, 0.25, 0.2 * k - 0.05, -0.04, 0.032),
          );
        return d;
      },
      [-0.34, -0.34, -0.15, 0.34, 0.26, 0.17],
      0.026,
    ),
    ivory,
  );
  hat.add(turn(at(skull, 0, 0.56, 0.93), -0.25));
  hat.position.set(0, 0.68, -0.08);
  hat.rotation.x = -0.1;
  h.hat = hat;
  const patch = M({ color: '#15110f', roughness: 0.5, clearcoat: 0.4 });
  h.g.add(
    hat,
    at(mesh(new THREE.SphereGeometry(0.27, 24, 16).scale(1, 0.95, 0.4), patch), -0.345, 0.1, 0.85),
    tube(
      [
        [-0.9, 0.02, -0.1],
        [-0.72, 0.1, 0.62],
        [-0.34, 0.2, 0.97],
        [0.1, 0.4, 0.95],
        [0.62, 0.62, 0.66],
        [0.9, 0.7, 0.1],
      ],
      0.028,
      patch,
    ),
    turn(at(mesh(new THREE.TorusGeometry(0.1, 0.022, 10, 24), brass), 0.99, -0.27, 0), 0, 1.2),
  );
  const shirt = cloth('#e9dfc8', 1.5),
    coat = cloth('#1f3a5c', 2.2),
    cf = cuffs(coat, brass);
  const body = torso({
    shirt,
    vest: coat,
    sleeves: 1,
    vee: 0.15,
    deep: 0.5,
    lapel: silk('#c9962f'),
    metal: brass,
  });
  for (const s of [-1, 1]) {
    const e = G(
      mesh(new THREE.SphereGeometry(0.4, 28, 12, 0, PI * 2, 0, PI / 2).scale(1, 0.42, 0.95), brass),
    );
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * PI * 2;
      e.add(
        at(
          mesh(new THREE.CapsuleGeometry(0.03, 0.14, 4, 8), brass),
          cos(a) * 0.37,
          -0.09,
          sin(a) * 0.35,
        ),
      );
    }
    body.add(turn(at(e, s * 1.36, 2.02, -0.05), 0, 0, -s * 0.3));
  }
  const wide = (L, s) => {
    const g = sleeve(L, 0.3, 0.3, coat, 1, s);
    g.add(
      at(
        mesh(
          new THREE.CylinderGeometry(0.4, 0.34, 0.42, 30, 1, true),
          M({ color: '#7a1a1a', roughness: 0.8, side: 2, bumpMap: T().weave, bumpScale: 2 }),
        ),
        0,
        L - 0.16,
        0,
      ),
      turn(at(mesh(new THREE.TorusGeometry(0.4, 0.028, 8, 30), brass), 0, L + 0.05, 0), PI / 2),
      at(sleeve(0.28, 0.24, 0.26, shirt, 1.6, 1), 0, L - 0.05, 0),
    );
    return g;
  };
  return {
    head: h,
    body,
    arms: arms({
      upper: (s) => sleeve(UP, 0.37, 0.31, coat, 1, s),
      fore: (s) => wide(FORE - 0.28, s),
      hand: { skinM: skinM('#c4855e'), nail: M({ color: '#dcb090', roughness: 0.4 }) },
    }),
  };
}
// ===== vampiro =====
function vampire() {
  const hairM = M({
      color: '#0f0d14',
      roughness: 0.28,
      sheen: 0.6,
      sheenColor: '#6a78c8',
      sheenRoughness: 0.3,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
    }),
    skin = '#d5cfd8';
  const h = face({
    skin,
    blush: '#b9a0b8',
    lip: '#7c1226',
    iris: '#d01f1f',
    slit: 0,
    jaw: 0.94,
    nose: 0.02,
    hairM,
    lid: '#9b86a2',
    frown: 0.3,
    smile: 1.5,
    more: (d, x, y, z, s) =>
      U(d, stick(s, y, z, 0.9, 0.18, -0.08, 1.1, 0.58, -0.2, 0.09, 0.015), 0.08),
  });
  const hair = (x, y, z) => {
    // bico de viúva
    let d = egg(x, y - 0.38, z + 0.16, 0.93, 0.95, 1.02) + 0.018 * sin(x * 42 + z * 4);
    const line = 0.78 - 0.34 * smooth(0.34, 0, abs(x)) + 0.1 * smooth(0.2, 0.6, abs(x));
    d = cut(d, max(y - line, -z + 0.1, abs(x) - 0.8), 0.05);
    d = cut(d, y + 0.5, 0.06);
    return cut(d, egg(abs(x) - 0.95, y - 0.05, z + 0.02, 0.24, 0.36, 0.22), 0.05);
  };
  h.g.add(mesh(sculpt(hair, HL, 0.05), hairM));
  const tooth = M({ color: '#fffaf0', roughness: 0.2, clearcoat: 1 });
  for (const s of [-1, 1])
    h.g.add(
      turn(at(mesh(new THREE.ConeGeometry(0.032, 0.15, 12), tooth), s * 0.15, -0.565, 0.9), PI),
    );
  const shirt = cloth('#f4f0ea', 1),
    black = cloth('#15121c', 2),
    metal = gold('#c9ccd6'),
    cf = cuffs(shirt, metal);
  const body = torso({
    slim: 0.94,
    shirt,
    vest: black,
    sleeves: 1,
    vee: 0.3,
    deep: 0.48,
    lapel: silk('#2a2236'),
    metal,
    collar: 1,
    bow: silk('#8e0f1f'),
  });
  // capa: por fora preta, por dentro de cetim vermelho
  const geo = (k) => {
    const P = [],
      I = [],
      n = 40,
      r = 12;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= r; j++) {
        const a = mix(-2.2, 2.2, i / n),
          t = j / r,
          R = 0.62 + 0.95 * t * t + 0.06 * sin(a * 6) * t,
          pt = 1 + 0.16 * (abs(a) / 2.2) ** 3;
        P.push(
          -sin(a) * R * 1.02,
          1.78 + t * 1.5 * (1 - 0.25 * cos(a * 0.5)) * pt,
          -cos(a) * R * 0.85 - 0.02 * k,
        );
      }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < r; j++) {
        const q = i * (r + 1) + j;
        k
          ? I.push(q, q + 1, q + r + 1, q + 1, q + r + 2, q + r + 1)
          : I.push(q, q + r + 1, q + 1, q + 1, q + r + 1, q + r + 2);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        P.filter((_, i) => i % 3 < 2),
        2,
      ),
    );
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  };
  const rs = silk('#a3101f');
  rs.side = THREE.DoubleSide;
  body.add(mesh(geo(0), rs));
  const back = cloth('#15121c', 2);
  back.side = THREE.DoubleSide;
  body.add(mesh(geo(1), back));
  const cape = mesh(
    sculpt(
      (x, y, z) =>
        cut(
          egg(x, y - 0.55, z + 0.25, 1.75, 1.75, 0.95) +
            0.05 * sin(atan2(x, z) * 16) * smooth(1.6, 0, y),
          box(x, y, z - 0.9, 3, 3, 1.12, 0.1),
          0.08,
        ),
      [-2, -0.9, -1.4, 2, 2.4, 0.2],
      0.09,
    ),
    back,
  );
  body.add(
    cape,
    at(
      mesh(
        new THREE.OctahedronGeometry(0.13, 2).scale(1, 1.2, 0.6),
        M({ color: '#d0142a', roughness: 0.04, clearcoat: 1, emissive: '#5a0010' }),
      ),
      0,
      1.72,
      0.72,
    ),
  );
  return {
    head: h,
    slim: 0.94,
    body,
    arms: arms({
      upper: (s) => sleeve(UP, 0.35, 0.29, black, 1, s),
      fore: (s) => cf(sleeve(FORE - 0.22, 0.29, 0.215, black, 1, s + 2), FORE - 0.14),
      hand: {
        thin: 0.88,
        skinM: skinM('#cfc8d4'),
        nail: M({ color: '#2a1420', roughness: 0.15, clearcoat: 1 }),
      },
    }),
  };
}
// ===== rainha de copas =====
function queen() {
  const hairM = M({
    color: '#2a1710',
    roughness: 0.45,
    sheen: 0.9,
    sheenColor: '#b0683c',
    sheenRoughness: 0.35,
  });
  const heart = (x, y, r = 1) => {
    x = abs(x / r);
    y = y / r + 0.25;
    return (
      (hypot(max(x - 0.25, 0) * (y > 0.5 ? 1 : 0), 0) * 0 +
        (y + x > 1
          ? hypot(x - 0.25, y - 0.75) - 0.354
          : Math.sqrt(
              min(
                x * x + (y - 1) ** 2,
                (x - 0.5 * max(x + y, 0)) ** 2 + (y - 0.5 * max(x + y, 0)) ** 2,
              ),
            ) * Math.sign(x - y))) *
      r
    );
  };
  const h = face({
    fem: 1,
    jaw: 0.95,
    cheek: 0.02,
    skin: '#9c6244',
    blush: '#b04a3c',
    lip: '#c0142c',
    iris: '#5a3418',
    hairM,
    lid: '#a8364a',
    smile: 1.3,
    paint: (c, x, y, z, s) =>
      c.lerp(
        C('#c0142c'),
        smooth(0.012, -0.012, heart(x - 0.56, y + 0.2, 0.16)) * (z > 0.3 && x > 0 ? 1 : 0),
      ),
  });
  const hair = (x, y, z) => {
    let d = egg(x, y - 0.42, z + 0.2, 0.97, 0.95, 1.0) + strands(x, y, z, 26);
    d = cut(d, egg(x, y + 0.2, z - 1.0, 0.74, 1.05, 0.8), 0.1);
    // caracóis até aos ombros
    const s = abs(x);
    d = U(
      d,
      stick(s, y, z, 0.86, 0.3, -0.25, 1.02, -1.25, 0.1, 0.3, 0.2) +
        0.06 * sin(y * 11 + atan2(s - 0.95, z) * 2),
      0.18,
    );
    return d;
  };
  h.g.add(mesh(sculpt(hair, [-1.5, -1.65, -1.35, 1.5, 1.5, 1.0], 0.055), hairM));
  const metal = gold('#edbb4a'),
    gem = M({
      color: '#d0102c',
      roughness: 0.04,
      clearcoat: 1,
      metalness: 0.1,
      emissive: '#4a0008',
    });
  const crown = G(
    mesh(
      sculpt(
        (x, y, z) => {
          const R = hypot(x, z),
            a = atan2(x, z),
            tip = 0.3 + 0.42 * (0.5 + 0.5 * cos(a * 7)) ** 2.2 + 0.1 * cos(a);
          let d = max(abs(R - 0.8 - y * 0.22) - 0.035, y - tip, -y) * 0.8;
          return U(d, hypot(R - 0.82, y - 0.04) - 0.065, 0.03);
        },
        [-1.15, -0.1, -1.15, 1.15, 0.95, 1.15],
        0.045,
      ),
      metal,
    ),
  );
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    crown.add(
      at(sph(0.075, i % 2 ? metal : gem, 16), sin(a) * 0.98, 0.8 + 0.1 * cos(a), cos(a) * 0.98),
      at(sph(0.06, gem, 14), sin(a + 0.45) * 0.86, 0.13, cos(a + 0.45) * 0.86),
    );
  }
  crown.add(
    at(
      mesh(
        sculpt(
          (x, y, z) => max(heart(x, y, 0.3), abs(z) - 0.05) - 0.025,
          [-0.3, -0.25, -0.1, 0.3, 0.3, 0.1],
          0.028,
        ),
        gem,
      ),
      0,
      0.34,
      0.92,
    ),
  );
  crown.position.set(0, 0.95, -0.08);
  crown.rotation.x = -0.1;
  h.g.add(crown);
  for (const s of [-1, 1])
    h.g.add(
      at(
        mesh(
          sculpt(
            (x, y, z) => max(heart(x, y, 0.2), abs(z) - 0.03) - 0.015,
            [-0.2, -0.16, -0.07, 0.2, 0.2, 0.07],
            0.022,
          ),
          gem,
        ),
        s * 0.98,
        -0.42,
        0.12,
      ),
    );
  const gown = cloth('#a31225', 2.4),
    white = cloth('#f6f1e8', 1),
    black = C('#17131a'),
    cream = C('#f6f1e8');
  const body = torso({
    fem: 1,
    slim: 0.86,
    shirt: white,
    vest: gown,
    sleeves: 1,
    vee: 0.9,
    deep: 0.3,
    metal,
  });
  // gola de arminho, com pintas pretas
  const fur = mesh(
    sculpt(
      (x, y, z) => {
        const a = atan2(x, z);
        return (
          hypot(
            hypot(x / 1.35, z / 0.92) - 0.78,
            (y - 1.75 - 0.22 * cos(a * 2) * 0 + 0.42 * smooth(0, 1, cos(a))) * 0.9,
          ) *
            0.95 -
          0.27 +
          0.02 * wob(x * 9, y * 9, z * 9)
        );
      },
      [-1.6, 0.9, -1.2, 1.6, 2.3, 1.2],
      0.055,
      (x, y, z) => {
        const a = atan2(x / 1.35, z / 0.92) * 2.6,
          b = y * 4.4 + (Math.round(a) % 2) * 0.5;
        return hypot(a - Math.round(a), (b - Math.round(b)) * 0.75) < 0.17 ? black : cream;
      },
    ),
    hide('fur', { vertexColors: true, roughness: 0.95, sheen: 1, sheenColor: '#ffffff' }),
  );
  body.add(
    fur,
    at(
      mesh(
        sculpt(
          (x, y, z) => max(heart(x, y, 0.6), abs(z) - 0.06) - 0.04,
          [-0.5, -0.4, -0.15, 0.5, 0.5, 0.15],
          0.04,
        ),
        gem,
      ),
      0,
      0.62,
      0.95,
    ),
  );
  const fore = (s) => {
    const g = sleeve(FORE - 0.2, 0.28, 0.24, gown, 0.9, s);
    g.add(
      at(
        mesh(
          new THREE.TorusGeometry(0.25, 0.11, 14, 30).rotateX(PI / 2),
          hide('fur', { color: '#f6f1e8', roughness: 0.95 }),
        ),
        0,
        FORE - 0.22,
        0,
      ),
    );
    return g;
  };
  return {
    head: h,
    slim: 0.86,
    body,
    arms: arms({
      upper: (s) =>
        G(
          sleeve(UP, 0.34, 0.28, gown, 0.9, s),
          at(mesh(new THREE.SphereGeometry(0.5, 30, 20).scale(1, 1.05, 1), gown), 0, 0.12, 0),
        ),
      fore,
      hand: {
        thin: 0.84,
        skinM: skinM('#9a6042'),
        nail: M({ color: '#c0142c', roughness: 0.1, clearcoat: 1 }),
      },
    }),
  };
}
// ===== bobo da corte =====
function jester() {
  const hairM = M({ color: '#1a1420', roughness: 0.5 }),
    R1 = C('#b3182a'),
    Y1 = C('#e8b02c'),
    K = C('#1b1722'),
    metal = gold('#f0c04a');
  const h = face({
    skin: '#f1ece6',
    blush: '#e0343c',
    lip: '#c8102a',
    iris: '#2f9c6a',
    jaw: 0.98,
    cheek: 0.05,
    smile: 2.0,
    hairM,
    lid: '#3b6fb0',
    frown: -0.15,
    paint: (c, x, y, z, s) => {
      const d = abs(s - 0.35) * 2.4 + abs(y - 0.1) * 0.95;
      if (z > 0.2) c.lerp(x > 0 ? K : R1, smooth(0.44, 0.4, d) * 0.95);
      return c;
    },
  });
  h.g.add(at(sph(0.17, M({ color: '#d0142a', roughness: 0.18, clearcoat: 1 })), 0, -0.14, 1.1));
  const horn = (x, y, z, s) => {
    let d = 9;
    const P = [
        [0, 0.9, -0.1],
        [0.72, 1.5, -0.05],
        [1.35, 1.35, 0.05],
        [1.6, 0.82, 0.12],
      ],
      r = [0.62, 0.42, 0.24, 0.1];
    for (let i = 0; i < 3; i++)
      d = U(d, stick(x * s, y, z, ...P[i], ...P[i + 1], r[i], r[i + 1]), 0.12);
    return d;
  };
  const mid = (x, y, z) => {
    let d = 9;
    const P = [
        [0, 0.9, -0.15],
        [0, 1.75, -0.3],
        [0, 2.15, 0.15],
        [0, 1.95, 0.66],
      ],
      r = [0.6, 0.38, 0.22, 0.09];
    for (let i = 0; i < 3; i++)
      d = U(d, stick(x, y, z, ...P[i], ...P[i + 1], r[i], r[i + 1]), 0.12);
    return d;
  };
  const hf = (x, y, z) => {
    let d = U(U(horn(x, y, z, 1), horn(x, y, z, -1), 0.1), mid(x, y, z), 0.1);
    d = U(d, egg(x, y - 0.42, z + 0.14, 0.97, 0.95, 1.02), 0.1) + 0.015 * sin(y * 20 + x * 6);
    d = cut(d, egg(x, y + 0.28, z - 0.98, 0.76, 1.0, 0.8), 0.06);
    return cut(d, y + 0.42 + 0.14 * sin(atan2(x, z) * 9), 0.04);
  };
  const hat = mesh(
    sculpt(hf, [-1.85, -0.7, -1.35, 1.85, 2.5, 1.0], 0.065, (x, y, z) =>
      C('#e8b02c')
        .lerp(R1, smooth(-0.03, 0.03, x))
        .lerp(
          K,
          smooth(0.1, 0.02, mid(x, y, z)) * smooth(1.15, 1.35, y) * smooth(0.62, 0.45, abs(x)),
        ),
    ),
    M({ vertexColors: true, roughness: 0.7, bumpMap: T().weave, bumpScale: 1.6, sheen: 0.5 }),
  );
  h.g.add(hat);
  for (const p of [
    [1.62, 0.66, 0.13],
    [-1.62, 0.66, 0.13],
    [0, 1.9, 0.8],
  ])
    h.g.add(
      at(G(sph(0.16, metal), at(sph(0.05, M({ color: '#1a1010' }), 10), 0, -0.12, 0.08)), ...p),
    );
  const ruffG = new THREE.LatheGeometry(
      [
        [0.45, 0],
        [0.8, 0.1],
        [1.12, 0.02],
        [0.8, -0.08],
        [0.45, -0.1],
      ].map((p) => new THREE.Vector2(...p)),
      180,
    ),
    q = ruffG.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const a = atan2(q.getX(i), q.getZ(i)),
      r = hypot(q.getX(i), q.getZ(i));
    q.setY(i, q.getY(i) + sin(a * 18) * 0.13 * (r - 0.4));
  }
  ruffG.computeVertexNormals();
  const vest = M({
    roughness: 0.7,
    sheen: 0.5,
    map: pattern(0.62, 1.1, (g, n) => {
      g.fillStyle = '#e8b02c';
      g.fillRect(0, 0, n, n);
      g.fillStyle = '#b3182a';
      g.beginPath();
      g.moveTo(n / 2, 0);
      g.lineTo(n, n / 2);
      g.lineTo(n / 2, n);
      g.lineTo(0, n / 2);
      g.fill();
      g.strokeStyle = '#1b1722';
      g.lineWidth = 5;
      g.stroke();
    }),
  });
  const body = torso({ shirt: cloth('#1b1722'), vest, sleeves: 1, vee: 1.9, deep: 0.2, metal });
  body.add(
    turn(at(mesh(ruffG, M({ color: '#f6f0e4', roughness: 0.8, side: 2 })), 0, 2.02, 0.02), 0.12),
    turn(
      at(
        mesh(
          new THREE.LatheGeometry(
            [
              [0.5, 0],
              [0.86, -0.06],
              [1.3, -0.2],
            ].map((p) => new THREE.Vector2(...p)),
            60,
          ),
          M({ color: '#1b1722', roughness: 0.8, side: 2 }),
        ),
        0,
        1.98,
        0,
      ),
      0.1,
    ),
  );
  const red = cloth('#b3182a', 2),
    yel = cloth('#e8b02c', 2),
    cf = cuffs(cloth('#f6f0e4'), metal);
  return {
    head: h,
    body,
    arms: arms({
      upper: (s) => G(sleeve(UP, 0.4, 0.33, s > 0 ? yel : red, 1.5, s)),
      fore: (s) => cf(sleeve(FORE - 0.16, 0.33, 0.22, s > 0 ? red : yel, 1.5, s), FORE - 0.1),
      hand: { skinM: M({ color: '#f4efe6', roughness: 0.75, bumpMap: T().weave, bumpScale: 0.6 }) },
    }),
  };
}
// ===== ninja =====
function ninja() {
  const K = C('#1d1f2a'),
    skin = '#d8a077',
    hairM = M({ color: '#16110f', roughness: 0.5 });
  const slit = (y, s) => smooth(0.3, 0.25, abs(y - 0.13 + s * s * 0.08));
  const h = face({
    skin,
    mat: M({ vertexColors: true, roughness: 0.75, bumpMap: T().weave, bumpScale: 1 }),
    blush: '#c27a58',
    lip: '#1d1f2a',
    iris: '#4a2c16',
    hairM,
    lid: '#c08a64',
    frown: 0.35,
    more: (d, x, y, z, s) => {
      const w =
          egg(x, y - 0.2, z + 0.05, 0.93, 1.12, 1.03) - 0.02 + 0.018 * sin(y * 17 + x * 5 + z * 3),
        low = egg(x, y + 0.42, z - 0.14, 0.72, 0.68, 0.84);
      let m = U(
        U(w, low, 0.3),
        stick(x, y, z, 0, -0.6, -0.15, 0, -1.75, -0.3, 0.56, 0.66) + 0.02 * sin(y * 14),
        0.2,
      );
      m = cut(m, egg(s * 0.9, y - 0.13 + s * s * 0.08, z - 1.0, 0.72, 0.27, 0.62), 0.05);
      return min(d, m);
    },
    paint: (c, x, y, z, s) =>
      egg(s * 0.9, y - 0.13 + s * s * 0.08, z - 1.0, 0.72, 0.27, 0.62) < 0.02 ? c : c.copy(K),
  });
  const red = cloth('#b3182a', 1.6),
    steel = M({
      color: '#c8ccd2',
      metalness: 1,
      roughness: 0.28,
      bumpMap: T().scratch,
      bumpScale: 0.3,
    });
  const band = mesh(
    sculpt(
      (x, y, z) =>
        max(
          abs(egg(x, y - 0.2, z + 0.05, 0.97, 1.16, 1.07) - 0.03) - 0.03,
          abs(y - 0.58 - 0.02 * sin(x * 8)) - 0.14,
        ) - 0.01,
      [-1.2, 0.3, -1.3, 1.2, 0.9, 1.2],
      0.045,
    ),
    red,
  );
  const plate = mesh(
    sculpt(
      (x, y, z) =>
        max(
          abs(egg(x, y - 0.2, z + 0.05, 0.97, 1.16, 1.07) - 0.07) - 0.03,
          box(x, y - 0.58, 0, 0.42, 0.13, 1, 0.05),
        ) - 0.012,
      [-0.55, 0.38, 0.6, 0.55, 0.78, 1.3],
      0.03,
    ),
    steel,
  );
  h.g.add(band, plate);
  for (const k of [-1, 1]) {
    const t = tube(
      [
        [0.1 * k, 0.55, -1.1],
        [0.35 * k, 0.3, -1.5],
        [0.7 * k, 0.15 + 0.2 * k, -1.7],
        [1.25 * k, -0.15 + 0.3 * k, -1.6],
      ],
      0.11,
      red,
    );
    t.scale.z = 1;
    h.g.add(t);
  }
  for (const s of [-1, 1])
    h.g.add(at(mesh(new THREE.SphereGeometry(0.035, 12, 8), steel), s * 0.34, 0.58, 1.08));
  const gi = cloth('#23263a', 3),
    gi2 = cloth('#14151f', 2.4),
    body = torso({
      shirt: gi2,
      vest: gi,
      sleeves: 1,
      vee: 0.7,
      deep: 0.5,
      lapel: cloth('#343a5a', 2.4),
      metal: steel,
    });
  body.add(
    at(
      mesh(new THREE.TorusGeometry(0.98, 0.17, 12, 50).rotateX(PI / 2).scale(1, 1, 0.64), red),
      0,
      0.1,
      0,
    ),
  );
  // espada às costas
  const hilt = G(
    mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.15, 16), red),
    at(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 28), gold('#b98a34')), 0, -0.6, 0),
    at(
      mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 2.6, 16),
        M({ color: '#17131a', roughness: 0.25, clearcoat: 1 }),
      ),
      0,
      -1.9,
      0,
    ),
    at(mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.1, 16), gold('#b98a34')), 0, 0.58, 0),
  );
  for (let i = 0; i < 6; i++)
    hilt.add(
      turn(
        at(mesh(new THREE.TorusGeometry(0.105, 0.025, 6, 16), gi2), 0, -0.42 + i * 0.17, 0),
        PI / 2 + 0.4,
      ),
    );
  body.add(turn(at(hilt, 1.25, 2.75, -0.75), 0, 0, -0.62));
  const wrap = hide('wrap', { color: '#4a5070', roughness: 0.9, bumpScale: 4 });
  return {
    head: h,
    body,
    arms: arms({
      upper: (s) => sleeve(UP, 0.4, 0.34, gi, 1.2, s),
      fore: (s) =>
        G(
          sleeve(FORE, 0.3, 0.2, wrap, 0.6, s),
          at(mesh(new THREE.SphereGeometry(0.35, 24, 16), gi), 0, 0, 0),
        ),
      hand: { skinM: skinM('#d39a72'), nail: M({ color: '#e8c0a0', roughness: 0.4 }) },
    }),
  };
}
// ===== extraterrestre =====
function alien() {
  const A = C('#7fb86a'),
    D = C('#3f7a4c'),
    L = C('#c6e59a'),
    c = C();
  const f = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 0.55, z + 0.15, 1.12, 1.02, 1.12);
    d = U(d, egg(x, y + 0.35, z - 0.2, 0.56, 0.72, 0.58), 0.55);
    d = cut(
      d,
      egg(
        (s - 0.45) * 0.92 + (y - 0.1) * 0.36,
        (y - 0.1) * 0.92 - (s - 0.45) * 0.36,
        z - 0.88,
        0.36,
        0.25,
        0.3,
      ),
      0.1,
    );
    d = cut(d, ball(s - 0.05, y + 0.36, z - 0.79, 0.028), 0.04);
    d = cut(d, egg(x, y + 0.63 - x * x * 0.5, z - 0.74, 0.2, 0.014, 0.14), 0.03);
    d = U(d, stick(x, y, z, 0, 0.5, 0.95, 0, 1.45, 0.3, 0.03, 0.05), 0.2);
    for (const k of [0.3, 0.62])
      d = U(d, stick(s, y, z, k, 0.85, 0.8, k * 1.2, 1.35, 0.1, 0.02, 0.045), 0.16);
    return U(d, stick(x, y, z, 0, -0.6, -0.15, 0, -1.8, -0.3, 0.3, 0.34), 0.25);
  };
  const skin = M({
    vertexColors: true,
    roughness: 0.32,
    bumpMap: T().pores,
    bumpScale: 1,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
    sheen: 0.6,
    sheenColor: '#d6ff9a',
  });
  const g = G(
    mesh(
      sculpt(f, [-1.35, -1.9, -1.45, 1.35, 1.75, 1.25], 0.055, (x, y, z) =>
        c
          .copy(A)
          .lerp(
            D,
            clamp(
              0.5 * smooth(0.9, 1.5, y) + 0.45 * smooth(0.2, 0.9, wob(x * 4, y * 4, z * 4) + 0.3),
            ),
          )
          .lerp(L, 0.6 * smooth(0.1, -0.5, y) * smooth(0, 0.5, z)),
      ),
      skin,
    ),
  );
  const black = M({ color: '#07090c', roughness: 0.03, clearcoat: 1, metalness: 0.2 }),
    eyes = [];
  for (const s of [-1, 1]) {
    const e = G(mesh(new THREE.SphereGeometry(1, 36, 26).scale(0.335, 0.235, 0.2), black));
    e.children[0].rotation.z = s * 0.38;
    e.position.set(s * 0.45, 0.1, 0.72);
    e.rotation.y = s * 0.34;
    e.userData.home = [0.45, 0.1];
    eyes.push(e);
    g.add(
      e,
      tube(
        [
          [s * 0.5, 1.35, 0],
          [s * 0.75, 1.75, 0.1],
          [s * 0.95, 2.0, 0.28],
        ],
        0.03,
        M({ color: '#5f9a58', roughness: 0.4 }),
      ),
      at(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 20, 14),
          new THREE.MeshStandardMaterial({
            color: '#1a3010',
            emissive: '#a8ff4a',
            emissiveIntensity: 1.3,
          }),
        ),
        s * 0.97,
        2.04,
        0.32,
      ),
    );
  }
  const suit = M({
      color: '#aab4c8',
      metalness: 0.85,
      roughness: 0.36,
      bumpMap: T().satin,
      bumpScale: 1.2,
    }),
    navy = cloth('#23305a', 2),
    metal = gold('#d8dde6'),
    glow = new THREE.MeshStandardMaterial({
      color: '#102008',
      emissive: '#a8ff4a',
      emissiveIntensity: 1.3,
    });
  const body = torso({
    slim: 0.88,
    shirt: navy,
    vest: suit,
    sleeves: 1,
    vee: 1.0,
    deep: 0.5,
    metal,
  });
  body.add(
    turn(at(mesh(new THREE.TorusGeometry(0.56, 0.12, 16, 44), suit), 0, 2.08, -0.05), PI / 2 + 0.1),
    turn(
      at(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 10, 44), glow), 0, 2.18, -0.05),
      PI / 2 + 0.1,
    ),
    at(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.1, 30).rotateX(PI / 2), metal), 0, 0.62, 0.84),
    at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), glow), 0, 0.62, 0.87),
  );
  const ring = (g, y, r) => (
    g.add(turn(at(new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 30), glow), 0, y, 0), PI / 2)),
    g
  );
  return {
    head: { g, eyes, lids: [], brows: [] },
    slim: 0.88,
    body,
    arms: arms({
      upper: (s) => ring(sleeve(UP, 0.31, 0.25, suit, 0.7, s), 0.95, 0.31),
      fore: (s) =>
        ring(ring(sleeve(FORE - 0.1, 0.25, 0.22, suit, 0.7, s), FORE - 0.14, 0.235), 0.7, 0.265),
      hand: {
        thin: 0.78,
        skinM: M({ color: '#84bb6c', roughness: 0.34, clearcoat: 0.5, bumpMap: T().pores }),
      },
    }),
  };
}
// ===== gato =====
function cat() {
  const O = C('#d9822e'),
    W = C('#fbf0dc'),
    S = C('#8c4310'),
    P = C('#e8948c'),
    c = C();
  const f = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 0.18, z + 0.05, 1.02, 0.9, 0.92);
    d = U(d, ball(s - 0.55, y + 0.22, z - 0.25, 0.42), 0.3);
    d = cut(d, egg(s - 0.4, y - 0.2, z - 0.96, 0.26, 0.22, 0.26), 0.12);
    d = U(d, egg(s - 0.17, y + 0.26, z - 0.82, 0.23, 0.17, 0.22), 0.08);
    d = U(d, egg(x, y + 0.5, z - 0.68, 0.17, 0.13, 0.18), 0.08);
    d = U(d, stick(x, y, z, 0, 0.35, 0.78, 0, 0.0, 0.94, 0.12, 0.1), 0.16);
    d = cut(d, stick(s, y, z, 0, -0.2, 1.06, 0.16, -0.42, 1.0, 0.012), 0.03);
    // orelhas ocas
    const ear = stick(s, y, z, 0.6, 0.7, -0.02, 0.86, 1.5, -0.02, 0.36, 0.05);
    d = U(
      d,
      cut(
        max(ear, abs(z + 0.02) - 0.16),
        stick(s, y, z, 0.62, 0.72, 0.2, 0.84, 1.4, 0.14, 0.22, 0.03),
        0.04,
      ),
      0.12,
    );
    d = U(d, stick(x, y, z, 0, -0.5, -0.2, 0, -1.8, -0.3, 0.45, 0.6), 0.25);
    return d + 0.012 * sin(x * 33 + sin(y * 15)) * smooth(0.7, 0.2, z);
  };
  const tint = (x, y, z) => {
    const s = abs(x);
    c.copy(O);
    c.lerp(
      S,
      0.85 *
        smooth(0.25, 0.55, sin(atan2(s, y + 0.3) * 13 + z * 3)) *
        max(smooth(0.5, 0.75, y), smooth(0.55, 0.8, s) * smooth(-0.6, -0.2, y)),
    );
    c.lerp(
      W,
      max(
        smooth(0.1, -0.04, hypot(s - 0.14, (y + 0.32) * 0.85, 0) - 0.3) * smooth(0.4, 0.6, z),
        smooth(-0.55, -0.75, y) * smooth(-0.2, 0.3, z),
      ),
    );
    c.lerp(
      P,
      smooth(0.28, 0.1, hypot(s - 0.72, (y - 1.0) * 0.5)) *
        smooth(-0.02, 0.06, z) *
        (y > 0.66 ? 1 : 0),
    );
    return c;
  };
  const fur = hide('fur', {
    vertexColors: true,
    roughness: 0.85,
    bumpScale: 3,
    sheen: 0.8,
    sheenColor: '#ffd9a0',
    sheenRoughness: 0.5,
  });
  const h = gaze(G(mesh(sculpt(f, [-1.3, -1.9, -1.1, 1.3, 1.65, 1.25], 0.05, tint), fur)), {
    iris: '#7ac23a',
    slit: 1,
    white: '#d9f08a',
    lid: '#c8742a',
    eyeAt: [0.385, 0.2, 0.7, 0.245],
  });
  h.g.add(
    at(
      mesh(
        sculpt(
          (x, y, z) => egg(x, y + 0.4 * abs(x), z, 0.13, 0.08, 0.08),
          [-0.18, -0.16, -0.12, 0.18, 0.12, 0.12],
          0.022,
        ),
        M({ color: '#d8626a', roughness: 0.25, clearcoat: 0.8 }),
      ),
      0,
      -0.1,
      1.06,
    ),
  );
  const wh = M({ color: '#fffaf0', roughness: 0.4 });
  for (const s of [-1, 1])
    for (const k of [-1, 0, 1])
      h.g.add(
        tube(
          [
            [s * 0.26, -0.26 + k * 0.05, 0.98],
            [s * 0.8, -0.22 + k * 0.14, 1.02],
            [s * 1.45, -0.3 + k * 0.27, 0.72],
          ],
          0.011,
          wh,
        ),
      );
  const shirt = cloth('#f3ead9', 1.2),
    metal = gold(),
    cf = cuffs(shirt, metal),
    blue = cloth('#1d4a7a', 2.4);
  const body = torso({ shirt, vest: blue, lapel: silk('#123050'), metal, collar: 1 });
  // guizo ao pescoço e cauda
  body.add(
    turn(
      at(mesh(new THREE.TorusGeometry(0.56, 0.08, 12, 44), cloth('#b3182a')), 0, 2.1, 0.02),
      PI / 2 + 0.25,
    ),
    at(
      G(
        sph(0.19, metal),
        turn(mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 30), metal), PI / 2),
        at(
          mesh(new THREE.CapsuleGeometry(0.025, 0.1, 4, 8), M({ color: '#1a1010' })),
          0,
          -0.1,
          0.16,
        ),
      ),
      0,
      1.82,
      0.66,
    ),
  );
  const tail = mesh(
    sculpt(
      (x, y, z) => {
        let d = 9;
        const q = [
          [1.0, -0.4, -0.9],
          [1.9, 0.2, -1.1],
          [2.15, 1.2, -1.1],
          [1.8, 2.0, -1.0],
          [2.05, 2.6, -0.95],
        ];
        for (let i = 0; i < 4; i++) d = U(d, stick(x, y, z, ...q[i], ...q[i + 1], 0.2), 0.15);
        return d;
      },
      [0.7, -0.7, -1.4, 2.5, 2.95, -0.65],
      0.07,
      (x, y) => (y > 2.35 ? W : sin(y * 9) > 0.35 ? S : O),
    ),
    fur,
  );
  body.add(tail);
  const paw = hide('fur', {
    color: '#e09a4c',
    roughness: 0.85,
    bumpScale: 2.5,
    sheen: 0.8,
    sheenColor: '#ffd9a0',
  });
  return {
    head: h,
    body,
    arms: arms({
      upper: (s) => sleeve(UP, 0.38, 0.32, shirt, 1, s),
      fore: (s) => cf(sleeve(FORE - 0.12, 0.32, 0.22, shirt, 1, s + 2), FORE - 0.12),
      hand: { thin: 1.16, skinM: paw, claw: 1, nail: M({ color: '#f6efe0', roughness: 0.3 }) },
    }),
  };
}
// ===== cowboy =====
function cowboy() {
  const hairM = M({
    color: '#b98a4a',
    roughness: 0.55,
    sheen: 0.8,
    sheenColor: '#ffe0a0',
    sheenRoughness: 0.4,
  });
  const h = face({
    skin: '#d99a72',
    blush: '#c05c40',
    lip: '#a85c4a',
    iris: '#4a86b8',
    jaw: 1.14,
    stubble: 0.4,
    hairM,
    lid: '#c4835e',
    frown: 0.08,
  });
  const tache = (x, y, z) => {
    const s = abs(x);
    let d = stick(s, y, z, 0.03, -0.37, 1.0, 0.24, -0.43, 0.93, 0.1, 0.09);
    d = U(d, stick(s, y, z, 0.24, -0.43, 0.93, 0.44, -0.78, 0.8, 0.085, 0.06), 0.06);
    return (
      U(d, stick(s, y, z, 0.44, -0.78, 0.8, 0.6, -0.7, 0.7, 0.05, 0.02), 0.05) +
      0.014 * sin(s * 62 + y * 26)
    );
  };
  h.g.add(
    mesh(sculpt(slick({ line: 0.1 }), HL, 0.06), hairM),
    mesh(sculpt(tache, [-0.75, -1.0, 0.5, 0.75, -0.18, 1.2], 0.03), hairM),
  );
  const felt = cloth('#8a5a32', 2.4),
    hf = (x, y, z) => {
      const R = hypot(x, z * 0.94),
        t = clamp(y / 1.15);
      let d = (hypot(x / mix(1, 0.8, t), z / mix(1.04, 0.94, t)) - 0.95) * 0.8;
      d = max(d, y - 1.15 + 0.05 * sin(z * 2), -y - 0.02);
      d = U(d, d, 0.01) - 0.03;
      d = cut(d, egg(x, y - 1.22, z - 0.05, 0.22, 0.32, 0.8), 0.18);
      for (const s of [-1, 1])
        d = cut(d, egg(x - s * 0.74, y - 0.9, z - 0.75, 0.3, 0.42, 0.34), 0.2);
      d = cut(d, egg(x, y + 0.15, z, 0.9, 0.6, 0.94), 0.03);
      const b = max(
        abs(
          y -
            0.02 -
            0.3 * smooth(0.9, 1.9, abs(x)) * (abs(x) - 0.8) * 1.6 +
            0.16 * smooth(0.9, 1.7, abs(z)),
        ) *
          0.85 -
          0.05,
        hypot(x / 1.92, z / 1.6) * 1.7 - 1.7,
        0.9 - R,
      );
      return U(d, b, 0.08);
    };
  const metal = gold('#d9b25a'),
    hat = G(
      mesh(sculpt(hf, [-2.1, -0.4, -1.8, 2.1, 1.4, 1.8], 0.07), felt),
      at(
        mesh(
          new THREE.TorusGeometry(0.985, 0.075, 10, 50).rotateX(PI / 2).scale(1, 1.3, 1.04),
          M({ color: '#2a1710', roughness: 0.4, clearcoat: 0.4 }),
        ),
        0,
        0.17,
        0,
      ),
      at(mesh(new THREE.BoxGeometry(0.22, 0.2, 0.05), metal), 0, 0.17, 1.1),
    );
  hat.position.set(0, 0.68, -0.1);
  hat.rotation.x = -0.1;
  h.g.add(hat);
  h.hat = hat;
  const denim = cloth('#3f6a94', 2.4),
    leather = M({
      color: '#6a3a1c',
      roughness: 0.48,
      bumpMap: T().pores,
      bumpScale: 3,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
    }),
    cf = cuffs(denim, metal);
  const body = torso({ shirt: denim, vest: leather, vee: 0.2, deep: 0.55, metal });
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5 + PI / 2,
      r = i % 2 ? 0.1 : 0.23;
    star[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r);
  }
  body.add(
    turn(
      at(
        mesh(
          new THREE.ExtrudeGeometry(star, {
            depth: 0.03,
            bevelSize: 0.02,
            bevelThickness: 0.025,
            bevelSegments: 2,
          }),
          metal,
        ),
        0.74,
        1.12,
        0.72,
      ),
      -0.1,
      0.35,
    ),
  );
  body.add(
    mesh(
      sculpt(
        (x, y, z) => {
          const a = atan2(x, z);
          let d =
            hypot(hypot(x, z * 1.1) - 0.6, (y - 2.02) * 0.8) - 0.16 + 0.03 * sin(a * 13 + y * 9);
          const k = smooth(1.95, 0.95, y);
          d = U(
            d,
            max(
              abs(z - 0.74 - 0.08 * sin(x * 9)) - 0.05,
              abs(x) - 0.62 * (1 - k),
              y - 2.0,
              1.0 - y,
            ),
            0.12,
          );
          return d;
        },
        [-0.95, 0.85, -0.85, 0.95, 2.35, 1.0],
        0.045,
        null,
      ),
      M({
        roughness: 0.8,
        map: pattern(0.3, 0.3, (g, n) => {
          g.fillStyle = '#b3182a';
          g.fillRect(0, 0, n, n);
          g.fillStyle = '#f6eee0';
          for (const [x, y] of [
            [0.25, 0.25],
            [0.75, 0.75],
          ]) {
            g.beginPath();
            g.arc(x * n, y * n, n * 0.1, 0, 7);
            g.fill();
          }
        }),
      }),
    ),
  );
  return {
    head: h,
    body,
    arms: arms({
      upper: (s) => sleeve(UP, 0.4, 0.33, denim, 1.1, s),
      fore: (s) => cf(sleeve(FORE - 0.12, 0.33, 0.23, denim, 1.1, s + 2), FORE - 0.12),
      hand: { thin: 1.05, skinM: skinM('#d49469'), nail: M({ color: '#ecc0a0', roughness: 0.4 }) },
    }),
  };
}
// ===== múmia =====
function mummy() {
  const A = C('#d8c9a0'),
    D = C('#6a5636'),
    K = C('#140e0a'),
    c = C();
  // faixas enroladas: degraus inclinados
  const wraps = (x, y, z, n = 5.2, k = 0.035) => {
    const t = y * n + 0.55 * sin(atan2(x, z) * 1 + y * 0.8) + 0.3 * x,
      f = t - Math.floor(t);
    return -k * f;
  };
  const f = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 0.34, z + 0.1, 0.9, 0.95, 0.98);
    d = U(d, egg(x, y + 0.42, z - 0.1, 0.64, 0.66, 0.68), 0.4);
    d = U(d, stick(x, y, z, 0, 0.2, 0.86, 0, -0.14, 0.98, 0.07, 0.12), 0.16);
    d = U(d, stick(x, y, z, 0, -0.5, -0.18, 0, -1.8, -0.32, 0.46, 0.55), 0.2) + wraps(x, y, z);
    d = cut(d, box(s - 0.34, y - 0.12, z - 0.98, 0.24, 0.13, 0.36, 0.1), 0.05);
    return cut(d, egg(x, y + 0.52, z - 0.92, 0.26, 0.055, 0.24), 0.05);
  };
  const tint = (x, y, z) => {
    const s = abs(x),
      t = y * 5.2 + 0.55 * sin(atan2(x, z) + y * 0.8) + 0.3 * x;
    c.copy(A).lerp(
      D,
      clamp(0.75 * smooth(0.16, 0, t - Math.floor(t)) + 0.35 * wob(x * 4, y * 4, z * 4) + 0.1),
    );
    const in1 = box(s - 0.34, y - 0.12, z - 0.98, 0.24, 0.13, 0.36, 0.1),
      in2 = egg(x, y + 0.52, z - 0.92, 0.26, 0.055, 0.24);
    return c.lerp(K, smooth(0.03, -0.0, min(in1, in2)));
  };
  const linen = hide('wrap', { vertexColors: true, roughness: 0.95, bumpScale: 1.2 }),
    strip = M({ color: '#cbb98c', roughness: 0.95, bumpMap: B().wrap, bumpScale: 2, side: 2 });
  const g = G(mesh(sculpt(f, [-1.1, -1.95, -1.25, 1.1, 1.45, 1.3], 0.042, tint), linen)),
    eyes = [],
    glow = new THREE.MeshStandardMaterial({
      color: '#000',
      emissive: '#ffb21a',
      emissiveIntensity: 2,
    });
  for (const s of [-1, 1]) {
    const e = at(
      G(new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), glow)),
      s * 0.34,
      0.12,
      0.68,
    );
    e.userData.home = [0.34, 0.12];
    eyes.push(e);
    g.add(e);
  }
  const rag = (pts, w) => {
    const cur = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))),
      P = [],
      I = [],
      n = 24;
    for (let i = 0; i <= n; i++) {
      const p = cur.getPoint(i / n);
      P.push(p.x - w / 2, p.y, p.z, p.x + w / 2, p.y + 0.02, p.z + 0.03);
      if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    q.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        P.filter((_, i) => i % 3 < 2),
        2,
      ),
    );
    q.setIndex(I);
    q.computeVertexNormals();
    return mesh(q, strip);
  };
  g.add(
    rag(
      [
        [0.72, 0.5, 0.55],
        [0.95, 0.1, 0.62],
        [0.9, -0.5, 0.55],
        [1.08, -1.05, 0.7],
      ],
      0.17,
    ),
    rag(
      [
        [-0.5, -0.6, 0.55],
        [-0.66, -1.0, 0.72],
        [-0.6, -1.5, 0.78],
      ],
      0.15,
    ),
  );
  const bodyF = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 1.05, z, 1.28, 1.15, 0.74);
    d = U(d, egg(x, y + 0.35, z, 0.98, 1.1, 0.62), 0.5);
    d = U(d, stick(s, y, z, 0.3, 1.95, -0.1, 1.32, 1.68, -0.05, 0.32, 0.42), 0.3);
    return d + wraps(x * 0.7, y, z, 3.4, 0.055);
  };
  const body = G(
    mesh(
      sculpt(bodyF, [-2, -0.9, -1.1, 2, 2.6, 1.25], 0.06, (x, y, z) => {
        const t = y * 3.4 + 0.55 * sin(atan2(x * 0.7, z) + y * 0.8) + 0.21 * x;
        return c
          .copy(A)
          .lerp(
            D,
            clamp(
              0.75 * smooth(0.14, 0, t - Math.floor(t)) + 0.3 * wob(x * 3, y * 3, z * 3) + 0.08,
            ),
          );
      }),
      linen,
    ),
  );
  // colar egípcio
  const metal = gold('#e0a93a'),
    prof = [],
    lg = [];
  for (let i = 0; i <= 14; i++)
    prof.push(
      new THREE.Vector2(
        0.46 + 0.76 * (i / 14),
        2.24 - 0.72 * (i / 14) ** 0.9 + 0.03 * abs(sin((i / 14) * PI * 5)),
      ),
    );
  const ng = new THREE.LatheGeometry(prof, 90),
    np = ng.attributes.position;
  for (let i = 0; i < np.count; i++) {
    const R = hypot(np.getX(i), np.getZ(i)),
      f = smooth(0, 1, np.getZ(i) / R);
    np.setXYZ(
      i,
      np.getX(i) * 1.16,
      np.getY(i) - 0.5 * (R - 0.46) * f,
      np.getZ(i) * (0.86 + 0.16 * f),
    );
  }
  ng.computeVertexNormals();
  const neckl = mesh(
    ng,
    M({
      side: 2,
      metalness: 0.55,
      roughness: 0.3,
      clearcoat: 0.6,
      map: pattern(1, 1, (g, n) => {
        g.fillStyle = '#e0a93a';
        g.fillRect(0, 0, n, n);
        ['#1f5fa8', '#a8301c', '#18a0a8', '#a8301c', '#1f5fa8'].forEach((c, k) => {
          g.fillStyle = c;
          for (let q = 0; q < 2; q++) g.fillRect(q * 128 + 12, k * 51 + 9, 104, 33);
        });
      }),
    }),
  );
  neckl.material.map.repeat.set(36, 1);
  body.add(
    neckl,
    at(
      mesh(
        sculpt(
          (x, y, z) => U(egg(x, y, z, 0.17, 0.22, 0.1), ball(x, y - 0.24, z, 0.09), 0.03),
          [-0.25, -0.3, -0.16, 0.25, 0.4, 0.16],
          0.03,
        ),
        M({ color: '#18a0a8', roughness: 0.1, clearcoat: 1 }),
      ),
      0,
      1.12,
      1.16,
    ),
  );
  const band = (L, a, b, s) => {
    const g = sleeve(
      L,
      a,
      b,
      hide('wrap', { color: '#d3c398', roughness: 0.95, bumpScale: 6 }),
      1,
      s,
    );
    g.children[0].geometry = sculpt(
      (x, y, z) => hypot(x, z) - mix(a, b, clamp(y / L)) * 1.03 + wraps(x, y + s, z, 4.6, 0.045),
      [-0.55, -0.02, -0.55, 0.55, L + 0.02, 0.55],
      0.05,
      (x, y, z) => {
        const t = (y + s) * 4.6 + 0.55 * sin(atan2(x, z) + (y + s) * 0.8) + 0.3 * x;
        return c.copy(A).lerp(D, 0.7 * smooth(0.16, 0, t - Math.floor(t)) + 0.08);
      },
    );
    g.children[0].material = linen;
    return g;
  };
  return {
    head: { g, eyes, lids: [], brows: [] },
    body,
    arms: arms({
      upper: (s) => band(UP, 0.37, 0.31, s),
      fore: (s) => {
        const q = band(FORE, 0.31, 0.2, s + 2);
        q.add(
          turn(
            at(
              mesh(new THREE.TorusGeometry(0.245, 0.06, 12, 30).scale(1, 1, 2), metal),
              0,
              FORE - 0.28,
              0,
            ),
            PI / 2,
          ),
        );
        return q;
      },
      hand: {
        thin: 1.04,
        skinM: hide('wrap', { color: '#d3c398', roughness: 0.95, bumpScale: 4 }),
      },
    }),
  };
}
// ===== dragão =====
function dragon() {
  const A = C('#a8201c'),
    D = C('#4a0c14'),
    Y = C('#e8a23c'),
    c = C();
  const f = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 0.3, z + 0.15, 0.86, 0.82, 0.95);
    // focinho
    d = U(
      d,
      box(
        x,
        y + 0.08 + (z - 0.8) * 0.1,
        z - 0.85,
        mix(0.5, 0.36, clamp((z - 0.4) / 1)),
        0.24,
        0.62,
        0.2,
      ),
      0.3,
    );
    d = U(d, ball(s - 0.2, y - 0.1, z - 1.36, 0.14), 0.1);
    d = cut(d, egg(s - 0.22, y - 0.14, z - 1.5, 0.06, 0.05, 0.12), 0.04);
    d = U(d, stick(s, y, z, 0.24, 0.42, 0.78, 0.74, 0.62, 0.3, 0.1, 0.14), 0.12);
    d = cut(d, egg(s - 0.47, y - 0.22, z - 0.76, 0.2, 0.17, 0.22), 0.08);
    d = U(d, stick(s, y, z, 0.7, -0.15, 0.1, 1.0, -0.35, -0.35, 0.2, 0.02), 0.15);
    d = U(d, stick(s, y, z, 0.75, 0.2, 0, 1.2, 0.25, -0.5, 0.16, 0.02), 0.12);
    for (let i = 0; i < 4; i++)
      d = U(
        d,
        stick(
          x,
          y,
          z,
          0,
          0.95 - i * 0.05,
          0.25 - i * 0.4,
          0,
          1.32 - i * 0.1,
          -0.05 - i * 0.45,
          0.1,
          0.015,
        ),
        0.08,
      );
    return U(d, stick(x, y, z, 0, -0.2, -0.3, 0, -1.8, -0.3, 0.5, 0.58), 0.3);
  };
  const tint = (x, y, z) =>
    c
      .copy(A)
      .lerp(
        D,
        clamp(0.8 * smooth(0.5, 1.1, y) + 0.4 * smooth(0.1, 0.8, wob(x * 5, y * 5, z * 5) + 0.2)),
      )
      .lerp(
        Y,
        max(
          smooth(-0.35, -0.6, y) * smooth(0.0, 0.3, z),
          0.5 * smooth(0.12, 0.0, hypot(abs(x) - 0.47, y - 0.22, 0) - 0.18) * smooth(0.4, 0.7, z),
        ),
      );
  const sk = hide('scale', {
    vertexColors: true,
    roughness: 0.42,
    bumpScale: 1.6,
    clearcoat: 0.45,
    clearcoatRoughness: 0.35,
  });
  const h = gaze(G(mesh(sculpt(f, [-1.35, -1.9, -1.9, 1.35, 1.5, 1.65], 0.052, tint), sk)), {
    iris: '#ff9a14',
    slit: 1,
    white: '#ffc83a',
    lid: '#7c1418',
    eyeAt: [0.455, 0.22, 0.6, 0.19],
  });
  const horn = M({ color: '#e6d3a6', roughness: 0.4, clearcoat: 0.5 }),
    tooth = M({ color: '#fff6e0', roughness: 0.25, clearcoat: 1 });
  for (const s of [-1, 1]) {
    h.g.add(
      mesh(
        sculpt(
          (x, y, z) => {
            let d = 9;
            const P = [
                [0.45, 0.85, -0.25],
                [0.85, 1.45, -0.6],
                [0.95, 2.0, -0.45],
                [0.8, 2.4, -0.05],
              ],
              r = [0.2, 0.15, 0.09, 0.015];
            for (let i = 0; i < 3; i++)
              d = U(d, stick(x * s, y, z, ...P[i], ...P[i + 1], r[i], r[i + 1]), 0.06);
            return d + 0.014 * sin(y * 26);
          },
          s > 0 ? [0.1, 0.5, -0.95, 1.25, 2.5, 0.15] : [-1.25, 0.5, -0.95, -0.1, 2.5, 0.15],
          0.045,
        ),
        horn,
      ),
    );
    for (const [x, z, l] of [
      [0.3, 1.25, 0.2],
      [0.36, 0.98, 0.14],
      [0.16, 1.4, 0.13],
    ])
      h.g.add(
        turn(at(mesh(new THREE.ConeGeometry(0.05, l, 10), tooth), s * x, -0.32 - l * 0.3, z), PI),
      );
  }
  const jawM = mesh(
    sculpt(
      (x, y, z) => {
        let d = box(x, y + 0.02, z - 0.62, mix(0.48, 0.28, clamp(z / 1.3)), 0.1, 0.66, 0.1);
        d = U(d, egg(x, y + 0.08, z - 0.1, 0.5, 0.26, 0.5), 0.2);
        return d;
      },
      [-0.7, -0.4, -0.5, 0.7, 0.3, 1.45],
      0.05,
      (x, y) => c.copy(Y).lerp(A, smooth(-0.1, 0.05, y)),
    ),
    sk,
  );
  const jaw = at(G(jawM), 0, -0.44, 0.02);
  for (const s of [-1, 1])
    jaw.add(at(mesh(new THREE.ConeGeometry(0.045, 0.16, 10), tooth), s * 0.22, 0.14, 1.12));
  h.g.add(jaw);
  h.jaw = jaw;
  const shirt = cloth('#1d1820', 1.4),
    metal = gold('#e6b94e'),
    coat = cloth('#15121a', 2.4);
  const body = torso({
      shirt,
      vest: coat,
      sleeves: 1,
      vee: 0.3,
      deep: 0.55,
      lapel: silk('#c9962f'),
      metal,
      collar: 1,
      bow: silk('#c9962f'),
    }),
    cf = cuffs(shirt, metal);
  // asas de pele, abertas atrás
  const wing = (s) => {
    const P = [],
      I = [],
      U2 = [],
      n = 30,
      r = 10,
      bone = [
        [0.5, 1.2],
        [1.5, 2.6],
        [2.9, 3.1],
        [3.3, 1.5],
        [2.7, 0.2],
        [1.3, -0.4],
        [0.6, 0.1],
      ];
    const sp = new THREE.SplineCurve(bone.map((p) => new THREE.Vector2(...p)));
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        e = sp.getPoint(t),
        scal = t > 0.4 ? 0.22 * abs(sin((t - 0.4) * PI * 5)) : 0;
      for (let j = 0; j <= r; j++) {
        const k = j / r,
          x = mix(0.5, e.x, k * (1 - scal)),
          y = mix(1.1, e.y, k * (1 - scal));
        P.push(s * x, y, -0.9 - 0.25 * sin(k * PI) - 0.12 * sin(t * 20) * k);
        U2.push(x, y);
      }
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < r; j++) {
        const q = i * (r + 1) + j;
        I.push(q, q + 1, q + r + 1, q + 1, q + r + 2, q + r + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    return G(
      mesh(g, M({ color: '#7c1a1c', roughness: 0.55, side: 2, bumpMap: T().pores, bumpScale: 2 })),
      ...[
        [1.5, 2.6, 2.9, 3.1],
        [0.5, 1.2, 1.5, 2.6],
        [1.5, 2.6, 3.0, 1.1],
        [1.5, 2.6, 2.1, 0.3],
      ].map(([a, b, x, y], i) =>
        tube(
          [
            [s * a, b, -0.95],
            [s * ((a + x) / 2), (b + y) / 2 + 0.05, -1.05],
            [s * x, y, -0.95],
          ],
          i < 2 ? 0.085 : 0.045,
          M({ color: '#5a0f14', roughness: 0.4, clearcoat: 0.5 }),
        ),
      ),
    );
  };
  const wings = [wing(-1), wing(1)];
  body.add(...wings);
  return {
    head: h,
    body,
    wings,
    arms: arms({
      upper: (s) => sleeve(UP, 0.39, 0.32, coat, 1, s),
      fore: (s) => cf(sleeve(FORE - 0.22, 0.32, 0.225, coat, 1, s + 2), FORE - 0.14),
      hand: {
        thin: 1.06,
        claw: 1,
        skinM: hide('scale', { color: '#a8201c', roughness: 0.42, bumpScale: 3, clearcoat: 0.4 }),
        nail: M({ color: '#1c1410', roughness: 0.2, clearcoat: 1 }),
      },
    }),
  };
}

export const MORE = [
  {
    id: 'diva',
    name: 'Diva do casino',
    about: 'Vestido de gala, luvas compridas e diamantes. As cartas abrem-se como uma rosa.',
    make: diva,
    glow: '#ff9ac0',
  },
  {
    id: 'pirata',
    name: 'Pirata',
    about:
      'Atira as cartas com força, vira a tua como quem lança uma moeda e baralha numa roda de leme.',
    make: pirate,
  },
  {
    id: 'vampiro',
    name: 'Vampiro',
    about: 'Abre a capa para cumprimentar. As cartas voam como morcegos.',
    make: vampire,
    glow: '#ff4a5a',
  },
  {
    id: 'rainha',
    name: 'Rainha de Copas',
    about: 'Bate palmas e a carta vira-se sozinha. Baralha com dois leques.',
    make: queen,
  },
  {
    id: 'bobo',
    name: 'Bobo da corte',
    about: 'Salta, faz girar a carta no ar e baralha em malabarismo.',
    make: jester,
  },
  {
    id: 'ninja',
    name: 'Ninja',
    about: 'Aparece no meio de fumo, lança as cartas com as duas mãos e baralha em estrelas.',
    make: ninja,
    speed: 1.25,
  },
  {
    id: 'alien',
    name: 'Alien',
    about:
      'Sobe a flutuar. As cartas somem-se e aparecem no teu lugar, e baralha num planeta de cartas.',
    make: alien,
    magic: 1,
    glow: '#a8ff4a',
  },
  {
    id: 'gato',
    name: 'Gato',
    about: 'Empurra as cartas com a pata, lambe-se e mistura tudo em cima da mesa.',
    make: cat,
  },
  {
    id: 'cowboy',
    name: 'Cowboy',
    about: 'Saca as cartas da anca, vira-as a tiro de dedo e baralha com um laço.',
    make: cowboy,
  },
  {
    id: 'mumia',
    name: 'Múmia',
    about: 'As cartas sobem de dentro da mesa. Baralha a montar uma pirâmide.',
    make: mummy,
    magic: 1,
    glow: '#ffc04a',
  },
  {
    id: 'dragao',
    name: 'Dragão',
    about: 'Ruge e cospe fogo. O sopro leva as cartas e um tornado baralha-as.',
    make: dragon,
    magic: 1,
    glow: '#ff7a2a',
  },
];
