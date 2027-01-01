// Os fidgets que agem sobre a mesa toda. A mesa é o plano z = 0 e a câmara olha-a de frente (+z vem para nós).
// Cada um: make(palco, lugar) → { down(p), move(p), up(p), tick(dt, t), end() }.
import * as THREE from '../../../assets/three.js';
const { sin, cos, abs, min, max, PI, random, exp, hypot, floor, sqrt } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  mix = (a, b, k) => a + (b - a) * k,
  near = (a, b, r, dt) => mix(b, a, exp(-r * dt)),
  ease = (k) => k * k * (3 - 2 * k),
  rnd = (a, b) => a + random() * (b - a),
  any = (a) => a[floor(random() * a.length)];
const M = (color, roughness = 0.5, metalness = 0, more = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...more });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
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
const NOISE = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 pal(float t){return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67)));}
#define S smoothstep
`;
// quadrado pintado por um shader; a cor sai pré-multiplicada, com alfa 0 a cor só soma luz
const glsl = (frag, u = {}, vert) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      t: { value: 0 },
      k: { value: 0 },
      ...Object.fromEntries(Object.entries(u).map(([a, v]) => [a, { value: v }])),
    },
    vertexShader:
      vert ||
      'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float t,k;\n${NOISE}${frag}`,
  });
const quad = (frag, u) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glsl(frag, u));
  m.renderOrder = 2;
  return m;
};
const paint = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// ---------- palco ----------
export class Palco {
  constructor(env, fx = () => {}) {
    this.fx = fx;
    this.scene = new THREE.Scene();
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.8;
    this.cam = new THREE.PerspectiveCamera((2 * Math.atan(5 / 16) * 180) / PI, 1, 1, 40);
    this.cam.position.z = 16;
    const sun = new THREE.DirectionalLight('#fff1da', 2.5);
    sun.position.set(-4, 6, 11);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
    sun.shadow.radius = 4;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, {
      left: -10,
      right: 10,
      top: 8,
      bottom: -8,
      near: 1,
      far: 30,
    });
    this.sun = sun;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 30),
      new THREE.ShadowMaterial({ opacity: 0.42 }),
    );
    floor.receiveShadow = true;
    // o dragão vive na camada 1, que se pinta por baixo das cartas
    for (const o of [sun, floor]) o.layers.enableAll();
    this.scene.add(sun, floor);
    this.t = 0;
    this.shake = 0;
    this.things = new Set();
    this.cloud();
    this.pull = null; // buraco negro a puxar o que está na mesa
    this.aspect(1.5);
  }
  aspect(a) {
    this.a = a;
    // num ecrã estreito a câmara afasta-se, para os brinquedos não ficarem enormes
    this.h = Math.max(5, 4.9 / a);
    this.w = this.h * a;
    this.cam.position.z = 3.2 * this.h;
    this.cam.far = 60;
    this.cam.aspect = a;
    this.cam.updateProjectionMatrix();
  }
  // ---- partículas: uma só nuvem para todos ----
  cloud() {
    const N = (this.N = 2600),
      g = (this.pg = new THREE.BufferGeometry());
    this.P = new Float32Array(N * 3);
    this.C = new Float32Array(N * 4);
    this.Z = new Float32Array(N);
    this.p = Array.from({ length: N }, () => ({ l: 0 }));
    this.next = 0;
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3));
    g.setAttribute('c', new THREE.BufferAttribute(this.C, 4));
    g.setAttribute('z', new THREE.BufferAttribute(this.Z, 1));
    this.dots = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { px: { value: 60 } },
        vertexShader:
          'attribute vec4 c;attribute float z;uniform float px;varying vec4 q;void main(){q=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=z*px*16./-m.z;}',
        fragmentShader:
          'varying vec4 q;void main(){float d=length(gl_PointCoord-.5)*2.;float a=q.a<.5?pow(max(0.,1.-d),2.2)*1.5:smoothstep(1.,.75,d);if(a<.01)discard;gl_FragColor=q.a<.5?vec4(q.rgb*a,min(1.,a)*.6*max(q.r,max(q.g,q.b))):vec4(q.rgb,1.)*a*min(1.,(q.a-.5)*2.);}',
      }),
    );
    this.dots.frustumCulled = false;
    this.dots.renderOrder = 5;
    this.scene.add(this.dots);
  }
  // add: luz (true) ou matéria (false)
  puff(x, y, z, o = {}) {
    const p = this.p[(this.next = (this.next + 1) % this.N)],
      c = (p.col ||= new THREE.Color()).set(o.c || '#fff');
    Object.assign(
      p,
      {
        x,
        y,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        g: 0,
        d: 1.5,
        s: 0.16,
        grow: 0,
        add: true,
        l: 0.8,
        pull: null,
        r: c.r ** 0.4545,
        gg: c.g ** 0.4545,
        b: c.b ** 0.4545,
      },
      o,
    );
    p.L = p.l;
  }
  burst(x, y, z, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = random() * 2 * PI,
        b = Math.acos(rnd(-1, 1)),
        v = (o.v || 3) * (o.shell ? 1 : 0.25 + 0.75 * random());
      this.puff(x, y, z, {
        ...o,
        c: any(o.cols || ['#fff']),
        vx: cos(a) * sin(b) * v + (o.dx || 0),
        vy: sin(a) * sin(b) * v + (o.dy || 0),
        vz: abs(cos(b)) * v * (o.up ?? 1),
        l: (o.l || 0.8) * rnd(0.5, 1.15),
        s: (o.s || 0.16) * rnd(0.6, 1.3),
      });
    }
  }
  // junta uma coisa à cena com vida própria; f devolve false quando acaba
  live(obj, f, off, under) {
    const it = { obj, f, t: 0, off, under };
    if (under) obj.traverse((m) => m.layers.set(1));
    if (obj) this.scene.add(obj);
    this.things.add(it);
    return it;
  }
  kill(it) {
    if (!this.things.delete(it)) return;
    it.off?.();
    if (!it.obj) return;
    this.scene.remove(it.obj);
    it.obj.traverse((m) => {
      if (m.userData.keep) return;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) x && !x.userData.keep && x.dispose();
    });
  }
  // um clarão redondo em cima do pano
  glow(x, y, c, s, l) {
    const col = new THREE.Color(c),
      m = quad(
        'uniform vec3 c;void main(){float d=length(v);float a=pow(max(0.,1.-d),2.)*k;gl_FragColor=vec4(c*a,a*.55);}',
        {
          c: new THREE.Vector3(col.r ** 0.4545, col.g ** 0.4545, col.b ** 0.4545),
        },
      );
    m.position.set(x, y, 0.03);
    m.scale.setScalar(s);
    this.live(m, (dt, t) => ((m.material.uniforms.k.value = 1 - t / l), t < l));
  }
  ring(x, y, c, s, l) {
    const col = new THREE.Color(c),
      m = quad(
        'uniform vec3 c;void main(){float r=length(v),w=.06+.16*(1.-k);float a=S(w,0.,abs(r-k*.82))*(1.-k);a*=.7+.6*n(v*7.+t);gl_FragColor=vec4(c*a*1.6,a*.15);}',
        { c: new THREE.Vector3(col.r ** 0.4545, col.g ** 0.4545, col.b ** 0.4545) },
      );
    m.position.set(x, y, 0.05);
    m.scale.setScalar(s);
    this.live(m, (dt, t) => {
      m.material.uniforms.k.value = 1 - (1 - t / l) ** 2.2;
      return t < l;
    });
  }
  tick(dt) {
    this.t += dt;
    this.shake *= exp(-5.5 * dt);
    this.alive = 0;
    for (const it of [...this.things]) {
      it.t += dt;
      it.obj?.traverse((m) => m.material?.uniforms?.t && (m.material.uniforms.t.value = this.t));
      if (it.f(dt, it.t) === false) this.kill(it);
    }
    for (let i = 0; i < this.N; i++) {
      const p = this.p[i],
        j = i * 4;
      if (p.l <= 0) {
        this.Z[i] = 0;
        this.P[i * 3] = 999;
        continue;
      }
      p.l -= dt;
      this.alive++;
      if (p.pull) {
        const dx = p.pull.x - p.x,
          dy = p.pull.y - p.y,
          r = hypot(dx, dy) + 0.15,
          f = (26 / (r + 0.4)) * dt;
        p.vx += (dx / r) * f - (dy / r) * f * 0.75;
        p.vy += (dy / r) * f + (dx / r) * f * 0.75;
        if (r < 0.5) p.l = min(p.l, 0.05);
      }
      const e = exp(-p.d * dt);
      p.vx *= e;
      p.vy *= e;
      p.vz = p.vz * e - p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.z < 0.03) {
        p.z = 0.03;
        p.vz *= -0.35;
        if (p.g) ((p.vx *= 0.7), (p.vy *= 0.7));
      }
      p.s += p.grow * dt;
      const k = clamp(p.l / p.L),
        f = p.add ? min(1, k * 2.2) * (p.blink ? 0.55 + 0.45 * sin(p.l * 50 + i) : 1) : 1;
      this.P[i * 3] = p.x;
      this.P[i * 3 + 1] = p.y;
      this.P[i * 3 + 2] = p.z;
      this.C[j] = p.r * f;
      this.C[j + 1] = p.gg * f;
      this.C[j + 2] = p.b * f;
      this.C[j + 3] = p.add ? 0 : 0.5 + 0.5 * min(1, k * 3) * (p.a || 1);
      this.Z[i] = max(0, p.s) * (p.add ? 2 : 1);
    }
    for (const k in this.pg.attributes) this.pg.attributes[k].needsUpdate = true;
  }
  // há alguma coisa por baixo das cartas?
  get under() {
    return [...this.things].some((i) => i.under);
  }
  draw(R, w, h, layer = 0) {
    this.cam.layers.set(layer);
    this.dots.material.uniforms.px.value = h / 10;
    const s = this.shake;
    this.cam.position.x = sin(this.t * 71) * s * 0.22;
    this.cam.position.y = cos(this.t * 83) * s * 0.22;
    R.render(this.scene, this.cam);
  }
  clear() {
    for (const it of [...this.things]) this.kill(it);
    for (const p of this.p) p.l = 0;
    this.pull = null;
  }
}

// fita com largura constante ao longo de uma lista de pontos
class Fita {
  constructor(mat, most = 400) {
    this.most = most;
    this.pts = [];
    const g = new THREE.BufferGeometry();
    this.p = new THREE.BufferAttribute(new Float32Array(most * 6), 3);
    this.u = new THREE.BufferAttribute(new Float32Array(most * 4), 2);
    this.b = new THREE.BufferAttribute(new Float32Array(most * 2), 1);
    g.setAttribute('position', this.p);
    g.setAttribute('uv', this.u);
    g.setAttribute('born', this.b);
    const ix = [];
    for (let i = 0; i < most - 1; i++)
      ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(ix);
    this.m = new THREE.Mesh(g, mat);
    this.m.frustumCulled = false;
    this.m.renderOrder = 4;
  }
  set(w, z = 0.06) {
    const a = this.pts,
      n = min(a.length, this.most);
    let len = 0;
    for (let i = 0; i < n; i++) {
      const q = a[max(0, i - 1)],
        r = a[min(n - 1, i + 1)],
        d = hypot(r.x - q.x, r.y - q.y) || 1,
        nx = (-(r.y - q.y) / d) * w,
        ny = ((r.x - q.x) / d) * w;
      if (i) len += hypot(a[i].x - a[i - 1].x, a[i].y - a[i - 1].y);
      const Z = a[i].z ?? z;
      this.p.setXYZ(i * 2, a[i].x + nx, a[i].y + ny, Z);
      this.p.setXYZ(i * 2 + 1, a[i].x - nx, a[i].y - ny, Z);
      this.u.setXY(i * 2, len, 1);
      this.u.setXY(i * 2 + 1, len, -1);
      this.b.setX(i * 2, a[i].t || 0);
      this.b.setX(i * 2 + 1, a[i].t || 0);
    }
    this.len = len;
    this.p.needsUpdate = this.u.needsUpdate = this.b.needsUpdate = true;
    this.m.geometry.setDrawRange(0, max(0, n - 1) * 6);
  }
}
// tubo que se dobra: f(i/n) dá o centro e o raio de cada anel
class Tubo {
  constructor(n, m, mat) {
    this.n = n;
    this.m = m;
    const g = new THREE.BufferGeometry(),
      uv = [],
      ix = [];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        uv.push(j / m, i / n);
        if (i < n && j < m) {
          const a = i * (m + 1) + j;
          ix.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2);
        }
      }
    this.p = new THREE.BufferAttribute(new Float32Array((n + 1) * (m + 1) * 3), 3);
    this.q = new THREE.BufferAttribute(new Float32Array((n + 1) * (m + 1) * 3), 3);
    g.setAttribute('position', this.p);
    g.setAttribute('normal', this.q);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    this.mesh = mesh(g, mat);
    this.mesh.frustumCulled = false;
  }
  set(pts, rad, ref = V(0, 0, 1)) {
    const T = V(),
      N = V(),
      B = V();
    for (let i = 0; i <= this.n; i++) {
      T.subVectors(pts[min(this.n, i + 1)], pts[max(0, i - 1)]).normalize();
      B.crossVectors(T, ref);
      if (B.lengthSq() < 1e-4) B.set(1, 0, 0);
      B.normalize();
      N.crossVectors(B, T);
      const r = rad(i / this.n);
      for (let j = 0; j <= this.m; j++) {
        const a = (j / this.m) * 2 * PI,
          c = cos(a),
          s = sin(a),
          k = i * (this.m + 1) + j;
        const x = B.x * c + N.x * s,
          y = B.y * c + N.y * s,
          z = B.z * c + N.z * s;
        this.p.setXYZ(k, pts[i].x + x * r, pts[i].y + y * r, pts[i].z + z * r);
        this.q.setXYZ(k, x, y, z);
      }
    }
    this.p.needsUpdate = this.q.needsUpdate = true;
  }
}
// relâmpago entre dois pontos
function raio(P, a, b, { w = 0.16, c = '#9fd0ff', l = 0.28, jag = 0.5, n = 16 } = {}) {
  const col = new THREE.Color(c),
    f = new Fita(
      glsl(
        'uniform vec3 c;void main(){float d=abs(v.y);float a=pow(max(0.,1.-d),2.5)*.9+S(.26,.1,d)*2.;gl_FragColor=vec4((c*a+S(.2,.05,d))*k,0.);}',
        { c: new THREE.Vector3(col.r ** 0.4545, col.g ** 0.4545, col.b ** 0.4545) },
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      ),
      n + 1,
    );
  const roll = () => {
    f.pts = Array.from({ length: n + 1 }, (_, i) => {
      const k = i / n,
        j = sin(k * PI) ** 0.5 * jag;
      return {
        x: mix(a.x, b.x, k) + rnd(-j, j),
        y: mix(a.y, b.y, k) + rnd(-j, j),
        z: mix(a.z ?? 0.1, b.z ?? 0.1, k),
      };
    });
    f.set(w);
  };
  roll();
  let next = 0.05;
  P.live(f.m, (dt, t) => {
    if (t > next) (roll(), (next += 0.05));
    f.m.material.uniforms.k.value = (1 - t / l) * (0.6 + 0.4 * random());
    return t < l;
  });
}
const arc = (a, b, k, h) => V(mix(a.x, b.x, k), mix(a.y, b.y, k), 0.1 + 4 * h * k * (1 - k));
const cap = (list, n, P) => {
  while (list.length > n) P.kill(list.shift());
};

// ========== COMUNS ==========
function neve(P, from) {
  const snow = M('#f4f9ff', 0.85, 0, { emissive: '#9fc4ec', emissiveIntensity: 0.14 }),
    geo = new THREE.IcosahedronGeometry(1, 3);
  snow.userData.keep = true;
  const A = geo.attributes.position;
  for (let i = 0; i < A.count; i++) {
    const v = V().fromBufferAttribute(A, i),
      k = 1 + 0.07 * sin(v.x * 7 + v.y * 5) + 0.05 * sin(v.z * 11 + v.x * 3);
    A.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  geo.computeVertexNormals();
  const bits = [];
  const splat = (b) => {
    const g = group();
    const add = (x, y, r, z) => {
      const m = mesh(geo, snow, x, y, 0);
      m.userData.keep = true;
      m.scale.set(r, r * rnd(0.85, 1.1), r * z);
      m.rotation.z = random() * 6;
      g.add(m);
    };
    add(0, 0, 0.52, 0.55);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 2 * PI + rnd(-0.25, 0.25),
        d = rnd(0.4, 0.72);
      add(cos(a) * d, sin(a) * d, rnd(0.14, 0.33), 0.5);
    }
    for (let i = 0; i < 9; i++) {
      const a = random() * 2 * PI,
        d = rnd(0.95, 1.5);
      add(cos(a) * d, sin(a) * d, rnd(0.05, 0.12), 0.7);
    }
    g.position.set(b.x, b.y, 0);
    P.burst(b.x, b.y, 0.3, 46, {
      cols: ['#fff', '#dcecff'],
      v: 4.6,
      g: 9,
      add: false,
      s: 0.13,
      l: 0.9,
    });
    P.burst(b.x, b.y, 0.3, 14, {
      cols: ['#e8f3ff'],
      v: 1.6,
      add: false,
      a: 0.35,
      s: 0.5,
      grow: 1,
      l: 0.6,
    });
    P.fx('neve');
    bits.push(
      P.live(g, (dt, t) => {
        // dois segundos agarrada; depois escorrega e derrete
        const q = clamp((t - 2) / 0.9);
        g.scale.set(
          min(1, 0.4 + t * 9) * (1 - q * 0.45),
          min(1, 0.4 + t * 9) * (1 - q * 0.2),
          1 - q,
        );
        g.position.y = b.y - q * q * 0.7;
        if (q && random() < 0.25)
          P.puff(b.x + rnd(-0.5, 0.5), g.position.y - 0.4, 0.1, {
            c: '#bfe0ff',
            vy: -1.5,
            add: false,
            a: 0.6,
            s: 0.08,
            l: 0.5,
          });
        return q < 1;
      }),
    );
    cap(bits, 14, P);
  };
  return {
    down(p) {
      const a = V(from.x, from.y, 0),
        b = V(p.x, p.y, 0),
        m = mesh(geo, snow),
        L = 0.24 + a.distanceTo(b) * 0.03;
      m.userData.keep = true;
      P.fx('atira');
      P.live(
        m,
        (dt, t) => {
          const k = t / L;
          m.position.copy(arc(a, b, min(1, k), 2));
          m.scale.setScalar(0.34);
          m.rotation.x += 9 * dt;
          m.rotation.y += 7 * dt;
          P.puff(m.position.x, m.position.y, m.position.z, {
            c: '#fff',
            add: false,
            a: 0.5,
            s: 0.13,
            l: 0.3,
            vx: rnd(-0.4, 0.4),
            vy: rnd(-0.4, 0.4),
          });
          return k < 1;
        },
        () => !P.off && splat(b),
      );
    },
  };
}
function aviao(P, from) {
  const cols = ['#fffaf0', '#ffe08a', '#ff9c8c', '#9fd8ff', '#b9f0b5'],
    shape = () => {
      const g = new THREE.BufferGeometry(),
        n = [0, 0.95, 0];
      const q = [
        [n, [-0.62, -0.6, 0.16], [-0.06, -0.6, 0.1]],
        [n, [0.06, -0.6, 0.1], [0.62, -0.6, 0.16]],
        [n, [-0.06, -0.6, 0.1], [0, -0.55, -0.26]],
        [n, [0, -0.55, -0.26], [0.06, -0.6, 0.1]],
      ];
      g.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(2), 3));
      g.computeVertexNormals();
      return g;
    };
  const list = [];
  return {
    down(p) {
      const m = mesh(shape(), M(any(cols), 0.9, 0, { side: 2, flatShading: true })),
        b = V(p.x, p.y, 0.25),
        a = V(from.x, from.y, 0.3),
        side = random() < 0.5 ? -1 : 1,
        d = b.clone().sub(a),
        nrm = V(-d.y, d.x, 0)
          .normalize()
          .multiplyScalar(side * rnd(1.4, 2.6));
      // sobe, faz uma volta no ar e vem pousar onde se tocou
      const mid = a.clone().lerp(b, 0.45).add(nrm),
        R = 0.95,
        pts = [a, a.clone().lerp(mid, 0.55).setZ(1.5), mid.clone().setZ(2.2)];
      const dir = Math.atan2(b.y - mid.y, b.x - mid.x);
      for (let i = 1; i <= 7; i++) {
        const q = dir - side * (PI / 2) + side * ((i / 7) * 2 * PI);
        pts.push(
          V(
            mid.x + cos(q) * R - cos(dir - (side * PI) / 2) * R,
            mid.y + sin(q) * R - sin(dir - (side * PI) / 2) * R,
            2.2 + sin((i / 7) * PI) * 1.1,
          ),
        );
      }
      pts.push(mid.clone().lerp(b, 0.6).setZ(1), b);
      const c = new THREE.CatmullRomCurve3(pts),
        len = c.getLength(),
        D = len / 6.5;
      let old = 0;
      P.fx('papel');
      list.push(
        P.live(m, (dt, t) => {
          const k = min(1, t / D),
            e = k < 0.8 ? k : mix(0.8, 1, 1 - (1 - (k - 0.8) / 0.2) ** 1.6),
            q = c.getPointAt(e),
            T = c.getTangentAt(min(0.999, e));
          m.position.copy(q);
          const h = Math.atan2(T.y, T.x) - PI / 2;
          let turn = h - old;
          turn = Math.atan2(sin(turn), cos(turn));
          old = h;
          m.rotation.set(T.z * 0.6, 0, h, 'ZXY');
          m.rotation.y = near(m.rotation.y, k < 1 ? clamp(-turn * 9, -1, 1) : 0, 8, dt);
          const s = clamp(t * 6) * (1 - clamp((t - D - 2.6) / 0.35));
          m.scale.setScalar(max(0.001, s * 0.82));
          if (k < 1 && random() < 0.5)
            P.puff(q.x, q.y, q.z, { c: '#fff', add: false, a: 0.35, s: 0.07, l: 0.45 });
          return s > 0 || t < 1;
        }),
      );
      cap(list, 10, P);
    },
  };
}

// ========== RAROS ==========
function setas(P, from) {
  const wood = M('#b98248', 0.6),
    steel = M('#d5dae2', 0.2, 1),
    fin = [M('#d42b2b', 0.7, 0, { side: 2 }), M('#fff3d0', 0.7, 0, { side: 2 })];
  for (const m of [wood, steel, ...fin]) m.userData.keep = true;
  // a seta aponta para -y; a ponta está na origem
  const make = () => {
    const sh = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 10), wood, 0, 1.05, 0),
      tip = mesh(new THREE.ConeGeometry(0.1, 0.3, 4), steel, 0, 0.05, 0),
      g = group(sh, tip);
    tip.rotation.x = PI;
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(0.2, 0.14);
      s.lineTo(0.2, 0.52);
      s.lineTo(0, 0.42);
      const f = mesh(new THREE.ShapeGeometry(s), fin[i ? 1 : 0], 0, 1.5, 0),
        h = group(f);
      h.rotation.y = (i * 2 * PI) / 3;
      g.add(h);
    }
    return g;
  };
  const list = [],
    DN = V(0, -1, 0);
  return {
    down(p) {
      const g = make(),
        a = V(from.x, from.y, 0.2),
        b = V(p.x, p.y, 0),
        L = 0.17 + a.distanceTo(b) * 0.02;
      P.fx('arco');
      let hit = 0;
      const q0 = new THREE.Quaternion(),
        ax = V();
      let prev = a.clone();
      list.push(
        P.live(g, (dt, t) => {
          if (!hit) {
            const k = min(1, t / L),
              q = arc(a, b, k, 1.5);
            g.position.copy(q);
            const d = q.clone().sub(prev);
            if (d.lengthSq() > 1e-6) g.quaternion.setFromUnitVectors(DN, d.normalize());
            prev = q;
            if (k < 1) return;
            hit = t;
            // fica espetada, inclinada para de onde veio
            const back = a.clone().sub(b).setZ(0).normalize().multiplyScalar(0.95);
            g.quaternion.copy(
              q0.setFromUnitVectors(
                DN,
                back
                  .add(V(rnd(-0.12, 0.12), rnd(-0.12, 0.12), 0.75))
                  .negate()
                  .normalize(),
              ),
            );
            g.position.set(b.x, b.y, -0.05);
            ax.set(-back.y, back.x, 0).normalize();
            P.burst(b.x, b.y, 0.1, 16, {
              cols: ['#d8c09a', '#8fb7da'],
              v: 2.6,
              g: 8,
              add: false,
              s: 0.07,
              l: 0.6,
            });
            P.fx('espeta');
            return;
          }
          const u = t - hit,
            w = exp(-5 * u) * sin(u * 62) * 0.22;
          g.quaternion.copy(q0).premultiply(new THREE.Quaternion().setFromAxisAngle(ax, w));
          const o = clamp((u - 3.4) / 0.4);
          g.scale.setScalar(max(0.001, 1 - o));
          return o < 1;
        }),
      );
      cap(list, 16, P);
    },
  };
}
const SHAPES = {
  coração: (a) => [
    0.95 * sin(a) ** 3,
    (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a)) / 16,
  ],
  estrela: (a) => {
    const q = ((a / (2 * PI)) * 5) % 1,
      r = mix(1, 0.42, 1 - abs(q * 2 - 1));
    return [sin(a) * r, cos(a) * r];
  },
};
function foguete(P, from) {
  const SETS = [
    ['#ff5a7a', '#ffd0da'],
    ['#4fd0ff', '#e2f7ff'],
    ['#ffd24a', '#fff4c8'],
    ['#8cff7a', '#eaffe2'],
    ['#c28bff', '#f0e0ff'],
    ['#ff9a3c', '#fff0c0'],
  ];
  const body = M('#e02b3c', 0.35, 0, { clearcoat: 1 }),
    nose = M('#fff3d0', 0.4);
  body.userData.keep = nose.userData.keep = true;
  let n = 0;
  return {
    down(p) {
      const tip = mesh(new THREE.ConeGeometry(0.17, 0.34, 20), nose, 0, 0.5, 0),
        g = group(
          mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.66, 20), body),
          tip,
          mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), nose, 0.14, -0.5, 0),
        ),
        a = V(from.x, from.y, 0.3),
        b = V(p.x, p.y, 2.2),
        d = b.clone().sub(a),
        L = 0.45 + d.length() * 0.05,
        set = SETS[n % SETS.length],
        kind = ['bola', 'coração', 'bola', 'estrela', 'chuva'][n++ % 5];
      const face = Math.atan2(d.y, d.x) - PI / 2;
      P.fx('foguete');
      P.live(
        g,
        (dt, t) => {
          const k = (t / L) ** 1.5,
            w = sin(t * 26) * 0.07;
          g.position.copy(a).addScaledVector(d, min(1, k));
          g.position.x += cos(face) * w;
          g.rotation.z = face + sin(t * 26) * 0.12;
          for (let i = 0; i < 4; i++)
            P.puff(g.position.x + sin(face) * 0.5, g.position.y - cos(face) * 0.5, g.position.z, {
              c: any(['#ffd24a', '#ff8a2a', '#fff']),
              vx: sin(face) * 2 + rnd(-0.8, 0.8),
              vy: -cos(face) * 2 + rnd(-0.8, 0.8),
              s: 0.13,
              l: 0.45,
              g: 1,
            });
          return k < 1;
        },
        () => {
          if (P.off) return;
          P.fx('bum');
          P.shake = max(P.shake, 0.35);
          P.glow(b.x, b.y, set[0], 4.6, 0.7);
          P.burst(b.x, b.y, b.z, 12, { cols: ['#fff'], v: 1, s: 0.7, l: 0.25 });
          const f = SHAPES[kind];
          if (f)
            for (let i = 0; i < 150; i++) {
              const [x, y] = f((i / 150) * 2 * PI),
                v = 6.6 * rnd(0.94, 1.03);
              P.puff(b.x, b.y, b.z, {
                c: any(set),
                vx: x * v,
                vy: y * v,
                d: 2.2,
                g: 0.25,
                s: 0.15,
                l: rnd(1.1, 1.7),
                blink: 1,
              });
            }
          else if (kind === 'chuva')
            P.burst(b.x, b.y, b.z, 220, {
              cols: ['#ffd98a', '#fff0c0', '#ffb04a'],
              v: 4.6,
              d: 1.5,
              dy: 0.6,
              g: 0.9,
              s: 0.12,
              l: 2.1,
              blink: 1,
            });
          else {
            P.burst(b.x, b.y, b.z, 170, {
              cols: set,
              v: 6.4,
              shell: 1,
              d: 2.3,
              g: 0.5,
              s: 0.15,
              l: 1.3,
            });
            P.burst(b.x, b.y, b.z, 60, {
              cols: ['#fff', set[1]],
              v: 3,
              d: 2,
              s: 0.12,
              l: 1.5,
              blink: 1,
            });
          }
        },
      );
    },
  };
}

// ========== LENDÁRIOS ==========
function martelo(P, from) {
  const iron = M('#aeb6c4', 0.3, 1),
    gold = M('#f0b93a', 0.25, 1),
    skin = M('#6a3a1c', 0.8),
    rune = new THREE.MeshBasicMaterial({ color: '#7fd0ff' });
  const box = (w, h, d, m, ...p) => mesh(new THREE.BoxGeometry(w, h, d), m, ...p);
  // cabo ao longo de y, cabeça em cima
  const g = group(
    mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.25, 16), skin, 0, -0.35, 0),
    mesh(new THREE.SphereGeometry(0.16, 16, 12), gold, 0, -1, 0),
    box(1.45, 0.66, 0.72, iron, 0, 0.5, 0),
    box(0.14, 0.76, 0.82, gold, -0.66, 0.5, 0),
    box(0.14, 0.76, 0.82, gold, 0.66, 0.5, 0),
  );
  for (let i = 0; i < 5; i++) {
    const r = mesh(new THREE.TorusGeometry(0.105, 0.018, 6, 20), gold, 0, -0.85 + i * 0.2, 0);
    r.rotation.x = PI / 2;
    g.add(r);
  }
  for (const x of [-0.3, 0, 0.3]) {
    const r = mesh(new THREE.CircleGeometry(0.13, 3 + ((x * 10) & 3)), rune, x, 0.5, 0.375);
    r.castShadow = false;
    g.add(r);
  }
  const home = V();
  g.scale.setScalar(0.3);
  let st = 'casa',
    k = 0,
    a = home.clone(),
    b = home,
    spin = 0,
    queue = [];
  const hit = () => {
    P.fx('trovao');
    P.shake = 1;
    P.glow(b.x, b.y, '#8fc8ff', 7.5, 0.55);
    P.ring(b.x, b.y, '#9fd6ff', 4, 0.6);
    for (let i = 0; i < 3; i++)
      raio(P, V(b.x + rnd(-2, 2), 6, 3), V(b.x, b.y, 0.2), { w: 0.3, l: 0.45, jag: 0.55 });
    for (let i = 0; i < 7; i++) {
      const q = (i / 7) * 2 * PI + random() * 0.5,
        r = rnd(1.4, 2.9);
      raio(P, V(b.x, b.y), V(b.x + cos(q) * r, b.y + sin(q) * r), {
        w: 0.1,
        l: rnd(0.3, 0.8),
        jag: 0.3,
        n: 9,
      });
    }
    P.burst(b.x, b.y, 0.2, 90, {
      cols: ['#fff', '#9fd6ff', '#5aa8ff'],
      v: 7,
      g: 7,
      s: 0.12,
      l: 0.8,
    });
    const m = quad(
      `void main(){float r=length(v),a=atan(v.y,v.x);float j=0.;for(int i=0;i<3;i++){float f=float(i);vec2 q=rt(f*1.1)*v;float s=6.+f*3.;float e=atan(q.y,q.x)/6.2832*s;float c=abs(fract(e+.35*(n(vec2(r*6.,f*9.+floor(e)))-.5))-.5)/s*6.28*r;j+=S(.022,.0,c)*S(.95-.2*f,.1,r);}
float b=S(.75,.0,r)*(.5+.5*n(v*9.));float al=clamp(b*.75+j*.6,0.,1.)*min(1.,(1.-k)*2.);gl_FragColor=vec4(vec3(.02,.03,.05)*al+vec3(.35,.75,1.)*j*pow(1.-k,2.5)*1.6,al);}`,
    );
    m.position.set(b.x, b.y, 0.02);
    m.scale.setScalar(2.1);
    m.rotation.z = random() * 6;
    P.live(m, (dt, t) => ((m.material.uniforms.k.value = t / 2.4), t < 2.4));
  };
  const it = P.live(g, (dt, t) => {
    const r = rest(from);
    home.set(r.x, r.y + 1.1 * r.s, 0.9);
    g.scale.setScalar(near(g.scale.x, st === 'casa' ? r.s : 1, 9, dt));
    if (st === 'casa') {
      g.position.set(home.x, home.y + sin(t * 2) * 0.07, home.z);
      g.rotation.set(0.25, sin(t * 1.1) * 0.5, 0.35 + sin(t * 1.7) * 0.06);
      if (random() < 0.06)
        raio(
          P,
          V(home.x + rnd(-0.6, 0.6) * r.s, home.y + 0.5 * r.s, 1.3),
          V(home.x + rnd(-0.9, 0.9) * r.s, home.y + rnd(0, 1.1) * r.s, 1.3),
          { w: 0.05, l: 0.15, jag: 0.16, n: 6 },
        );
      if (queue.length) {
        b = queue.shift();
        a = g.position.clone();
        st = 'vai';
        k = 0;
        P.fx('gira');
      }
      return;
    }
    if (st === 'bate') {
      if ((k += dt) > 0.3) {
        st = 'volta';
        k = 0;
        a = g.position.clone();
      }
      return;
    }
    const go = st === 'vai';
    k += dt / (go ? 0.42 : 0.5);
    spin += dt * 24;
    const to = go ? V(b.x, b.y, 0.45) : home,
      q = arc(a, to, min(1, k), go ? 3 : 1.6);
    q.z += mix(a.z, to.z, min(1, k)) - 0.1;
    g.position.copy(q);
    g.rotation.set(0.25, 0, spin);
    P.puff(q.x, q.y, q.z, { c: '#8fd0ff', s: 0.3, l: 0.3 });
    if (k >= 1) {
      if (go) {
        g.rotation.set(-1.1, 0, rnd(-0.4, 0.4));
        g.position.z = 0.75;
        g.position.y -= 0.45;
        st = 'bate';
        k = 0;
        hit();
      } else {
        st = 'casa';
        P.fx('apanha');
      }
    }
  });
  return { down: (p) => queue.length < 2 && queue.push(V(p.x, p.y)), end: () => P.kill(it) };
}
// onde fica pousado, em pequeno, o que não está a ser usado
const rest = (from) => from.rest || { x: from.x + 1.4, y: from.y + 1, s: 0.6 };

function dragao(P, from) {
  const N = 46,
    scale = paint(64, 512, (g) => {
      g.fillStyle = '#c21d1d';
      g.fillRect(0, 0, 64, 512);
      for (let y = 0; y < 64; y++)
        for (let x = 0; x < 4; x++) {
          g.fillStyle = (x + y) % 2 ? '#e2412a' : '#8f1016';
          g.beginPath();
          g.arc(x * 16 + (y % 2) * 8, y * 8, 8, 0, PI);
          g.fill();
        }
    }),
    red = M('#d6281f', 0.35, 0, { clearcoat: 0.7 }),
    gold = M('#f5bb3a', 0.25, 0.85),
    white = M('#fff', 0.3),
    eyeM = new THREE.MeshBasicMaterial({ color: '#ffe95a' }),
    dark = M('#1a0606', 0.4);
  const body = new Tubo(N, 14, M('#fff', 0.38, 0.1, { map: scale, clearcoat: 0.6 }));
  const spines = Array.from({ length: 30 }, (_, i) =>
    mesh(new THREE.ConeGeometry(0.1, 0.42, 4), gold),
  );
  const legs = [0.2, 0.52].flatMap((at) =>
    [-1, 1].map((s) => {
      const l = group(
        mesh(new THREE.CapsuleGeometry(0.1, 0.35, 6, 10), red, 0.3, 0, 0),
        mesh(new THREE.ConeGeometry(0.13, 0.25, 5), gold, 0.62, -0.08, 0),
      );
      l.children[0].rotation.z = PI / 2;
      l.children[1].rotation.z = -1.9;
      Object.assign(l.userData, { at, s });
      return l;
    }),
  );
  // cabeça a olhar para +x
  const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const b = mesh(new THREE.SphereGeometry(r, 24, 18), m, x, y, z);
    b.scale.set(sx, sy, sz);
    return b;
  };
  const jaw = group(ball(0.25, red, 0.36, 0, -0.1, 1.5, 0.85, 0.4)),
    head = group(
      ball(0.44, red, 0, 0, 0, 1.1, 1, 0.85),
      ball(0.3, red, 0.48, 0, 0.02, 1.45, 0.88, 0.62),
      jaw,
    );
  for (const s of [-1, 1]) {
    const horn = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          V(-0.1, s * 0.22, 0.25),
          V(-0.45, s * 0.4, 0.5),
          V(-0.95, s * 0.42, 0.52),
          V(-1.25, s * 0.62, 0.6),
        ]),
        16,
        0.06,
        8,
      ),
      e = ball(0.12, eyeM, 0.24, s * 0.27, 0.25);
    e.add(ball(0.06, dark, 0.05, 0, 0.08, 0.7, 1.3, 1));
    head.add(
      mesh(horn, gold),
      e,
      ball(0.08, gold, 0.88, s * 0.13, 0.13),
      ball(0.09, gold, 0.1, s * 0.33, 0.33, 2.2, 0.6, 0.6),
    );
    for (let i = 0; i < 5; i++) {
      const m = mesh(
        new THREE.ConeGeometry(0.09, 0.55, 5),
        gold,
        -0.25 - i * 0.07,
        s * (0.28 + i * 0.05),
        -0.05 + i * 0.05,
      );
      m.rotation.z = (s * PI) / 2 + s * (0.5 - i * 0.12) + (s > 0 ? 0 : 0);
      m.rotation.z = Math.atan2(s * 0.5, -0.9) - PI / 2;
      head.add(m);
    }
    for (let i = 0; i < 3; i++) {
      const th = mesh(
        new THREE.ConeGeometry(0.035, 0.12, 6),
        white,
        0.55 + i * 0.13,
        s * (0.2 - i * 0.03),
        -0.08,
      );
      th.rotation.x = -PI / 2;
      head.add(th);
    }
  }
  const wisk = [-1, 1].map((s) => {
    const t = new Tubo(14, 6, gold);
    t.s = s;
    return t;
  });
  const g = group(body.mesh, head, ...spines, ...legs, ...wisk.map((w) => w.mesh));
  const pts = Array.from({ length: N + 1 }, (_, i) => V(from.x, from.y - i * 0.13, 1)),
    pos = V(from.x, from.y, 1),
    vel = V(0, 2, 0);
  let to = null,
    ang = PI / 2,
    fire = 0,
    wait = 0;
  const it = P.live(
    g,
    (dt, t) => {
      wait -= dt;
      const aim = to && wait > 0 ? to : { x: sin(t * 0.55) * P.w * 0.62, y: sin(t * 1.1) * 2.3 };
      const dx = aim.x - pos.x,
        dy = aim.y - pos.y,
        d = hypot(dx, dy);
      let w = Math.atan2(dy, dx) - ang;
      w = Math.atan2(sin(w), cos(w));
      ang += clamp(w, -1, 1) * 5.2 * dt + sin(t * 7) * 0.9 * dt;
      const sp = clamp(d * 2.6, 2.6, 8.5) * (fire > 0 ? 0.45 : 1);
      vel.set(cos(ang) * sp, sin(ang) * sp, 0);
      pos.addScaledVector(vel, dt);
      pos.z = 1.1 + 0.35 * sin(t * 2.3);
      pts[0].copy(pos);
      const gap = 0.15;
      for (let i = 1; i <= N; i++) {
        const q = pts[i].clone().sub(pts[i - 1]),
          l = q.length();
        if (l > gap) pts[i].copy(pts[i - 1]).addScaledVector(q, gap / l);
        pts[i].z = 1.05 + 0.38 * sin(t * 2.3 - i * 0.28);
      }
      const rad = (k) => 0.33 * (k < 0.1 ? 0.75 + k * 2.5 : 1) * (1 - k) ** 0.55 + 0.015;
      body.set(pts, rad);
      head.position.copy(pos);
      head.rotation.set(0, 0, ang);
      jaw.rotation.y = fire > 0 ? 0.55 : 0.08 + 0.06 * sin(t * 4);
      spines.forEach((s, i) => {
        const k = 2 + i * 1.42,
          j = min(N - 1, floor(k)),
          f = Math.atan2(pts[j].y - pts[j + 1].y, pts[j].x - pts[j + 1].x);
        s.position.copy(pts[j]);
        s.position.z += rad(j / N) + 0.08;
        s.rotation.set(0, 0, 0);
        s.quaternion.setFromUnitVectors(
          V(0, 1, 0),
          V(-cos(f) * 0.9, -sin(f) * 0.9, 0.75).normalize(),
        );
        s.scale.setScalar(1.15 - (j / N) * 0.8);
      });
      for (const l of legs) {
        const j = floor(l.userData.at * N),
          f = Math.atan2(pts[j].y - pts[j + 1].y, pts[j].x - pts[j + 1].x);
        l.position.copy(pts[j]);
        l.position.z -= 0.12;
        l.rotation.set(
          0,
          0,
          f + l.userData.s * (PI / 2 + 0.35 * sin(t * 6 + l.userData.at * 9 + l.userData.s)),
        );
      }
      for (const q of wisk) {
        const line = Array.from({ length: 15 }, (_, i) => {
          const k = i / 14,
            r = 0.85 - k * 1.5,
            y = q.s * (0.16 + 0.75 * sin(k * 2.2) + 0.16 * sin(t * 5 - k * 6) * k);
          return V(
            pos.x + cos(ang) * r - sin(ang) * y,
            pos.y + sin(ang) * r + cos(ang) * y,
            pos.z + 0.1,
          );
        });
        q.set(line, (k) => 0.035 * (1 - k) + 0.008);
      }
      if (fire > 0) {
        fire -= dt;
        for (let i = 0; i < 7; i++) {
          const a = ang + rnd(-0.22, 0.22),
            v = rnd(6, 10);
          P.puff(pos.x + cos(ang) * 1.05, pos.y + sin(ang) * 1.05, pos.z, {
            c: any(['#e8480a', '#ff8a1a', '#ffc04a', '#c92a06']),
            vx: cos(a) * v,
            vy: sin(a) * v,
            vz: -1,
            d: 2.4,
            s: 0.16,
            grow: 0.5,
            l: rnd(0.35, 0.7),
          });
        }
      } else if (random() < 0.12)
        P.puff(pos.x + cos(ang) * 0.95, pos.y + sin(ang) * 0.95, pos.z + 0.1, {
          c: '#ffb04a',
          s: 0.1,
          l: 0.5,
        });
    },
    null,
    true,
  );
  return {
    down(p) {
      to = p;
      wait = 2.5;
      fire = 0.9;
      P.fx('fogo');
    },
    move(p) {
      to = p;
      wait = 2.5;
    },
    hover: true,
    end: () => P.kill(it),
  };
}

// ========== MÍTICOS ==========
function varinha(P, from) {
  const LIFE = 7,
    wood = M('#3a1d12', 0.45, 0, { clearcoat: 0.8 }),
    gold = M('#f6c04a', 0.2, 1),
    gem = new THREE.MeshBasicMaterial({ color: '#fff' });
  // a ponta está na origem
  const body = new Tubo(20, 12, wood),
    line = Array.from({ length: 21 }, (_, i) =>
      V(
        (i / 20) * 1.55 + 0.1,
        -(i / 20) * 1.75 - 0.1 + sin((i / 20) * PI) * 0.1,
        0.35 + (i / 20) * 0.9,
      ),
    );
  body.set(line, (k) => 0.045 + 0.06 * k + (k > 0.72 ? 0.035 : 0) + 0.012 * sin(k * 34));
  const wand = group(
    body.mesh,
    mesh(new THREE.OctahedronGeometry(0.15), gem, 0, 0, 0.3),
    mesh(new THREE.SphereGeometry(0.15, 16, 12), gold, 1.72, -1.95, 1.3),
  );
  const halo = quad(
    'void main(){float r=length(v),a=atan(v.y,v.x);float s=pow(max(0.,1.-r),3.)*1.2+.5*pow(max(0.,1.-r),1.5)*pow(abs(cos(a*2.+t*1.4)),22.);gl_FragColor=vec4(pal(t*.25+r*.3)*s+pow(max(0.,1.-r*2.2),2.),0.);}',
  );
  halo.position.z = 0.4;
  halo.scale.setScalar(1.1);
  wand.add(halo);
  let to = rest(from),
    st = null,
    idle = 9;
  wand.position.set(to.x, to.y, 0);
  const it = P.live(wand, (dt, t) => {
    // depois de desenhar volta para o lugar, pequena, para não tapar as cartas
    const r = rest(from),
      home = (idle += st ? -idle : dt) > 1.2,
      a = home ? { x: r.x, y: r.y + 1.7 * r.s } : to;
    wand.position.x = near(wand.position.x, a.x, home ? 7 : 26, dt);
    wand.position.y = near(wand.position.y, a.y, home ? 7 : 26, dt);
    wand.scale.setScalar(near(wand.scale.x, home ? r.s * 0.9 : 1, 9, dt));
    wand.children[1].rotation.y += 4 * dt;
    wand.rotation.z = 0.06 * sin(t * 2);
    if (random() < (st ? 0.9 : 0.12)) spark(wand.position, 1);
  });
  const spark = (p, n) => {
    for (let i = 0; i < n; i++) {
      const c = new THREE.Color().setHSL((P.t * 0.25 + random() * 0.2) % 1, 1, 0.72);
      P.puff(p.x + rnd(-0.1, 0.1), p.y + rnd(-0.1, 0.1), 0.3, {
        c,
        vx: rnd(-1, 1),
        vy: rnd(-1, 1) - 0.3,
        d: 1,
        s: rnd(0.07, 0.17),
        l: rnd(0.5, 1.3),
        blink: 1,
      });
    }
  };
  const ink = () =>
    glsl(
      `varying float b;uniform float L;void main(){float a=t-b,d=abs(v.y);float e=a/L;float di=fb(vec2(v.x*2.2,v.y*.9+3.));float al=S(0.,.06,a)*S(e*1.25-.25,e*1.25-.1,di+.02)*step(e,1.);if(e>.72)al*=S(1.,.9,e);
float w=.22+.07*sin(v.x*9.-t*7.);vec3 c=pal(v.x*.11-t*.18);float core=S(w,w*.35,d),gl=pow(max(0.,1.-d),2.2);float fl=.8+.5*n(vec2(v.x*5.-t*5.,v.y*2.));
gl_FragColor=vec4((c*gl*1.15*fl+mix(c,vec3(1.),.75)*core)*al,core*al*.85);}`,
      { L: LIFE },
      'attribute float born;varying vec2 v;varying float b;void main(){v=uv;b=born;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    );
  const isCircle = (a) => {
    if (a.length < 14) return null;
    const cx = a.reduce((s, p) => s + p.x, 0) / a.length,
      cy = a.reduce((s, p) => s + p.y, 0) / a.length,
      r = a.map((p) => hypot(p.x - cx, p.y - cy)),
      m = r.reduce((s, x) => s + x, 0) / r.length,
      dev = sqrt(r.reduce((s, x) => s + (x - m) ** 2, 0) / r.length) / m,
      gap = hypot(a[0].x - a.at(-1).x, a[0].y - a.at(-1).y);
    return m > 0.55 && dev < 0.2 && gap < m * 0.9 ? { x: cx, y: cy, r: m } : null;
  };
  const portal = (c) => {
    P.fx('portal');
    P.shake = 0.5;
    const m =
      quad(`void main(){float r=length(v),a=atan(v.y,v.x);float R=.72*min(1.,k*1.2);float ed=.05*(fb(vec2(a*3.,t*2.))-.5);float d=r-R-ed;
vec2 q=rt(t*.5+3./(r+.25))*v;vec3 sky=mix(vec3(.02,.0,.09),vec3(.35,.06,.55),fb(q*3.+t*.2));sky+=vec3(.1,.6,.9)*pow(fb(q*4.5-t*.3),3.)*2.5;vec2 s=rt(t*.2)*v*(14.+4.*r);sky+=step(.985,h(floor(s)))*S(.5,.1,length(fract(s)-.5))*1.6;sky*=.5+r;
float in_=S(.01,-.02,d);float rg=.022/(abs(d)+.012)*S(.28,.0,abs(d));float sw=pow(.5+.5*sin(a*5.-t*9.+r*20.),3.);vec3 f=mix(vec3(1.,.45,.08),vec3(1.,.85,.4),sw)*rg*(.6+.9*sw);float al=in_*k;gl_FragColor=vec4((sky*in_+f)*k,al);}`);
    m.position.set(c.x, c.y, 0.07);
    m.scale.setScalar(c.r / 0.72);
    const gone = 3.6;
    let n = 0;
    P.live(m, (dt, t) => {
      m.material.uniforms.k.value = min(clamp(t * 3), clamp((gone - t) * 3));
      for (let i = 0; i < 3; i++) {
        const a = random() * 2 * PI;
        P.puff(c.x + cos(a) * c.r, c.y + sin(a) * c.r, 0.1, {
          c: any(['#ffb04a', '#ffe08a', '#ff7a1a']),
          vx: -sin(a) * 3.5 + cos(a),
          vy: cos(a) * 3.5 + sin(a),
          vz: 1,
          d: 1.5,
          s: 0.1,
          l: 0.6,
        });
      }
      // do portal saltam fichas e cartas de brincar
      if (t > 0.35 && t < gone - 0.9 && t > n * 0.1) {
        n++;
        const card = n % 3 === 0,
          q = card
            ? mesh(new THREE.BoxGeometry(0.5, 0.7, 0.02), M('#fff6e2', 0.5))
            : mesh(
                new THREE.CylinderGeometry(0.24, 0.24, 0.07, 24),
                M(any(['#e0322f', '#2f7fd0', '#f0b93a', '#2fa060', '#8a3fd0']), 0.35, 0.1, {
                  clearcoat: 1,
                }),
              ),
          a = random() * 2 * PI,
          w = V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9));
        const v = V(cos(a) * rnd(1, 3), sin(a) * rnd(1, 3), rnd(7, 10));
        q.position.set(c.x, c.y, 0.1);
        P.live(q, (dt2, t2) => {
          v.z -= 15 * dt2;
          q.position.addScaledVector(v, dt2);
          q.rotation.x += w.x * dt2;
          q.rotation.y += w.y * dt2;
          if (q.position.z < 0.08 && v.z < 0) {
            q.position.z = 0.08;
            v.z *= -0.4;
            v.x *= 0.6;
            v.y *= 0.6;
            w.multiplyScalar(0.3);
          }
          q.scale.setScalar(max(0.001, min(1, t2 * 5) * (1 - clamp((t2 - 1.9) / 0.4))));
          return t2 < 2.3;
        });
      }
      return t < gone;
    });
  };
  return {
    down(p) {
      to = p;
      idle = 0;
      const f = new Fita(ink());
      f.pts.push({ x: p.x, y: p.y, t: P.t });
      st = f;
      P.fx('magia');
      P.live(f.m, () => f === st || P.t - (f.pts.at(-1)?.t || 0) < LIFE);
    },
    move(p) {
      to = p;
      if (!st) return;
      const a = st.pts,
        l = a.at(-1),
        d = hypot(p.x - l.x, p.y - l.y);
      if (d < 0.07) return;
      // pontos a meio, para as curvas ficarem redondas mesmo a desenhar depressa
      const n = min(12, Math.ceil(d / 0.12)),
        pr = a.at(-2) || l;
      for (let i = 1; i <= n && a.length < 400; i++) {
        const k = i / n,
          b = (1 - k) * k * 0.5;
        a.push({
          x: mix(l.x, p.x, k) + (l.x - pr.x) * b,
          y: mix(l.y, p.y, k) + (l.y - pr.y) * b,
          t: P.t,
        });
      }
      st.set(0.2);
      spark(p, 3);
      if (random() < 0.15) P.fx('risco');
    },
    up() {
      if (!st) return;
      const c = isCircle(st.pts);
      if (st.pts.length < 3) {
        P.burst(to.x, to.y, 0.3, 50, {
          cols: ['#ff8ad0', '#8ad8ff', '#fff3a0', '#fff'],
          v: 4,
          s: 0.13,
          l: 1.1,
          blink: 1,
        });
        P.ring(to.x, to.y, '#ffb0f0', 1.6, 0.5);
      }
      st = null;
      if (c) portal(c);
    },
    end: () => P.kill(it),
  };
}

function buraco(P) {
  let hole = null;
  return {
    down(p) {
      if (hole) return;
      const m = quad(`void main(){vec2 p=v*3.2;float r=length(p);float R=.62*k;vec2 q=rt(.32)*p;
float sw=atan(p.y,p.x)+2.4/(r+.2)-t*2.6;float gas=fb(vec2(sw*1.6,r*2.-t*.6))*.7+.3*sin(sw*3.);float halo=S(3.1,.6,r);
vec3 c=vec3(0.);float al=S(3.,1.1,r)*.72*k;c+=mix(vec3(.28,.05,.5),vec3(.05,.35,.75),gas)*pow(max(0.,gas),1.5)*halo*1.1*k;
float pr=abs(r-R*1.32);c+=vec3(1.,.82,.55)*(.03*k/(pr+.02))*S(.6,0.,pr);
float hh=S(R*1.02,R*.96,r);c*=1.-hh;al=max(al,hh);
vec2 e=vec2(q.x,q.y*5.2);float er=length(e);float band=S(R*1.25,R*1.6,er)*S(R*4.4,R*2.2,er);float st=.55+.6*n(vec2(atan(e.y,e.x)*5.-t*5.,er*6.))+.3*sin(er*26.-t*3.);float front=step(q.y,0.)+step(R*1.02,r);
vec3 dk=mix(vec3(1.,.35,.06),vec3(1.,.93,.72),S(R*3.4,R*1.3,er))*(1.15+.6*q.x/(R*3.+.01));float da=band*clamp(st,0.,1.6)*min(1.,front)*k;c=mix(c,dk*st*1.25,min(1.,da));al=max(al,da);
float tp=S(.1*k,.0,abs(length(vec2(q.x,q.y*.92))-R*1.52))*step(0.,q.y+.1)*(.5+.5*st);c+=vec3(1.,.7,.35)*tp*k;gl_FragColor=vec4(c,clamp(al,0.,1.));}`);
      m.position.set(p.x, p.y, 1);
      m.renderOrder = 6;
      hole = { m, x: p.x, y: p.y, to: p, k: 0, t: 0 };
      P.fx('suga');
      const h = hole;
      h.it = P.live(m, (dt, t) => {
        h.t = t;
        h.k = near(h.k, 1, 1.5, dt);
        h.x = near(h.x, h.to.x, 7, dt);
        h.y = near(h.y, h.to.y, 7, dt);
        m.position.set(h.x, h.y, 1);
        m.scale.setScalar(3.3);
        m.material.uniforms.k.value = h.k;
        P.pull = { x: h.x, y: h.y, k: h.k };
        P.shake = max(P.shake, 0.12 * h.k);
        for (let i = 0; i < 9; i++) {
          const a = random() * 2 * PI,
            r = rnd(2.5, 6);
          P.puff(h.x + cos(a) * r, h.y + sin(a) * r, 0.4, {
            c: any(['#ffb45a', '#a67bff', '#6ac8ff', '#fff']),
            vx: -sin(a) * 2,
            vy: cos(a) * 2,
            d: 0.4,
            s: rnd(0.06, 0.15),
            l: 1.6,
            pull: h,
          });
        }
        if (t > 6) this.up();
      });
    },
    move(p) {
      if (hole) hole.to = p;
    },
    up() {
      const h = hole;
      if (!h) return;
      hole = null;
      P.kill(h.it);
      P.pull = null;
      const k = 0.35 + 0.65 * clamp(h.t / 1.6);
      P.fx('nova');
      P.shake = 1.5 * k;
      P.glow(h.x, h.y, '#fff', 11 * k, 0.5);
      P.glow(h.x, h.y, '#b58aff', 9 * k, 1.1);
      P.ring(h.x, h.y, '#ffd9a0', 9 * k, 0.9);
      P.ring(h.x, h.y, '#8ad0ff', 6 * k, 1.2);
      for (const p of P.p) p.pull = null;
      P.burst(h.x, h.y, 0.6, 330 * k, {
        cols: ['#fff', '#ffd08a', '#b58aff', '#6ad0ff', '#ff7ac0'],
        v: 11,
        d: 1.3,
        s: 0.16,
        l: 1.7,
        blink: 1,
      });
    },
    get pull() {
      return hole;
    },
    end() {
      this.up();
    },
  };
}

const KRAKEN = 0.6; // do tamanho de um lugar da mesa, para não a tapar toda
function kraken(P) {
  const skin = paint(128, 512, (g) => {
    const d = g.createLinearGradient(0, 0, 128, 0);
    d.addColorStop(0, '#4b1a7a');
    d.addColorStop(0.5, '#7a2aa0');
    d.addColorStop(0.75, '#f08ac0');
    d.addColorStop(1, '#4b1a7a');
    g.fillStyle = d;
    g.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = '#2a0c5088';
      g.beginPath();
      g.arc(random() * 66, random() * 512, rnd(2, 7), 0, 7);
      g.fill();
    }
    for (let y = 8; y < 512; y += 21)
      for (const x of [84, 108]) {
        g.fillStyle = '#ffe0ee';
        g.beginPath();
        g.ellipse(x, y + (x > 90 ? 10 : 0), 9, 8, 0, 0, 7);
        g.fill();
        g.fillStyle = '#b0407e';
        g.beginPath();
        g.ellipse(x, y + (x > 90 ? 10 : 0), 4.5, 4, 0, 0, 7);
        g.fill();
      }
  });
  const list = [];
  return {
    down(p) {
      const K = 8,
        mat = M('#fff', 0.22, 0, { map: skin, clearcoat: 1, clearcoatRoughness: 0.15 }),
        arms = Array.from({ length: K }, (_, i) => ({
          T: new Tubo(30, 12, mat),
          a: (i / K) * 2 * PI + 0.2,
          s: random() * 6,
          d: rnd(0, 0.25),
          l: rnd(3.1, 4.1),
          side: i % 2 ? 1 : -1,
        }));
      const pool =
        quad(`void main(){float r=length(v),a=atan(v.y,v.x);float R=.9*k;float w=fb(vec2(a*2.+5./(r+.2)+t*2.,r*5.-t))+.25*sin(a*3.+9./(r+.3)+t*4.);
vec3 c=mix(vec3(.0,.03,.09),vec3(.04,.38,.5),w*S(.0,.9,r));c+=vec3(.75,1.,1.)*S(.62,.8,w)*S(.15,.7,r)*.8;float e=S(R,R-.1,r+.07*fb(v*6.));
c+=vec3(.7,1.,1.)*S(.07,0.,abs(r+.07*fb(v*6.)-R+.06))*.7;
// o olho
float o=clamp(k*1.6-.6,0.,1.)*(1.-S(.96,1.,sin(t*1.7)));vec2 q=v*2.6;float lid=abs(q.y)-o*.62*(1.-q.x*q.x*.95);float er=length(q-vec2(sin(t*1.3)*.2,cos(t*.9)*.05));
vec3 ir=mix(vec3(1.,.9,.25),vec3(.95,.3,.05),S(.1,.55,er+.15*n(vec2(atan(q.y,q.x)*9.,2.))));ir=mix(ir,vec3(.02,0.,.02),S(1.,.8,abs(q.x-sin(t*1.3)*.2)/.13+pow(abs(q.y)/.5,2.)));ir=mix(ir,vec3(.35,.05,.2),S(.5,.62,er));ir+=S(.1,.03,length(q-vec2(-.18,.2)));
float in_=S(.02,-.03,lid)*step(abs(q.x),1.)*step(.01,o);c=mix(c,ir,in_);c=mix(c,vec3(.25,.05,.3),S(.06,.0,abs(lid))*step(abs(q.x),1.05)*step(.01,o));gl_FragColor=vec4(c*e,e);}`);
      pool.scale.setScalar(2.6);
      pool.position.set(0, 0, 0.02);
      const g = group(pool, ...arms.map((a) => a.T.mesh));
      g.position.set(p.x, p.y, 0);
      g.scale.setScalar(KRAKEN);
      const D = 4.4;
      P.fx('kraken');
      P.shake = 0.5;
      let slam = 0;
      list.push(
        P.live(g, (dt, t) => {
          const out = ease(clamp(t / 0.55)) * (1 - ease(clamp((t - D + 0.9) / 0.9)));
          pool.material.uniforms.k.value = clamp(t * 3) * clamp((D - t) * 2.2);
          // levantam-se, contorcem-se e batem todos na mesa
          const hit = clamp((t - 2.3) / 0.16) * (1 - ease(clamp((t - 2.75) / 0.6))),
            wind = ease(clamp((t - 1.7) / 0.55)) * (1 - clamp((t - 2.3) / 0.16));
          if (hit >= 1 && !slam) {
            slam = 1;
            P.fx('pancada');
            P.shake = 1;
            P.ring(p.x, p.y, '#9ff0ff', 6 * KRAKEN, 0.8);
            for (const a of arms)
              P.burst(p.x + cos(a.a) * 2.9 * KRAKEN, p.y + sin(a.a) * 2.5 * KRAKEN, 0.2, 14, {
                cols: ['#dffaff', '#8fdcea'],
                v: 4,
                g: 9,
                add: false,
                a: 0.85,
                s: 0.13,
                l: 0.8,
              });
          }
          for (const a of arms) {
            const pts = [],
              q = V(cos(a.a) * 0.9, sin(a.a) * 0.75, -0.2),
              o = clamp(out * 1.25 - a.d),
              L = (a.l * o) / 30;
            pts.push(q.clone());
            for (let i = 1; i <= 30; i++) {
              const k = i / 30,
                curl =
                  a.side *
                  (k * k * (2.9 + sin(t * 2.1 + a.s) * 0.9) * (1 - hit * 0.85) +
                    0.5 * sin(k * 5 - t * 3.2 + a.s) * (1 - hit)),
                th = a.a + curl,
                lift = (0.95 - k * 1.1 + wind * 0.6) * (1 - hit) + hit * (0.5 - k);
              q.x += cos(th) * L * 0.9;
              q.y += sin(th) * L * 0.9 + L * 0.28 * (1 - hit);
              q.z = max(0.16, q.z + lift * L * 1.3);
              pts.push(q.clone());
            }
            a.T.mesh.visible = o > 0.02;
            a.T.set(pts, (k) => (0.36 * (1 - k) ** 0.8 + 0.03) * min(1, o * 2), V(0, 0, 1));
          }
          if (random() < 0.5 && t < D - 0.6) {
            const q = random() * 2 * PI;
            P.puff(p.x + cos(q) * 2.4 * KRAKEN, p.y + sin(q) * 2.4 * KRAKEN, 0.1, {
              c: '#dffaff',
              vx: cos(q),
              vy: sin(q),
              vz: 3,
              g: 8,
              add: false,
              a: 0.8,
              s: 0.1,
              l: 0.6,
            });
          }
          return t < D;
        }),
      );
      cap(list, 2, P);
    },
  };
}

function meteoro(P) {
  const rock = () => {
      const g = new THREE.IcosahedronGeometry(1, 4),
        A = g.attributes.position,
        v = V();
      for (let i = 0; i < A.count; i++) {
        v.fromBufferAttribute(A, i);
        const k =
          1 +
          0.16 * sin(v.x * 4 + 1) * sin(v.y * 5) +
          0.1 * sin(v.z * 9 + v.x * 6) +
          0.05 * sin(v.y * 17);
        A.setXYZ(i, v.x * k, v.y * k, v.z * k);
      }
      g.computeVertexNormals();
      return g;
    },
    stone = M('#3b2a26', 0.95, 0, { emissive: '#ff4a10', emissiveIntensity: 0.25 }),
    R = rock();
  stone.userData.keep = true;
  return {
    down(p) {
      const sky = V(p.x + 6.5, p.y + 7.5, 9),
        b = V(p.x, p.y, 0.3),
        m = mesh(R, stone),
        L = 0.95;
      m.userData.keep = true;
      const mark = quad(
        'void main(){float r=length(v);float a=S(.06,0.,abs(r-mix(1.,.45,k)))+S(1.,.0,r)*.5*k;gl_FragColor=vec4(vec3(1.,.35,.08)*a*(.6+.4*sin(t*30.)),0.);}',
      );
      mark.position.set(p.x, p.y, 0.03);
      mark.scale.setScalar(1.7);
      P.live(mark, (dt, t) => ((mark.material.uniforms.k.value = t / L), t < L));
      P.fx('meteoro');
      const d = sky.clone().sub(b).normalize();
      P.live(
        m,
        (dt, t) => {
          const k = (t / L) ** 1.7;
          m.position.lerpVectors(sky, b, min(1, k));
          m.scale.setScalar(0.72);
          m.rotation.x += 7 * dt;
          m.rotation.y += 5 * dt;
          for (let i = 0; i < 13; i++)
            P.puff(
              m.position.x + rnd(-0.5, 0.5),
              m.position.y + rnd(-0.5, 0.5),
              m.position.z + 0.3,
              {
                c: any(['#ff5a14', '#ffa02e', '#fff0a8', '#ff2a08']),
                vx: d.x * 5 + rnd(-1, 1),
                vy: d.y * 5 + rnd(-1, 1),
                vz: 2,
                d: 2,
                s: rnd(0.25, 0.5),
                grow: -0.3,
                l: rnd(0.3, 0.75),
              },
            );
          return k < 1;
        },
        () => {
          if (P.off) return;
          P.fx('impacto');
          P.shake = 2.2;
          P.glow(p.x, p.y, '#fff3c0', 7, 0.28);
          P.glow(p.x, p.y, '#ff6a1a', 9, 1.1);
          P.ring(p.x, p.y, '#ffc27a', 8, 0.75);
          P.ring(p.x, p.y, '#ff6a2a', 5, 1);
          P.burst(p.x, p.y, 0.3, 240, {
            cols: ['#fff0a8', '#ffa02e', '#ff4a10'],
            v: 10,
            d: 1.8,
            g: 5,
            s: 0.18,
            l: 1.3,
          });
          P.burst(p.x, p.y, 0.4, 40, {
            cols: ['#4a3a34', '#2e2522'],
            v: 2.6,
            d: 1.4,
            add: false,
            a: 0.55,
            s: 0.8,
            grow: 1.3,
            l: 1.3,
          });
          for (let i = 0; i < 16; i++) {
            const s = mesh(R, stone),
              a = random() * 2 * PI,
              v = V(cos(a) * rnd(2, 6), sin(a) * rnd(2, 6), rnd(5, 11)),
              z = rnd(0.07, 0.2);
            s.userData.keep = true;
            s.position.copy(b);
            P.live(s, (dt, t) => {
              v.z -= 17 * dt;
              s.position.addScaledVector(v, dt);
              s.rotation.x += v.x * dt * 3;
              s.rotation.y += v.y * dt * 3;
              if (s.position.z < z) {
                s.position.z = z;
                v.multiplyScalar(0.45);
                v.z = abs(v.z);
              } else if (v.z > -6 && random() < 0.4)
                P.puff(s.position.x, s.position.y, s.position.z, { c: '#ff8a2a', s: 0.14, l: 0.4 });
              s.scale.setScalar(max(0.001, z * (1 - clamp((t - 2.3) / 0.5))));
              return t < 2.8;
            });
          }
          const c =
            quad(`void main(){float a=atan(v.y,v.x),r=length(v)*(1.+.14*(fb(vec2(cos(a),sin(a))*2.+3.)-.5)*2.);vec2 q=v*3.4;float w=9.,w2=9.;vec2 ic=floor(q);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=ic+vec2(x,y);float d=length(o+.5+.45*(vec2(h(o),h(o+7.))-.5)*2.-q);if(d<w){w2=w;w=d;}else if(d<w2)w2=d;}
float cr=S(.13,.01,w2-w);float heat=(1.-k)*(1.-k);vec3 st=mix(vec3(.09,.06,.06),vec3(.2,.14,.12),fb(q*3.));st*=.55+.7*S(.2,.75,r);st+=vec3(1.,.85,.6)*S(.06,0.,abs(r-.72))*.16*(v.y-v.x+.6);
vec3 lava=mix(vec3(1.,.2,.02),vec3(1.,.85,.3),S(.3,.9,fb(q*1.5+t*.4)+heat*.3));float in_=S(.56,.2,r+.15*fb(q*2.));vec3 c=mix(st,lava*1.15,clamp(max(cr*S(.95,.5,r),in_)*heat*1.5,0.,1.));
float al=S(.92,.74,r)*min(1.,(1.-k)*4.);gl_FragColor=vec4(c*al+vec3(1.,.35,.06)*heat*S(1.,.3,r)*.35,al);}`);
          c.position.set(p.x, p.y, 0.02);
          c.scale.setScalar(2);
          P.live(c, (dt, t) => ((c.material.uniforms.k.value = t / 3.4), t < 3.4));
        },
      );
    },
  };
}

// Os que se têm na mão: pousados no canto do lugar, e maiores enquanto se brinca com eles.
// o.big: quanto crescem; o.k: acerto de tamanho de cada um
export const onHand = (make, k) => (P, from, o) => {
  const toy = make((n) => P.fx(n), o),
    g = group(toy.g);
  let c, x, tex;
  if (toy.flat) {
    c = document.createElement('canvas');
    c.width = c.height = 384;
    x = c.getContext('2d');
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 4.5),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    m.position.y = 1.55;
    g.add(m);
  }
  let at = { x: 0, y: 0 },
    s = 0.01,
    hold = null,
    idle = 9;
  g.rotation.x = 0.14;
  const loc = (p) => ({ x: (p.x - at.x) / s, y: (p.y - at.y) / s });
  const it = P.live(
    g,
    (dt, t) => {
      const r = rest(from);
      idle = hold ? 0 : idle + dt;
      s = near(s, r.s * k * (idle < 2.5 ? o.big || 1 : 1), 10, dt);
      // crescido, não sai do ecrã
      const most = P.w - 1.05 * s;
      at = {
        x: clamp(r.x, (from.min ?? -P.w) + P.w - most, (from.max ?? P.w) - P.w + most),
        y: r.y - 0.2 * s,
      };
      g.scale.setScalar(s);
      g.position.set(at.x, at.y, 0.75);
      toy.tick(dt / 2, t);
      toy.tick(dt / 2, t);
      if (c) {
        x.clearRect(0, 0, 384, 384);
        toy.paint(x, (a, b) => [192 + a * 85.3, 192 - (b - 1.55) * 85.3], 85.3, t);
        tex.needsUpdate = true;
      }
    },
    () => tex?.dispose(),
  );
  return {
    down(p) {
      const q = loc(p);
      if (hypot(q.x, q.y - 1) > 2.1) return;
      hold = { q, last: q, far: 0, t: P.t };
      toy.down(q);
    },
    move(p) {
      if (!hold) return;
      const q = loc(p),
        d = hypot(q.x - hold.last.x, q.y - hold.last.y);
      hold.far += d;
      hold.last = q;
      toy.move(q, d);
    },
    up() {
      if (!hold) return;
      toy.up(hold.last, hold.far < 0.25 && P.t - hold.t < 0.3);
      hold = null;
    },
    // onde se pode agarrar
    spot: () => ({ x: at.x, y: at.y + 1.1 * s, r: 1.5 * s }),
    end: () => P.kill(it),
  };
};

// para os outros ficheiros de fidgets
export { M, THREE, Tubo, V, any, clamp, ease, glsl, group, mesh, mix, near, paint, rnd };

export const POWERS = {
  neve,
  aviao,
  setas,
  foguete,
  martelo,
  dragao,
  varinha,
  buraco,
  kraken,
  meteoro,
};
