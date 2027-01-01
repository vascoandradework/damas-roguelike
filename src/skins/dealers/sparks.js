// Fogo, fumo, areia e corações: 150 partículas num só desenho.
import * as THREE from '../../../assets/three.js';
const { sin, cos, random, PI } = Math,
  N = 150;
const KIND = {
  // vida, tamanho, crescimento, travão, subida, brilho (1 = luz)
  fire: {
    life: 0.55,
    size: 0.3,
    grow: 3.2,
    drag: 1.2,
    rise: 1.2,
    add: 1,
    a: ['#fff2b0', '#ff8a1e', '#a31405'],
    light: '#ff7a1e',
  },
  smoke: {
    life: 1.3,
    size: 0.5,
    grow: 1.5,
    drag: 2.2,
    rise: 0.9,
    add: 0,
    a: ['#d6d2d8', '#a09ba6', '#6c6874'],
    al: 0.5,
  },
  sand: {
    life: 0.9,
    size: 0.13,
    grow: 0.4,
    drag: 1.5,
    rise: 0.5,
    add: 0,
    a: ['#f1cf86', '#d9a95a', '#a87a3a'],
    al: 0.9,
  },
  kiss: {
    life: 1.3,
    size: 0.3,
    grow: 0.5,
    drag: 0.5,
    rise: 0.35,
    add: 0,
    a: ['#ff5f8d', '#ff2f62', '#d01146'],
    al: 1,
    heart: 1,
  },
  // fogo frio que sobe, e estrelas que rebentam
  soul: {
    life: 0.9,
    size: 0.26,
    grow: 1.6,
    drag: 1.6,
    rise: 1.5,
    add: 1,
    a: ['#b8ffe6', '#25d8a4', '#04504a'],
    light: '#3dffc8',
    al: 0.5,
  },
  star: {
    life: 0.9,
    size: 0.11,
    grow: 0.2,
    drag: 1.5,
    rise: 0.1,
    add: 1,
    a: ['#ffffff', '#a8c8ff', '#8a4cff'],
    light: '#9a7bff',
    al: 0.95,
  },
};
export function sparks(scene) {
  const g = new THREE.BufferGeometry(),
    at = (n, k) => {
      const a = new THREE.BufferAttribute(new Float32Array(N * k), k);
      g.setAttribute(n, a);
      return a;
    };
  const P = at('position', 3),
    C = at('aCol', 4),
    Z = at('aSize', 3),
    un = { uH: { value: 800 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: un,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader:
      'attribute vec4 aCol; attribute vec3 aSize; varying vec4 c; varying vec2 k; uniform float uH; void main(){ c=aCol; k=aSize.yz; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=aSize.x*uH*2.08/-p.z; }',
    fragmentShader: `varying vec4 c; varying vec2 k; void main(){ vec2 p=gl_PointCoord*2.-1.; float a;
      if(k.x>1.5){ p.y=-p.y; p*=1.15; p.y-=.05; float q=p.x*p.x+p.y*p.y-.55; a=smoothstep(.03,-.03,q*q*q-p.x*p.x*p.y*p.y*p.y); a*=.85+.3*p.y; }
      else { float t=atan(p.y,p.x); float r=length(p)*(1.+.16*sin(t*3.+k.y)+.1*sin(t*5.-k.y*2.)); a=smoothstep(1.,.05,r); a*=a; }
      a*=c.a; gl_FragColor=vec4(c.rgb*a, a*(k.x>.5&&k.x<1.5?0.:1.)); }`,
  });
  const m = new THREE.Points(g, mat);
  m.frustumCulled = false;
  m.visible = false;
  scene.add(m);
  const all = Array.from({ length: N }, () => ({
      t: 1,
      life: 1,
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      k: null,
      r: 0,
    })),
    jobs = [];
  const cols = {};
  for (const k in KIND) cols[k] = KIND[k].a.map((c) => new THREE.Color(c));
  let n = 0;
  const d = new THREE.Vector3(),
    c = new THREE.Color();
  const born = (j) => {
    const o = all[n++ % N],
      K = KIND[j.kind],
      from = j.from(),
      to = j.to,
      rnd = () => random() - 0.5;
    o.kind = j.kind;
    o.t = 0;
    o.life = K.life * (0.75 + random() * 0.5);
    o.r = random() * 7;
    o.size = K.size * (0.7 + random() * 0.6) * (j.scale || 1);
    if (j.kind === 'sand') {
      const a = random() * 2 * PI,
        r = 0.25 + random() * 0.55;
      o.p.set(to.x + cos(a) * r, 0.05 + random() * 0.2, to.z + sin(a) * r * 0.8);
      o.v.set(-sin(a) * 2.2, 1 + random() * 1.8, cos(a) * 2.2);
      return;
    }
    if (j.kind === 'smoke') {
      o.p.copy(to).add(d.set(rnd(), rnd(), rnd()).multiplyScalar((j.scale || 1) * 0.5));
      o.v.set(rnd(), rnd(), rnd()).multiplyScalar(3 * (j.scale || 1));
      return;
    }
    if (j.kind === 'soul') {
      o.p.copy(to).add(d.set(rnd(), rnd() * 0.4, rnd()).multiplyScalar(0.9));
      o.v.set(rnd(), 0.8 + random(), rnd()).multiplyScalar(1.5);
      return;
    }
    if (j.kind === 'star') {
      d.set(rnd(), rnd(), rnd()).normalize();
      o.p.copy(to).addScaledVector(d, 0.1);
      o.v.copy(d).multiplyScalar(2 + random() * 5);
      return;
    }
    o.p.copy(from);
    const L = d.copy(to).sub(from).length();
    o.v
      .copy(d)
      .multiplyScalar(j.kind === 'kiss' ? 1.5 : (Math.min(12, L * 2.6) / L) * 1)
      .add(d.set(rnd(), rnd(), rnd()).multiplyScalar(j.kind === 'kiss' ? 1.1 : 1.5));
  };
  return {
    emit: (kind, time, from, to, scale) => jobs.push({ kind, time, from, to, scale, acc: 1 }),
    stop: () => {
      jobs.length = 0;
      for (const o of all) o.t = o.life;
    },
    step(dt, h) {
      un.uH.value = h;
      let light = null,
        live = 0;
      for (const j of [...jobs]) {
        j.acc += dt * { fire: 110, smoke: 55, sand: 90, kiss: 12, soul: 70, star: 190 }[j.kind];
        while (j.acc >= 1) {
          j.acc--;
          born(j);
        }
        if (KIND[j.kind].light) light = KIND[j.kind].light;
        if ((j.time -= dt) <= 0) jobs.splice(jobs.indexOf(j), 1);
      }
      all.forEach((o, i) => {
        o.t += dt;
        const u = o.t / o.life;
        if (!o.kind || u >= 1) {
          Z.setXYZ(i, 0, 0, 0);
          return;
        }
        live++;
        const K = KIND[o.kind],
          q = Math.exp(-K.drag * dt),
          f = u * 2,
          A = cols[o.kind];
        o.v.multiplyScalar(q);
        o.v.y += K.rise * dt * 2;
        o.p.addScaledVector(o.v, dt);
        if (o.p.y < 0.08) {
          o.p.y = 0.08;
          o.v.y = Math.abs(o.v.y) * 0.3;
        }
        c.copy(A[f < 1 ? 0 : 1]).lerp(A[f < 1 ? 1 : 2], f % 1);
        P.setXYZ(i, o.p.x, o.p.y, o.p.z);
        C.setXYZW(
          i,
          c.r ** 0.4545,
          c.g ** 0.4545,
          c.b ** 0.4545,
          (K.al || 0.55) * Math.min(1, u * 9) * (1 - u) ** 0.7,
        );
        Z.setXYZ(i, o.size * (1 + K.grow * u), K.heart ? 2 : K.add, o.r + o.t * 2);
      });
      if ((m.visible = live > 0)) P.needsUpdate = C.needsUpdate = Z.needsUpdate = true;
      return light;
    },
  };
}
