// Os três fidgets de leite: a vaca a jato, o pacote que entorna e a gota gigante com bolachas.
// A poça pinta-se por baixo das cartas e das peças; só os salpicos e os bonecos passam por cima.
import {
  M,
  THREE,
  Tubo,
  V,
  clamp,
  ease,
  glsl,
  group,
  mesh,
  mix,
  near,
  paint,
  rnd,
} from './powers.js';
const { sin, cos, abs, min, max, PI, random, exp, hypot } = Math,
  TAU = 2 * PI,
  MOST = 64, // manchas por poça
  DROPS = 150;

const keep = (m) => ((m.userData.keep = true), m);
const milk = keep(
  M('#fffdf7', 0.14, 0, {
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    emissive: '#e8eeff',
    emissiveIntensity: 0.4,
    side: 2,
  }),
);
const ball = new THREE.SphereGeometry(1, 20, 14);
const round = (mat, x, y, z, a, b = a, c = a) => {
  const m = keep(mesh(ball, mat, x, y, z));
  m.scale.set(a, b, c);
  return m;
};

// os bonecos guardam-se e voltam a servir, em vez de se fazerem de novo a cada toque
const spare = new Map();
function borrow(make) {
  const list = spare.get(make) || spare.set(make, []).get(make),
    it = list.pop() || make();
  it.g.traverse(keep);
  return [it, () => list.push(it)];
}

// ---------- leite: uma poça de manchas que se juntam, e as gotas que a fazem ----------
class Leite {
  constructor(P) {
    this.P = P;
    this.b = [];
    this.d = [];
    this.it = null;
  }
  start() {
    if (this.it && this.P.things.has(this.it)) return;
    const P = this.P;
    const u = Array.from({ length: MOST }, () => V()),
      pool = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        glsl(
          `uniform vec3 b[${MOST}];uniform int n_;void main(){vec2 p=v+.05*(vec2(n(v*3.+t*.6),n(v*3.+9.-t*.6))-.5);float f=0.;vec2 g=vec2(0.);
for(int i=0;i<${MOST};i++){if(i>=n_)break;vec2 d=p-b[i].xy;float r=b[i].z*b[i].z+1e-5,w=exp(-2.*dot(d,d)/r);f+=w;g-=4.*d*w/r;}
float l=length(g)+1e-4,e=(f-.3)/l;float a=S(-.015,.015,e);vec2 dir=g/l;
float sh=.42*S(-.2,0.,e+dot(dir,vec2(-.4,.6))*.07)*step(1e-3,f);
float rim=S(.3,0.,e);vec3 N=normalize(vec3(-dir*rim*1.5+.16*(vec2(n(p*1.7+t*.5),n(p*1.7+5.-t*.4))-.5),1.));
vec3 L=normalize(vec3(-.45,.65,.75));float di=dot(N,L);vec3 c=mix(vec3(.66,.74,.9),vec3(1.,.992,.965),S(.15,.72,di));
vec3 H=normalize(L+vec3(0.,0.,1.));c+=pow(max(0.,dot(N,H)),90.)*.9;c=mix(c,vec3(.8,.87,1.),.35*S(.1,0.,e));
gl_FragColor=vec4(min(c,1.)*a,max(a,sh*(1.-a)));}`,
          { b: u, n_: 0 },
          'varying vec2 v;void main(){vec4 w=modelMatrix*vec4(position,1.);v=w.xy;gl_Position=projectionMatrix*viewMatrix*w;}',
        ),
      );
    pool.position.z = 0.015;
    pool.renderOrder = 1;
    const un = pool.material.uniforms;
    this.it = P.live(
      pool,
      (dt) => {
        let x0 = 99,
          x1 = -99,
          y0 = 99,
          y1 = -99,
          i = 0;
        this.b = this.b.filter((b) => (b.t += dt) < b.life + 0.8);
        for (const b of this.b) {
          const k = clamp(b.t / b.in),
            r = b.r * (1 - (1 - k) ** 3) * (1 - ease(clamp((b.t - b.life) / 0.8)));
          u[i++].set(mix(b.x0, b.x, 1 - (1 - k) ** 3), mix(b.y0, b.y, 1 - (1 - k) ** 3), r);
          x0 = min(x0, b.x - b.r * 1.5);
          x1 = max(x1, b.x + b.r * 1.5);
          y0 = min(y0, b.y - b.r * 1.5);
          y1 = max(y1, b.y + b.r * 1.5);
        }
        un.n_.value = i;
        pool.visible = i > 0;
        pool.position.x = (x0 + x1) / 2;
        pool.position.y = (y0 + y1) / 2;
        pool.scale.set(max(0.1, x1 - x0) / 2, max(0.1, y1 - y0) / 2, 1);
        return i > 0 || this.d.length > 0;
      },
      null,
      true,
    );
    const many = new THREE.InstancedMesh(ball, milk, DROPS),
      o = group(),
      v = V(),
      up = V(0, 0, 1);
    keep(many);
    many.castShadow = true;
    many.frustumCulled = false;
    P.live(
      many,
      (dt) => {
        this.d = this.d.filter((d) => {
          d.vz -= 15 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.z += d.vz * dt;
          if (d.z > 0.04 || d.vz > 0) return d.z < 15;
          if (random() < 0.6) this.blot(d.x, d.y, d.r * rnd(1.6, 2.4), d.life || 2.4);
          return false;
        });
        this.d.forEach((d, i) => {
          const s = hypot(d.vx, d.vy, d.vz),
            k = 1 + min(0.9, s * 0.07);
          o.position.set(d.x, d.y, d.z);
          o.quaternion.setFromUnitVectors(up, v.set(d.vx, d.vy, d.vz).divideScalar(s || 1));
          o.scale.set(d.r / k ** 0.5, d.r / k ** 0.5, d.r * k);
          o.updateMatrix();
          many.setMatrixAt(i, o.matrix);
        });
        many.count = this.d.length;
        many.instanceMatrix.needsUpdate = true;
        return this.P.things.has(this.it);
      },
      () => many.dispose(),
    );
  }
  blot(x, y, r, life = 3, from, t = 0.3) {
    this.start();
    // cheia: sai a mancha mais velha das pequenas
    if (this.b.length >= MOST) {
      const i = this.b.findIndex((b) => b.r < 0.3);
      this.b.splice(max(0, i), 1);
    }
    const b = { x, y, r, life, t: 0, in: t, x0: from?.x ?? x, y0: from?.y ?? y };
    this.b.push(b);
    return b;
  }
  drop(d) {
    this.start();
    if (this.d.length < DROPS) this.d.push(d);
  }
  // salpicos para todos os lados
  spray(x, y, z, n, v, r = 0.1, up = 1) {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU,
        q = v * rnd(0.35, 1);
      this.drop({
        x,
        y,
        z,
        vx: cos(a) * q,
        vy: sin(a) * q,
        vz: rnd(3, 8) * up,
        r: r * rnd(0.45, 1.3),
      });
    }
  }
  // a poça grande: o meio, os braços e os pingos à volta
  splat(x, y, R, life) {
    const c = { x, y };
    this.blot(x, y, R * 0.95, life, c, 0.35);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU + rnd(-0.2, 0.2),
        d = R * rnd(0.6, 0.95);
      this.blot(x + cos(a) * d, y + sin(a) * d, R * rnd(0.24, 0.5), life - random() * 0.5, c, 0.4);
      if (i % 2)
        this.blot(
          x + cos(a) * d * 1.45,
          y + sin(a) * d * 1.45,
          R * rnd(0.1, 0.2),
          life - 0.6,
          c,
          0.45,
        );
    }
  }
}

// superfície fechada em volta do eixo: f(ângulo, s, v) põe cada ponto; a altura inclina-se para se ver
const TILT = 0.5;
class Forma {
  constructor(n, m) {
    this.n = n;
    this.m = m;
    const g = new THREE.BufferGeometry(),
      ix = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = i * (m + 1) + j,
          b = ((i + 1) % n) * (m + 1) + j;
        ix.push(a, b, a + 1, b, b + 1, a + 1);
      }
    this.p = new THREE.BufferAttribute(new Float32Array(n * (m + 1) * 3), 3);
    g.setAttribute('position', this.p);
    g.setIndex(ix);
    this.mesh = mesh(g, milk);
    this.mesh.frustumCulled = false;
  }
  set(f) {
    const v = V();
    for (let i = 0; i < this.n; i++)
      for (let j = 0; j <= this.m; j++) {
        f((i / this.n) * TAU, j / this.m, v);
        this.p.setXYZ(i * (this.m + 1) + j, v.x, v.y + v.z * TILT, max(0.01, v.z));
      }
    this.p.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
// a coroa que o leite faz quando lhe cai uma coisa em cima
function coroa(P, L, x, y, R, H, T = 0.95) {
  const F = new Forma(112, 16),
    K = 14,
    w = Array.from({ length: K }, () => rnd(0.7, 1.25));
  const tip = (a) => {
    const q = (a / TAU) * K,
      i = Math.round(q) % K;
    return w[i] * max(0, cos((q - Math.round(q)) * PI)) ** 3;
  };
  let shed = 0;
  F.mesh.position.set(x, y, 0);
  P.live(F.mesh, (dt, t) => {
    const k = t / T,
      out = 1 - (1 - min(1, k * 1.15)) ** 2.4,
      h = H * sin(min(1, k) ** 0.62 * PI),
      r = R * (0.35 + 0.75 * out),
      th = 0.1 * R * (1 - k * 0.6);
    F.set((a, s, v) => {
      const q = 1 - abs(2 * s - 1),
        p = tip(a),
        z = h * q * (0.62 + 0.55 * p * q * q),
        bead = 1 + 1.1 * p * clamp((q - 0.75) * 4),
        d = r * (1 + 0.42 * q * q * (1 + 0.3 * p)) + th * cos(s * PI) * bead;
      v.set(cos(a) * d, sin(a) * d, z);
    });
    // as pontas soltam-se
    if (!shed && k > 0.36) {
      shed = 1;
      for (let i = 0; i < K; i++) {
        const a = (i / K) * TAU,
          d = r * 1.5;
        for (let j = 0; j < 2; j++)
          L.drop({
            x: x + cos(a) * d,
            y: y + sin(a) * d + h * TILT * 1.1,
            z: h * 1.1,
            vx: cos(a) * rnd(1, 2.6) * R,
            vy: sin(a) * rnd(1, 2.6) * R,
            vz: rnd(1, 4),
            r: 0.1 * R * w[i] * (j ? 0.55 : 1),
          });
      }
    }
    return k < 1;
  });
}

// ---------- a vaca ----------
const vacaPele = () =>
  paint(512, 256, (g) => {
    g.fillStyle = '#fbf8f2';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#221c1d';
    for (const [x, y, r] of [
      [60, 90, 34],
      [150, 160, 30],
      [215, 78, 36],
      [300, 150, 40],
      [385, 85, 32],
      [455, 165, 34],
      [20, 190, 22],
    ]) {
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * TAU,
          q = r * (1 + 0.22 * sin(a * 3 + x) + 0.14 * sin(a * 5 + y));
        g.lineTo(x + cos(a) * q * 1.15, y + sin(a) * q);
      }
      g.fill();
    }
  });
function fazVaca() {
  const pele = M('#fff', 0.62, 0, { map: vacaPele() }),
    branco = M('#fbf8f2', 0.6),
    preto = M('#221c1d', 0.5),
    rosa = M('#f7a3ac', 0.42, 0, { clearcoat: 0.5 }),
    escuro = M('#9c4753', 0.6),
    chifre = M('#ead7a8', 0.4),
    olho = M('#fff', 0.15, 0, { clearcoat: 1 }),
    vidro = M('#fffdf7', 0.06, 0, { clearcoat: 1, emissive: '#dfe8ff', emissiveIntensity: 0.15 }),
    tampa = M('#d8342c', 0.3, 0.2),
    couro = M('#8a4a22', 0.6),
    azul = M('#1e5fc2', 0.3, 0, { clearcoat: 0.6 }),
    ouro = M('#e9b53c', 0.25, 1);
  const corpo = round(pele, 0, 0, 0.5, 0.78, 0.95, 0.55);
  const pernas = [
    [0.62, 0.55, -0.75],
    [-0.62, 0.55, 0.75],
    [0.6, -0.6, -2.3],
    [-0.6, -0.6, 2.3],
  ].map(([x, y, a]) => {
    const g = group(
      round(branco, 0, 0.28, 0, 0.2, 0.42, 0.2),
      round(preto, 0, 0.66, 0, 0.2, 0.17, 0.2),
    );
    g.position.set(x, y, 0.35);
    g.rotation.z = a;
    g.userData.a = a;
    return g;
  });
  // a cabeça olha para nós
  const pupilas = [-1, 1].map((s) => round(preto, s * 0.17, 0.17, 0.5, 0.075, 0.095, 0.05)),
    palpebras = [-1, 1].map((s) => round(branco, s * 0.17, 0.24, 0.4, 0.16, 0.01, 0.16)),
    boca = round(escuro, 0, -0.33, 0.58, 0.13, 0.05, 0.05),
    orelhas = [-1, 1].map((s) => {
      const g = group(
        round(preto, 0.2, 0, 0, 0.24, 0.12, 0.07),
        round(rosa, 0.2, 0, 0.05, 0.16, 0.07, 0.04),
      );
      g.position.set(s * 0.4, 0.22, 0.1);
      g.rotation.set(0, s < 0 ? PI : 0, -0.25 * s);
      return g;
    });
  const cabeca = group(
    round(branco, 0, 0.02, 0.05, 0.47, 0.5, 0.42),
    round(preto, 0.2, 0.2, 0.12, 0.28, 0.3, 0.33),
    round(rosa, 0, -0.24, 0.32, 0.37, 0.25, 0.3),
    ...[-1, 1].map((s) => round(escuro, s * 0.13, -0.17, 0.6, 0.05, 0.065, 0.04)),
    boca,
    ...[-1, 1].map((s) => round(olho, s * 0.17, 0.16, 0.38, 0.14, 0.17, 0.13)),
    ...pupilas,
    ...palpebras,
    ...orelhas,
    ...[-1, 1].map((s) => {
      const c = mesh(new THREE.ConeGeometry(0.085, 0.34, 14), chifre, s * 0.25, 0.56, 0.05);
      c.rotation.z = -s * 0.45;
      return c;
    }),
  );
  cabeca.position.set(0, 0.98, 0.85);
  // duas garrafas de leite às costas, a servir de jato
  const garrafas = [-1, 1].map((s) => {
    const g = group(
      mesh(
        new THREE.LatheGeometry(
          [
            [0, -0.42],
            [0.2, -0.42],
            [0.23, -0.36],
            [0.23, 0.12],
            [0.1, 0.36],
            [0.1, 0.5],
            [0, 0.5],
          ].map((p) => new THREE.Vector2(...p)),
          24,
        ),
        vidro,
      ),
      mesh(new THREE.CylinderGeometry(0.238, 0.238, 0.26, 24), azul, 0, -0.12, 0),
      mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.1, 18), tampa, 0, 0.52, 0),
      mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.16, 18, 1, true), ouro, 0, -0.5, 0),
    );
    g.position.set(s * 0.27, -0.12, 1.14);
    return g;
  });
  const cinto = mesh(new THREE.BoxGeometry(1.06, 0.12, 0.08), couro, 0, -0.08, 1.36),
    sino = round(ouro, 0, 0.5, 1.06, 0.13);
  const rabo = new Tubo(10, 7, branco),
    pompom = round(preto, 0, 0, 0, 0.13, 0.17, 0.13);
  const g = group(corpo, ...pernas, cabeca, ...garrafas, cinto, sino, rabo.mesh, pompom);
  return {
    g,
    // t: tempo; susto 0 a 1: olhos abertos; tonta 0 a 1: pupilas à roda; mu: boca aberta
    pose(t, { susto = 0, tonta = 0, mu = 0, abana = 0 }) {
      pernas.forEach((p, i) => (p.rotation.z = p.userData.a + sin(t * 17 + i * 1.7) * 0.4 * abana));
      pupilas.forEach((p, i) => {
        const a = t * 9 * (i ? 1 : -1);
        p.position.x = (i ? 0.17 : -0.17) + cos(a) * 0.06 * tonta;
        p.position.y = 0.16 + sin(a) * 0.07 * tonta;
        p.scale.setScalar(mix(0.085, 0.05, susto));
        p.scale.z = 0.05;
      });
      const pisca = (1 - susto) * (1 - tonta) * clamp(sin(t * 2.3) * 30 - 28.5);
      palpebras.forEach((p) => {
        p.scale.y = 0.01 + 0.16 * pisca;
        p.position.y = 0.3 - 0.14 * pisca;
      });
      boca.scale.y = 0.03 + 0.11 * mu;
      boca.scale.x = 0.14 - 0.03 * mu;
      orelhas.forEach(
        (o, i) => (o.rotation.z = (i ? -1 : 1) * (0.25 - 0.5 * abana + 0.1 * sin(t * 6))),
      );
      const pts = Array.from({ length: 11 }, (_, i) =>
        V(sin(i * 0.35 + t * 5) * 0.022 * i, -0.85 - i * 0.07, 0.55 + 0.02 * i),
      );
      rabo.set(pts, () => 0.04);
      pompom.position.copy(pts[10]);
    },
  };
}
function vaca(P) {
  const L = new Leite(P),
    list = [];
  return {
    down(p) {
      const [C, back] = borrow(fazVaca),
        S = 0.9,
        F = 0.85,
        UP = 2.55,
        END = 3.9;
      let hit = 0,
        away = 0;
      const mark = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        glsl(
          'void main(){float r=length(v);float a=S(1.,.2,r)*.5*k;gl_FragColor=vec4(0.,0.,0.,a);}',
        ),
      );
      mark.position.set(p.x, p.y, 0.02);
      P.live(
        mark,
        (dt, t) => {
          mark.material.uniforms.k.value = t / F;
          mark.scale.setScalar(1.9 - t);
          return t < F;
        },
        null,
        true,
      );
      P.fx('muu');
      list.push(
        P.live(
          C.g,
          (dt, t) => {
            const g = C.g;
            if (t < F) {
              // cai do céu às voltas
              const k = (t / F) ** 1.6;
              g.position.set(mix(p.x + 2.4, p.x, k), mix(p.y + 6.5, p.y, k), mix(8, 0, k));
              g.rotation.set(0.5 * (1 - k), 0.3 * (1 - k), (1 - t / F) * -5.5);
              g.scale.setScalar(S);
              C.pose(t, { susto: 1, mu: 1, abana: 1 });
              return true;
            }
            if (!hit) {
              hit = 1;
              P.fx('splash');
              P.fx('pancada');
              P.shake = 1.1;
              L.splat(p.x, p.y, 1.75, 3.1);
              L.spray(p.x, p.y, 0.4, 46, 5.2, 0.12);
              coroa(P, L, p.x, p.y, 1.25, 1.25);
            }
            const q = t - F,
              u = t - UP;
            // esborracha-se, treme como gelatina e recompõe-se
            const sq = exp(-4.2 * q) * cos(q * 17) * 0.5,
              crouch = ease(clamp((u + 0.3) / 0.3)) * (u < 0 ? 1 : exp(-u * 9));
            g.rotation.set(0, 0, sin(q * 3) * 0.05 * clamp(q));
            g.position.set(p.x, p.y, 0);
            g.scale.set(
              S * (1 + sq * 0.6 + crouch * 0.12),
              S * (1 + sq * 0.6 - crouch * 0.16),
              S * (1 - sq),
            );
            C.pose(t, {
              tonta: 1 - clamp((q - 1) * 3),
              mu: clamp(sin(clamp((q - 1.15) / 0.5) * PI) * 2) + (u > 0 ? 1 : 0),
              abana: clamp(u * 4) * 0.5,
            });
            if (away === 0 && q > 1.1) ((away = 1), P.fx('muu'));
            if (u > -0.25) {
              // liga o jato de leite e vai-se embora
              if (away === 1) ((away = 2), P.fx('jato'));
              const k = max(0, u),
                y = k * k * 7.5,
                wob = sin(k * 11) * 0.22 * min(1, k * 2);
              if (u > 0 && away === 2) {
                away = 3;
                P.shake = 0.5;
                coroa(P, L, p.x, p.y - 0.5, 0.6, 0.7, 0.7);
              }
              g.position.set(p.x + wob, p.y + y, k * 2.6);
              g.rotation.z = -cos(k * 11) * 0.14 * min(1, k * 2);
              for (let i = 0; i < 2; i++)
                L.drop({
                  x: g.position.x + (i ? 0.24 : -0.24) * S + rnd(-0.05, 0.05),
                  y: g.position.y - 0.62 * S,
                  z: g.position.z + 0.9,
                  vx: rnd(-0.8, 0.8),
                  vy: -rnd(5, 8) + k * 6,
                  vz: rnd(-3, 0),
                  r: rnd(0.06, 0.13),
                  life: 1,
                });
            }
            return t < END && g.position.y < P.h + 3.5;
          },
          back,
        ),
      );
      while (list.length > 3) P.kill(list.shift());
    },
  };
}

// ---------- o pacote ----------
const rotulo = () =>
  paint(256, 384, (g) => {
    g.fillStyle = '#fdfcf8';
    g.fillRect(0, 0, 256, 384);
    g.fillStyle = '#1e5fc2';
    g.beginPath();
    g.moveTo(0, 384);
    g.lineTo(0, 232);
    for (let x = 0; x <= 256; x += 4) g.lineTo(x, 226 + 20 * sin((x / 256) * TAU * 1.0));
    g.lineTo(256, 384);
    g.fill();
    g.fillStyle = '#d8342c';
    g.fillRect(0, 0, 256, 26);
    g.fillStyle = '#16479a';
    g.textAlign = 'center';
    g.font = '400 84px Gloock, Georgia, serif';
    g.fillText('Leite', 128, 128);
    g.font = '700 30px Crimson, Georgia, serif';
    g.fillText('meio gordo', 128, 170);
    // um copo
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(88, 262);
    g.lineTo(168, 262);
    g.lineTo(156, 360);
    g.lineTo(100, 360);
    g.fill();
    g.fillStyle = '#cfe0fb';
    g.fillRect(88, 262, 80, 14);
  });
function fazPacote() {
  const papel = M('#fff', 0.45, 0, { map: rotulo(), clearcoat: 0.4 }),
    liso = M('#fdfcf8', 0.45, 0, { clearcoat: 0.4 }),
    azul = M('#1e5fc2', 0.4, 0, { clearcoat: 0.4 }),
    tampa = M('#d8342c', 0.3);
  const tri = new THREE.Shape();
  tri.moveTo(-0.45, 0);
  tri.lineTo(0.45, 0);
  tri.lineTo(0, 0.42);
  const roof = new THREE.ExtrudeGeometry(tri, { depth: 0.9, bevelEnabled: false });
  roof.translate(0, 0, -0.45);
  const telhado = mesh(roof, azul, 0, 0.1, 0);
  telhado.rotation.y = PI / 2;
  const bico = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 20), tampa, 0, 0.36, 0.28);
  bico.rotation.x = 0.82;
  const g = group(
    mesh(
      new THREE.BoxGeometry(0.9, 1.35, 0.9),
      [papel, papel, liso, liso, papel, papel],
      0,
      -0.575,
      0,
    ),
    telhado,
    mesh(new THREE.BoxGeometry(0.9, 0.2, 0.06), liso, 0, 0.58, 0),
    bico,
  );
  return { g };
}
function fazGato() {
  const pelo = M('#f0913a', 0.75),
    risca = M('#b85a18', 0.75),
    branco = M('#fff6ea', 0.7),
    rosa = M('#f58f9b', 0.4),
    preto = M('#2a1a14', 0.2, 0, { clearcoat: 1 });
  const olhos = [-1, 1].map((s) => round(preto, s * 0.24, 0.1, 0.5, 0.085, 0.11, 0.06)),
    lingua = round(rosa, 0, -0.34, 0.56, 0.09, 0.15, 0.04);
  const cabeca = group(
    round(pelo, 0, 0, 0, 0.66, 0.56, 0.52),
    ...[-1, 1].flatMap((s) => {
      const o = mesh(new THREE.ConeGeometry(0.24, 0.42, 4), pelo, s * 0.4, 0.5, 0),
        d = mesh(new THREE.ConeGeometry(0.14, 0.27, 4), rosa, s * 0.4, 0.47, 0.13);
      o.rotation.z = d.rotation.z = -s * 0.35;
      return [o, d];
    }),
    ...[-1, 0, 1].map((s) => round(risca, s * 0.15, 0.37, 0.34, 0.045, 0.13, 0.06)),
    ...[-1, 1].map((s) => round(branco, s * 0.13, -0.19, 0.44, 0.2, 0.16, 0.15)),
    ...olhos,
    round(rosa, 0, -0.09, 0.58, 0.07, 0.05, 0.05),
    lingua,
    ...[-1, 1].flatMap((s) =>
      [-0.1, 0.05, 0.2].map((a) => {
        const b = mesh(
          new THREE.CylinderGeometry(0.009, 0.009, 0.5, 5),
          branco,
          s * 0.55,
          -0.18 - a * 0.5,
          0.45,
        );
        b.rotation.z = PI / 2 - s * a;
        return b;
      }),
    ),
  );
  const patas = [-1, 1].map((s) => round(branco, s * 0.45, -0.62, 0.16, 0.19, 0.16, 0.16)),
    corpo = round(pelo, 0, 0.62, -0.1, 0.56, 0.7, 0.42);
  const rabo = new Tubo(14, 9, pelo);
  const g = group(corpo, cabeca, ...patas, rabo.mesh);
  return {
    g,
    pose(t, lambe) {
      const l = lambe * (0.5 + 0.5 * sin(t * 15));
      cabeca.position.set(0, -0.06 - 0.07 * l, 0.55 - 0.1 * l);
      cabeca.rotation.x = 0.1 + 0.16 * lambe + 0.06 * l;
      lingua.scale.y = 0.02 + 0.16 * l;
      lingua.position.y = -0.3 - 0.12 * l;
      // de olhos fechados enquanto bebe
      olhos.forEach((o) => (o.scale.y = mix(0.11, 0.022, lambe)));
      const pts = Array.from({ length: 15 }, (_, i) => {
        const k = i / 14;
        return V(k * 0.75 + 0.1, 1.15 + k * 0.5 + sin(k * 4 - t * 3) * 0.16 * k, 0.15 + k * 0.3);
      });
      rabo.set(pts, (k) => 0.1 * (1 - k * 0.45) * (k > 0.97 ? 0.5 : 1));
    },
  };
}
function pacote(P) {
  const L = new Leite(P),
    gatos = [];
  let on = null;
  const gato = (c, mine) => {
    const [G, back] = borrow(fazGato),
      D = 3.1;
    let drunk = false,
      lap = 0;
    P.fx('miau');
    gatos.push(
      P.live(
        G.g,
        (dt, t) => {
          const k = clamp(t / 0.35),
            bye = clamp((t - D + 0.35) / 0.35),
            s = 0.82 * (k < 1 ? 1.15 * sin(k * 2.1) : 1) * (1 - ease(bye));
          G.g.position.set(c.x, c.y + 0.75, 0);
          G.g.scale.setScalar(max(0.001, s));
          const lambe = clamp((t - 0.5) * 5) * clamp((D - 0.75 - t) * 5);
          G.pose(t, lambe);
          // o leite some-se de fora para dentro
          if (!drunk && t > 0.5) {
            drunk = true;
            const far = max(0.1, ...mine.map((b) => hypot(b.x - c.x, b.y - c.y)));
            for (const b of mine)
              b.life = b.t + 1.35 * (1 - hypot(b.x - c.x, b.y - c.y) / far) + 0.05;
          }
          if (lambe > 0.9 && (lap += dt) > 0.42) {
            lap = 0;
            P.fx('lambe');
            L.spray(c.x, c.y + 0.25, 0.3, 2, 1.4, 0.045, 0.5);
          }
          return t < D;
        },
        back,
      ),
    );
    while (gatos.length > 2) P.kill(gatos.shift());
  };
  return {
    down(p) {
      if (on) on.hold = false;
      const [{ g }, back] = borrow(fazPacote),
        // a mancha começa no dedo e o pacote vem atrás
        me = (on = { at: { ...p }, to: { ...p }, hold: true, mine: [], out: 0 }),
        fio = new Tubo(14, 12, milk),
        side = p.x > P.w * 0.45 ? -1 : 1;
      let last = null,
        next = 0,
        glug = 0,
        full = 0;
      P.live(
        group(g, fio.mesh),
        (dt, t) => {
          const a = me.at;
          a.x = near(a.x, me.to.x, 16, dt);
          a.y = near(a.y, me.to.y, 16, dt);
          // um toque rápido também entorna um bocadinho
          const pour = me.hold || t < 0.9;
          if (!pour) me.out += dt;
          const k = ease(clamp(t / 0.28)),
            bye = ease(clamp(me.out / 0.4)),
            ang = side * (mix(0.2, 1.95, k) * (1 - bye) + 0.06 * sin(t * 13) * k),
            s = 0.95 * k * (1 - bye * 0.999) + 0.001,
            bx = a.x + side * 0.42,
            by = a.y + 1.15 + bye * 1.4;
          g.scale.setScalar(s);
          g.rotation.set(0.24, -0.3 * side, ang);
          g.position.set(bx + sin(ang) * 0.6 * s, by - cos(ang) * 0.6 * s, 1.5);
          const f = pour ? clamp((t - 0.2) * 9) : 1;
          fio.mesh.visible = f > 0 && me.out < 0.16;
          if (fio.mesh.visible) {
            const pts = Array.from({ length: 15 }, (_, i) => {
              const q = (i / 14) * f,
                z = me.out ? mix(clamp(me.out / 0.16), 1, q) : q;
              return V(
                mix(bx, a.x, 1 - (1 - z) ** 1.9) + sin(z * 9 - t * 19) * 0.03 * z,
                mix(by, a.y, z ** 1.7),
                mix(1.5, 0.04, z),
              );
            });
            fio.set(
              pts,
              (q) =>
                0.15 - 0.05 * sin(q * PI) + 0.025 * sin(q * 15 - t * 30) + (q > 0.9 ? 0.05 : 0),
              V(0, 0, 1),
            );
          }
          if (pour && f >= 1) {
            const d = last ? hypot(a.x - last.x, a.y - last.y) : 9;
            full = d < 0.05 ? min(0.55, full + dt * 0.35) : max(0, full - dt);
            if (d > 0.3 || (next -= dt) < 0) {
              next = 0.14;
              if (d > 0.3) {
                last = { ...a };
                me.mine.push(L.blot(a.x, a.y, rnd(0.4, 0.52), 9));
              } else {
                const b = me.mine.at(-1);
                if (b) b.r = min(1.05, b.r + 0.05);
              }
              L.spray(a.x, a.y, 0.12, 3, 2.3, 0.055, 0.6);
            }
            if ((glug -= dt) < 0) ((glug = 0.24), P.fx('glug'));
          }
          return me.out < 0.45;
        },
        () => {
          back();
          if (P.off) return;
          const m = me.mine;
          if (!m.length) return;
          // o gato vem ao sítio com mais leite
          const c = m.reduce((b, x) => (x.r >= b.r ? x : b));
          gato({ x: clamp(c.x, 1 - P.w, P.w - 1), y: clamp(c.y, 0.9 - P.h, P.h - 2) }, m);
        },
      );
    },
    move(p) {
      if (on?.hold) on.to = { ...p };
    },
    up() {
      if (on) on.hold = false;
      on = null;
    },
  };
}

// ---------- a gota gigante e as bolachas ----------
const massa = keep(M('#c98a45', 0.85)),
  choco = keep(M('#3f2115', 0.42, 0, { clearcoat: 0.3 }));
let molde;
function bolacha(r) {
  if (!molde) {
    molde = new THREE.SphereGeometry(1, 40, 24);
    const A = molde.attributes.position,
      v = V();
    for (let i = 0; i < A.count; i++) {
      v.fromBufferAttribute(A, i);
      const a = Math.atan2(v.y, v.x),
        k = 1 + 0.035 * sin(a * 7) + 0.03 * sin(a * 11 + 2),
        // achatada, com a borda redonda e o topo às rugas
        z = Math.sign(v.z) * abs(v.z) ** 0.45 * 0.24 * (1 + 0.16 * sin(v.x * 9 + 1) * sin(v.y * 8));
      A.setXYZ(i, v.x * k, v.y * k, z);
    }
    molde.computeVertexNormals();
  }
  const g = group(keep(mesh(molde, massa)));
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + rnd(-0.2, 0.2),
      d = 0.27 * Math.sqrt(i + 0.3);
    g.add(round(choco, cos(a) * d, sin(a) * d, 0.22, rnd(0.09, 0.14), rnd(0.09, 0.13), 0.08));
  }
  g.scale.setScalar(r);
  return g;
}
function gota(P) {
  const L = new Leite(P);
  return {
    down(p) {
      const F = 0.8,
        R = 1.25,
        big = keep(mesh(new THREE.SphereGeometry(1, 40, 28), milk)),
        sky = V(p.x, p.y + 6, 8.5);
      P.fx('cai');
      P.live(
        big,
        (dt, t) => {
          const k = (t / F) ** 1.9,
            w = sin(t * 24) * 0.09;
          big.position.lerpVectors(sky, V(p.x, p.y, 0.5), min(1, k));
          big.scale.set(0.72 * (1 + w), 0.72 * (1.12 - w), 0.72);
          if (random() < 0.5)
            L.drop({
              x: big.position.x + rnd(-0.4, 0.4),
              y: big.position.y + 0.6,
              z: big.position.z,
              vx: 0,
              vy: 1,
              vz: -4,
              r: rnd(0.05, 0.11),
              life: 2,
            });
          return k < 1;
        },
        () => {
          big.geometry.dispose();
          if (P.off) return;
          P.fx('splash');
          P.fx('pancada');
          P.shake = 1;
          L.splat(p.x, p.y, 1.85, 4.3);
          L.spray(p.x, p.y, 0.4, 34, 5, 0.12);
          coroa(P, L, p.x, p.y, R, 2.1, 1.25);
          // o leite volta ao meio e salta outra vez, mais baixo
          let again = 0;
          P.live(group(), (dt, t) => {
            if (t > 1 && !again) {
              again = 1;
              P.fx('plof');
              coroa(P, L, p.x, p.y, 0.7, 1.1, 0.8);
              L.spray(p.x, p.y, 0.3, 10, 1.6, 0.13, 1.1);
            }
            return !again;
          });
          // três bolachas caem lá dentro e ficam a boiar
          for (let i = 0; i < 3; i++) {
            const a = (i / 3) * TAU + rnd(0, 0.5) + 0.6,
              x = p.x + cos(a) * 0.86,
              y = p.y + sin(a) * 0.86,
              c = bolacha(0.5),
              W = 1.35 + i * 0.24,
              fall = 0.42,
              rot = rnd(-2, 2);
            c.visible = false;
            let wet = 0;
            P.live(c, (dt, t) => {
              const k = (t - W) / fall;
              c.visible = k > 0;
              if (k <= 0) return;
              if (k < 1) {
                c.position.set(
                  mix(x * 1.1 + cos(a) * 2.5, x, k),
                  mix(y + 4.5, y, k ** 1.5),
                  mix(7, 0.1, k ** 1.5),
                );
                c.rotation.set((1 - k) * 7, (1 - k) * 4, rot);
                return;
              }
              if (!wet) {
                wet = 1;
                P.fx('plof');
                P.shake = max(P.shake, 0.3);
                L.spray(x, y, 0.2, 9, 3, 0.09);
                coroa(P, L, x, y, 0.55, 0.6, 0.6);
              }
              const q = t - W - fall,
                sink = ease(clamp((t - 4) / 0.7)),
                bob = exp(-q * 2) * sin(q * 12) * 0.25;
              c.position.set(
                x + sin(q * 1.3 + i) * 0.06,
                y + cos(q * 1.1 + i) * 0.05,
                0.12 + bob * 0.3,
              );
              c.rotation.set(
                0.16 * sin(q * 2.2 + i) + bob,
                0.16 * cos(q * 1.9 + i),
                rot + q * 0.25,
              );
              c.scale.setScalar(0.5 * (1 - sink) + 0.001);
              return sink < 1;
            });
          }
        },
      );
    },
  };
}

export const MILK = { vaca, pacote, gota };
