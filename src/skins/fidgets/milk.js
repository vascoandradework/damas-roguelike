// O pacote de leite: entorna onde se arrasta e, quando se larga, vem um gato lamber tudo.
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
const { sin, cos, min, max, PI, random, hypot } = Math,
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
                if (b && b.t < b.life) b.r = min(1.05, b.r + 0.05);
                else last = null;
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

export const MILK = { pacote };
