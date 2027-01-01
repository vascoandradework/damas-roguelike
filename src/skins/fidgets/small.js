// Os fidgets que se têm na mão: ficha, isqueiro, gelatina e pop-it.
// Cada um devolve { g, tick(dt, t), down(p), move(p), up(p, toque) }. O chão está em y = 0.
import * as THREE from '../../../assets/three.js';
import { draw } from '../engine.js';
import { CHIPS } from '../shaders.js';
const { sin, cos, abs, min, max, PI, random, exp, hypot } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  mix = (a, b, k) => a + (b - a) * k,
  ease = (k) => k * k * (3 - 2 * k),
  near = (a, b, r, dt) => mix(b, a, exp(-r * dt));
const M = (color, roughness = 0.5, metalness = 0, more = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...more });
const put = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const group = (...k) => {
  const g = new THREE.Group();
  if (k.length) g.add(...k);
  return g;
};
const ball = (r, mat, x, y, z) => put(new THREE.SphereGeometry(r, 40, 28), mat, x, y, z);
function rbox(w, h, d, r, mat, bevel = min(r, d / 2.2)) {
  const s = new THREE.Shape(),
    a = w / 2 - bevel,
    b = h / 2 - bevel,
    q = max(0.001, r - bevel * 0.5);
  s.moveTo(-a + q, -b);
  s.lineTo(a - q, -b);
  s.quadraticCurveTo(a, -b, a, -b + q);
  s.lineTo(a, b - q);
  s.quadraticCurveTo(a, b, a - q, b);
  s.lineTo(-a + q, b);
  s.quadraticCurveTo(-a, b, -a, b - q);
  s.lineTo(-a, -b + q);
  s.quadraticCurveTo(-a, -b, -a + q, -b);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: max(0.001, d - bevel * 2),
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 5,
    curveSegments: 10,
  });
  g.translate(0, 0, -d / 2 + bevel);
  return put(g, mat);
}
const paint = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
// mola: x persegue "to"
const spring = (x = 0, k = 120, c = 12) => ({
  x,
  v: 0,
  to: x,
  step(dt) {
    for (let i = 0; i < 2; i++) {
      this.v += ((this.to - this.x) * k - this.v * c) * (dt / 2);
      this.x += this.v * (dt / 2);
    }
    return this.x;
  },
});

// ---------- ficha: pintada pelos mesmos desenhos da loja ----------
function ficha(fx, o) {
  const s = { y: 0, vy: 0, a: 0, flip: 0, z: 0, vz: 0, stand: 0, yaw: 0, vyaw: 0, wob: 0, ph: 0 };
  const x = spring(0, 90, 11),
    lift = spring(0, 90, 11);
  let held = 0,
    grip = false,
    last;
  return {
    g: group(),
    flat: true,
    hit: [0, 0.7],
    drag: [
      [-0.6, 0.7],
      [1.3, 1.2],
    ],
    down(p) {
      grip = true;
      held = 0;
      last = p;
    },
    move(p) {
      if (hypot(p.x, p.y - 0.7) < 3 && held < 9) {
        s.vz += (p.x - last.x) * 6;
        x.to = clamp(p.x, -1, 1);
        lift.to = clamp(p.y - 0.7, 0, 2);
      }
      last = p;
    },
    up(p, tap) {
      grip = false;
      x.to = lift.to = 0;
      if (tap && !s.y) {
        s.vy = 7.4;
        s.flip = 1;
        s.a = 0;
        s.turns = 2 + ((random() * 2) | 0);
        fx('ting');
      } else if (!tap) s.wob = max(s.wob, 0.5);
    },
    tick(dt) {
      if (grip) held += dt;
      // segurar parado põe-a de pé a rodar
      const up = grip && held > 0.35 && abs(s.vz) < 9;
      if (up) s.vyaw = min(26, s.vyaw + 30 * dt);
      else s.vyaw *= exp(-0.55 * dt);
      const was = s.stand;
      s.stand = near(s.stand, up || s.vyaw > 7 ? 1 : 0, 7, dt);
      if (was > 0.5 && s.stand <= 0.5) {
        s.wob = 0.75;
        fx('roda');
      }
      if (s.stand < 0.02 && !up) s.vyaw = 0;
      s.yaw += s.vyaw * dt;
      if (s.flip) {
        s.vy -= 15 * dt;
        s.y += s.vy * dt;
        s.a = clamp(1 - (s.vy + 7.4) / 14.8);
        if (s.y <= 0) {
          s.y = s.flip = s.a = 0;
          s.vy = 0;
          s.wob = 0.4;
          fx('toc');
        }
      }
      s.z += s.vz * dt;
      s.vz *= exp(-1.6 * dt);
      s.wob *= exp(-1.9 * dt);
      s.ph += dt * (9 + 16 * (1 - s.wob));
      x.step(dt);
      lift.step(dt);
    },
    // g: contexto 2D; P: do espaço da cena para píxeis
    paint(g, P, u, t) {
      const k = ease(clamp(s.stand)),
        air = s.y + lift.x,
        X = x.x,
        Y = mix(0.34, 0.95, k) + air;
      const [sx, sy] = P(X, 0.02),
        w = (1.05 + air * 0.1) * u * mix(1, 0.72, k),
        sh = g.createRadialGradient(0, 0, 0, 0, 0, w);
      g.save();
      g.translate(sx, sy + 0.04 * u);
      g.scale(1, 0.26);
      sh.addColorStop(0, `rgba(0,0,0,${0.6 / (1 + air * 0.7)})`);
      sh.addColorStop(0.6, `rgba(0,0,0,${0.35 / (1 + air * 0.7)})`);
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh;
      g.fillRect(-w, -w, w * 2, w * 2);
      g.restore();
      const yaw = ((((s.yaw + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
      const rest = -0.98 + cos(s.ph) * s.wob * 0.5,
        tilt = [
          mix(rest - s.a * 2 * PI * (s.turns || 2), -0.12, k),
          mix(sin(s.ph) * s.wob * 0.6 + x.v * 0.05, yaw, k),
          s.z,
        ];
      const [px, py] = P(X, Y),
        S = Math.round(3.3 * u),
        it = CHIPS.find((c) => c.id === o.chip) || CHIPS[0];
      draw(g, it, px - S / 2, py - S / 2, S, S, {
        t,
        a: 1.02 * u,
        v: o.worth || 500,
        tilt,
        n: 1.15,
      });
    },
  };
}

// ---------- isqueiro ----------
function isqueiro(fx, o) {
  const metal = M(o.alt ? '#d9a441' : '#c9ccd2', 0.2, 1),
    dark = M('#3a3d44', 0.45, 1);
  const base = rbox(1.25, 1.25, 0.5, 0.07, metal, 0.04);
  base.position.y = 0.63;
  const lid = group(rbox(1.25, 0.72, 0.5, 0.07, metal, 0.04)),
    hinge = group(lid);
  lid.children[0].position.set(0.625, 0.36, 0);
  hinge.position.set(-0.625, 1.255, 0);
  const chim = put(new THREE.BoxGeometry(0.62, 0.46, 0.34), dark, 0.08, 1.46, 0);
  const holes = group();
  for (let i = 0; i < 8; i++)
    holes.add(
      put(
        new THREE.CircleGeometry(0.045, 16),
        M('#08080a', 1),
        -0.1 + (i % 4) * 0.12,
        1.4 + (i >> 2) * 0.14,
        0.172,
      ),
    );
  const wheel = put(
    new THREE.CylinderGeometry(0.15, 0.15, 0.2, 18),
    M('#777b84', 0.5, 1, { flatShading: true }),
    -0.34,
    1.52,
    0,
  );
  wheel.rotation.x = PI / 2;
  const spade = put(
    new THREE.PlaneGeometry(0.62, 0.62),
    new THREE.MeshStandardMaterial({
      transparent: true,
      roughness: 0.6,
      metalness: 0.4,
      map: paint(128, 128, (g) => {
        g.fillStyle = o.alt ? '#5a3208' : '#7d1a17';
        g.font = '120px Georgia,serif';
        g.textAlign = 'center';
        g.fillText('♠', 64, 106);
      }),
    }),
    0,
    0.62,
    0.256,
  );
  spade.castShadow = false;
  const flame = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2.1, 1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: 2,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { t: { value: 0 }, k: { value: 0 }, w: { value: 0 } },
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float t,k,w;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float y=v.y/max(k,.01);float x=(v.x-.5)*2.;x-=w*y*y+.28*y*(n(vec2(y*2.-t*3.2,t))-.5);
float wd=.3*sqrt(max(0.,y+.03))*pow(max(0.,1.-y),.75)*1.5;float d=abs(x)/max(wd,.001);float a=smoothstep(1.,.55,d)*step(y,1.);
vec3 c=mix(vec3(1.,.34,.04),vec3(1.,.82,.3),smoothstep(1.,.35,d+y*.35));c=mix(c,vec3(1.,.98,.85),smoothstep(.6,.1,d+abs(y-.3)));c=mix(vec3(.15,.35,1.),c,smoothstep(.0,.22,y));
float g=.35*exp(-4.*length(vec2(x*1.3,(y-.4)*1.1)))*step(.02,k)*smoothstep(0.,.15,v.y)*smoothstep(1.,.7,v.y)*smoothstep(1.,.6,abs(v.x-.5)*2.);
gl_FragColor=vec4(c*a+vec3(1.,.5,.12)*g,a*.92);}`,
    }),
  );
  flame.position.set(0.08, 2.62, 0.02);
  const lamp = new THREE.PointLight('#ff9a3c', 0, 9, 1.6);
  lamp.position.set(0.1, 2.2, 1);
  const body = group(base, hinge, chim, holes, wheel, spade, flame, lamp);
  const open = spring(0, 190, 15),
    X = spring(0, 70, 10),
    Y = spring(0, 70, 10),
    fire = spring(0, 60, 9);
  let lit = false,
    off;
  const shut = () => {
    open.to = 0;
    lit = false;
    fx('clac');
  };
  return {
    g: body,
    hit: [0, 0.9],
    drag: [
      [0, 0.8],
      [0.9, 1.3],
    ],
    down(p) {
      off = [p.x - X.x, p.y - Y.x];
    },
    move(p) {
      X.to = clamp(p.x - off[0], -1.1, 1.1);
      Y.to = clamp(p.y - off[1], 0, 1);
    },
    up(p, tap) {
      X.to = Y.to = 0;
      if (!tap) return;
      if (!open.to) {
        open.to = 1;
        fx('clinc');
      } else if (!lit) {
        lit = true;
        wheel.rotation.y += 2;
        fx('risca');
      } else shut();
    },
    tick(dt, t) {
      hinge.rotation.z = clamp(open.step(dt), -0.02, 1.2) * 1.95;
      body.position.set(X.step(dt), Y.step(dt), 0);
      body.rotation.z = -X.v * 0.05;
      body.rotation.y = 0.32 + X.x * 0.3;
      flame.rotation.y = -body.rotation.y;
      fire.to = lit ? 0.86 + 0.05 * sin(t * 9) : 0;
      const k = max(0, fire.step(dt));
      flame.visible = k > 0.02;
      flame.material.uniforms.t.value = t;
      flame.material.uniforms.k.value = k;
      flame.material.uniforms.w.value = near(
        flame.material.uniforms.w.value,
        clamp(-X.v * 0.22, -1, 1),
        8,
        dt,
      );
      lamp.intensity = k * (17 + 3 * sin(t * 23) + 2 * sin(t * 37));
    },
  };
}

// ---------- gelatina ----------
function gelatina(fx, o) {
  const geo = new THREE.SphereGeometry(1.15, 72, 48),
    P = geo.attributes.position,
    base = P.array.slice();
  for (let i = 0; i < P.count; i++) {
    let x = base[i * 3],
      y = base[i * 3 + 1],
      z = base[i * 3 + 2];
    // base mais larga e achatada, como um pudim
    y = y < -0.35 ? -0.35 + (y + 0.35) * 0.35 : y * 1.05;
    const k = 1 + 0.12 * (1 - (y + 0.6) / 1.8);
    base[i * 3] = x * k;
    base[i * 3 + 1] = y + 0.63;
    base[i * 3 + 2] = z * k;
  }
  const skin = M(o.alt ? '#1fb877' : '#f0328a', 0.1, 0, {
    clearcoat: 1,
    emissive: o.alt ? '#0d6a44' : '#b01660',
    emissiveIntensity: 0.22,
  });
  const blob = put(geo, skin),
    ink = M('#2a0d1c', 0.25),
    eye = [-1, 1].map((s) => {
      const e = ball(0.12, ink);
      e.scale.z = 0.5;
      e.add(ball(0.04, new THREE.MeshBasicMaterial({ color: '#fff' }), 0.04, 0.05, 0.09));
      e.castShadow = false;
      e.s = s;
      return e;
    }),
    mouth = put(new THREE.TorusGeometry(0.11, 0.025, 10, 24, PI), ink);
  mouth.rotation.z = PI;
  mouth.castShadow = false;
  const sq = spring(0, 130, 5.5),
    lx = spring(0, 110, 5),
    ly = spring(0, 110, 5.5),
    dent = spring(0, 210, 10),
    at = new THREE.Vector3(0, 1, 1);
  let grip = null,
    blink = 2;
  const warp = (x, y, z, out) => {
    const k = clamp(y / 1.7),
      s = 1 + sq.x * (0.35 + 0.65 * k),
      w = 1 / Math.sqrt(max(0.3, s));
    const d = (x - at.x) ** 2 + (y - at.y) ** 2 + (z - at.z) ** 2,
      p = dent.x * exp(-d * 3.2);
    out.set(
      x * w + lx.x * k * k - p * at.x * 0.3,
      max(0.01, y * s + ly.x * k * k * 0.9),
      z * w - p * 0.75,
    );
    return out;
  };
  const v = new THREE.Vector3();
  return {
    g: group(blob, ...eye, mouth),
    hit: [0.35, 1.3],
    drag: [
      [0, 1.5],
      [0.9, 2.3],
    ],
    down(p) {
      grip = p;
      at.set(clamp(p.x, -0.8, 0.8), clamp(p.y, 0.3, 1.5), 0.85);
      dent.to = 1;
      fx('squish');
    },
    move(p) {
      lx.to = clamp(p.x - grip.x, -1.4, 1.4);
      ly.to = clamp(p.y - grip.y, -0.7, 1.5);
      if (hypot(lx.to, ly.to) > 0.3) dent.to = 0;
    },
    up(p, tap) {
      dent.to = lx.to = ly.to = 0;
      if (tap) sq.v = -4.5;
      else fx('boing');
    },
    tick(dt, t) {
      for (const s of [sq, lx, ly, dent]) s.step(dt);
      sq.x = clamp(sq.x, -0.55, 0.8);
      const br = 1 + 0.012 * sin(t * 2.2);
      for (let i = 0; i < P.count; i++) {
        warp(base[i * 3] * br, base[i * 3 + 1], base[i * 3 + 2] * br, v);
        P.setXYZ(i, v.x, v.y, v.z);
      }
      P.needsUpdate = true;
      geo.computeVertexNormals();
      if ((blink -= dt) < -0.13) blink = 1.5 + random() * 3;
      for (const e of eye) {
        warp(e.s * 0.36, 1.12, 1.07, v);
        e.position.copy(v);
        e.scale.y = blink < 0 || dent.x > 0.7 ? 0.12 : 1.15;
      }
      warp(0, 0.98, 1.2, v);
      mouth.position.copy(v);
      mouth.scale.y = 1 + clamp(ly.x + abs(sq.v) * 0.2, 0, 2);
    },
  };
}

// ---------- pop-it ----------
function popit(fx, o) {
  const cols = o.alt
    ? ['#7be0ff', '#5aa8ff', '#7f7bff', '#b56bff']
    : ['#ff5a5f', '#ffa63d', '#ffd83d', '#4fcf70', '#3fa9f5', '#a065e8'];
  const N = cols.length === 4 ? 4 : 4,
    rows = cols.length === 4 ? 4 : 4,
    S = 0.66,
    face = group(),
    pops = [];
  for (let r = 0; r < rows; r++) {
    const c = cols[r % cols.length],
      m = M(c, 0.42, 0, { clearcoat: 0.3, side: 2 }),
      strip = rbox(N * S + 0.24, S + 0.005, 0.2, 0.02, m, 0.01);
    strip.position.set(0, (rows / 2 - r - 0.5) * S, 0);
    face.add(strip);
    for (let i = 0; i < N; i++) {
      const b = put(
        new THREE.SphereGeometry(0.25, 32, 16, 0, PI * 2, 0, PI / 2),
        m,
        (i - N / 2 + 0.5) * S,
        strip.position.y,
        0.1,
      );
      b.rotation.x = PI / 2;
      const ring = put(
        new THREE.TorusGeometry(0.262, 0.028, 10, 36),
        m,
        b.position.x,
        b.position.y,
        0.1,
      );
      // por trás de uma bolha para dentro há um fundo escuro, para se notar
      const pit = put(
        new THREE.CircleGeometry(0.25, 32),
        M(new THREE.Color(c).multiplyScalar(0.42), 0.8),
        b.position.x,
        b.position.y,
        0.104,
      );
      pit.castShadow = false;
      face.add(b, ring, pit);
      pops.push({ b, pit, s: spring(1, 420, 17), x: b.position.x, y: b.position.y });
    }
  }
  const turn = group(face);
  turn.position.y = 1.62;
  turn.rotation.x = -0.12;
  let flip = 0,
    grip = false;
  const push = (p) => {
    if (flip) return;
    for (const q of pops)
      if (q.s.to > 0 && hypot(p.x - q.x * 0.97, p.y - 1.62 - q.y) < 0.3) {
        q.s.to = -0.35;
        fx('pop');
      }
  };
  return {
    g: group(turn),
    hit: () => {
      const l = pops.filter((q) => q.s.to > 0),
        q = l[(random() * l.length) | 0] || pops[0];
      return [q.x, q.y + 1.62];
    },
    drag: () => {
      const r = ((random() * 4) | 0) * 0.66 + 0.63;
      return [
        [-1, r],
        [1, r],
      ];
    },
    down(p) {
      grip = true;
      push(p);
    },
    move: push,
    up() {
      grip = false;
    },
    tick(dt) {
      for (const q of pops) {
        const s = q.s.step(dt);
        q.b.scale.y = abs(s) < 0.04 ? 0.04 : s;
        q.pit.visible = s < 0.1;
      }
      if (!flip && !grip && pops.every((q) => q.s.to < 0)) {
        flip = 0.001;
        fx('vira');
      }
      if (flip) {
        flip += dt / 0.8;
        if (flip > 0.5) for (const q of pops) q.s.to = q.s.x = 1;
        turn.rotation.y = ease(min(1, flip)) * 2 * PI;
        if (flip >= 1) flip = turn.rotation.y = 0;
      } else turn.rotation.y = -0.12;
    },
  };
}

export const SMALL = { ficha, isqueiro, gelatina, popit };
