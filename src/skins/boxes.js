// As loot boxes em 3D: uma por tipo. Cada modelo devolve { g, open(u, t), lum } e abre com u de 0 a 1.
import * as THREE from '../../assets/three.js';
import { G, M, at, gold, mesh, silk, sph } from './dealers/people.js';
const { sin, cos, PI, max, min, abs, sqrt, floor } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const step = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));
const rnd = (i) => {
  const s = sin(i * 127.1 + 3.7) * 43758.5453;
  return s - floor(s);
};

// ---------- peças ----------
const lumM = new THREE.MeshBasicMaterial({
  color: '#ffd77a',
  transparent: true,
  opacity: 0,
  toneMapped: false,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const lum = (geo) => {
  const m = new THREE.Mesh(geo, lumM);
  m.renderOrder = 2;
  return m;
};
const plane = (w, h) => new THREE.PlaneGeometry(w, h);
const disc = (r) => new THREE.CircleGeometry(r, 48).rotateX(-PI / 2);
function rb(w, h, d, m, r = 0.04) {
  r = min(r, w / 2.1, h / 2.1, d / 2.1);
  const s = new THREE.Shape(),
    x = w / 2 - r,
    y = h / 2 - r,
    c = r * 0.9;
  s.moveTo(-x + c, -y);
  s.lineTo(x - c, -y);
  s.quadraticCurveTo(x, -y, x, -y + c);
  s.lineTo(x, y - c);
  s.quadraticCurveTo(x, y, x - c, y);
  s.lineTo(-x + c, y);
  s.quadraticCurveTo(-x, y, -x, y - c);
  s.lineTo(-x, -y + c);
  s.quadraticCurveTo(-x, -y, -x + c, -y);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: d - 2 * r,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 3,
    curveSegments: 5,
  });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return mesh(g, m);
}
const cyl = (a, b, h, m, n = 48, open = false) =>
  mesh(new THREE.CylinderGeometry(a, b, h, n, 1, open), m);
const ring = (r, k, m) => mesh(new THREE.TorusGeometry(r, k, 14, 64), m);
function tex(w, h, f) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const woodTex = (a, b, n = 1) =>
  tex(256, 256, (g, w, h) => {
    for (let p = 0; p < n; p++) {
      const y = (p * h) / n,
        H = h / n;
      g.fillStyle = p % 2 ? b : a;
      g.fillRect(0, y, w, H);
      for (let i = 0; i < 46; i++) {
        const q = y + rnd(i + p * 50) * H;
        g.strokeStyle = i % 3 ? '#0000002b' : '#ffffff14';
        g.lineWidth = 0.6 + rnd(i * 3) * 1.8;
        g.beginPath();
        for (let x = 0; x <= w; x += 16) g.lineTo(x, q + sin(x / 40 + i) * 3 * rnd(i * 7));
        g.stroke();
      }
      if (n > 1) {
        g.fillStyle = '#0009';
        g.fillRect(0, y, w, 3);
      }
    }
  });
const wood = (a, b, n, rx = 1, ry = 1) => {
  const t = woodTex(a, b, n);
  t.repeat.set(rx, ry);
  return M({
    map: t,
    roughness: 0.62,
    bumpMap: t,
    bumpScale: 1.2,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
  });
};
const uvBox = (o, k = 0.5) => {
  const p = o.geometry.attributes.position,
    n = o.geometry.attributes.normal,
    u = o.geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const X = abs(n.getX(i)),
      Y = abs(n.getY(i));
    X > 0.7
      ? u.setXY(i, p.getZ(i) * k, p.getY(i) * k)
      : Y > 0.7
        ? u.setXY(i, p.getX(i) * k, p.getZ(i) * k)
        : u.setXY(i, p.getX(i) * k, p.getY(i) * k);
  }
  return o;
};
const metal = (c, r = 0.3) => M({ color: c, metalness: 1, roughness: r });
const lac = (c, r = 0.3) => M({ color: c, roughness: r, clearcoat: 1, clearcoatRoughness: 0.12 });
const pic = (t, o = {}) => M({ map: t, roughness: 0.5, ...o });
const chipTex = {};
function chip(r, c, h = r * 0.22) {
  const k = (chipTex[c] ||= [
    tex(512, 32, (g, w, H) => {
      for (let i = 0; i < 16; i++) {
        g.fillStyle = i % 2 ? '#fff4dc' : c;
        g.fillRect((i * w) / 16, 0, w / 16 + 1, H);
      }
    }),
    tex(256, 256, (g) => {
      g.translate(128, 128);
      g.fillStyle = c;
      g.fillRect(-128, -128, 256, 256);
      for (let i = 0; i < 8; i++) {
        g.rotate(PI / 4);
        g.fillStyle = '#fff4dc';
        g.fillRect(-22, 92, 44, 40);
      }
      g.fillStyle = '#fff4dc';
      g.beginPath();
      g.arc(0, 0, 84, 0, 7);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.arc(0, 0, 76, 0, 7);
      g.fill();
      g.fillStyle = '#fff4dc';
      g.font = '100px serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♠', 0, 8);
    }),
  ].map((t) => M({ map: t, roughness: 0.4, clearcoat: 0.5 })));
  return mesh(new THREE.CylinderGeometry(r, r, h, 48), [k[0], k[1], k[1]]);
}
const RED = '#b3211b',
  GRN = '#157a46',
  BLK = '#20222c',
  PUR = '#6a34a8',
  BLU = '#1f5fb0';
const cardTex = {};
function card(w, r, s) {
  const k = r + s,
    h = w * 1.4;
  cardTex[k] ||= tex(180, 252, (g, W, H) => {
    g.fillStyle = '#fdf7e6';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '♥♦'.includes(s) ? RED : '#1e1a1a';
    g.textAlign = 'center';
    g.font = '62px Gloock,serif';
    g.fillText(r, 38, 64);
    g.font = '130px serif';
    g.fillText(s, 104, 200);
  });
  cardTex.back ||= tex(180, 252, (g, W, H) => {
    g.fillStyle = '#f3e6c4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#7c1f1b';
    g.fillRect(9, 9, W - 18, H - 18);
    g.strokeStyle = '#c9574c';
    g.lineWidth = 5;
    for (let i = -H; i < W; i += 24) {
      g.beginPath();
      g.moveTo(i, H);
      g.lineTo(i + H, 0);
      g.moveTo(i, 0);
      g.lineTo(i + H, H);
      g.stroke();
    }
  });
  const e = M({ color: '#f3e6c4' });
  return mesh(new THREE.BoxGeometry(w, h, 0.012), [e, e, e, e, pic(cardTex[k]), pic(cardTex.back)]);
}
const shape = (pts) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
};
const extr = (s, d, m, r = 0.03) => {
  const g = new THREE.ExtrudeGeometry(s, {
    depth: d,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 3,
    curveSegments: 32,
  });
  g.translate(0, 0, -d / 2);
  return mesh(g, m);
};

// arca com tampa redonda, que serve de base ao baú do croupier e ao tesouro

// ---------- dealers ----------
function caixao() {
  const P = [
      [-0.42, 1.15],
      [0.42, 1.15],
      [0.74, 0.5],
      [0.44, -1],
      [-0.44, -1],
      [-0.74, 0.5],
    ],
    g = G(),
    w = wood('#3b1f16', '#2c1610', 1, 0.6, 0.6),
    k = (s) => P.map(([x, y]) => [x * s, (y - 0.07) * (1 - (1 - s) * 0.55) + 0.07]);
  const s = shape(P);
  s.holes.push(new THREE.Path(k(0.86).map(([x, y]) => new THREE.Vector2(x, y))));
  g.add(at(extr(s, 0.5, w), 0, 0, 0));
  g.add(at(extr(shape(P), 0.04, w), 0, 0, -0.27));
  const sat = silk('#7a2bb0');
  g.add(at(extr(shape(k(0.85)), 0.02, sat), 0, 0, -0.2));
  g.add(at(rb(0.62, 0.34, 0.2, silk('#a65ad8'), 0.1), 0, 0.78, -0.1));
  const lm = lum(new THREE.ShapeGeometry(shape(k(0.84))));
  g.add(at(lm, 0, 0, 0.1));
  const door = at(G(), -0.74, 0, 0.31),
    D = at(G(), 0.74, 0, 0);
  door.add(D);
  D.add(extr(shape(P), 0.07, w, 0.035));
  D.add(at(extr(shape(k(0.84)), 0.03, wood('#54291c', '#40201a', 1, 0.6, 0.6), 0.03), 0, 0, 0.06));
  const au = gold();
  D.add(at(rb(0.09, 0.82, 0.05, au), 0, 0.28, 0.13), at(rb(0.46, 0.09, 0.05, au), 0, 0.45, 0.13));
  for (const [x, y] of k(0.92)) D.add(at(sph(0.045, au), x, y, 0.07));
  g.add(door);
  const bat = mesh(
      new THREE.ShapeGeometry(
        shape([
          [0, 0.1],
          [0.1, 0.02],
          [0.3, 0.16],
          [0.42, -0.08],
          [0.24, -0.03],
          [0.14, -0.14],
          [0, -0.05],
          [-0.14, -0.14],
          [-0.24, -0.03],
          [-0.42, -0.08],
          [-0.3, 0.16],
          [-0.1, 0.02],
        ]),
      ),
      M({ color: '#0c0810', side: 2 }),
    ),
    bats = [0, 1, 2].map((i) => {
      const b = bat.clone();
      g.add(b);
      return b;
    });
  g.rotation.x = -0.08;
  return {
    g,
    open(u, t) {
      door.rotation.y = -step(0, 1, u) * 2.15;
      bats.forEach((b, i) => {
        b.visible = u > 0.1;
        const a = t * 2 + i * 2.1,
          r = 1.1 * u;
        at(b, cos(a) * r, 0.5 + 0.6 * sin(a * 0.7 + i), 0.5 + sin(a) * 0.5);
        b.scale.set(0.3 + abs(sin(t * 14 + i)) * 0.7, 1, 1).multiplyScalar(0.7);
      });
    },
  };
}

// ---------- fichas ----------
function fichaGigante() {
  const g = G(),
    b = chip(1.12, RED, 0.5),
    a = chip(1.12, RED, 0.24),
    T = G(a),
    gr = ring(1.13, 0.035, gold());
  gr.rotation.x = PI / 2;
  g.add(at(b, 0, -0.35, 0), at(gr, 0, -0.1, 0));
  T.add(at(ring(0.8, 0.03, gold()).rotateX(PI / 2), 0, 0.12, 0));
  g.add(T, at(lum(disc(1.02)), 0, -0.085, 0));
  const min1 = [GRN, BLK, PUR, BLU, RED].map((c, i) => {
    const o = chip(0.26, c);
    g.add(o);
    return o;
  });
  g.rotation.x = 0.35;
  return {
    g,
    open(u, t) {
      const k = step(0, 1, u);
      at(T, 0, 0.03 + k * 1.05, -k * 0.55);
      T.rotation.y = k * 9;
      T.rotation.x = -k * 0.75;
      min1.forEach((o, i) => {
        const q = t * 1.5 + i * 1.257,
          e = step(0.35, 1, u);
        o.visible = e > 0.01;
        at(o, cos(q) * 0.62 * e, 0.05 + e * 0.35 + 0.1 * sin(q * 2), sin(q) * 0.5 * e);
        o.rotation.set(q, 0, q * 0.7);
      });
    },
  };
}

// ---------- mesas ----------
function caixote() {
  const g = G(),
    A = wood('#b98a52', '#a87a45', 1),
    B = wood('#8f6233', '#7e552b', 1),
    ir = metal('#4a4f57', 0.5),
    S = 1.6,
    sides = [];
  const wall = (txt) => {
    const w = G();
    for (let i = 0; i < 5; i++)
      w.add(at(uvBox(rb(S, S / 5 - 0.02, 0.07, A, 0.015)), 0, S / 10 + (i * S) / 5, 0));
    for (const s of [-1, 1])
      w.add(at(uvBox(rb(0.2, S, 0.07, B, 0.015)), s * (S / 2 - 0.1), S / 2, 0.06));
    w.add(
      at(uvBox(rb(S - 0.4, 0.2, 0.06, B, 0.015)), 0, 0.1, 0.055),
      at(uvBox(rb(S - 0.4, 0.2, 0.06, B, 0.015)), 0, S - 0.1, 0.055),
    );
    for (const s of [-1, 1])
      for (const y of [0.1, S - 0.1]) w.add(at(sph(0.03, ir, 12), s * (S / 2 - 0.1), y, 0.1));
    const t = tex(512, 256, (x) => {
      x.clearRect(0, 0, 512, 256);
      x.fillStyle = '#5c1410';
      x.textAlign = 'center';
      x.font = '700 96px Gloock,serif';
      x.fillText(txt, 256, 120);
      x.font = '90px serif';
      x.fillText('♠♥♦♣', 256, 218);
    });
    const l = new THREE.Mesh(plane(1.1, 0.55), M({ map: t, transparent: true, roughness: 0.9 }));
    w.add(at(l, 0, S / 2, 0.042));
    return w;
  };
  for (let i = 0; i < 4; i++) {
    const r = G(),
      p = at(G(), 0, -0.95, S / 2);
    r.rotation.y = (i * PI) / 2;
    p.add(wall(i % 2 ? 'FRÁGIL' : 'CASINO'));
    r.add(p);
    g.add(r);
    sides.push(p);
  }
  const lid = G();
  for (let i = 0; i < 5; i++)
    lid.add(
      at(uvBox(rb(S + 0.12, 0.07, S / 5 - 0.01, A, 0.015)), 0, 0, -S / 2 + S / 10 + (i * S) / 5),
    );
  lid.add(
    at(uvBox(rb(0.2, 0.06, S + 0.1, B, 0.015)), 0.55, 0.06, 0),
    at(uvBox(rb(0.2, 0.06, S + 0.1, B, 0.015)), -0.55, 0.06, 0),
  );
  g.add(lid, at(uvBox(rb(S, 0.08, S, B)), 0, -0.95, 0));
  const hay = M({ color: '#e8c76a', roughness: 1 }),
    H = G();
  for (let i = 0; i < 90; i++) {
    const a = rnd(i) * 6.3,
      r = 0.7 * sqrt(rnd(i + 40)),
      o = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5), hay);
    at(o, cos(a) * r, -0.82 + rnd(i + 80) * 0.15, sin(a) * r);
    o.rotation.set(rnd(i + 3) * 3, rnd(i + 4) * 3, 1.3 + rnd(i) * 0.5);
    H.add(o);
  }
  g.add(H);
  const mt = miniTable(0.62);
  g.add(at(mt, 0, -0.45, 0), at(lum(disc(0.7)), 0, -0.72, 0));
  return {
    g,
    lumK: 0.35,
    open(u, t) {
      const k = step(0.25, 1, u);
      sides.forEach((p, i) => (p.rotation.x = step(0.25 + i * 0.05, 0.85 + i * 0.05, u) * 1.5));
      at(lid, 0.3 * k, -0.95 + S + 0.05 + step(0, 0.5, u) * 0.3 + k * 0.25, -k * 1.5);
      lid.rotation.set(-k * 0.9, k * 0.5, step(0, 0.3, u) * 0.12);
      mt.visible = H.visible = u > 0.02;
      mt.rotation.y = t * 0.8;
      mt.position.y = -0.45 + 0.35 * k;
    },
  };
}
function miniTable(s) {
  const g = G(),
    f = cyl(1, 1, 0.1, M({ color: '#17794a', roughness: 0.95 }), 64),
    r = ring(1, 0.1, lac('#5a2c12'));
  r.rotation.x = PI / 2;
  const a = ring(0.78, 0.012, gold());
  a.rotation.x = PI / 2;
  g.add(f, r, at(a, 0, 0.055, 0));
  const T = G(g);
  g.scale.set(1, 1, 0.66);
  T.add(at(cyl(0.16, 0.3, 0.55, lac('#4a240f')), 0, -0.3, 0));
  [
    ['A', '♠'],
    ['K', '♥'],
  ].forEach(([q, w], i) => {
    const c = card(0.24, q, w);
    c.rotation.x = -PI / 2;
    T.add(at(c, -0.14 + i * 0.28, 0.07, 0.05));
  });
  T.add(at(chip(0.1, RED), 0.55, 0.08, 0.15), at(chip(0.1, PUR), -0.55, 0.08, 0.12));
  T.scale.setScalar(s);
  return T;
}

// ---------- fundos ----------
function porta() {
  const g = G(),
    st = M({ color: '#8b8f9c', roughness: 0.95, flatShading: true }),
    w = wood('#2e5f8a', '#285478', 4, 1, 1),
    au = gold();
  g.add(at(rb(2.1, 0.16, 1.1, st), 0, -1.0, 0.05), at(rb(1.75, 0.14, 0.85, st), 0, -0.87, 0));
  const arc = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * PI;
    arc.push([cos(a) * 0.62, 0.45 + sin(a) * 0.62]);
  }
  const dS = [[0.62, -0.8], ...arc, [-0.62, -0.8]],
    out = shape(dS.map(([x, y]) => [x * 1.3, y > 0.45 ? 0.45 + (y - 0.45) * 1.3 : y]));
  out.holes.push(new THREE.Path(dS.map(([x, y]) => new THREE.Vector2(x, y))));
  g.add(extr(out, 0.3, M({ color: '#c9b48a', roughness: 0.7 }), 0.03));
  const sky = tex(256, 384, (x) => {
      const q = x.createLinearGradient(0, 0, 0, 384);
      q.addColorStop(0, '#160a44');
      q.addColorStop(0.5, '#7a2aa8');
      q.addColorStop(0.8, '#ff7a5a');
      q.addColorStop(1, '#ffd98a');
      x.fillStyle = q;
      x.fillRect(0, 0, 256, 384);
      x.fillStyle = '#fff';
      for (let i = 0; i < 90; i++) x.fillRect(rnd(i) * 256, rnd(i + 99) * 240, 2.4, 2.4);
      x.fillStyle = '#2a1040';
      x.beginPath();
      x.moveTo(0, 384);
      x.lineTo(0, 300);
      x.lineTo(70, 220);
      x.lineTo(130, 310);
      x.lineTo(190, 240);
      x.lineTo(256, 320);
      x.lineTo(256, 384);
      x.fill();
    }),
    sg = new THREE.ShapeGeometry(shape(dS), 24),
    sp = sg.attributes.position,
    su = sg.attributes.uv;
  for (let i = 0; i < sp.count; i++)
    su.setXY(i, sp.getX(i) / 1.24 + 0.5, (sp.getY(i) + 0.8) / 1.87);
  g.add(at(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: sky })), 0, 0, -0.1));
  g.add(at(lum(sg), 0, 0, -0.06));
  const door = at(G(), -0.61, 0, 0.1),
    D = at(G(), 0.61, 0, 0);
  door.add(D);
  const dm = extr(shape(dS.map(([x, y]) => [x * 0.975, y * 0.99])), 0.07, w, 0.02);
  D.add(dm);
  for (const y of [-0.45, 0.45])
    D.add(at(rb(1.16, 0.09, 0.05, metal('#3a3f48', 0.45)), 0, y, 0.06));
  D.add(at(sph(0.07, au), 0.46, -0.05, 0.13), at(ring(0.17, 0.03, au), 0, 0.72, 0.07));
  g.add(door);
  const str = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.04),
      new THREE.MeshBasicMaterial({ color: '#fff3b0' }),
    );
    g.add(s);
    str.push(s);
  }
  return {
    g,
    lumK: 0.35,
    open(u, t) {
      door.rotation.y = -step(0, 1, u) * 1.95;
      str.forEach((s, i) => {
        const k = (t * 0.35 + rnd(i)) % 1,
          a = rnd(i + 20) * 6.3;
        s.visible = u > 0.2;
        at(s, cos(a) * 1.1 * k * u, 0.1 + sin(a) * 0.9 * k * u, 0.1 + k * 1.3);
        s.scale.setScalar(1.3 - k);
        s.rotation.y = t * 3;
      });
    },
  };
}

// ---------- fidgets ----------
// caixa de corda: a tampa salta e sai uma gelatina de chapéu, numa mola
function surpresa() {
  const g = G(),
    S = 1.55,
    red = lac('#d8342c'),
    blu = lac('#2c6fd0'),
    yel = lac('#f6bd2e'),
    star = shape(
      Array.from({ length: 10 }, (_, i) => {
        const a = (i * PI) / 5,
          r = i % 2 ? 0.19 : 0.44;
        return [sin(a) * r, cos(a) * r];
      }),
    );
  for (let i = 0; i < 4; i++) {
    const r = G();
    r.rotation.y = (i * PI) / 2;
    r.add(at(rb(S, S, 0.09, i % 2 ? blu : red, 0.03), 0, -0.25, S / 2));
    r.add(at(extr(star, 0.04, yel, 0.02), 0, -0.25, S / 2 + 0.06));
    r.add(at(rb(0.13, S + 0.06, 0.13, yel, 0.05), S / 2, -0.25, S / 2));
    g.add(r);
  }
  g.add(at(rb(S, 0.08, S, blu), 0, -1, 0), at(lum(disc(0.85)), 0, 0.2, 0));
  const lid = at(G(), 0, 0.56, -S / 2);
  lid.add(
    at(rb(S + 0.14, 0.12, S + 0.14, red, 0.05), 0, 0, S / 2),
    at(sph(0.13, yel), 0, 0.12, S / 2),
  );
  g.add(lid);
  // manivela
  const crank = at(G(), S / 2 + 0.06, -0.2, 0),
    arm = cyl(0.04, 0.04, 0.3, gold());
  arm.rotation.z = PI / 2;
  crank.add(
    at(arm, 0.14, 0, 0),
    at(rb(0.07, 0.42, 0.09, gold(), 0.03), 0.28, 0.17, 0),
    at(sph(0.1, lac('#1f9a5a')), 0.37, 0.36, 0),
  );
  g.add(crank);
  const coil = Array.from({ length: 9 }, () => {
      const r = ring(0.3, 0.045, metal('#dfe5ee', 0.2));
      r.rotation.x = PI / 2 + 0.12;
      g.add(r);
      return r;
    }),
    head = G(),
    jelly = lac('#ff5fa8', 0.15),
    eye = M({ color: '#2a0c1c', roughness: 0.2 });
  head.add(sph(0.48, jelly));
  for (const s of [-1, 1]) {
    head.add(at(sph(0.065, eye), s * 0.17, 0.05, 0.45));
    const horn = at(G(), s * 0.16, 0.34, 0),
      c = cyl(0.01, 0.24, 0.62, s > 0 ? blu : yel);
    horn.rotation.z = -s * 0.75;
    horn.add(at(c, 0, 0.28, 0), at(sph(0.09, gold()), 0, 0.62, 0));
    head.add(horn);
  }
  const grin = mesh(new THREE.TorusGeometry(0.13, 0.025, 10, 24, PI), eye);
  grin.rotation.z = PI;
  head.add(at(grin, 0, -0.04, 0.46));
  g.add(head);
  g.rotation.x = 0.1;
  g.scale.setScalar(0.84);
  g.position.y = -0.14;
  return {
    g,
    open(u, t) {
      const k = step(0.25, 0.8, u),
        up = k * (1.3 + 0.1 * sin(t * 9) * k);
      crank.rotation.x = step(0, 0.5, u) * 12;
      lid.rotation.x = -step(0.2, 0.55, u) * 2.1;
      at(head, sin(t * 4) * 0.1 * k, -0.35 + up, 0);
      head.rotation.z = -sin(t * 4) * 0.16 * k;
      coil.forEach((r, i) => at(r, sin(t * 4) * 0.1 * k * (i / 8), -0.9 + (i / 8) * (0.1 + up), 0));
    },
  };
}

// ---------- damas ----------
// estojo de madeira: a tampa é o tabuleiro, e as peças saltam lá de dentro
function estojo() {
  const g = G(),
    S = 1.9,
    H = 0.62,
    w = wood('#7a4020', '#64321a', 1, 2, 0.6),
    top = pic(
      tex(512, 512, (c) => {
        for (let i = 0; i < 64; i++) {
          c.fillStyle = (i + (i >> 3)) % 2 ? '#5b2d16' : '#ecd09a';
          c.fillRect((i % 8) * 64, (i >> 3) * 64, 64, 64);
        }
        for (let i = 0; i < 1400; i++) {
          c.fillStyle = i % 2 ? '#0000000d' : '#ffffff0d';
          c.fillRect(rnd(i) * 512, rnd(i + 9) * 512, 60, 1.5);
        }
      }),
      { roughness: 0.35 },
    ),
    gld = gold();
  for (let i = 0; i < 4; i++) {
    const r = G();
    r.rotation.y = (i * PI) / 2;
    r.add(at(uvBox(rb(S, H, 0.1, w, 0.03)), 0, -0.6, S / 2 - 0.05));
    r.add(at(rb(0.16, H + 0.04, 0.16, gld, 0.05), S / 2 - 0.06, -0.6, S / 2 - 0.06));
    g.add(r);
  }
  g.add(at(rb(S, 0.08, S, lac('#7c130f')), 0, -0.88, 0), at(lum(disc(0.85)), 0, -0.36, 0));
  const lid = at(G(), 0, -0.24, -S / 2);
  const face = mesh(plane(S - 0.14, S - 0.14), top);
  face.rotation.x = -PI / 2;
  lid.add(
    at(uvBox(rb(S + 0.08, 0.13, S + 0.08, w, 0.04)), 0, 0, S / 2),
    at(face, 0, 0.075, S / 2),
    at(rb(0.34, 0.2, 0.08, gld, 0.03), 0, -0.05, S + 0.05),
  );
  g.add(lid);
  // peças: disco com friso, e duas com coroa de ouro
  const men = Array.from({ length: 7 }, (_, i) => {
    const o = G(),
      dark = i % 2,
      m = lac(dark ? '#241512' : '#f4e6c6', 0.22),
      e = lac(dark ? '#6b4436' : '#c9a968', 0.3);
    o.add(cyl(0.27, 0.27, 0.13, m));
    for (const r of [0.2, 0.25]) {
      const k = ring(r, 0.018, e);
      k.rotation.x = PI / 2;
      o.add(at(k, 0, 0.066, 0));
    }
    if (i < 2) {
      o.add(at(cyl(0.13, 0.1, 0.12, gld), 0, 0.12, 0));
      for (let j = 0; j < 6; j++)
        o.add(at(sph(0.035, gld), cos(j * 1.047) * 0.13, 0.2, sin(j * 1.047) * 0.13));
    }
    g.add(o);
    return o;
  });
  g.rotation.x = 0.12;
  g.scale.setScalar(0.88);
  g.position.y = -0.02;
  return {
    g,
    open(u, t) {
      lid.rotation.x = -step(0, 0.55, u) * 1.95;
      men.forEach((o, i) => {
        const k = step(0.2 + i * 0.05, 0.75 + i * 0.03, u),
          a = i * 0.9 + t * 0.7;
        o.visible = k > 0;
        at(
          o,
          cos(a) * (0.35 + 0.45 * k),
          -0.6 + k * (1.05 + 0.3 * sin(i * 2.1)) + 0.05 * sin(t * 3 + i),
          sin(a) * (0.3 + 0.3 * k),
        );
        o.rotation.set(0.5 + sin(t * 1.7 + i) * 0.5 * k, t + i, k * 0.5 * cos(t + i));
      });
    },
  };
}

// ---------- xadrez ----------
// uma torre de xadrez: as ameias abrem-se como uma flor e sobe um rei de ouro
function torre() {
  const g = G(),
    lathe = (pts, m) =>
      mesh(
        new THREE.LatheGeometry(
          pts.map(([x, y]) => new THREE.Vector2(x, y)),
          64,
        ),
        m,
      ),
    ivory = lac('#f1e3c2', 0.28),
    dark = lac('#3a1d14', 0.25),
    gld = gold();
  ivory.side = THREE.DoubleSide;
  g.add(
    lathe(
      [
        [0, -1.12],
        [0.98, -1.12],
        [1, -0.98],
        [0.9, -0.88],
        [0.92, -0.76],
        [0.74, -0.66],
        [0.6, -0.3],
        [0.56, 0.1],
        [0.66, 0.24],
        [0.78, 0.3],
        [0.78, 0.42],
        [0.66, 0.42],
        [0.64, 0.2],
        [0, 0.16],
      ],
      ivory,
    ),
  );
  for (const [r, y, k] of [
    [0.94, -0.88, 0.05],
    [0.68, -0.56, 0.035],
    [0.72, 0.27, 0.04],
  ]) {
    const o = ring(r, k, gld);
    o.rotation.x = PI / 2;
    g.add(at(o, 0, y, 0));
  }
  const dr = at(
    extr(
      shape([
        [-0.17, -0.2],
        [0.17, -0.2],
        [0.17, 0.1],
        [0.1, 0.22],
        [0, 0.26],
        [-0.1, 0.22],
        [-0.17, 0.1],
      ]),
      0.06,
      dark,
      0.02,
    ),
    0,
    -0.14,
    0.58,
  );
  g.add(dr, at(lum(disc(0.6)), 0, 0.24, 0));
  const teeth = Array.from({ length: 8 }, (_, i) => {
    const r = G(),
      p = at(G(), 0, 0.38, 0.7);
    r.rotation.y = (i * PI) / 4;
    p.add(at(rb(0.36, 0.44, 0.15, ivory, 0.04), 0, 0.2, 0));
    p.add(at(rb(0.37, 0.05, 0.17, gld, 0.02), 0, 0.42, 0));
    r.add(p);
    g.add(r);
    return p;
  });
  const roof = lathe(
    [
      [0, 0.62],
      [0.12, 0.6],
      [0.62, 0.42],
      [0.62, 0.36],
      [0, 0.36],
    ],
    lac('#7c130f', 0.3),
  );
  const king = G();
  king.add(
    lathe(
      [
        [0, 0],
        [0.3, 0],
        [0.3, 0.07],
        [0.2, 0.14],
        [0.12, 0.3],
        [0.1, 0.55],
        [0.2, 0.62],
        [0.11, 0.66],
        [0.2, 0.92],
        [0.16, 0.98],
        [0, 1.02],
      ],
      gld,
    ),
    at(rb(0.06, 0.24, 0.06, gld, 0.02), 0, 1.13, 0),
    at(rb(0.18, 0.06, 0.06, gld, 0.02), 0, 1.16, 0),
  );
  g.add(roof, king);
  g.scale.setScalar(0.92);
  g.position.y = -0.1;
  return {
    g,
    open(u, t) {
      const a = step(0, 0.5, u),
        k = step(0.25, 0.85, u);
      teeth.forEach((p) => (p.rotation.x = a * 1.15));
      at(roof, 0, 0, 0);
      roof.scale.setScalar(max(0.001, 1 - step(0.1, 0.4, u)));
      king.visible = k > 0;
      at(king, 0, -0.75 + 1.05 * k + 0.05 * sin(t * 3) * k, 0);
      king.rotation.y = t * 1.6;
    },
  };
}

const B = (kind, id, name, about, make, glow) => ({
  kind: 'box',
  of: kind,
  id,
  name,
  about,
  make,
  glow,
});
export const BOXES = [
  B(
    'dealer',
    'caixao',
    'Caixão',
    'Madeira escura e cetim roxo. A tampa abre-se para o lado e saem morcegos.',
    caixao,
    '#c77aff',
  ),
  B(
    'chip',
    'gigante',
    'Ficha gigante',
    'Uma ficha do tamanho de uma caixa. A tampa desenrosca a rodar e sobe.',
    fichaGigante,
    '#ff9a6a',
  ),
  B(
    'table',
    'caixote',
    'Caixote frágil',
    'Chegou do casino cheio de palha. As quatro paredes caem para os lados.',
    caixote,
    '#ffd98a',
  ),
  B(
    'bg',
    'porta',
    'Porta para outro sítio',
    'Uma porta sozinha. Do outro lado há sempre um céu diferente.',
    porta,
    '#ff9ad0',
  ),
  B(
    'toy',
    'surpresa',
    'Caixa-surpresa',
    'Dá-se à manivela, a tampa salta e sai uma gelatina numa mola.',
    surpresa,
    '#ffe07a',
  ),
  B(
    'damas',
    'estojo',
    'Estojo de damas',
    'O tabuleiro é a tampa. Abre-se e as peças saltam cá para fora.',
    estojo,
    '#ffc46a',
  ),
  B(
    'xadrez',
    'torre',
    'Torre de xadrez',
    'As ameias abrem-se como uma flor e sobe um rei de ouro.',
    torre,
    '#a9c8ff',
  ),
];

// ---------- o palco: desenha qualquer caixa num canvas 2D ----------
let R,
  S,
  cam,
  key,
  pl,
  made = {},
  N = 0;
function init() {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.12;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.setPixelRatio(1);
  S = new THREE.Scene();
  const e = new THREE.Scene(),
    L = (c, k, x, y, z, w, h) => {
      const m = new THREE.Mesh(
        plane(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      e.add(m);
    };
  e.background = new THREE.Color('#191320');
  L('#ffe6c0', 9, 0, 7, 3, 7, 4);
  L('#9ac0ff', 5, -7, 2, 1, 3, 6);
  L('#ffb070', 5, 7, 1, 2, 3, 6);
  L('#ffffff', 3, 0, 1, 8, 6, 1);
  S.environment = new THREE.PMREMGenerator(R).fromScene(e, 0.02).texture;
  S.environmentIntensity = 0.8;
  S.add(new THREE.HemisphereLight('#fff0dc', '#3a2a3a', 0.7));
  key = new THREE.DirectionalLight('#ffe9cc', 2.6);
  key.position.set(-3, 5, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -2.4,
    right: 2.4,
    top: 2.4,
    bottom: -2.4,
    near: 1,
    far: 14,
  });
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  S.add(key);
  const r = new THREE.DirectionalLight('#88aaff', 1.3);
  r.position.set(4, 2, -4);
  S.add(r);
  pl = new THREE.PointLight('#fff', 0, 6, 1.5);
  pl.position.set(0, 0.2, 0.5);
  S.add(pl);
  cam = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  cam.position.set(0, 2.35, 7.2);
  cam.lookAt(0, 0.12, 0);
}
export const model = (id) => {
  if (!R) init();
  return (made[id] ||= (() => {
    const m = BOXES.find((b) => b.id === id).make(),
      w = new THREE.Group();
    w.add(m.g);
    return { ...m, w };
  })());
};
function shot(ctx, x, y, s, obj, px) {
  px = clamp(Math.ceil((px || s) / 64) * 64, 128, 1024);
  if (px > N) {
    N = px;
    R.setSize(N, N, false);
    R.setScissorTest(true);
  }
  R.setViewport(0, 0, px, px);
  R.setScissor(0, 0, px, px);
  S.add(obj);
  R.render(S, cam);
  S.remove(obj);
  ctx.drawImage(R.domElement, 0, N - px, px, px, x - s / 2, y - s / 2, s, s);
}
// o: { t, u, col, rot, tip, sy, px }
export function drawBox(ctx, id, x, y, s, o) {
  const m = model(id),
    u = o.u || 0,
    it = BOXES.find((b) => b.id === id);
  m.open(u, o.t);
  lumM.color.set(o.col || it.glow);
  lumM.opacity = clamp(u * 2.5) * (m.lumK || 0.85);
  pl.color.set(o.col || it.glow);
  pl.intensity = clamp(u * 2) * 9;
  m.w.rotation.set(o.pitch || 0, o.rot ?? -0.42 + 0.2 * sin(o.t * 0.7), o.tip || 0);
  const k = o.sy || 1;
  m.w.scale.set(1 / sqrt(k), k, 1 / sqrt(k));
  m.w.position.y = (k - 1) * 0.95;
  shot(ctx, x, y, s, m.w, o.px);
}
