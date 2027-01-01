// Os dois dealers míticos novos: Cosmos e Ceifeiro. Além do corpo, trazem peças que se mexem sozinhas (tick).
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
  cloth,
  face,
  gold,
  hand,
  mesh,
  sleeve,
  sph,
  torso,
  tube,
} from './people.js';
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

const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s/.94;}`;
const VERT =
  'varying vec2 k; void main(){ k=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
// plano de luz: soma-se ao que está atrás; a cor sai já pronta (sem passar pela exposição)
const light = (frag, un = {}, o = {}) =>
  new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, p: { value: 1 }, ...un },
    vertexShader: VERT,
    fragmentShader: `varying vec2 k; uniform float t,p;${NOISE}${o.head || ''}\nvoid main(){${frag}}`,
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
const plane = (w, h, m) => {
  const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  q.renderOrder = 3;
  return q;
};
const halo = (c, size, pow = 2.4) => {
  const q = C(c);
  return plane(
    size,
    size,
    light(
      `float r=length(k); float a=pow(max(0.,1.-r),${pow.toFixed(1)}); gl_FragColor=vec4(vec3(${q.r.toFixed(3)},${q.g.toFixed(3)},${q.b.toFixed(3)})*a*p,0.);`,
    ),
  );
};
// fita de pano que se atualiza ponto a ponto
function ribbon(n, m) {
  const g = new THREE.BufferGeometry(),
    P = new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3),
    uv = [],
    I = [];
  for (let i = 0; i <= n; i++) {
    uv.push(0, i / n, 1, i / n);
    if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  g.setAttribute('position', P);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(I);
  const o = mesh(g, m),
    a = V(0, 0, 0),
    b = V(0, 0, 0);
  o.frustumCulled = false;
  o.castShadow = false;
  o.lay = (f) => {
    for (let i = 0; i <= n; i++) {
      f(i / n, a, b);
      P.setXYZ(i * 2, a.x - b.x, a.y - b.y, a.z - b.z);
      P.setXYZ(i * 2 + 1, a.x + b.x, a.y + b.y, a.z + b.z);
    }
    P.needsUpdate = true;
    g.computeVertexNormals();
  };
  return o;
}

// ===== cosmos: a pele é uma janela para o espaço =====
function space(core = [0, 0, 0], crack = 0) {
  return new THREE.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      p: { value: 0 },
      hue: { value: 0 },
      c0: { value: V(...core) },
      ck: { value: crack },
    },
    side: 2,
    vertexShader:
      'varying vec3 n,v,q; void main(){ q=position; vec4 e=modelViewMatrix*vec4(position,1.); v=e.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*e; }',
    fragmentShader: `varying vec3 n,v,q; uniform float t,p,ck,hue; uniform vec3 c0;${NOISE}
      float star(vec2 x,float s,float r0){ x*=s; vec2 i=floor(x),f=fract(x)-.5; float r=h1(i+s); vec2 o=(vec2(h1(i+3.1),h1(i+7.7))-.5)*.6; float d=length(f-o); return step(r0,r)*(smoothstep(.16,0.,d)+.35*smoothstep(.45,0.,d)*step(.93,r))*(.65+.35*sin(t*3.+r*90.)); }
      void main(){
        vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.), E=normalize(-v);
        float fr=pow(1.-max(dot(N,E),0.),2.3);
        vec2 x=v.xy/-v.z*17.+N.xy*.28;
        float a=fb(x*.9+vec2(t*.06,-t*.03)), b=fb(x*1.2+vec2(a*2.4-t*.05,4.));
        vec3 c=mix(vec3(.006,.004,.035),vec3(.16,.03,.42),smoothstep(.3,.66,b));
        c=mix(c,vec3(.02,.2,.62),smoothstep(.46,.78,a)*.85);
        c+=vec3(1.1,.22,.5)*pow(smoothstep(.45,.95,b),2.)*.9+vec3(.2,.9,1.)*pow(smoothstep(.55,.95,a),2.)*.5;
        if(hue>0.) c=c*.55+mix(vec3(.01,.06,.34),vec3(.05,.5,.85),smoothstep(-.2,2.2,q.y)*b*1.3);
        float s=star(x,3.2,.62)+star(x+9.,6.5,.7)*.7; c+=vec3(1.5,1.55,1.8)*s;
        c*=.62+.6*max(0.,dot(N,normalize(vec3(-.45,.7,.6))));
        c+=fr*mix(vec3(.1,.42,1.5),vec3(.75,.18,1.25),.5+.5*sin(q.y*1.7+t*.7))*(.8+p*.7);
        vec3 H=normalize(E+normalize(vec3(-.4,.8,.5))); c+=pow(max(dot(N,H),0.),60.)*.7;
        if(ck>0.){ // rachas de luz a sair do peito
          vec2 g=q.xy*2.3; g+=.35*vec2(ns(g*2.),ns(g*2.+5.)); vec2 i=floor(g); float d1=9.,d2=9.;
          for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec2 o=i+vec2(z,y); float d=length(o+vec2(h1(o),h1(o+4.3))-g); if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d; }
          float w=smoothstep(1.35,.15,length((q-c0)*vec3(1.,.85,.4)))*ck; float e=d2-d1;
          c+=vec3(2.6,1.35,.35)*(smoothstep(.07*w+.001,0.,e)+.35*smoothstep(.3*w+.001,0.,e))*w*(.8+.3*sin(t*2.2)+p);
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
const ball2 = (draw) => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
function cosmos() {
  const skin = space(),
    chest = space([0, 1.05, 0.7], 1),
    mats = [skin, chest],
    metal = gold('#f2c257'),
    lights = [];
  const L = (m) => (lights.push(m.material), m);
  // rosto de estátua, sem pupilas: dois olhos de luz
  const fc = face({
      fem: 0.7,
      jaw: 0.94,
      cheek: 0.02,
      skin: '#ffffff',
      blush: '#ffffff',
      lip: '#ffffff',
      iris: '#ffffff',
      mat: skin,
    }),
    head = G(fc.g.children[0]),
    eyes = [];
  const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4.6, 5.5) });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 16).scale(0.165, 0.062, 0.07), eyeM),
      e = G(m, at(L(halo('#7fc4ff', 0.95)), 0, 0, 0.1));
    m.rotation.z = s * 0.2;
    e.position.set(s * 0.335, 0.1, 0.86);
    e.userData.home = [0.335, 0.1];
    eyes.push(e);
    head.add(e);
  }
  // cabelo de nebulosa, puxado para trás e a subir em pontas
  const lock = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 0.42, z + 0.2, 0.98, 0.96, 1.02);
    d = cut(d, egg(x, y + 0.18, z - 1.0, 0.76, 1.0, 0.86), 0.06);
    d = U(d, stick(s, y, z, 0.86, 0.35, -0.15, 1.02, -0.5, -0.2, 0.2, 0.15), 0.15);
    d = U(d, stick(s, y, z, 1.02, -0.5, -0.2, 1.35, -1.35, -0.1, 0.16, 0.01), 0.1);
    for (const [a, h, b] of [
      [0, 2.15, -0.9],
      [0.34, 1.95, -0.8],
      [0.72, 1.7, -0.75],
      [1.05, 1.3, -0.8],
    ])
      d = U(d, stick(s, y, z, a * 0.75, 1.0 - a * 0.35, -0.1, a * 1.5, h, b, 0.3, 0.01), 0.14);
    return d + 0.03 * sin(atan2(x, z + 0.3) * 17 + y * 4) + 0.015 * sin(x * 33 + y * 11);
  };
  const mane = space();
  mats.push(mane);
  mane.uniforms.hue.value = 1;
  head.add(mesh(sculpt(lock, [-1.7, -1.45, -1.5, 1.7, 2.25, 1.1], 0.055), mane));
  // diadema, estrela na testa e coroa de raios atrás
  head.add(
    mesh(
      sculpt(
        (x, y, z) =>
          max(
            abs(egg(x, y - 0.34, z + 0.12, 0.9, 0.94, 1.0) - 0.02) - 0.03,
            abs(y - 0.66 + 0.34 * smooth(0.5, 0, abs(x)) * (z > 0 ? 1 : 0)) - 0.05,
          ) - 0.01,
        [-1.1, 0.1, -1.3, 1.1, 0.95, 1.1],
        0.04,
      ),
      metal,
    ),
  );
  const gem = at(
    new THREE.Mesh(
      new THREE.OctahedronGeometry(0.1, 0).scale(0.8, 1.5, 0.7),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 4, 6) }),
    ),
    0,
    0.4,
    0.95,
  );
  head.add(gem, at(L(halo('#8fd0ff', 0.9)), 0, 0.4, 1.05));
  const disc = plane(
      5.6,
      5.6,
      light(`float r=length(k),a=atan(k.y,k.x); float w=smoothstep(.43,.5,r)*smoothstep(.98,.6,r);
    float s=fb(vec2(a*1.9+r*9.-t*1.6,r*7.))*fb(vec2(a*3.2-r*14.+t*.9,r*15.)); s=smoothstep(.1,.5,s);
    vec3 c=mix(vec3(1.,.55,.18),vec3(.6,.2,1.),smoothstep(.5,.72,r)); c=mix(c,vec3(.12,.4,1.),smoothstep(.72,.95,r));
    c=c*w*(.25+1.1*s)+vec3(1.,.86,.6)*smoothstep(.035,0.,abs(r-.465))*.95; gl_FragColor=vec4(c*p,w*.35);`),
    ),
    crown = G();
  // a emenda do ângulo fica escondida em baixo
  disc.rotation.z = PI / 2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * PI,
      l = i % 2 ? 0.55 : 1.0;
    crown.add(
      turn(
        at(
          mesh(new THREE.ConeGeometry(0.06, l, 4).scale(1, 1, 0.45), metal),
          sin(a) * (1.62 + l / 2),
          cos(a) * (1.62 + l / 2),
          0,
        ),
        0,
        0,
        -a,
      ),
    );
  }
  crown.add(mesh(new THREE.TorusGeometry(1.62, 0.045, 8, 80), metal));
  const nimbus = at(G(disc, crown), 0, 0.35, -0.95);
  head.add(nimbus);

  const body = torso({ slim: 0.92, fem: 0.25, shirt: chest });
  // núcleo: uma estrela no peito
  const heart = at(
    G(
      new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.17, 3),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.4, 2.4) }),
      ),
      L(halo('#ffb45a', 2.5, 2.8)),
      L(
        plane(
          2.6,
          2.6,
          light(
            'float r=length(k); float s=pow(max(0.,1.-abs(k.x)*14.*(.4+r)),2.)+pow(max(0.,1.-abs(k.y)*14.*(.4+r)),2.); gl_FragColor=vec4(vec3(1.,.8,.5)*s*pow(max(0.,1.-r),2.)*p,0.);',
          ),
        ),
      ),
    ),
    0,
    1.05,
    0.93,
  );
  heart.children[1].position.z = heart.children[2].position.z = 0.12;
  body.add(
    heart,
    turn(at(mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 44), metal), 0, 1.05, 0.88), 0, 0, 0),
  );
  // gargantilha e peitoral de ouro
  for (let i = 0; i < 4; i++)
    body.add(
      turn(
        at(
          mesh(new THREE.TorusGeometry(0.5 + i * 0.07, 0.035, 8, 50), metal),
          0,
          2.26 - i * 0.11,
          -0.05 + i * 0.03,
        ),
        PI / 2 + 0.14 + i * 0.03,
      ),
    );
  for (const s of [-1, 1])
    body.add(
      tube(
        [
          [s * 0.5, 1.95, 0.5],
          [s * 0.62, 1.6, 0.74],
          [s * 0.3, 1.24, 0.9],
        ],
        0.03,
        metal,
      ),
      tube(
        [
          [s * 0.95, 1.85, 0.36],
          [s * 0.85, 1.25, 0.72],
          [s * 0.3, 0.9, 0.9],
        ],
        0.022,
        metal,
      ),
    );
  const pads = [-1, 1].map((s) => {
    const g = G();
    // leque de lâminas de ouro
    for (let i = 0; i < 6; i++) {
      const q = -0.5 + i * 0.36,
        l = 1.15 - abs(i - 2) * 0.17;
      g.add(
        turn(
          at(
            mesh(new THREE.ConeGeometry(0.17, l, 4).scale(1, 1, 0.3), metal),
            s * sin(q) * (0.3 + l / 2),
            cos(q) * (0.3 + l / 2),
            -0.06 * i,
          ),
          0,
          0,
          -s * q,
        ),
      );
    }
    g.add(
      turn(at(mesh(new THREE.TorusGeometry(0.33, 0.05, 8, 40), metal), 0, 0, 0.02), 0, 0, 0),
      at(new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), skin), 0, 0, 0),
    );
    g.add(at(new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), gem.material), 0, 0, 0.3));
    body.add(g);
    return g;
  });
  // véu de nebulosa a flutuar atrás
  const veils = [-1, -0.6, 0.6, 1].map((s) => {
    const r = ribbon(22, skin);
    body.add(r);
    return { r, s };
  });

  // planetas em órbita
  const world = G(),
    rocks = [
      [
        0.27,
        '#e8a860',
        1.0,
        (g) => {
          for (let y = 0; y < 64; y++) {
            g.fillStyle = `hsl(${28 + 12 * sin(y * 0.7)},${60 + 20 * sin(y * 0.33)}%,${52 + 16 * sin(y * 0.55 + sin(y * 0.21) * 3)}%)`;
            g.fillRect(0, y, 128, 1);
          }
          g.fillStyle = '#b8401c';
          g.beginPath();
          g.ellipse(50, 40, 9, 4, 0, 0, 7);
          g.fill();
        },
      ],
      [
        0.19,
        '#4fa0ff',
        1.7,
        (g) => {
          g.fillStyle = '#1c5fc4';
          g.fillRect(0, 0, 128, 64);
          for (let i = 0; i < 26; i++) {
            g.fillStyle = ['#3d9a4c', '#5aaa4a', '#d8c078'][i % 3];
            g.beginPath();
            g.ellipse((i * 37) % 128, 12 + ((i * 23) % 40), 5 + (i % 5) * 2, 3 + (i % 4), i, 0, 7);
            g.fill();
          }
          g.fillStyle = '#ffffffcc';
          for (let i = 0; i < 16; i++) g.fillRect((i * 53) % 128, (i * 29) % 64, 20, 1.6);
          g.fillRect(0, 0, 128, 5);
          g.fillRect(0, 59, 128, 5);
        },
      ],
      [
        0.15,
        '#ff5a2a',
        2.6,
        (g) => {
          g.fillStyle = '#2a0c08';
          g.fillRect(0, 0, 128, 64);
          g.strokeStyle = '#ff7a22';
          g.lineWidth = 2;
          for (let i = 0; i < 22; i++) {
            g.beginPath();
            g.moveTo((i * 31) % 128, (i * 17) % 64);
            g.lineTo(((i * 31) % 128) + 14 * sin(i), ((i * 17) % 64) + 12 * cos(i * 2));
            g.stroke();
          }
        },
      ],
      [
        0.12,
        '#b8f4ff',
        3.9,
        (g) => {
          g.fillStyle = '#cfeaf2';
          g.fillRect(0, 0, 128, 64);
          g.fillStyle = '#9cc4d4';
          for (let i = 0; i < 30; i++) {
            g.beginPath();
            g.arc((i * 41) % 128, (i * 19) % 64, 1.5 + (i % 4), 0, 7);
            g.fill();
          }
        },
      ],
    ].map(([r, c, a, d], i) => {
      const tx = ball2(d),
        ms = mesh(
          new THREE.SphereGeometry(r, 28, 20),
          new THREE.MeshStandardMaterial({
            map: tx,
            roughness: 0.7,
            emissive: '#ffffff',
            emissiveMap: tx,
            emissiveIntensity: i === 2 ? 1.6 : 0.35,
          }),
        ),
        g = G(ms, L(halo(c, r * 5, 3)));
      if (!i) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(r * 1.35, r * 2.2, 60),
          new THREE.MeshStandardMaterial({
            color: '#f0d8a8',
            side: 2,
            transparent: true,
            opacity: 0.75,
            emissive: '#a07840',
            emissiveIntensity: 0.5,
          }),
        );
        ring.rotation.set(1.2, 0.35, 0);
        g.add(ring);
      }
      world.add(g);
      return { g, ms, a, x: V(0, 3, 0) };
    });
  // portais e buracos negros
  const gates = Array.from({ length: 5 }, () => {
    const m = plane(
      2,
      2,
      light(`float r=length(k),a=atan(k.y,k.x); float n=fb(vec2(a*1.6+r*6.-t*4.,r*4.))*.5+fb(vec2(-a*1.6+r*9.-t*3.,2.))*.5;
      float e=.66+.1*(n-.5); float w=exp(-pow((r-e)*9.,2.)); float o=smoothstep(1.,.72,r)*smoothstep(.55,.9,r);
      vec3 c=mix(vec3(.55,.2,1.),vec3(.2,.75,1.),n)*w*1.25+vec3(1.,.9,1.)*pow(w,5.)*.8+vec3(.4,.1,.9)*o*.5*n;
      vec2 g=k*8.; float s=step(.72,h1(floor(g)))*smoothstep(.13,0.,length(fract(g)-.5))*smoothstep(.6,.4,r); c+=vec3(.5,.7,1.)*s; float q=smoothstep(.7,.6,r); gl_FragColor=vec4(c*p,q*.94*p);`),
    );
    m.visible = false;
    world.add(m);
    return { m, k: 0, life: 0, size: 1 };
  });
  const star = L(
    plane(
      1,
      1,
      light(
        'float r=length(k); float s=pow(max(0.,1.-abs(k.x)*16.*(.3+r)),2.)+pow(max(0.,1.-abs(k.y)*16.*(.3+r)),2.); float a=pow(max(0.,1.-r),3.); gl_FragColor=vec4((vec3(.55,.7,1.)*a*1.3+vec3(1.,.95,.85)*(pow(max(0.,1.-r*3.),2.)+s*a*1.3))*p,0.);',
      ),
    ),
  );
  world.add(star);
  const S = { at: V(0, 2, 1), to: 0, k: 0 };

  const ring = (g, y, r) => (
    g.add(turn(at(mesh(new THREE.TorusGeometry(r, 0.035, 8, 36), metal), 0, y, 0), PI / 2)),
    g
  );
  const spins = [];
  const limb = arms({
    upper: (s) => ring(ring(sleeve(UP, 0.33, 0.27, skin, 0, s), 0.72, 0.335), 0.84, 0.33),
    fore: (s) => {
      const g = sleeve(FORE - 0.06, 0.27, 0.19, skin, 0, s),
        b = mesh(
          new THREE.LatheGeometry(
            [
              [0.285, 0.55],
              [0.31, 0.58],
              [0.265, 1.0],
              [0.25, 1.34],
              [0.3, 1.42],
              [0.28, 1.46],
            ].map((p) => new THREE.Vector2(...p)),
            40,
          ),
          gold('#f2c257'),
        ),
        o = at(
          G(
            turn(mesh(new THREE.TorusGeometry(0.44, 0.018, 8, 50), metal), PI / 2),
            at(sph(0.06, gem.material, 12), 0.44, 0, 0),
          ),
          0,
          1.0,
          0,
        );
      b.material.side = 2;
      spins.push(o);
      g.add(b, o);
      return g;
    },
    hand: { thin: 0.92, skinM: skin, nail: metal },
  });
  // duas mãos a mais, soltas no ar
  const extra = [-1, 1].map((s) => {
    const h = hand(s, { thin: 0.92, skinM: skin, nail: metal });
    h.g.add(
      mesh(
        new THREE.LatheGeometry(
          [
            [0.17, -0.1],
            [0.24, -0.14],
            [0.3, -0.42],
            [0.33, -0.46],
            [0.3, -0.5],
            [0.2, -0.44],
          ].map((p) => new THREE.Vector2(...p)),
          36,
        ).rotateX(PI / 2),
        metal,
      ),
      at(L(halo('#a070ff', 1.1)), 0, 0, -0.5),
    );
    h.g.children.at(-2).material.side = 2;
    h.side = s;
    return h;
  });

  const w = {
    head: { g: head, eyes, lids: [], brows: [] },
    slim: 0.92,
    body,
    arms: limb,
    extra,
    world,
    palm: null,
    orb: 1,
    gate(i, p, { size = 1, life = 0.5, flat = 0 } = {}) {
      const q = gates[i % 5];
      q.m.position.copy(p);
      q.m.rotation.set(flat ? -PI / 2 + 0.35 : -0.08, 0, 0);
      q.size = size;
      q.life = life;
    },
    star(p, size) {
      if (p) S.at.copy(p);
      S.to = size;
    },
    calm() {
      S.to = 0;
      w.palm = null;
      w.orb = 1;
    },
    tick(t, dt, { E, busy, body: bp }) {
      const pw = clamp(E.pow, 0, 1.3);
      for (const m of mats) {
        m.uniforms.t.value = t;
        m.uniforms.p.value = pw;
      }
      for (const m of lights) m.uniforms.p.value = 0.85 + 0.15 * sin(t * 2.3) + pw * 0.5;
      disc.material.uniforms.t.value = t * (busy ? 1.5 : 1);
      disc.material.uniforms.p.value = 0.8 + 0.35 * pw;
      crown.rotation.z += dt * (0.14 + pw * 1.6);
      crown.scale.setScalar(1 + 0.05 * sin(t * 1.4) + pw * 0.1);
      heart.children[0].rotation.y = t;
      heart.scale.setScalar(1 + 0.08 * sin(t * 2.2) + pw * 0.3);
      heart.children[2].rotation.z = t * 0.25;
      pads.forEach((g, i) => {
        const s = i ? 1 : -1;
        g.position.set(s * (1.42 + pw * 0.16), 2.12 + 0.05 * sin(t * 1.6 + i) + pw * 0.14, 0);
        g.children.at(-1).rotation.y = t * 2;
      });
      spins.forEach((o, i) => o.rotation.set(0.35 * sin(t + i), t * (i ? -2.2 : 2.2), 0.3));
      for (const { r, s } of veils)
        r.lay((u, a, b) => {
          const q = sin(u * 5 - t * 1.9 + s * 3);
          a.set(
            s * (0.55 + u * (2.5 + abs(s) * 0.5)) + 0.12 * q * u,
            1.75 + u * (abs(s) > 0.8 ? -0.5 : 1.15) + 0.34 * q * u,
            -0.75 - u * 0.75 + 0.16 * cos(u * 6 - t * 1.6),
          );
          const wd = 0.36 * (1 - u * 0.96) * (0.4 + 0.6 * smooth(0, 0.25, u));
          b.set(-0.25 * wd, wd, 0.35 * wd * q);
        });
      rocks.forEach((q, i) => {
        const a = q.a + t * (0.62 - i * 0.07) * (1 + pw * 2),
          r = (2.9 + i * 0.28) * w.orb,
          x = cos(a) * r,
          z = sin(a) * r * 0.75;
        const to =
          w.palm && i === w.palm.i
            ? w.palm.p()
            : V(x, 3.15 + bp.y * 0.6 + x * 0.28 * (i % 2 ? 1 : -1) - z * 0.16 + E.hop, z - 1.0);
        q.x.lerp(to, 1 - Math.exp(-dt * 7));
        q.g.position.copy(q.x);
        q.ms.rotation.y = t * 1.1;
      });
      for (const q of gates) {
        q.life -= dt;
        q.k = mix(q.k, q.life > 0 ? 1 : 0, 1 - Math.exp(-dt * 15));
        q.m.visible = q.k > 0.02;
        q.m.scale.setScalar(max(0.01, q.k * q.size));
        q.m.material.uniforms.t.value = t;
      }
      S.k = mix(S.k, S.to, 1 - Math.exp(-dt * 11));
      star.visible = S.k > 0.02;
      star.scale.setScalar(max(0.01, S.k * (1 + 0.06 * sin(t * 23))));
      star.position.copy(S.at);
      star.rotation.z = t * 0.4;
    },
  };
  return w;
}

// ===== ceifeiro =====
const TEAL = '#3dffc8';
function reaper() {
  const c = C(),
    flames = [],
    K = C('#06070a'),
    cl = C('#191b24'),
    edgeC = C('#2c6f66');
  const flame = (w, h, seed) => {
    const m = plane(
      w,
      h,
      light(
        `float y=k.y*.5+.5; float n=fb(vec2(k.x*2.+${seed.toFixed(1)},y*2.2-t*1.7)); float x=k.x+(n-.5)*1.1*y; float q=mix(.8,.08,pow(y,.8)); float f=smoothstep(q,q*.15,abs(x))*smoothstep(1.,.25,y+(n-.5)*.7)*smoothstep(0.,.12,y); vec3 a=mix(vec3(.0,.28,.3),vec3(.15,1.,.7),f); a=mix(a,vec3(.85,1.,.9),smoothstep(.75,1.,f)*.7); gl_FragColor=vec4(a*f*p,0.);`,
      ),
    );
    flames.push(m.material);
    return m;
  };
  // capuz: por dentro é só escuridão
  const hole = (x, y, z) =>
    U(
      egg(x, y - 0.08, z - 0.7, 0.8, 1.0, 1.0),
      stick(x, y, z, 0, -0.5, 0.95, 0, -1.25, 1.1, 0.5, 0.22),
      0.2,
    );
  const hoodF = (x, y, z) => {
    let d = egg(x, y - 0.34, z + 0.1, 1.14, 1.2, 1.2);
    d = U(d, stick(x, y, z, 0, 0.95, -0.15, 0, 1.55, -0.95, 0.55, 0.06), 0.45);
    d = U(d, egg(x, y - 0.42, z - 0.5, 0.98, 1.12, 0.62), 0.2);
    d = U(d, stick(x, y, z, 0, -0.4, -0.25, 0, -1.5, -0.15, 0.95, 1.2), 0.3);
    const a = atan2(x, z + 0.1);
    d +=
      0.045 * sin(a * 11 + y * 2.2 + 1.5 * sin(y * 1.7)) * smooth(0.2, 0.9, hypot(x, z)) +
      0.02 * sin(a * 23 - y * 4);
    return cut(d, hole(x, y, z), 0.07);
  };
  const hood = mesh(
    sculpt(hoodF, [-1.5, -1.9, -1.55, 1.5, 1.85, 1.35], 0.055, (x, y, z) => {
      const h = hole(x, y, z);
      return c
        .copy(cl)
        .lerp(edgeC, 0.55 * smooth(0.2, 0.06, h))
        .lerp(K, smooth(0.09, 0.03, h));
    }),
    M({
      vertexColors: true,
      roughness: 0.82,
      bumpMap: T().weave,
      bumpScale: 2.6,
      sheen: 0.5,
      sheenColor: '#4a6a80',
      sheenRoughness: 0.5,
      side: 2,
    }),
  );
  // caveira zangada
  const bone = C('#cfc7ae'),
    dark = C('#1d2a2a'),
    glowC = C('#1f8f78');
  const sk = (x, y, z) => {
    const s = abs(x);
    let d = egg(x, y - 0.36, z + 0.1, 0.8, 0.86, 0.92);
    d = U(d, egg(x, y + 0.24, z - 0.36, 0.45, 0.46, 0.44), 0.26);
    d = U(d, stick(s, y, z, 0.28, -0.18, 0.72, 0.7, -0.02, 0.24, 0.1, 0.07), 0.12);
    d = U(d, stick(s, y, z, 0.07, 0.2, 0.85, 0.58, 0.42, 0.56, 0.1, 0.09), 0.1);
    d = cut(
      d,
      egg(
        (s - 0.33) * 0.94 - (y - 0.05) * 0.3,
        (y - 0.05) * 0.94 + (s - 0.33) * -0.3,
        z - 0.82,
        0.25,
        0.2,
        0.44,
      ),
      0.06,
    );
    d = cut(d, egg(s - 0.07 + (y + 0.2) * 0.2, y + 0.22, z - 0.9, 0.07, 0.15, 0.22), 0.04);
    d = cut(d, egg(s - 0.8, y + 0.1, z - 0.12, 0.17, 0.36, 0.34), 0.12);
    const t =
      box(x, y + 0.57, z - 0.56 + x * x * 0.9, 0.29, 0.13, 0.1, 0.04) +
      0.024 * smooth(0.4, 1, cos(x * 48));
    return U(d, t, 0.04) + 0.01 * wob(x * 7, y * 7, z * 7);
  };
  const boneM = M({ vertexColors: true, roughness: 0.55, bumpMap: T().pores, bumpScale: 1.4 }),
    plain = M({ color: '#c9c1a8', roughness: 0.5, bumpMap: T().pores, bumpScale: 1 });
  const skull = mesh(
    sculpt(sk, [-0.95, -0.8, -1.1, 0.95, 1.3, 1.05], 0.042, (x, y, z) => {
      const e = hypot(abs(x) - 0.33, y - 0.05, (z - 0.7) * 0.5);
      return c
        .copy(bone)
        .lerp(
          dark,
          clamp(
            smooth(0.42, 0.2, e) +
              0.9 * smooth(0.22, 0.1, hypot(x, y + 0.22, (z - 0.84) * 0.6)) +
              0.35 * wob(x * 3, y * 3, z * 3) +
              0.12 +
              0.6 * smooth(0.5, 1.0, y),
          ),
        )
        .lerp(glowC, 0.5 * smooth(0.34, 0.24, e));
    }),
    boneM,
  );
  const jawF = (x, y, z) => {
    const s = abs(x);
    let d = stick(s, y, z, 0.6, 0.45, -0.05, 0.5, -0.14, 0.1, 0.06, 0.09);
    d = U(d, stick(s, y, z, 0.5, -0.14, 0.1, 0.13, -0.36, 0.64, 0.09, 0.11), 0.1);
    d = U(d, stick(s, y, z, 0.13, -0.36, 0.64, 0, -0.4, 0.68, 0.12, 0.13), 0.06);
    return U(
      d,
      box(x, y + 0.13, z - 0.55 + x * x * 0.9, 0.26, 0.12, 0.08, 0.04) +
        0.024 * smooth(0.4, 1, cos(x * 48)),
      0.04,
    );
  };
  const jaw = at(
    G(
      at(
        mesh(
          sculpt(jawF, [-0.75, -0.6, -0.3, 0.75, 0.6, 0.9], 0.042, (x, y, z) =>
            c.copy(bone).lerp(dark, clamp(0.3 + 0.35 * wob(x * 3, y * 3, z * 3))),
          ),
          boneM,
        ),
        0,
        -0.5,
        0,
      ),
    ),
    0,
    -0.1,
    0,
  );
  const face2 = at(G(skull, jaw), 0, 0.02, 0.2),
    eyes = [];
  face2.scale.setScalar(0.86);
  const g = G(hood, face2),
    eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 6, 4.2) });
  for (const s of [-1, 1]) {
    const e = at(
      G(
        new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), eyeM),
        at(halo(TEAL, 0.72), 0, 0, 0.1),
        at(flame(0.34, 0.62, s * 3 + 4), s * 0.03, 0.2, 0.12),
      ),
      s * 0.285,
      0.07,
      0.8,
    );
    e.userData.home = [0.285, 0.07];
    eyes.push(e);
    g.add(e);
  }
  // fogo frio a sair do capuz
  g.add(
    at(flame(2.3, 2.7, 1), 0, 2.0, -1.0),
    at(flame(1.4, 1.9, 7), -0.55, 1.75, -1.05),
    at(flame(1.4, 1.9, 12), 0.55, 1.75, -1.05),
  );

  // manto com ombreiras de osso, correntes e ampulheta
  const robe = cloth('#16171f', 2.8),
    lining = cloth('#0f3a38', 2),
    iron = M({
      color: '#5a6068',
      metalness: 1,
      roughness: 0.42,
      bumpMap: T().scratch,
      bumpScale: 0.6,
    }),
    brass = gold('#b08a3c');
  const bodyF = (x, y, z) => {
    const s = abs(x),
      a = atan2(x, z);
    let d = egg(x, y - 1.0, z, 1.36, 1.2, 0.84);
    d = U(d, egg(x, y + 0.5, z, 1.3, 1.3, 0.86), 0.5);
    d = U(d, stick(s, y, z, 0.3, 1.9, -0.1, 1.36, 1.66, -0.05, 0.36, 0.46), 0.3);
    return (
      d +
      0.05 * sin(a * 13 + 1.2 * sin(y * 1.6)) * smooth(1.9, 0.4, y) +
      0.018 * sin(a * 29 + y * 3)
    );
  };
  const body = G(mesh(sculpt(bodyF, [-2.05, -0.9, -1.3, 2.05, 2.55, 1.35], 0.065, null), robe));
  const front = (x, y) => {
    let z = 1.4;
    for (let i = 0; i < 60 && bodyF(x, y, z) > 0.02; i++) z -= max(0.01, bodyF(x, y, z) * 0.6);
    return z;
  };
  for (const s of [-1, 1]) {
    const p = mesh(
      sculpt(
        (x, y, z) => {
          const q = abs(x);
          let d = egg(x, y - 0.06, z + 0.02, 0.36, 0.34, 0.4);
          d = U(d, egg(x, y + 0.2, z - 0.2, 0.2, 0.17, 0.2), 0.1);
          d = cut(d, ball(q - 0.14, y - 0.0, z - 0.36, 0.1), 0.03);
          d = cut(d, egg(x, y + 0.14, z - 0.42, 0.04, 0.06, 0.08), 0.02);
          d = U(d, stick(q, y, z, 0.24, 0.24, -0.05, 0.52, 0.74, -0.18, 0.09, 0.015), 0.06);
          return cut(d, max(abs(y + 0.3) - 0.07, abs(z - 0.3) - 0.14) + 0.02 * cos(x * 60), 0.01);
        },
        [-0.68, -0.46, -0.5, 0.68, 0.86, 0.52],
        0.036,
        (x, y, z) =>
          c
            .copy(bone)
            .lerp(
              dark,
              clamp(
                smooth(0.18, 0.06, hypot(abs(x) - 0.14, y, z - 0.33)) +
                  0.25 +
                  0.3 * wob(x * 8, y * 8, z * 8),
              ),
            ),
      ),
      boneM,
    );
    p.scale.setScalar(1.15);
    body.add(
      turn(at(p, s * 1.42, 2.08, 0.16), -0.1, s * 0.4, -s * 0.28),
      turn(
        at(mesh(new THREE.TorusGeometry(0.46, 0.06, 8, 30), iron), s * 1.4, 1.86, 0),
        PI / 2,
        0,
        -s * 0.4,
      ),
    );
    for (let i = 0; i < 15; i++) {
      const u = i / 14,
        x = s * mix(1.05, 0.13, u),
        y = mix(1.72, 0.92, u) - 0.28 * sin(u * PI),
        l = mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 14).scale(1, 1.4, 1), iron);
      body.add(turn(at(l, x, y, front(x, y) + 0.05), 0, i % 2 ? 1.3 : 0.2, -s * mix(0.9, 1.2, u)));
    }
  }
  const glass = G(
    mesh(
      new THREE.LatheGeometry(
        [
          [0.01, -0.3],
          [0.19, -0.28],
          [0.19, -0.18],
          [0.035, 0],
          [0.19, 0.18],
          [0.19, 0.28],
          [0.01, 0.3],
        ].map((p) => new THREE.Vector2(...p)),
        30,
      ),
      M({ color: '#bdfff0', roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 }),
    ),
    at(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 24), brass), 0, 0.33, 0),
    at(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 24), brass), 0, -0.33, 0),
    at(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.17, 20), eyeM), 0, -0.19, 0),
    turn(at(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.13, 20), eyeM), 0, 0.12, 0), PI),
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * PI + 0.5;
    glass.add(
      at(
        mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.66, 8), brass),
        sin(a) * 0.21,
        0,
        cos(a) * 0.21,
      ),
    );
  }
  const hg = at(G(glass, at(halo(TEAL, 1.5), 0, 0, 0.25)), 0, 0.72, front(0, 0.72) + 0.22);
  body.add(hg);

  // relógio fantasma atrás da cabeça
  const dial = (() => {
    const q = document.createElement('canvas');
    q.width = q.height = 512;
    const x = q.getContext('2d');
    x.translate(256, 256);
    x.strokeStyle = x.fillStyle = '#fff';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    for (const [r, l] of [
      [250, 4],
      [240, 1.5],
      [186, 1.5],
      [180, 4],
      [120, 1.5],
    ]) {
      x.lineWidth = l;
      x.beginPath();
      x.arc(0, 0, r, 0, 7);
      x.stroke();
    }
    x.font = '700 42px Georgia,serif';
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
      x.save();
      x.rotate((i / 12) * 2 * PI);
      x.fillText(n, 0, -212);
      x.restore();
    });
    for (let i = 0; i < 60; i++) {
      x.save();
      x.rotate((i / 60) * 2 * PI);
      x.fillRect(-1.5, -176, 3, i % 5 ? 10 : 24);
      x.restore();
    }
    x.lineWidth = 1.5;
    x.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = ((i * 5) / 12) * 2 * PI;
      x[i ? 'lineTo' : 'moveTo'](sin(a) * 120, -cos(a) * 120);
    }
    x.stroke();
    return new THREE.CanvasTexture(q);
  })();
  const faceM = light(
      'float a=texture2D(m,k*.5+.5).r; float r=length(k); float n=.6+.4*fb(k*4.+t*.4); gl_FragColor=vec4((vec3(.15,.95,.72)*a*n+vec3(.0,.2,.17)*smoothstep(1.,.2,r)*n*.6)*p,0.);',
      { m: { value: dial } },
      { head: 'uniform sampler2D m;' },
    ),
    clock = at(G(plane(6.3, 6.3, faceM)), 0, 3.5, -1.75),
    hm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.5, 1.1) }),
    needles = [
      [2.1, 0.07],
      [1.45, 0.11],
    ].map(([l, w]) => {
      const s = new THREE.Shape();
      s.moveTo(-w * 0.4, -0.4);
      s.lineTo(-w, l * 0.7);
      s.lineTo(0, l);
      s.lineTo(w, l * 0.7);
      s.lineTo(w * 0.4, -0.4);
      const n = at(new THREE.Mesh(new THREE.ShapeGeometry(s), hm), 0, 0, 0.03);
      clock.add(n);
      return n;
    });
  body.add(clock);
  // trapos do manto a desfazerem-se em fumo
  const rag = robe.clone();
  rag.side = 2;
  const rags = Array.from({ length: 12 }, (_, i) => {
    const r = ribbon(16, i % 3 ? rag : ((lining.side = 2), lining));
    body.add(r);
    return { r, s: i % 2 ? 1 : -1, j: (i / 2) | 0 };
  });

  // foice
  const scythe = G(),
    rod = new THREE.CatmullRomCurve3([
      V(0.25, -3.1, 0),
      V(-0.05, -1.5, 0),
      V(0.12, 0.4, 0),
      V(-0.05, 2.0, 0),
      V(0.1, 3.0, 0),
    ]);
  scythe.add(
    mesh(
      new THREE.TubeGeometry(rod, 60, 0.075, 10),
      M({ color: '#2a1d1a', roughness: 0.6, bumpMap: T().scratch, bumpScale: 2 }),
    ),
  );
  for (const y of [0.1, 0.25, 0.4])
    scythe.add(
      turn(at(mesh(new THREE.TorusGeometry(0.095, 0.03, 8, 20), brass), 0.08, y - 0.6, 0), PI / 2),
    );
  const bl = new THREE.Shape();
  bl.moveTo(0.3, 3.1);
  bl.bezierCurveTo(-0.9, 3.55, -2.5, 3.1, -3.3, 1.45);
  bl.bezierCurveTo(-2.3, 2.55, -1.1, 2.75, 0.25, 2.55);
  bl.closePath();
  const blade = mesh(
    new THREE.ExtrudeGeometry(bl, {
      depth: 0.03,
      bevelSize: 0.05,
      bevelThickness: 0.045,
      bevelSegments: 2,
      curveSegments: 30,
    }).translate(0, 0, -0.015),
    M({ color: '#aeb9c2', metalness: 1, roughness: 0.2, bumpMap: T().scratch, bumpScale: 0.5 }),
  );
  const cut1 = new THREE.CubicBezierCurve3(
    V(-3.33, 1.43, 0),
    V(-2.3, 2.5, 0),
    V(-1.1, 2.7, 0),
    V(0.2, 2.5, 0),
  );
  scythe.add(
    blade,
    new THREE.Mesh(new THREE.TubeGeometry(cut1, 40, 0.022, 6), eyeM),
    at(
      mesh(
        sculpt(
          (x, y, z) => {
            const q = abs(z);
            let d = egg(x, y, z, 0.26, 0.24, 0.2);
            d = cut(d, ball(x + 0.13, y, q - 0.17, 0.08), 0.03);
            return U(d, stick(x, y, z, 0.2, 0.05, 0, 0.62, 0.2, 0, 0.12, 0.02), 0.08);
          },
          [-0.35, -0.35, -0.3, 0.75, 0.35, 0.3],
          0.035,
        ),
        plain,
      ),
      0.1,
      2.82,
      0,
    ),
    at(mesh(new THREE.ConeGeometry(0.1, 0.5, 8), iron), 0.1, 3.3, 0),
  );
  const aura = at(
    plane(
      4.4,
      2.6,
      light(
        'float y=k.y; float a=k.x*.5+.5; float c=mix(-.5,.45,pow(a,.6)); float n=fb(vec2(k.x*4.,k.y*3.-t*1.5)); float f=smoothstep(.45,0.,abs(y-c-.1+(n-.5)*.5))*smoothstep(0.,.2,a)*smoothstep(1.,.8,a); gl_FragColor=vec4(vec3(.1,.9,.65)*f*f*.55*p,0.);',
      ),
    ),
    -1.5,
    2.6,
    -0.08,
  );
  scythe.add(aura);
  const world = G(),
    limbsW = G(scythe);
  // rasto do golpe
  const gash = at(
    plane(
      8.4,
      4.2,
      light(
        'float q=length(vec2(k.x*.95,k.y+1.35)); float e=k.x*-.5+.5; float w=mix(.02,.16,e*(1.-e)*4.); float f=smoothstep(w,0.,abs(q-1.6)); float s=smoothstep(u-.55,u,e)*step(e,u); float n=.6+.4*fb(k*vec2(5.,9.)+t); gl_FragColor=vec4(mix(vec3(.1,.95,.7),vec3(1.),pow(f,4.))*f*s*n*p,0.);',
        { u: { value: 2 } },
        { head: 'uniform float u;' },
      ),
    ),
    0,
    1.0,
    2.3,
  );
  gash.rotation.x = -1.15;
  gash.visible = false;
  world.add(gash);
  // almas
  const souls = Array.from({ length: 7 }, (_, i) => {
    const m = plane(
      0.95,
      1.9,
      light(`float y=k.y; float n=fb(vec2(k.x*2.,y*2.5+t*2.+${i}.)); float x=k.x+.35*sin(y*4.+t*5.+${i}.)*smoothstep(.35,-1.,y); float w=y>.45?sqrt(max(0.,.3-(y-.45)*(y-.45)*1.1)):mix(.05,.55,smoothstep(-1.,.45,y)); float f=smoothstep(w,w*.35,abs(x))*smoothstep(-1.,-.2,y); f*=.55+.6*n;
      float e=smoothstep(.13,.08,length(vec2((abs(x)-.2)*1.1,(y-.5)*.9)))+smoothstep(.12,.06,length(vec2(x*1.2,(y-.18)*.7))); vec3 c=mix(vec3(.05,.6,.5),vec3(.75,1.,.9),f*f); c*=f*(1.-.85*min(1.,e)); gl_FragColor=vec4(c*p,f*.25*(1.-e*.2));`),
    );
    world.add(m);
    return { m, x: V(0, 3, -1), on: null, t: 0, a: 0 };
  });

  // foice: posições-chave [segundos, x, y, z, rx, ry, rz]
  const REST = [1.75, 2.75, -1.2, 0, 0, -0.3],
    PLAY = {
      slash: [
        [0, ...REST],
        [0.34, 1.9, 3.1, -0.2, 0.2, 0, -0.55],
        [0.48, 1.5, 1.9, 0.9, 1.1, 0, -0.4],
        [0.6, -0.1, 1.6, 1.0, 1.25, 0, 0.0],
        [0.72, -1.2, 1.9, 0.8, 1.0, 0, 0.35],
        [1.0, -1.3, 3.0, -0.5, 0.2, 0, 0.3],
        [1.55, ...REST],
      ],
      spin: [
        [0, ...REST],
        [0.4, 0.2, 5.1, 0.4, 1.2, 0, -0.5],
        [0.8, 0, 5.2, 0.5, 1.2, 0, 2.0],
        [1.2, 0, 5.2, 0.5, 1.2, 0, 4.9],
        [1.6, 0, 5.2, 0.5, 1.2, 0, 8.4],
        [2.1, 1.0, 4.0, -0.6, 0.4, 0, 2 * PI * 2 - 0.9],
        [2.5, REST[0], REST[1], REST[2], 0, 0, 4 * PI - 0.3],
      ],
      rise: [
        [0, 1.75, -3, -1.2, 0, 0, -0.3],
        [0.5, 1.9, 2.0, 0.3, 0.1, 0, -0.2],
        [0.9, 1.9, 3.3, 0.6, 0.15, 0, -0.12],
        [1.5, ...REST],
      ],
    };
  let act = null,
    spd = 1,
    ang = 0.6,
    gt = 9;
  const limb = arms({
    upper: (s) => sleeve(UP, 0.42, 0.38, robe, 1.6, s),
    fore: (s) => {
      const q = G(
        sleeve(FORE - 0.5, 0.38, 0.5, robe, 1.4, s),
        at(sleeve(0.62, 0.17, 0.14, plain, 0.3, s), 0, FORE - 0.62, 0),
      );
      // boca da manga rasgada
      const b = new THREE.CylinderGeometry(0.58, 0.49, 0.5, 44, 4, true),
        p = b.attributes.position;
      for (let i = 0; i < p.count; i++)
        if (p.getY(i) > 0.2) {
          const a = atan2(p.getX(i), p.getZ(i));
          p.setY(i, p.getY(i) + 0.14 * sin(a * 7) * sin(a * 3 + s));
        }
      b.computeVertexNormals();
      q.add(at(mesh(b, lining), 0, FORE - 0.36, 0), at(halo(TEAL, 1.0), 0, FORE - 0.2, 0));
      return q;
    },
    hand: { bone: 1, skinM: plain },
  });
  const w = {
    head: { g, eyes, lids: [], brows: [], jaw },
    body,
    arms: limb,
    world,
    things: limbsW,
    play(n) {
      act = { k: PLAY[n], t: 0 };
      if (n === 'slash') gt = -0.42;
    },
    soul(i, c, dur) {
      const s = souls[i % 7];
      s.on = c;
      s.t = dur;
    },
    time(v) {
      spd = v;
    },
    calm() {
      spd = 1;
    },
    tick(t, dt, { E, busy }) {
      const pw = clamp(E.pow, 0, 1.3);
      for (const m of flames) {
        m.uniforms.t.value = t;
        m.uniforms.p.value = 0.62 + 0.1 * sin(t * 7) + pw * 0.6;
      }
      for (const e of eyes) e.children[1].material.uniforms.p.value = 0.9 + pw;
      faceM.uniforms.t.value = aura.material.uniforms.t.value = t;
      faceM.uniforms.p.value = 0.5 + 0.55 * pw + 0.06 * sin(t * 2);
      aura.material.uniforms.p.value = 0.7 + pw * 0.8;
      ang += dt * spd * 0.5;
      needles[0].rotation.z = -ang;
      needles[1].rotation.z = -ang / 12 - 0.9;
      clock.children[0].rotation.z = 0.03 * sin(t * 0.4);
      glass.rotation.z = PI * smooth(0, 1, clamp(((t * 0.16) % 1) * 7)) * 1;
      hg.position.x = 0.03 * sin(t * 1.3);
      for (const { r, s, j } of rags)
        r.lay((u, a, b) => {
          const q = sin(u * 4.5 - t * 2.3 + j * 1.9 + s),
            l = 1.5 + (j % 3) * 0.5;
          a.set(
            s * (0.9 + j * 0.12 + u * l * (0.75 + 0.1 * j)) + 0.1 * q * u,
            1.9 - j * 0.5 + u * (0.95 - j * 0.42) + 0.26 * q * u,
            -0.5 - 0.06 * j - u * 0.55 + 0.1 * q,
          );
          const wd = 0.4 * (1 - u) ** 0.8 * (1 + 0.28 * sin(u * 31 + j * 5));
          b.set(s * -0.2 * wd, wd, 0.3 * wd * q);
        });
      // foice
      let P = REST;
      if (act) {
        act.t += dt;
        const k = act.k,
          n = k.findIndex((q) => q[0] > act.t);
        if (n < 0) act = null;
        else {
          const a = k[n - 1],
            b = k[n],
            u = smooth(0, 1, (act.t - a[0]) / (b[0] - a[0]));
          P = a
            .slice(1)
            .map((v, i) =>
              mix(v, b[i + 1], k.length > 6 && n > 2 && n < 6 ? (act.t - a[0]) / (b[0] - a[0]) : u),
            );
        }
      }
      scythe.position.set(P[0], P[1] + E.hop + 0.07 * sin(t * 1.2), P[2]);
      scythe.rotation.set(P[3], P[4], P[5] + 0.02 * sin(t * 0.9), 'XYZ');
      gt += dt;
      gash.visible = gt > 0 && gt < 0.75;
      if (gash.visible) {
        gash.material.uniforms.u.value = gt * 5.2;
        gash.material.uniforms.p.value = 1.15 * (1 - smooth(0.25, 0.75, gt));
        gash.material.uniforms.t.value = t;
      }
      souls.forEach((s, i) => {
        s.t -= dt;
        if (s.t < 0) s.on = null;
        const a = i * 0.898 + t * 0.55 * (1 + pw),
          r = 2.9 + 0.35 * sin(t * 0.7 + i),
          to = s.on
            ? s.on.position.clone().add(V(0, 0.25, -0.12))
            : V(cos(a) * r, 2.9 + 1.5 * sin(a * 1.7 + i * 2) + E.hop * 0.6, sin(a) * 0.9 - 1.5),
          o = s.x.clone();
        s.x.lerp(to, 1 - Math.exp(-dt * (s.on ? 24 : 4)));
        const vx = s.x.x - o.x,
          vy = s.x.y - o.y,
          want = hypot(vx, vy) > dt * 0.4 ? atan2(-vx, vy) : 0;
        s.a += atan2(sin(want - s.a), cos(want - s.a)) * (1 - Math.exp(-dt * 7));
        s.m.position.copy(s.x);
        s.m.rotation.z = s.a;
        s.m.material.uniforms.t.value = t;
        s.m.material.uniforms.p.value = s.on ? 1 : 0.62 + 0.2 * sin(t * 2 + i) + pw * 0.3;
      });
    },
  };
  return w;
}

export const MYTH = [
  {
    id: 'cosmos',
    name: 'Cosmos',
    about:
      'Tem a pele feita de espaço, quatro mãos e planetas à volta. As cartas passam por portais e caem no teu lugar.',
    make: cosmos,
    magic: 1,
    glow: '#9a7bff',
  },
  {
    id: 'ceifeiro',
    name: 'Ceifeiro',
    about:
      'Almas levam as cartas até ti, a foice vira a dele com um golpe e o baralho desfaz-se numa ampulheta.',
    make: reaper,
    magic: 1,
    glow: '#3dffc8',
  },
];
