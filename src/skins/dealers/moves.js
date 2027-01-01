// O que cada dealer faz à sua maneira: cumprimentar, dar, virar, baralhar e o gesto de quando espera.
// k são as ferramentas do palco (ver dealer3d.js). Cada yield é uma espera em segundos.
import { clamp, mix, smooth } from '../../dealer3d/sculpt.js';
const { sin, cos, abs, hypot, PI, max, sqrt } = Math;

export function moves(k) {
  const {
    V,
    set,
    RH,
    LH,
    H,
    lookAt,
    look,
    lean,
    twist,
    X,
    fly,
    flat,
    rest,
    hold,
    show,
    pile,
    back,
    away,
    spark,
    aim,
    hands,
    N,
    CT,
    CH,
    C0,
    riffle,
  } = k;
  const both = (f) => {
    for (const h of H) set(h, f(h.s));
  };
  const L = { easy: (t) => smooth(0, 1, t), out: (t) => 1 - (1 - t) ** 3, line: (t) => t };
  const player = () => lookAt(0, 3.8, 12);
  const see = (c) => lookAt(c.x, 0, c.z);
  function* beats(n, s, f) {
    for (let i = 0; i < n; i++) {
      f(i);
      yield s;
    }
  }
  function* during(s, f) {
    for (let t = 0; t < s; t += 1 / 60) {
      f(t / s, t);
      yield 1 / 60;
    }
  }
  const calmDown = () => {
    rest();
    lean.to.set(0, 0, 0);
    twist.to.set(0, 0, 0);
    X.reset();
    player();
  };
  // mão aberta virada para quem vê
  const palm = (x, y, z = 0.9, t = 0, w = 9) => ({
    p: V(x, y, z),
    f: V(t, 1, 0.35),
    n: V(0.1, -0.2, 1),
    g: 'open',
    w,
  });

  // ---------- dar uma carta: (c = carta, to = destino, q = rotação final, i = número da carta) ----------
  const reach = function* (w = 17) {
    const t = k.top();
    set(RH, {
      p: t.add(V(-0.5, 0.42, -0.22)),
      f: V(0.75, -0.3, 0.55),
      n: V(0.1, -1, 0.1),
      g: 'side',
      w,
    });
    yield 2.9 / w;
    RH.grip = 'pinch';
    yield 0.06;
  };
  const DEAL = {
    *croupier(c, to, q) {
      hold();
      lookAt(0.8, 0.6, 1.2);
      lean.to.set(0.1, 0, 0);
      yield* reach();
      k.grab(c);
      see(to);
      const d = V(to.x, 0, to.z + 0.6).normalize();
      twist.to.set(0, to.x * 0.09, -to.x * 0.02);
      lean.to.set(0.2, 0, 0);
      set(RH, {
        p: V(d.x * 1.9 - 0.25, 0.62, 0.45 + d.z * 1.15),
        f: V(d.x * 1.3, -0.12, 1),
        n: V(0.25, -1, 0),
        g: 'pinch',
        w: 15,
      });
      yield 0.19;
      RH.grip = 'open';
      k.drop(c);
      fly(c, to, q, { dur: 0.5, spin: 2, up: 0.1 });
      aim(V(d.x * 1.5, -0.45, 1), V(-0.35, -1, 0), RH.want);
      yield 0.13;
    },
    // desliza a carta pelo pano com dois dedos
    *casino(c, to, q) {
      hold();
      see(to);
      yield* reach(19);
      k.grab(c);
      set(RH, {
        p: V(-0.25, 0.42, 0.9),
        f: V(to.x * 0.15, -0.3, 1),
        n: V(0, -1, 0),
        g: 'two',
        w: 17,
      });
      yield 0.16;
      k.drop(c);
      k.put(c, V(-0.15, 0.03, 1.7), false);
      twist.to.set(0, to.x * 0.07, 0);
      lean.to.set(0.24, 0, 0);
      set(RH, {
        p: V(to.x * 0.5, 0.42, 1.55),
        f: V(to.x * 0.35, -0.3, 1),
        n: V(0, -1, 0),
        g: 'two',
        w: 10,
      });
      fly(c, to, q, { dur: 0.5, spin: 0, up: 0.03 });
      yield 0.2;
    },
    // braço esticado a disparar
    *robo(c, to, q, i) {
      if (!i) {
        set(LH, { p: V(0.5, 1.05, 0.5), f: V(-0.9, 0, 0.4), n: V(0, 1, 0), g: 'hold', w: 16 });
        set(RH, { p: V(-0.55, 1.1, 1.0), f: V(0, -0.05, 1), n: V(1, 0, 0), g: 'open', w: 18 });
        yield 0.3;
      }
      see(to);
      const a = V(to.x * 0.24, -0.2, 1);
      set(RH, { p: V(-0.35 + to.x * 0.12, 1.1, 1.35), f: a, n: V(1, 0, 0), g: 'open', w: 26 });
      twist.to.set(0, to.x * 0.07, 0);
      yield 0.1;
      k.put(c, V(-0.3 + to.x * 0.2, 1.1, 1.9), false);
      fly(c, to, q, { dur: 0.24, spin: 0, up: 0, ease: L.line });
      RH.pos.v.z -= 7;
      lean.v.x -= 1.1;
      yield 0.1;
    },
    // por cima, às voltas
    *esqueleto(c, to, q) {
      hold();
      lookAt(0.6, 0.8, 1.5);
      yield* reach(18);
      k.grab(c);
      set(RH, { p: V(-1.7, 3.5, -0.1), f: V(-0.2, 1, -0.3), n: V(0, 0.3, 1), g: 'pinch', w: 15 });
      lean.to.set(-0.07, 0, 0);
      X.to.jaw = 0.3;
      lookAt(to.x, 3, to.z);
      yield 0.24;
      k.drop(c);
      set(RH, {
        p: V(-1.1 + to.x * 0.15, 2.1, 1.5),
        f: V(to.x * 0.2, -0.5, 1),
        n: V(0, -1, -0.3),
        g: 'open',
        w: 18,
      });
      fly(c, to, q, { dur: 0.62, spin: 1, up: 1.9, tumble: 2, ease: L.line });
      lean.to.set(0.14, 0, 0);
      X.to.jaw = 0;
      yield 0.16;
    },
    *feiticeiro(c, to, q) {
      set(RH, {
        p: V(-0.9 + to.x * 0.25, 1.35, 1.0),
        f: V(to.x * 0.16, 0.25, 1),
        n: V(0, -0.9, 0.5),
        g: 'cast',
        w: 13,
      });
      see(to);
      k.put(c, k.top(), false);
      spark(1);
      fly(c, V(to.x * 0.3, 1.9, 1.5), flat(true, 0.6), { dur: 0.34, spin: 1, up: 0.5 });
      yield 0.34;
      set(RH, {
        p: V(-0.75 + to.x * 0.4, 0.95, 1.6),
        f: V(to.x * 0.2, -0.35, 1),
        n: V(0, -1, 0.1),
        g: 'open',
        w: 16,
      });
      fly(c, to, q, { dur: 0.42, spin: 1, up: 0.3 });
      yield 0.26;
    },
    // levanta e bate com ela na mesa
    *pirata(c, to, q) {
      hold();
      lookAt(0.8, 0.6, 1.2);
      yield* reach(19);
      k.grab(c);
      see(to);
      set(RH, {
        p: V(-1.0 + to.x * 0.2, 2.5, 0.9),
        f: V(to.x * 0.15, 0.6, 1),
        n: V(0.2, -1, 0.3),
        g: 'pinch',
        w: 16,
      });
      twist.to.set(0, to.x * 0.1, 0.05);
      lean.to.set(-0.04, 0, 0);
      yield 0.2;
      set(RH, {
        p: V(-0.3 + to.x * 0.48, 0.45, 1.75),
        f: V(to.x * 0.25, -0.35, 1),
        n: V(0, -1, 0),
        g: 'pinch',
        w: 24,
      });
      lean.to.set(0.26, 0, 0);
      yield 0.13;
      k.drop(c);
      RH.grip = 'open';
      k.shake(0.1);
      fly(c, to, q, { dur: 0.2, spin: 0, up: 0.04 });
      yield 0.14;
    },
    // a carta bate asas até ao lugar
    *vampiro(c, to, q) {
      set(LH, { p: V(1.25, 1.15, 0.75), f: V(-0.3, 0.3, 1), n: V(-0.1, 1, 0), g: 'hold', w: 10 });
      set(RH, {
        p: V(-1.5 + to.x * 0.1, 2.0, 0.95),
        f: V(to.x * 0.2, 0.55, 0.9),
        n: V(0.2, -0.5, 0.9),
        g: 'cast',
        w: 11,
      });
      see(to);
      twist.to.set(0, to.x * 0.05, 0);
      k.put(c, k.top(), true);
      fly(c, to, q, { dur: 0.95, spin: 1, up: 2.1, flap: 1, ease: L.easy });
      yield 0.3;
    },
    // aponta e a carta obedece
    *rainha(c, to, q) {
      set(LH, {
        p: V(1.15, 1.35, 0.6),
        f: V(-0.4, 0.5, 0.8),
        n: V(-0.3, 0.9, -0.3),
        g: 'hold',
        w: 11,
      });
      set(RH, {
        p: V(-0.9 + to.x * 0.28, 1.5, 1.2),
        f: V(to.x * 0.28, -0.35, 1),
        n: V(0.1, -1, 0),
        g: 'gun',
        w: 13,
      });
      X.to.pitch = -0.08;
      see(to);
      yield 0.14;
      k.put(c, k.top(), false);
      RH.pos.v.z += 3;
      fly(c, to, q, { dur: 0.5, spin: 1, up: 0.7 });
      yield 0.2;
    },
    // por trás das costas e aos saltos
    *bobo(c, to, q, i) {
      k.stow(true);
      const s = i % 2 ? 1 : -1,
        h = s < 0 ? RH : LH;
      set(h, {
        p: V(s * 1.9, 1.5, -0.7),
        f: V(s * 0.3, 0.6, -0.5),
        n: V(0, 0, 1),
        g: 'pinch',
        w: 15,
      });
      X.to.roll = s * 0.22;
      lookAt(-to.x, 4.5, 4);
      X.to.hop = 0.22;
      yield 0.17;
      k.put(c, V(s * 1.9, 1.9, -0.4), false);
      set(h, { p: V(s * 1.7, 2.3, 0.9), f: V(-s * 0.2, 1, 0.3), n: V(0, 0, 1), g: 'open', w: 14 });
      X.to.hop = 0;
      fly(c, to, q, { dur: 0.75, spin: 3, up: 2.3, tumble: 1, ease: L.line });
      see(to);
      yield 0.15;
    },
    // as duas mãos à vez
    *ninja(c, to, q, i) {
      k.stow(true);
      const s = i % 2 ? 1 : -1,
        h = s < 0 ? RH : LH,
        o = s < 0 ? LH : RH;
      see(to);
      set(h, { p: V(-s * 0.35, 1.5, 0.75), f: V(-s, 0.1, 0.35), n: V(0, -1, 0), g: 'two', w: 26 });
      set(o, { p: V(-s * 0.5, 0.95, 0.6), f: V(s * 0.9, 0, 0.5), n: V(0, 1, 0), g: 'hold', w: 20 });
      yield 0.11;
      set(h, { p: V(s * 1.6, 1.1, 1.4), f: V(s * 0.9, 0, 0.7), n: V(0, -1, 0), g: 'open', w: 30 });
      twist.to.set(0, s * 0.16, 0);
      k.put(c, V(s * 0.4, 1.2, 1.3), false);
      fly(c, to, q, { dur: 0.3, spin: 5, up: 0, ease: L.out });
      yield 0.09;
    },
    // some daqui e aparece lá
    *alien(c, to, q, i) {
      if (!i) {
        k.stow(true);
        both((s) => ({
          p: V(s * 1.55, 2.4, 0.75),
          f: V(-s * 0.35, 1, 0.3),
          n: V(-s * 0.5, 0, 1),
          g: 'two',
          w: 7,
        }));
        X.to.hop = 0.35;
        yield 0.35;
      }
      lookAt(to.x, 0.5, to.z);
      spark(0.9);
      X.to.pitch = 0.1;
      k.put(c, V(to.x, 1.0, to.z), true);
      c.quaternion.copy(q);
      fly(c, to, q, { dur: 0.6, spin: 1, up: 0, grow: 1, ease: L.easy });
      yield 0.27;
      X.to.pitch = 0;
    },
    // põe à frente e dá-lhe uma patada
    *gato(c, to, q) {
      hold();
      lookAt(-0.2, 0, 1.8);
      yield* reach(20);
      k.grab(c);
      set(RH, { p: V(-0.35, 0.45, 0.95), f: V(0.1, -0.35, 1), n: V(0, -1, 0), g: 'pinch', w: 18 });
      yield 0.14;
      k.drop(c);
      k.put(c, V(-0.2, 0.03, 1.85), false);
      const s = to.x < -0.5 ? -1 : 1;
      set(RH, {
        p: V(-0.3 - s * 0.55, 1.05, 1.2),
        f: V(s * 0.3, -0.1, 1),
        n: V(s * 0.9, -0.5, 0),
        g: 'paw',
        w: 17,
      });
      X.to.roll = s * 0.14;
      yield 0.16;
      set(RH, {
        p: V(-0.2 + s * 0.7, 0.45, 1.5),
        f: V(s * 0.5, -0.3, 1),
        n: V(s * 0.8, -0.6, 0),
        g: 'paw',
        w: 24,
      });
      fly(c, to, q, { dur: 0.45, spin: 1, up: 0.05 });
      see(to);
      yield 0.16;
      X.to.roll = 0;
    },
    // saca da anca
    *cowboy(c, to, q) {
      set(LH, { p: V(1.5, 0.6, 0.1), f: V(-0.3, 0, 1), n: V(0, 1, 0), g: 'hold', w: 12 });
      set(RH, { p: V(-1.75, 0.35, -0.45), f: V(0.1, -0.5, 1), n: V(1, 0, 0), g: 'rest', w: 20 });
      see(to);
      twist.to.set(0, -0.12, -0.05);
      yield 0.17;
      k.grab(c);
      set(RH, {
        p: V(-1.1 + to.x * 0.3, 1.25, 1.35),
        f: V(to.x * 0.25, -0.05, 1),
        n: V(1, 0, 0),
        g: 'gun',
        w: 28,
      });
      twist.to.set(0, to.x * 0.05, 0);
      yield 0.12;
      k.drop(c);
      fly(c, to, q, { dur: 0.32, spin: 2, up: 0.15 });
      RH.pos.v.y += 5;
      RH.pos.v.z -= 4;
      yield 0.1;
    },
    // braços esticados, a carta sobe de dentro do pano
    *mumia(c, to, q, i) {
      if (!i) {
        both((s) => ({
          p: V(s * 0.75, 1.7, 1.55),
          f: V(0, 0.05, 1),
          n: V(0, -1, 0),
          g: 'rest',
          w: 6,
        }));
        yield 0.4;
      }
      see(to);
      twist.to.set(0, to.x * 0.09, to.x * 0.03);
      X.to.roll = to.x * 0.05;
      both((s) => ({
        p: V(s * 0.75 + to.x * 0.28, 1.55 + s * 0.12, 1.5),
        f: V(to.x * 0.18, 0, 1),
        n: V(0, -1, 0),
        g: 'rest',
        w: 6,
      }));
      spark(1, 'sand', to);
      k.put(c, V(to.x, -0.9, to.z), true);
      c.rotation.set(PI / 2, 0, 0);
      fly(c, to, q, { dur: 0.75, spin: 0, up: 0.95, ease: L.easy });
      yield 0.34;
    },
    // o sopro leva a carta
    *dragao(c, to, q) {
      hold();
      set(RH, {
        p: V(-0.35, 2.75, 1.25),
        f: V(0.5, 0.75, 0.6),
        n: V(0, 0.5, -1),
        g: 'pinch',
        w: 16,
      });
      k.put(c, k.top(), false);
      fly(c, V(0.05, 3.2, 1.75), flat(false, 0), { dur: 0.22, spin: 0, up: 0.2 });
      lookAt(0, 3, 5);
      lean.to.set(-0.08, 0, 0);
      X.to.jaw = 0.1;
      X.to.wing = 0.5;
      yield 0.25;
      lean.to.set(0.2, 0, 0);
      X.to.jaw = 0.55;
      see(to);
      spark(0.45, 'fire', to);
      set(RH, { p: V(-1.3, 1.6, 0.9), f: V(-0.2, 0.3, 1), n: V(0.3, -0.9, 0.3), g: 'open', w: 12 });
      yield 0.1;
      fly(c, to, q, { dur: 0.42, spin: 2, up: 0.3 });
      yield 0.14;
      X.to.jaw = 0;
      X.to.wing = 0;
    },
    // entre dois dedos, num gesto largo
    *diva(c, to, q) {
      hold();
      lookAt(0.8, 0.7, 1.2);
      X.to.roll = 0.08;
      yield* reach(14);
      k.grab(c);
      set(RH, {
        p: V(-0.7, 2.1, 1.1),
        f: V(-0.25, 0.8, 0.7),
        n: V(0.2, -0.4, 0.9),
        g: 'two',
        w: 11,
      });
      player();
      yield 0.2;
      see(to);
      set(RH, {
        p: V(-0.35 + to.x * 0.42, 0.95, 1.45),
        f: V(to.x * 0.3, 0.05, 1),
        n: V(0, 1, 0.1),
        g: 'two',
        w: 9,
      });
      twist.to.set(0, to.x * 0.07, -to.x * 0.02);
      yield 0.2;
      k.drop(c);
      RH.grip = 'open';
      fly(c, to, q, { dur: 0.75, spin: 1, up: 0.45, ease: L.easy });
      yield 0.16;
    },
  };

  Object.assign(DEAL, {
    // entra por um portal e cai do outro
    *cosmos(c, to, q, i) {
      const w = k.who(),
        g = V(-0.75, 1.75, 1.5);
      if (!i) {
        k.stow(true);
        X.to.hop = 0.25;
        X.to.pow = 0.5;
        both((s) => ({
          p: V(s * 1.15, 1.25, 1.05),
          f: V(-s * 0.35, 0.35, 1),
          n: V(0, 1, 0),
          g: 'open',
          w: 8,
        }));
        yield 0.3;
      }
      see(to);
      const s = to.x < 0 ? 0 : 1,
        h = k.H2[s];
      set(h, {
        p: V(clamp(to.x * 0.9, -3, 3), 2.5, to.z - 1.1),
        f: V(0, -0.45, 1),
        n: V(0, -1, -0.2),
        g: 'cast',
        w: 13,
      });
      set(k.H2[1 - s], {
        p: V(-1.55, 2.3, 1.1),
        f: V(0.7, -0.1, 0.8),
        n: V(0.2, -1, 0),
        g: 'gun',
        w: 11,
      });
      w.gate(0, g, { size: 0.72, life: 0.5 });
      w.gate(1 + (i % 4), to.clone().add(V(0, 1.15, 0)), { size: 0.85, life: 0.62, flat: 1 });
      k.put(c, k.top(), false);
      fly(c, g, flat(false, 0).premultiply(k.quat(1, 0, 0, PI / 2)), {
        dur: 0.24,
        spin: 0,
        up: 0.25,
        shrink: 1,
        done: () => {
          k.put(c, to.clone().add(V(0, 1.15, 0)), true);
          c.quaternion.copy(q);
          fly(c, to, q, { dur: 0.34, spin: 1, up: 0, grow: 1, ease: (t) => t * t });
        },
      });
      yield 0.27;
    },
    // uma alma leva cada carta
    *ceifeiro(c, to, q, i) {
      const w = k.who();
      if (!i) {
        X.to.pow = 0.45;
        set(LH, {
          p: V(1.35, 1.5, 0.75),
          f: V(-0.35, 0.5, 0.9),
          n: V(-0.1, 1, 0),
          g: 'hold',
          w: 9,
        });
        yield 0.25;
      }
      see(to);
      twist.to.set(0, to.x * 0.07, 0);
      X.to.jaw = i % 2 ? 0.16 : 0;
      set(RH, {
        p: V(-1.0 + to.x * 0.34, 1.55, 1.35),
        f: V(to.x * 0.25, -0.1, 1),
        n: V(0.1, -1, 0),
        g: 'gun',
        w: 11,
      });
      k.put(c, k.top(), false);
      fly(c, to, q, {
        dur: 0.72,
        spin: 1,
        up: 1.7,
        ease: L.easy,
        done: () => spark(0.12, 'soul', to),
      });
      w.soul(i, c, 0.72);
      yield 0.27;
    },
  });

  // ---------- virar a carta tapada (m = carta, p = sítio dela) ----------
  const turn = (m, p, o = {}) => {
    const at = m.position.clone();
    fly(m, p.clone(), flat(true), { dur: 0.5, spin: 0, up: 0.8, tumble: 0, ease: L.easy, ...o });
    return at;
  };
  const FLIP = {
    *croupier(m, p) {
      set(RH, {
        p: p.clone().add(V(-0.35, 0.42, -0.85)),
        f: V(0.35, -0.38, 1),
        n: V(0.1, -1, 0),
        g: 'side',
        w: 13,
      });
      yield 0.36;
      RH.grip = 'pinch';
      yield 0.14;
      const q0 = m.quaternion.clone();
      yield* during(0.55, (t) => {
        const u = smooth(0, 1, t),
          a = u * PI;
        m.position.set(p.x - sin(a) * 0.12, p.y + sin(a) * 0.48, p.z);
        m.quaternion.setFromAxisAngle(V(0, 0, 1), -a).multiply(q0);
        set(RH, {
          p: V(p.x - 0.42 + u * 0.75, 0.42 + sin(a) * 0.72, p.z - 0.8),
          f: V(0.3 - u * 0.15, -0.38, 1),
          n: V(0.1 + sin(a) * 0.9, -1 + u * 0.4, 0),
          g: 'pinch',
          w: 22,
        });
      });
      m.position.copy(p);
      m.quaternion.copy(flat(true));
      RH.grip = 'open';
      k.nod();
    },
    // usa a outra carta como alavanca
    *casino(m, p) {
      const o = k.table[3],
        a = o.position.clone();
      set(RH, {
        p: a.clone().add(V(0, 0.42, -0.85)),
        f: V(0.1, -0.35, 1),
        n: V(0, -1, 0),
        g: 'pinch',
        w: 13,
      });
      yield 0.34;
      fly(o, a.clone().add(V(0.52, 0.05, 0)), flat(true, 0), {
        dur: 0.35,
        spin: 0,
        up: 0.05,
        ease: L.easy,
      });
      set(RH, {
        p: a.clone().add(V(0.5, 0.45, -0.85)),
        f: V(0.2, -0.35, 1),
        n: V(0, -1, 0),
        g: 'pinch',
        w: 11,
      });
      yield 0.34;
      turn(m, p.clone().add(V(0.15, 0, 0)), { dur: 0.55, up: 0.75 });
      fly(o, a.clone().add(V(1.0, 0.7, 0)), o.quaternion.clone(), { dur: 0.3, spin: 0, up: 0 });
      set(RH, {
        p: a.clone().add(V(1.0, 1.0, -0.8)),
        f: V(0.4, -0.1, 1),
        n: V(0.4, -0.8, 0),
        g: 'pinch',
        w: 14,
      });
      yield 0.42;
      fly(o, a, flat(true), { dur: 0.35, spin: 0, up: 0.1, ease: L.easy });
      fly(m, p, flat(true), { dur: 0.3, spin: 0, up: 0 });
      set(RH, {
        p: a.clone().add(V(0, 0.45, -0.85)),
        f: V(0.1, -0.35, 1),
        n: V(0, -1, 0),
        g: 'pinch',
        w: 12,
      });
      yield 0.35;
    },
    // íman na palma
    *robo(m, p) {
      set(RH, { p: V(p.x, 1.7, p.z - 0.5), f: V(0, 0, 1), n: V(0, -1, 0), g: 'open', w: 12 });
      yield 0.4;
      fly(m, V(p.x, 1.35, p.z - 0.1), flat(false), { dur: 0.16, spin: 0, up: 0, ease: L.line });
      yield 0.25;
      X.add.headYaw += 2 * PI;
      yield* during(0.6, (t) => {
        m.quaternion.copy(flat(false, t * 4 * PI));
      });
      fly(m, p, flat(true), { dur: 0.3, spin: 0, up: 0.3 });
      RH.pos.v.y += 4;
      yield 0.35;
    },
    // murro na mesa: salta tudo
    *esqueleto(m, p) {
      set(RH, {
        p: V(p.x - 1.3, 2.5, 0.8),
        f: V(0.2, 0.3, 1),
        n: V(0.6, -0.8, 0),
        g: 'fist',
        w: 12,
      });
      X.to.jaw = 0.35;
      lean.to.set(-0.06, 0, 0);
      yield 0.35;
      set(RH, {
        p: V(p.x - 1.25, 0.28, 1.5),
        f: V(0.1, -0.1, 1),
        n: V(0.9, -0.4, 0),
        g: 'fist',
        w: 30,
      });
      lean.to.set(0.3, 0, 0);
      yield 0.13;
      k.shake(0.3);
      X.to.jaw = 0;
      X.to.headLift = 0.35;
      for (const c of k.table)
        if (c !== m)
          fly(c, c.position.clone(), c.quaternion.clone(), {
            dur: 0.35,
            spin: 0,
            up: 0.35,
            ease: L.line,
          });
      turn(m, p, { dur: 0.6, up: 1.5, ease: L.line });
      yield 0.16;
      X.to.headLift = 0;
      yield 0.5;
      X.chatter = 0.7;
    },
    *feiticeiro(m, p) {
      set(RH, { p: V(-0.35, 1.35, 1.35), f: V(0.25, -0.2, 1), n: V(0, -1, 0.2), g: 'cast' });
      spark(1.6);
      yield 0.35;
      set(RH, { p: V(-0.3, 1.75, 1.2), f: V(0.25, 0.6, 1), n: V(0.4, -0.6, 0.6), g: 'cast' });
      fly(m, p.clone().add(V(0, 1.15, 0)), flat(false, 1.5), {
        dur: 0.5,
        spin: 0,
        up: 0,
        ease: L.easy,
      });
      yield 0.55;
      fly(m, p, flat(true), { dur: 0.55, spin: 1, up: 0.2, ease: L.easy });
      yield 0.6;
    },
    // como uma moeda ao ar
    *pirata(m, p) {
      set(RH, {
        p: p.clone().add(V(-0.3, 0.42, -0.8)),
        f: V(0.3, -0.35, 1),
        n: V(0, -1, 0),
        g: 'pinch',
        w: 14,
      });
      yield 0.38;
      set(RH, { p: V(p.x - 0.5, 1.6, 1.3), f: V(0.1, 0.4, 1), n: V(0.1, 1, 0), g: 'fist', w: 22 });
      turn(m, p, { dur: 1.05, up: 3.0, tumble: 4, ease: L.line });
      look.to.set(0.2, 3.6, 2.4);
      X.to.pitch = -0.1;
      yield 0.55;
      look.to.set(0.2, 0, 2.4);
      X.to.pitch = 0;
      yield 0.45;
      k.shake(0.06);
      RH.grip = 'open';
    },
    // chama-a com o dedo
    *vampiro(m, p) {
      set(RH, { p: V(p.x - 0.5, 1.5, 0.9), f: V(0.1, 0.6, 1), n: V(0.1, 1, -0.4), g: 'two', w: 8 });
      yield 0.35;
      fly(m, p.clone().add(V(0, 0.62, 0)), flat(false).premultiply(k.quat(1, 0, 0, -PI / 2)), {
        dur: 0.7,
        spin: 0,
        up: 0,
        ease: L.easy,
      });
      for (let i = 0; i < 2; i++) {
        RH.grip = 'hold';
        yield 0.17;
        RH.grip = 'two';
        yield 0.17;
      }
      set(RH, { p: V(p.x - 0.5, 0.9, 1.3), f: V(0.2, -0.2, 1), n: V(0, -1, 0), g: 'open', w: 9 });
      fly(m, p, flat(true), { dur: 0.45, spin: 0, up: 0.05, ease: (t) => t * t });
      yield 0.5;
    },
    // duas palmas
    *rainha(m, p) {
      hold();
      player();
      X.to.pitch = -0.1;
      k.stow(true);
      for (let i = 0; i < 2; i++) {
        both((s) => ({
          p: V(s * 0.75, 2.05, 0.85),
          f: V(-s * 0.25, 0.8, 0.5),
          n: V(-s, 0, 0.1),
          g: 'open',
          w: 16,
        }));
        yield 0.17;
        both((s) => ({
          p: V(s * 0.17, 2.05, 0.85),
          f: V(-s * 0.1, 0.9, 0.5),
          n: V(-s, 0, 0.1),
          g: 'open',
          w: 26,
        }));
        yield 0.13;
      }
      see(p);
      turn(m, p, { dur: 0.55, up: 0.9 });
      yield 0.55;
      k.stow(false);
    },
    // gira na ponta do dedo
    *bobo(m, p) {
      set(RH, { p: V(p.x - 0.3, 1.15, 1.35), f: V(0.15, 1, 0.25), n: V(0, 0, 1), g: 'gun', w: 12 });
      fly(m, V(p.x - 0.25, 2.3, 1.55), flat(false), { dur: 0.35, spin: 1, up: 0.3 });
      yield 0.36;
      look.to.set(0, 2.5, 2);
      yield* during(1.1, (t) => {
        m.position.set(p.x - 0.25 + 0.06 * sin(t * 20), 2.32, 1.55);
        m.quaternion.copy(flat(false, t * t * 34));
        X.to.roll = 0.16 * sin(t * 12);
      });
      X.to.hop = 0.25;
      turn(m, p, { dur: 0.5, up: 0.9, tumble: 1 });
      yield 0.2;
      X.to.hop = 0;
      X.to.roll = 0;
      yield 0.3;
    },
    // golpe de karaté e fumo
    *ninja(m, p) {
      set(RH, {
        p: V(p.x - 0.35, 2.6, 0.7),
        f: V(0.1, 0.7, 0.8),
        n: V(1, 0, 0),
        g: 'blade',
        w: 14,
      });
      yield 0.4;
      set(RH, {
        p: V(p.x - 0.1, 0.35, p.z - 0.75),
        f: V(0, -0.1, 1),
        n: V(1, 0, 0),
        g: 'blade',
        w: 38,
      });
      lean.to.set(0.28, 0, 0);
      yield 0.1;
      k.shake(0.12);
      spark(0.6, 'smoke', p);
      m.quaternion.copy(flat(true));
      fly(m, p, flat(true), { dur: 0.3, spin: 1, up: 0.25 });
      yield 0.55;
    },
    // olhar fixo
    *alien(m, p) {
      both((s) => ({
        p: V(s * 0.95, 3.9, 0.2),
        f: V(-s * 0.5, 0.9, 0.2),
        n: V(-s, 0, 0),
        g: 'two',
        w: 8,
      }));
      look.to.set(p.x, 0.5, p.z);
      X.to.pitch = 0.12;
      spark(1.7);
      yield 0.4;
      yield* during(0.5, (t) => {
        m.position.set(p.x + 0.04 * sin(t * 90), p.y + t * 1.1, p.z);
      });
      yield* during(0.55, (t) => {
        m.quaternion.copy(flat(false)).premultiply(k.quat(0, 0, 1, smooth(0, 1, t) * 3 * PI));
      });
      m.quaternion.copy(flat(true));
      fly(m, p, flat(true), { dur: 0.3, spin: 0, up: 0 });
      X.to.pitch = 0;
      yield 0.3;
    },
    // primeiro cheira, depois toca, depois vira
    *gato(m, p) {
      lean.to.set(0.32, 0, 0);
      X.to.pitch = 0.1;
      for (let i = 0; i < 2; i++) {
        set(RH, {
          p: V(p.x - 0.25, 1.0, p.z - 0.7),
          f: V(0.15, -0.3, 1),
          n: V(0, -1, 0),
          g: 'paw',
          w: 16,
        });
        yield 0.22;
        set(RH, {
          p: V(p.x - 0.1, 0.48, p.z - 0.75),
          f: V(0.1, -0.4, 1),
          n: V(0, -1, 0),
          g: 'paw',
          w: 22,
        });
        yield 0.14;
        fly(m, p.clone(), m.quaternion.clone(), { dur: 0.15, spin: 0, up: 0.08, ease: L.line });
        X.to.roll = i ? -0.16 : 0.16;
      }
      set(RH, {
        p: V(p.x - 0.75, 0.6, p.z - 0.7),
        f: V(0.3, -0.3, 1),
        n: V(0.9, -0.5, 0),
        g: 'paw',
        w: 18,
      });
      yield 0.2;
      set(RH, {
        p: V(p.x + 0.6, 1.2, p.z - 0.75),
        f: V(0.5, 0, 1),
        n: V(0.9, 0.2, 0),
        g: 'paw',
        w: 20,
      });
      turn(m, p, { dur: 0.5, up: 1.0, tumble: 1 });
      X.to.roll = 0;
      X.to.pitch = 0;
      yield 0.55;
    },
    // tiro de dedo, e sopra o cano
    *cowboy(m, p) {
      set(RH, { p: V(-1.0, 1.4, 0.95), f: V(0.55, -0.45, 1), n: V(0.9, 0.3, 0), g: 'gun', w: 15 });
      yield 0.45;
      RH.pos.v.y += 9;
      RH.pos.v.z -= 6;
      lean.v.x -= 0.8;
      spark(0.2, 'fire', p);
      k.shake(0.05);
      turn(m, p, { dur: 0.65, up: 1.5, tumble: 2, ease: L.line });
      yield 0.6;
      set(RH, { p: V(-0.35, 2.85, 0.75), f: V(0.15, 1, 0.1), n: V(0.9, 0, 0.3), g: 'gun', w: 11 });
      player();
      X.to.pitch = 0.12;
      yield 0.4;
      spark(0.5, 'smoke', V(-0.15, 3.5, 0.9));
      yield 0.5;
      X.to.pitch = 0;
    },
    // engolida pela areia
    *mumia(m, p) {
      both((s) => ({
        p: V(s * 0.55 + 0.2, 1.35, 1.35),
        f: V(0, -0.15, 1),
        n: V(0, -1, 0),
        g: 'cast',
        w: 6,
      }));
      spark(1.8, 'sand', p);
      yield 0.4;
      fly(m, p.clone().add(V(0, -0.35, 0)), m.quaternion.clone(), {
        dur: 0.45,
        spin: 0,
        up: 0,
        ease: L.easy,
      });
      both((s) => ({
        p: V(s * 0.55 + 0.2, 0.75, 1.35),
        f: V(0, -0.15, 1),
        n: V(0, -1, 0),
        g: 'cast',
        w: 6,
      }));
      yield 0.55;
      m.quaternion.copy(flat(true));
      fly(m, p, flat(true), { dur: 0.6, spin: 0, up: 0.5, ease: L.easy });
      both((s) => ({
        p: V(s * 0.75 + 0.2, 1.9, 1.35),
        f: V(0, 0.2, 1),
        n: V(0, -1, 0),
        g: 'cast',
        w: 6,
      }));
      yield 0.65;
    },
    // labareda
    *dragao(m, p) {
      set(RH, { p: V(-1.5, 1.3, 0.8), f: V(-0.3, 0.2, 1), n: V(0.3, -0.9, 0.3), g: 'claw', w: 10 });
      lookAt(0, 4.5, 6);
      lean.to.set(-0.1, 0, 0);
      X.to.wing = 0.9;
      X.to.jaw = 0.1;
      yield 0.45;
      lean.to.set(0.26, 0, 0);
      look.to.set(p.x, 0, p.z);
      X.to.jaw = 0.6;
      spark(0.9, 'fire', p);
      yield 0.25;
      turn(m, p, { dur: 0.75, up: 1.3, tumble: 2, ease: L.line });
      yield 0.65;
      X.to.jaw = 0;
      X.to.wing = 0;
      spark(0.5, 'smoke', V(0, 3.4, 1.2));
      yield 0.15;
    },
    // um beijo soprado
    *diva(m, p) {
      set(RH, { p: V(-0.35, 2.75, 0.6), f: V(0.35, 0.9, 0.2), n: V(0, 0.2, -1), g: 'open', w: 9 });
      player();
      X.to.roll = 0.1;
      yield 0.5;
      see(p);
      set(RH, { p: V(-0.3, 2.3, 1.25), f: V(0.15, 0.1, 1), n: V(0, 1, 0), g: 'open', w: 8 });
      spark(1.1, 'kiss', p);
      X.to.pitch = 0.06;
      yield 0.4;
      turn(m, p, { dur: 0.9, up: 0.9, tumble: 0 });
      yield 0.85;
      X.to.wink = 1;
      player();
      yield 0.25;
      X.to.wink = 0;
      X.to.roll = 0;
      X.to.pitch = 0;
    },
  };

  Object.assign(FLIP, {
    // um buraco negro engole-a e cospe-a virada
    *cosmos(m, p) {
      const w = k.who(),
        c = p.clone().add(V(0.1, 1.95, -0.3)),
        a = m.position.clone(),
        q0 = m.quaternion.clone();
      k.stow(true);
      X.to.pow = 0.9;
      X.to.hop = 0.3;
      look.to.set(c.x, c.y, c.z);
      both((s) => ({
        p: V(s * 1.5 + c.x * 0.5, 1.7, 1.05),
        f: V(-s * 0.55, 0.15, 1),
        n: V(-s * 0.7, 0, 0.3),
        g: 'claw',
        w: 9,
      }));
      for (const h of k.H2)
        set(h, {
          p: V(h.s * 1.75 + c.x, 3.2, 1.0),
          f: V(-h.s * 0.7, -0.3, 0.7),
          n: V(-h.s * 0.6, -0.8, 0),
          g: 'claw',
          w: 8,
        });
      w.gate(0, c, { size: 1.25, life: 1.35 });
      yield 0.4;
      // estica-se ao ser puxada
      yield* during(0.6, (u) => {
        const g = u * u;
        m.position.lerpVectors(a, c, g);
        m.quaternion
          .copy(q0)
          .premultiply(k.quat(1, 0, 0, -g * 1.4))
          .premultiply(k.quat(0, 0, 1, g * 9));
        m.scale.set(1 - 0.85 * g, 1, (1 + 1.1 * u) * (1 - g * 0.8));
      });
      m.visible = false;
      m.scale.setScalar(1);
      yield 0.2;
      w.star(c, 5.5);
      spark(0.12, 'star', c);
      k.shake(0.1);
      yield 0.12;
      w.star(null, 0);
      k.put(m, c, true);
      fly(m, p, flat(true), { dur: 0.6, spin: 2, up: 0.5, grow: 1, ease: L.easy });
      both((s) => ({
        p: V(s * 1.9, 2.0, 0.9),
        f: V(s * 0.3, 0.6, 0.8),
        n: V(0, -0.2, 1),
        g: 'open',
        w: 12,
      }));
      yield 0.62;
      X.to.pow = 0;
    },
    // pára o tempo e dá um golpe de foice
    *ceifeiro(m, p) {
      const w = k.who(),
        all = k.table.filter((c) => c !== m),
        was = all.map((c) => [c.position.clone(), c.quaternion.clone()]);
      k.stow(true);
      w.time(-14);
      X.to.pow = 1;
      X.to.jaw = 0.35;
      w.play('slash');
      set(RH, { p: V(1.1, 2.6, 0.7), f: V(0.9, 0.3, 0.4), n: V(0, -0.3, 1), g: 'fist', w: 12 });
      set(LH, { p: V(2.1, 2.9, 0.3), f: V(0.3, 0.7, 0.6), n: V(-1, 0, 0), g: 'fist', w: 12 });
      twist.to.set(0, 0.3, 0);
      all.forEach((c, i) =>
        fly(
          c,
          was[i][0].clone().add(V(0, 0.3 + (i % 3) * 0.13, 0)),
          was[i][1].clone().premultiply(k.quat(1, 0, 0.5, i % 2 ? 0.16 : -0.16)),
          { dur: 0.4, spin: 0, up: 0, ease: L.easy },
        ),
      );
      yield 0.43;
      twist.to.set(0, -0.34, 0);
      lean.to.set(0.24, 0, 0);
      set(RH, { p: V(-2.1, 1.5, 0.9), f: V(-0.4, 0.2, 0.9), n: V(0.9, 0, 0.3), g: 'fist', w: 17 });
      set(LH, { p: V(-0.9, 1.6, 1.1), f: V(-0.8, 0, 0.6), n: V(0, 0, -1), g: 'fist', w: 17 });
      yield 0.12;
      k.shake(0.16);
      spark(0.35, 'soul', p);
      turn(m, p, { dur: 0.95, up: 1.7, tumble: 2, ease: L.line });
      yield 0.5;
      w.time(1);
      twist.to.set(0, 0, 0);
      lean.to.set(0, 0, 0);
      hold();
      all.forEach((c, i) =>
        fly(c, was[i][0], was[i][1], { dur: 0.3 + i * 0.03, spin: 0, up: 0, ease: (t) => t * t }),
      );
      yield 0.5;
      X.to.jaw = 0;
      X.to.pow = 0;
    },
  });

  // ---------- cartas no ar: f(i, t, o) põe a carta i no sítio, t segundos depois de começar ----------
  const io = (i, u, t, len, o) => back(i, away(u, t, 0, len), o);
  // estende as mãos ao lado e vai seguindo o movimento
  const conduct = function* (sec, o = {}) {
    const n = Math.round(sec / 0.45);
    yield* beats(n, sec / n, (i) => {
      const a = i * 1.7;
      both((s) => ({
        p: V(s * ((o.x || 2) + 0.2 * sin(a)), (o.y || 1.8) + s * 0.45 * cos(a), 0.95),
        f: V(-s * 0.6, 0.45, 0.8),
        n: V(-s * 0.9, 0.1, 0.6),
        g: i % 2 ? 'cast' : 'open',
        w: 5,
      }));
      look.to.set(cos(a) * 1.5, o.look || 2.4, 2);
      twist.to.set(0, cos(a) * 0.1, sin(a) * 0.04);
    });
    twist.to.set(0, 0, 0);
  };
  const gather = function* (s = 0.7) {
    both((d) => ({
      p: V(d * 1.1, 0.75, 0.9),
      f: V(-d * 0.5, -0.15, 1),
      n: V(-d * 0.2, -1, 0),
      g: 'cast',
      w: 7,
    }));
    lookAt(0, 0.3, 2);
    yield s;
  };
  const AIR = {
    riffle,
    ribbon(i, t, o) {
      const u = i / (N - 1),
        a = mix(-0.62, 0.62, u),
        go = smooth(u * 0.55, u * 0.55 + 0.16, t),
        bk = smooth(2.3 + u * 0.35, 2.5 + u * 0.35, t),
        g = go * (1 - bk),
        w = smooth(0, 1, clamp((t - 0.95 - u * 0.75) / 0.34)) * PI;
      o.p.set(
        mix(-2.4 * (1 - bk) * smooth(0, 0.01, t), 0, bk) * (1 - g) + sin(a) * 4.3 * g,
        pile(i) * (1 - g * 0.72) + abs(sin(w)) * 0.42,
        C0.z + g * (cos(a) * 1.9 - 1.45) * 0.9,
      );
      if (t < 0.02) o.p.x = 0;
      o.e.y = -a * 0.75 * g;
      o.e.z = -w - g * 0.03;
      o.arch = sin(w) * 0.06;
    },
    fall(i, t, o) {
      const leg = [
        [0.35, 1, -1],
        [1.55, -1, 1],
        [2.75, 1, -1],
      ];
      let x = 1,
        y = 0,
        u = 0,
        j = i;
      for (const [t0, a, b] of leg) {
        const s = clamp((t - t0 - ((N - 1 - j) / N) * 0.62) / 0.42);
        if (t > t0 - 0.01) {
          x = mix(a, b, s);
          u = s;
          y = sin(s * PI) * 1.5;
          j = s > 0.5 ? N - 1 - j : j;
        }
      }
      o.p.set(x * 1.35, 0.98 + y + (u > 0 && u < 1 ? 0 : j * CT), 0.98 + sin(u * PI) * 0.25);
      o.e.z = u > 0 && u < 1 ? -x * 0.9 * (1 - abs(x) * 0.3) + u * PI * 2 : 0;
      o.arch = sin(u * PI) * 0.1;
      const g = smooth(0, 0.3, t) * (1 - smooth(3.85, 4.15, t));
      o.p.set(o.p.x * g, mix(pile(i), o.p.y, g), mix(C0.z, o.p.z, g));
    },
    // tudo ao ar e chove para o monte
    fountain(i, t, o) {
      const a = i * 2.4,
        r = 0.4 + 1.7 * (((i * 7) % 11) / 11),
        t0 = 0.35 + (0.1 * ((i * 5) % 7)) / 7,
        d = 1.7 + 0.5 * (((i * 3) % 13) / 13),
        u = clamp((t - t0) / d),
        h = 2.9 + 1.5 * (((i * 11) % 17) / 17);
      const q = sin(u * PI),
        w = u < 0.5 ? 1 : 1 - smooth(0.6, 1, u);
      o.p.set(
        cos(a) * r * smooth(0, 0.5, u) * w,
        pile(i) + q * h,
        C0.z + sin(a) * r * 0.5 * smooth(0, 0.5, u) * w,
      );
      o.e.set(q * sin(t * 7 + i) * 2, q * a, q * (t * 9 + i) * 0.6);
      if (u >= 1) o.e.set(0, 0, 0);
      o.arch = q * 0.12 * sin(t * 12 + i);
    },
    orbit(i, t, o) {
      const u = i / N,
        g = smooth(u * 0.5, u * 0.5 + 0.55, t) * (1 - smooth(3.3 + u * 0.5, 3.75 + u * 0.5, t)),
        s = i % 2 ? 1 : -1,
        a = u * 2 * PI + t * 2.3 * s,
        r = 2.75 + 0.1 * sin(t * 3 + i),
        x = cos(a) * r,
        z = sin(a) * r * 0.8;
      o.p.set(
        x * g,
        mix(pile(i), 2.0 + x * s * 0.34 - z * 0.42 + 0.08 * sin(t * 4 + i * 0.9), g),
        mix(C0.z, z - 0.55, g),
      );
      o.e.set(g * (PI / 2 - 0.25) * 0.9, (-a + PI / 2) * g, g * sin(t * 2 + i) * 0.35, 'YXZ');
    },
    // roda de leme: aro e oito raios
    wheel(i, t, o) {
      const rot = -2.6 * smooth(0.5, 1.5, t) - (t - 0.5) * 1.6 + 1.4 * sin(t * 2.1),
        rim = i < 28;
      let a, r, e;
      if (rim) {
        a = (i / 28) * 2 * PI;
        r = 1.22;
        e = a + PI / 2;
      } else {
        const k2 = (i - 28) % 8;
        a = (k2 / 8) * 2 * PI;
        r = i < 36 ? 0.62 : 1.5;
        e = a;
      }
      a += rot;
      e += rot;
      o.p.set(cos(a) * r, 2.2 + sin(a) * r, 1.55 + (i % 3) * 0.02 + (rim ? 0.03 : 0));
      o.e.set(PI / 2, 0, e + PI / 2, 'ZXY');
      io(i, i / N, t, 3.5, o);
    },
    bats(i, t, o) {
      const a = t * 2.1 + (i / N) * 11,
        r = 2.3 + 0.7 * sin(i * 2.4);
      o.p.set(
        sin(a) * r,
        2.3 + 1.5 * sin(a * 1.3 + i * 1.9) + 0.2 * sin(t * 9 + i),
        -0.35 + cos(a) * 1.9,
      );
      o.e.set(0.35, a + PI / 2, 0.5 * sin(a * 1.3), 'YXZ');
      o.arch = 0.3 * sin(t * 19 + i * 1.3);
      io(i, i / N, t, 3.4, o);
    },
    fans(i, t, o) {
      const s = i % 2 ? 1 : -1,
        j = ((i / 2) | 0) / (N / 2 - 1) - 0.5,
        op =
          smooth(0.35, 0.85, t) * (1 - smooth(1.45, 1.7, t)) +
          smooth(1.85, 2.3, t) * (1 - smooth(3.2, 3.6, t)),
        a = s * -0.35 + j * 2.5 * op + 0.16 * sin(t * 5 + s),
        l = CH * 0.72;
      o.p.set(
        s * 1.75 - sin(a) * l,
        1.35 + cos(a) * l + 0.12 * sin(t * 3.4) * s,
        1.35 + j * s * 0.2 + (s > 0 ? 0 : 0.01),
      );
      o.e.set(PI / 2, 0, a, 'ZXY');
      back(i, smooth(0, 0.35, t) * (1 - smooth(3.6, 3.95, t)), o);
    },
    juggle(i, t, o) {
      const q = jug(i % 3, t),
        c = cos(q.r),
        n = sin(q.r),
        y = (((i / 3) | 0) - 7) * CT;
      o.p.set(q.x - n * y, q.y + c * y, 1.35);
      o.e.set(0, 0, q.r, 'YXZ');
      back(i, smooth(0, 0.35, t) * (1 - smooth(4.15, 4.5, t)), o);
    },
    // quatro estrelas de arremesso a rodar
    stars(i, t, o) {
      const g = i % 4,
        j = (i / 4) | 0,
        arm = j % 4,
        d = ((j / 4) | 0) * 0.05,
        a = (arm / 4) * 2 * PI + t * (g % 2 ? 11 : -11),
        c = (g / 4) * 2 * PI + t * 1.9,
        R = 1.5 + 0.15 * sin(t * 3 + g);
      const cx = cos(c) * R * 1.75,
        cy = 2.55 + sin(c) * R * 0.8,
        r = 0.5 + d;
      o.p.set(cx + cos(a) * r, cy + sin(a) * r, 1.45 + 0.05 * g + j * 0.004);
      o.e.set(PI / 2, 0, a + 0.9, 'ZXY');
      io(i, (i % 4) / 4, t, 3.0, o);
    },
    // um planeta, com anel
    globe(i, t, o) {
      const ring = i >= 28,
        tl = 0.38;
      let x, y, z, n;
      if (!ring) {
        const u = (i + 0.5) / 28,
          h = 1 - 2 * u,
          r = sqrt(1 - h * h),
          a = i * 2.4 + t * 2.2;
        x = cos(a) * r;
        y = h;
        z = sin(a) * r;
        n = 0.98;
      } else {
        const a = ((i - 28) / 16) * 2 * PI - t * 1.5;
        x = cos(a);
        y = 0;
        z = sin(a);
        n = 1.95;
      }
      const X1 = x * n,
        Y1 = y * n,
        yy = Y1 * cos(tl) + X1 * sin(tl),
        xx = X1 * cos(tl) - Y1 * sin(tl);
      o.p.set(xx * 0.95, 1.95 + yy * 0.95 + 0.08 * sin(t * 3), 1.15 + z * n * 0.85);
      if (ring) o.e.set(0, -Math.atan2(z, x), tl, 'ZYX');
      else o.e.set(Math.acos(clamp(y, -1, 1)), Math.atan2(x, z), 0, 'YXZ');
      io(i, i / N, t, 3.6, o);
    },
    // mexe tudo em cima da mesa, às voltas
    wash(i, t, o) {
      const g = smooth(0, 0.5, t) * (1 - smooth(3.3 + (i % 9) * 0.03, 3.8 + (i % 9) * 0.03, t)),
        a = i * 2.4 + t * (i % 2 ? 1.9 : -1.6) + 0.6 * sin(t * 2 + i),
        r = 0.35 + 1.75 * sqrt(i / N) + 0.15 * sin(t * 3 + i * 1.7);
      o.p.set(cos(a) * r * 1.25 * g, pile(i) * 0.8 + 0.01, C0.z + 0.55 * g + sin(a) * r * 0.55 * g);
      o.e.y = (a * 1.7 + i) * g;
    },
    // laço a girar por cima da cabeça e à frente
    lasso(i, t, o) {
      const u = i / N,
        a = u * 2 * PI * 1.0 + t * 6.5,
        big = 1.55 + 0.25 * sin(t * 2.5),
        rope = i >= 34;
      if (!rope) {
        const b = (i / 34) * 2 * PI + t * 6.5;
        o.p.set(
          0.15 + cos(b) * big * 1.7,
          4.95 + 0.12 * sin(b * 2 + t * 5) + cos(b) * 0.2 + 0.62 * sin(b),
          0.35 + sin(b) * big * 1.05,
        );
        o.e.set(0.35, -b, 0.3, 'YXZ');
      } else {
        const v = (i - 34) / 10;
        o.p.set(mix(-1.55, 0.15 + cos(a) * big * 0.9, v * v), mix(3.4, 4.8, v), mix(0.75, 0.5, v));
        o.e.set(0, 0, 1.1 - v * 0.6, 'YXZ');
      }
      io(i, i / N, t, 3.3, o);
    },
    // pirâmide de cartas, andar a andar
    pyramid(i, t, o) {
      const rows = [5, 4, 3, 2, 1];
      let j = i,
        row = -1,
        flatC = false,
        kx = 0;
      for (let r = 0; r < 5 && row < 0; r++) {
        if (j < rows[r] * 2) {
          row = r;
          kx = j;
        } else {
          j -= rows[r] * 2;
          if (j < rows[r] - 1) {
            row = r;
            flatC = true;
            kx = j;
          } else j -= max(0, rows[r] - 1);
        }
      }
      if (row < 0) {
        row = 4;
        kx = i % 2;
      }
      const w = 0.62,
        hgt = 0.74,
        n = rows[row],
        y0 = 0.02 + row * hgt,
        s = kx % 2 ? 1 : -1;
      const t0 = 0.25 + i * 0.042,
        up = smooth(t0, t0 + 0.34, t),
        dn = smooth(3.15 + (1 - i / N) * 0.35, 3.5 + (1 - i / N) * 0.35, t);
      if (flatC) {
        o.p.set((kx - (n - 2) / 2) * w, y0 + hgt - 0.02, 1.45);
      } else {
        o.p.set((((kx / 2) | 0) - (n - 1) / 2) * w + s * 0.15, y0 + hgt / 2, 1.45);
        o.e.set(0, 0, -s * 1.16, 'YXZ');
      }
      const g = up * (1 - dn),
        lift = sin(up * PI) * 0.9 + sin(dn * PI) * 0.3;
      back(i, g, o);
      o.p.y += lift;
      o.e.y += dn * (1 - dn) * 4 * s;
    },
    // tornado: estreito em baixo, largo em cima
    tornado(i, t, o) {
      const u = (((i / N + t * 0.22) % 1) + 1) % 1,
        a = i * 1.9 + t * 8.5 * (1.25 - u * 0.5),
        r = 0.3 + 2.5 * u ** 1.35;
      o.p.set(
        cos(a) * r + 0.25 * sin(t * 3 + u * 4),
        0.25 + u * 4.3,
        0.95 - u * 0.9 + sin(a) * r * 0.75,
      );
      o.e.set(0.5, -a, 0.5 + u * 0.5, 'YXZ');
      o.arch = 0.12 * sin(t * 14 + i);
      io(i, i / N, t, 3.4, o);
    },
    // uma rosa a abrir e a fechar
    rose(i, t, o) {
      const ly = i < 6 ? 0 : i < 16 ? 1 : i < 29 ? 2 : 3,
        st = [0, 6, 16, 29][ly],
        n = [6, 10, 13, 15][ly],
        a = ((i - st) / n) * 2 * PI + ly * 0.4 + t * 0.55 * (ly % 2 ? 1 : -1);
      const op = smooth(0.5, 1.7, t) * (1 - smooth(3.2, 3.9, t)) * (0.94 + 0.06 * sin(t * 4)),
        r = (0.06 + ly * 0.24) * (0.35 + 0.65 * op),
        tip = mix(0.15, 0.3 + ly * 0.22, op);
      const dx = cos(a),
        dy = sin(a),
        l = CH * 0.42;
      o.p.set(
        dx * (r + sin(tip) * l),
        1.72 + dy * (r + sin(tip) * l),
        1.35 + cos(tip) * l - ly * 0.13,
      );
      // pétala: comprida para fora, a inclinar conforme abre
      o.m = k.petal(a, tip);
      o.arch = -0.16;
      io(i, i / N, t, 3.7, o);
    },
  };
  // galáxia de dois braços, que cai sobre si e rebenta
  AIR.galaxy = (i, t, o) => {
    const arm = i % 2,
      j = ((i / 2) | 0) / (N / 2 - 1),
      cl = 1 - smooth(2.75, 3.1, t),
      r = (0.5 + 2.55 * j) * (0.06 + 0.94 * cl) * (1 + 0.5 * smooth(3.1, 3.22, t)),
      a = arm * PI + r * 1.15 + t * 1.5 + (1 - cl) * 6 + j * 0.3,
      b = 0.1 * sin(t * 3 + i * 1.7);
    o.p.set(
      cos(a) * r * 1.12,
      2.45 + sin(a) * r * 0.62 + cos(a) * r * 0.2 + b,
      1.25 + sin(a) * r * -0.62,
    );
    o.e.set(PI / 2 - 0.55, 0, a + PI * 0.62, 'ZXY');
    io(i, i / N, t, 3.3, o);
  };
  // ampulheta: as cartas escorrem pelo meio, e a meio ela vira-se
  AIR.glass = (i, t, o) => {
    const u = (((i / N + t * 0.2) % 1) + 1) % 1,
      v = u * 2 - 1,
      r = 0.12 + 1.55 * abs(v) ** 1.25,
      a = i * 2.4 + t * (2.2 + 3.5 * (1 - abs(v))),
      x = cos(a) * r,
      y = -v * 1.95,
      f = PI * smooth(1.55, 2.25, t);
    o.p.set(x * cos(f) - y * sin(f), 2.45 + x * sin(f) + y * cos(f), 1.0 + sin(a) * r * 0.6);
    o.e.set(0.5, -a, f + 0.5 * v, 'YXZ');
    o.arch = 0.08 * sin(t * 9 + i);
    io(i, i / N, t, 3.5, o);
  };
  const JP = 1.5;
  function jug(j, t) {
    const c = (((t / JP + j / 3) % 1) + 1) % 1,
      s = c < 0.5 ? 1 : -1,
      h = (c % 0.5) * 2,
      f = clamp((h - 0.26) / 0.74);
    return f > 0
      ? { x: s * mix(0.95, -1.5, f), y: 1.15 + sin(f * PI) * 2.0, r: -s * f * 2 * PI, s }
      : { x: s * mix(1.5, 0.95, h / 0.26), y: 1.15 - sin((h / 0.26) * PI) * 0.3, r: 0, s, held: 1 };
  }
  const SHUFFLE = {
    *croupier(n = 2) {
      for (let r = 0; r < n; r++) {
        show(AIR.riffle);
        hands(1.0, 0.55, 0.72);
        yield 0.1;
        hands(1.42, 0.6, 0.72);
        yield 0.42;
        hands(1.32, 0.74, 0.74, 'pinch');
        yield 0.3;
        yield* beats(8, 0.09, (i) =>
          hands(1.3 - i * 0.012, 0.72 - i * 0.02 + (i % 2) * 0.03, 0.74, 'pinch'),
        );
        hands(1.02, 0.5, 0.72);
        yield 0.45;
        hands(0.98, 0.66, 0.72, 'hold');
        yield 0.34;
        hands(1.06, 0.62, 0.74);
        yield 0.55;
        hands(0.98, 0.5, 0.74);
        yield 0.3;
      }
    },
    *casino() {
      show(AIR.ribbon);
      lookAt(-2, 0, 2);
      set(RH, { p: V(-2.35, 0.55, 0.95), f: V(0.1, -0.4, 1), n: V(0.2, -1, 0), g: 'open', w: 14 });
      set(LH, { p: V(1.15, 0.5, 0.35), f: V(-0.55, -0.12, 1), n: V(0, -1, 0), g: 'rest' });
      twist.to.set(0, -0.2, 0);
      lean.to.set(0.2, 0, 0);
      yield 0.14;
      set(RH, { p: V(1.9, 0.55, 1.1), f: V(0.3, -0.35, 1), n: V(0.25, -1, 0), g: 'open', w: 6.5 });
      twist.to.set(0, 0.26, 0);
      lookAt(2, 0, 2);
      yield 0.78;
      set(RH, { p: V(-2.3, 0.55, 1.15), f: V(0.1, -0.4, 1), n: V(0.9, -0.6, 0), g: 'gun', w: 11 });
      twist.to.set(0, -0.1, 0);
      yield 0.25;
      look.to.set(2, 0, 2);
      set(RH, { p: V(1.6, 0.75, 1.1), f: V(0.3, -0.3, 1), n: V(0.9, -0.6, 0), g: 'gun', w: 4.6 });
      yield 1.1;
      both((s) => ({
        p: V(s * 2.1, 0.5, 1.2),
        f: V(-s * 0.3, -0.3, 1),
        n: V(-s * 0.9, -0.4, 0),
        g: 'rest',
        w: 10,
      }));
      yield 0.25;
      twist.to.set(0, 0, 0);
      lookAt(0, 0, 2);
      hands(0.98, 0.5, 0.74);
      yield 0.55;
      yield* SHUFFLE.croupier(1);
    },
    *robo() {
      show(AIR.fall);
      const P = (s, y) => ({
        p: V(s * 1.5, y, 0.5),
        f: V(-s * 0.35, 0.02, 1),
        n: V(-s * 0.3, 1, 0),
        g: 'hold',
        w: 14,
      });
      set(RH, P(-1, 0.72));
      set(LH, P(1, 0.72));
      yield 0.35;
      for (let i = 0; i < 3; i++) {
        const s = i % 2 ? -1 : 1,
          a = s > 0 ? LH : RH,
          b = s > 0 ? RH : LH;
        look.to.set(0, 2.4, 2);
        twist.to.set(0, s * 0.16, s * 0.05);
        set(a, P(s, 1.0));
        set(b, P(-s, 0.62));
        yield 0.6;
        look.to.set(-s * 1.4, 0.8, 2);
        twist.to.set(0, -s * 0.12, -s * 0.05);
        set(a, P(s, 0.72));
        set(b, P(-s, 0.8));
        yield 0.6;
      }
      twist.to.set(0, 0, 0);
      hands(0.98, 0.5, 0.74);
      yield 0.4;
    },
    *esqueleto() {
      show(AIR.fountain);
      hands(0.9, 0.35, 0.8, 'hold');
      lean.to.set(0.22, 0, 0);
      yield 0.32;
      both((s) => ({
        p: V(s * 1.6, 3.5, 0.6),
        f: V(-s * 0.2, 1, 0.2),
        n: V(-s * 0.2, 0, 1),
        g: 'open',
        w: 16,
      }));
      lean.to.set(-0.08, 0, 0);
      look.to.set(0, 6, 2);
      X.chatter = 2.2;
      X.to.hat = 0.5;
      yield 0.4;
      X.to.hat = 0;
      yield* beats(4, 0.28, (i) => {
        both((s) => ({
          p: V(s * 1.5, 2.6 + (i % 2 ? s : -s) * 0.4, 0.8),
          f: V(-s * 0.2, 0.7, 0.7),
          n: V(-s * 0.4, 0.8, 0.3),
          g: 'open',
          w: 9,
        }));
        X.to.roll = i % 2 ? 0.18 : -0.18;
        look.to.set(i % 2 ? 1 : -1, 3, 2);
      });
      X.to.roll = 0;
      both((s) => ({
        p: V(s * 1.0, 0.7, 1.1),
        f: V(-s * 0.4, 0, 1),
        n: V(-s * 0.5, 0.8, 0),
        g: 'open',
        w: 10,
      }));
      look.to.set(0, 0, 2);
      yield 0.75;
      hands(0.95, 0.45, 0.75);
      yield 0.3;
    },
    *feiticeiro() {
      show(AIR.orbit);
      spark(4.2);
      yield* conduct(3.3);
      yield* gather(0.95);
    },
    *pirata() {
      show(AIR.wheel);
      hands(1.1, 0.7, 0.75, 'hold');
      yield 0.45;
      yield* during(3.15, (u, t) => {
        // as mãos agarram o leme e trocam de lado
        const r = -2.6 * smooth(0.5, 1.5, t + 0.45) + 1.4 * sin((t + 0.45) * 2.1);
        both((s) => {
          const a = (s > 0 ? 0 : PI) + clamp(sin(r * 0.9) * 0.75, -0.7, 0.7);
          return {
            p: V(cos(a) * 1.75, 2.0 + sin(a) * 1.45, 1.05),
            f: V(-cos(a) * 0.25, 0.2, 1),
            n: V(-cos(a), -sin(a), 0),
            g: 'fist',
            w: 12,
          };
        });
        twist.to.set(0, 0, sin(r * 0.9) * 0.12);
        X.to.roll = sin(r * 0.9) * 0.14;
        look.to.set(sin(r) * 3, 3.6, 9);
      });
      twist.to.set(0, 0, 0);
      X.to.roll = 0;
      yield* gather(0.75);
    },
    *vampiro() {
      show(AIR.bats);
      spark(4);
      both((s) => ({
        p: V(s * 1.3, 0.9, 1.0),
        f: V(-s * 0.3, 0.2, 1),
        n: V(0, 1, 0.1),
        g: 'open',
        w: 9,
      }));
      yield 0.3;
      both((s) => ({
        p: V(s * 2.35, 2.5, 0.7),
        f: V(s * 0.45, 1, 0.4),
        n: V(-s * 0.4, 0, 1),
        g: 'claw',
        w: 5,
      }));
      look.to.set(1.5, 4.5, 4);
      lean.to.set(-0.06, 0, 0);
      X.to.brow = 1;
      yield 1.2;
      look.to.set(-2, 3.5, 4);
      twist.to.set(0, -0.16, 0.06);
      yield 1.1;
      look.to.set(1.5, 2.5, 4);
      twist.to.set(0, 0.12, -0.05);
      yield 0.8;
      lean.to.set(0.17, 0, 0);
      twist.to.set(0, 0, 0);
      X.to.brow = 0;
      yield* gather(0.85);
    },
    *rainha() {
      show(AIR.fans);
      both((s) => ({
        p: V(s * 1.78, 0.95, 0.95),
        f: V(-s * 0.15, 0.75, 0.75),
        n: V(-s * 0.25, -0.5, 0.8),
        g: 'pinch',
        w: 9,
      }));
      yield 0.5;
      look.to.set(-2, 1.6, 4);
      twist.to.set(0, -0.12, 0.05);
      X.to.brow = 1;
      yield 0.8;
      look.to.set(2, 1.6, 4);
      twist.to.set(0, 0.12, -0.05);
      yield 0.9;
      player();
      twist.to.set(0, 0, 0);
      k.nod();
      yield 1.0;
      X.to.brow = 0;
      look.to.set(0, 0, 2);
      hands(0.98, 0.5, 0.74);
      yield 0.8;
    },
    *bobo() {
      show(AIR.juggle);
      yield* during(4.2, (u, t) => {
        for (const h of H) {
          let y = 1.0,
            x = 1.3;
          for (let j = 0; j < 3; j++) {
            const q = jug(j, t);
            if (q.held && q.s === h.s) {
              x = abs(q.x);
              y = q.y - 0.12;
            }
          }
          set(h, {
            p: V(h.s * x, y - 0.05, 0.85),
            f: V(-h.s * 0.25, 0.1, 1),
            n: V(0, 1, 0),
            g: 'open',
            w: 20,
          });
        }
        look.to.set(sin(t * 8.4) * 0.9, 3.1, 3);
        twist.to.set(0, sin(t * 4.2) * 0.06, sin(t * 4.2) * 0.05);
        X.to.hop = 0.07 * abs(sin(t * 4.2));
      });
      twist.to.set(0, 0, 0);
      X.to.hop = 0;
      hands(0.98, 0.5, 0.74);
      yield 0.45;
    },
    *ninja() {
      show(AIR.stars);
      k.stow(true);
      both((s) => ({
        p: V(s * 0.12, 1.75, 0.75),
        f: V(-s * 0.1, 1, 0.25),
        n: V(-s, 0, 0),
        g: 'two',
        w: 12,
      }));
      X.to.pitch = 0.08;
      yield 0.9;
      yield* beats(5, 0.4, (i) => {
        const s = i % 2 ? 1 : -1;
        set(s < 0 ? RH : LH, {
          p: V(s * 1.9, 2.4, 0.9),
          f: V(s * 0.5, 0.6, 0.6),
          n: V(-s, 0, 0.3),
          g: 'two',
          w: 20,
        });
        set(s < 0 ? LH : RH, {
          p: V(s * 0.2, 1.5, 0.8),
          f: V(s * 0.9, 0.2, 0.3),
          n: V(0, -1, 0),
          g: 'blade',
          w: 20,
        });
        twist.to.set(0, s * 0.16, 0);
        look.to.set(s * 3, 3, 6);
      });
      X.to.pitch = 0;
      twist.to.set(0, 0, 0);
      both((s) => ({
        p: V(s * 0.95, 0.55, 0.8),
        f: V(-s * 0.6, -0.2, 0.8),
        n: V(-s * 0.6, -0.8, 0),
        g: 'side',
        w: 16,
      }));
      yield 0.75;
    },
    *alien() {
      show(AIR.globe);
      spark(4.4);
      X.to.hop = 0.3;
      yield 0.5;
      yield* conduct(3.2, { x: 2.15, y: 2.0, look: 2 });
      X.to.hop = 0;
      yield* gather(0.95);
    },
    *gato() {
      show(AIR.wash);
      lean.to.set(0.3, 0, 0);
      yield* during(3.4, (u, t) => {
        both((s) => {
          const a = t * 5.2 * s + (s > 0 ? 0 : PI);
          return {
            p: V(s * 1.0 + cos(a) * 0.65, 0.42, 1.25 + sin(a) * 0.38),
            f: V(-s * 0.1, -0.35, 1),
            n: V(0, -1, 0),
            g: 'open',
            w: 15,
          };
        });
        twist.to.set(0, sin(t * 5.2) * 0.09, 0);
        look.to.set(sin(t * 2.6) * 1.8, 0, 2.4);
        X.to.roll = 0.08 * sin(t * 2.6);
      });
      twist.to.set(0, 0, 0);
      X.to.roll = 0;
      hands(1.0, 0.45, 0.8);
      yield 0.5;
      hands(0.95, 0.5, 0.74);
      yield 0.3;
    },
    *cowboy() {
      show(AIR.lasso);
      hands(1.0, 0.7, 0.8, 'hold');
      yield 0.3;
      set(LH, {
        p: V(1.9, 0.75, 0.1),
        f: V(-0.8, -0.3, 0.3),
        n: V(-0.4, -0.5, -0.5),
        g: 'rest',
        w: 8,
      });
      X.to.brow = 1;
      yield* during(3.0, (u, t) => {
        const a = (t + 0.3) * 6.5;
        set(RH, {
          p: V(-1.5 + 0.2 * cos(a), 3.15 + 0.1 * sin(a), 0.45 + 0.2 * sin(a)),
          f: V(0.15, 1, 0.1),
          n: V(0.9, 0, 0.3),
          g: 'fist',
          w: 20,
        });
        twist.to.set(0, 0, 0.05 * sin(a));
        look.to.set(sin(t * 1.5) * 3, 4, 9);
      });
      twist.to.set(0, 0, 0);
      X.to.brow = 0;
      yield* gather(0.75);
    },
    *mumia() {
      show(AIR.pyramid);
      spark(3.2, 'sand', C0);
      lean.to.set(0.06, 0, 0);
      yield* during(2.9, (u, t) => {
        both((s) => ({
          p: V(s * (1.95 - u * 0.5), 0.7 + u * 3.0, 1.0),
          f: V(-s * 0.5, 0.1, 1),
          n: V(-s, -0.2, 0),
          g: 'rest',
          w: 7,
        }));
        look.to.set(0, u * 3.6, 2);
      });
      both((s) => ({ p: V(s * 1.5, 3.7, 0.9), f: V(0, 0.2, 1), n: V(0, -1, 0), g: 'rest', w: 8 }));
      player();
      yield 0.35;
      both((s) => ({
        p: V(s * 0.95, 0.5, 0.9),
        f: V(-s * 0.3, -0.2, 1),
        n: V(-s * 0.4, -0.8, 0),
        g: 'rest',
        w: 13,
      }));
      lean.to.set(0.24, 0, 0);
      look.to.set(0, 0, 2);
      yield 0.8;
    },
    *dragao() {
      show(AIR.tornado);
      spark(0.9, 'fire', C0);
      X.to.jaw = 0.5;
      X.to.wing = 1;
      hands(1.5, 0.9, 0.7, 'claw');
      yield 0.6;
      X.to.jaw = 0;
      spark(3);
      yield* beats(6, 0.5, (i) => {
        both((s) => ({
          p: V(s * 2.3, 1.7 + (i % 2 ? s : -s) * 0.6, 0.8),
          f: V(-s * 0.4, 0.6, 0.7),
          n: V(-s * 0.9, 0.2, 0.5),
          g: 'claw',
          w: 7,
        }));
        look.to.set(i % 2 ? 1.5 : -1.5, 3.6, 5);
        X.to.wing = i % 2 ? 1.1 : 0.3;
        X.to.hop = i % 2 ? 0.22 : 0;
      });
      X.to.wing = 0;
      X.to.hop = 0;
      yield* gather(0.75);
    },
    *diva() {
      show(AIR.rose);
      spark(4);
      both((s) => ({
        p: V(s * 0.95, 1.1, 1.0),
        f: V(-s * 0.45, 0.6, 0.7),
        n: V(-s * 0.2, 0.9, 0.2),
        g: 'open',
        w: 7,
      }));
      look.to.set(0, 2, 3);
      yield 1.1;
      both((s) => ({
        p: V(s * 1.75, 1.6, 0.95),
        f: V(s * 0.1, 0.7, 0.8),
        n: V(-s * 0.6, 0.5, 0.5),
        g: 'open',
        w: 4,
      }));
      X.to.roll = 0.1;
      yield 1.0;
      player();
      X.to.roll = -0.08;
      yield 0.9;
      look.to.set(0, 2, 3);
      X.to.roll = 0;
      yield* gather(1.0);
    },
  };

  Object.assign(SHUFFLE, {
    *cosmos() {
      const w = k.who(),
        c = V(0, 2.45, 1.25);
      show(AIR.galaxy);
      X.to.pow = 0.7;
      X.to.hop = 0.35;
      look.to.set(0, 2.4, 3);
      both((s) => ({
        p: V(s * 1.9, 1.1, 1.0),
        f: V(-s * 0.5, 0.3, 1),
        n: V(-s * 0.3, 1, 0),
        g: 'open',
        w: 6,
      }));
      w.star(c, 2.6);
      yield* beats(5, 0.53, (i) => {
        const a = i * 1.5;
        for (const h of k.H2)
          set(h, {
            p: V(h.s * (2.9 + 0.2 * sin(a)), 3.0 + h.s * 0.7 * cos(a), 0.9),
            f: V(-h.s * 0.6, 0.3, 0.7),
            n: V(-h.s * 0.9, 0, 0.5),
            g: i % 2 ? 'cast' : 'open',
            w: 5,
          });
        twist.to.set(0, 0.08 * cos(a), 0.05 * sin(a));
      });
      // fecha as quatro mãos: tudo cai para o centro
      X.to.pow = 1.2;
      both((s) => ({
        p: V(s * 0.75, 1.9, 1.1),
        f: V(-s * 0.6, 0.35, 0.7),
        n: V(-s * 0.9, 0, 0.2),
        g: 'claw',
        w: 14,
      }));
      for (const h of k.H2)
        set(h, {
          p: V(h.s * 1.1, 3.2, 1.1),
          f: V(-h.s * 0.6, -0.4, 0.7),
          n: V(-h.s * 0.7, -0.6, 0),
          g: 'claw',
          w: 14,
        });
      w.star(c, 1.0);
      yield 0.42;
      w.star(c, 7);
      spark(0.22, 'star', c);
      k.shake(0.14);
      both((s) => ({
        p: V(s * 2.3, 2.4, 0.8),
        f: V(s * 0.5, 0.8, 0.4),
        n: V(-s * 0.3, 0, 1),
        g: 'open',
        w: 15,
      }));
      for (const h of k.H2)
        set(h, {
          p: V(h.s * 3.0, 4.0, 0.6),
          f: V(h.s * 0.5, 0.9, 0.2),
          n: V(-h.s * 0.2, 0, 1),
          g: 'open',
          w: 13,
        });
      yield 0.16;
      w.star(null, 0);
      X.to.pow = 0.3;
      yield 0.3;
      X.to.hop = 0;
      yield* gather(0.75);
    },
    *ceifeiro() {
      const w = k.who();
      show(AIR.glass);
      X.to.pow = 0.7;
      w.time(9);
      k.stow(true);
      both((s) => ({
        p: V(s * 1.95, 1.0, 0.95),
        f: V(-s * 0.5, 0.3, 1),
        n: V(-s * 0.3, 0.9, 0.2),
        g: 'claw',
        w: 7,
      }));
      look.to.set(0, 2.5, 3);
      yield 1.45;
      w.time(-16);
      X.to.pow = 1.1;
      X.to.jaw = 0.3;
      both((s) => ({
        p: V(s * 2.1, 2.4 + s * 1.15, 0.9),
        f: V(-s * 0.5, 0.3, 0.9),
        n: V(-s * 0.9, 0, 0.3),
        g: 'claw',
        w: 8,
      }));
      twist.to.set(0, 0, 0.12);
      yield 0.75;
      w.time(9);
      X.to.jaw = 0;
      twist.to.set(0, 0, 0);
      both((s) => ({
        p: V(s * 1.95, 1.5, 0.95),
        f: V(-s * 0.5, 0.3, 1),
        n: V(-s * 0.3, 0.9, 0.2),
        g: 'claw',
        w: 6,
      }));
      spark(0.4, 'soul', C0);
      yield 1.25;
      X.to.pow = 0.3;
      yield* gather(0.95);
    },
  });

  // ---------- cumprimentar, ao chegar ----------
  const HELLO = {
    *croupier() {
      k.nod();
      set(RH, palm(-1.55, 1.9));
      X.to.brow = 1;
      yield* beats(6, 0.2, (i) => aim(V(i % 2 ? 0.25 : -0.5, 1, 0.3), V(0.1, -0.2, 1), RH.want));
    },
    // vénia
    *casino() {
      set(RH, { p: V(-0.25, 1.95, 0.35), f: V(0.9, 0.35, 0.1), n: V(0, 0.1, -1), g: 'open', w: 9 });
      yield 0.45;
      lean.to.set(0.42, 0, 0);
      X.to.pitch = 0.2;
      yield 0.65;
      lean.to.set(0, 0, 0);
      X.to.pitch = 0;
      X.to.brow = 1;
      yield 0.5;
    },
    *robo() {
      set(RH, { p: V(-1.75, 2.3, 0.3), f: V(0, 1, 0.1), n: V(0, 0, 1), g: 'blade', w: 24 });
      yield 0.35;
      X.add.headYaw += 2 * PI;
      yield 0.9;
      yield* beats(4, 0.15, (i) => aim(V(i % 2 ? 0.35 : -0.35, 1, 0.1), V(0, 0, 1), RH.want));
    },
    // tira o chapéu
    *esqueleto() {
      set(RH, {
        p: V(-0.95, 4.5, 0.35),
        f: V(0.35, 0.9, 0.1),
        n: V(0.9, -0.2, -0.1),
        g: 'hold',
        w: 11,
      });
      yield 0.45;
      X.to.hat = 1;
      RH.pos.to.add(V(-0.2, 0.85, 0.15));
      X.chatter = 1;
      lean.to.set(0.1, 0, 0);
      yield 0.75;
      X.to.hat = 0;
      RH.pos.to.add(V(0.2, -0.85, -0.15));
      lean.to.set(0, 0, 0);
      yield 0.4;
    },
    *feiticeiro() {
      both((s) => ({
        p: V(s * 1.5, 1.2, 1),
        f: V(-s * 0.2, 0.3, 1),
        n: V(0, 1, 0),
        g: 'cast',
        w: 8,
      }));
      yield 0.3;
      spark(1.4);
      both((s) => ({
        p: V(s * 2.0, 3.0, 0.7),
        f: V(s * 0.3, 1, 0.3),
        n: V(-s * 0.3, 0, 1),
        g: 'open',
        w: 7,
      }));
      look.to.set(0, 5, 6);
      yield 1.0;
      k.nod();
    },
    // continência com dois dedos
    *pirata() {
      set(RH, {
        p: V(-1.15, 4.0, 0.45),
        f: V(0.55, 0.85, 0),
        n: V(0.5, -0.4, 0.3),
        g: 'two',
        w: 11,
      });
      yield 0.5;
      set(RH, {
        p: V(-1.6, 3.4, 1.4),
        f: V(-0.1, 0.8, 0.6),
        n: V(0.3, -0.5, 0.7),
        g: 'two',
        w: 15,
      });
      X.to.roll = -0.14;
      X.to.brow = 1;
      yield 0.65;
    },
    // abre a capa
    *vampiro() {
      set(RH, { p: V(0.45, 2.9, 0.7), f: V(1, 0.15, 0.2), n: V(0, 0, -1), g: 'rest', w: 9 });
      X.to.pitch = 0.12;
      look.to.set(0, 3, 12);
      yield 0.7;
      both((s) => ({
        p: V(s * 2.7, 2.5, 0.1),
        f: V(s, 0.35, 0.2),
        n: V(0, -0.2, 1),
        g: 'claw',
        w: 9,
      }));
      X.to.pitch = -0.06;
      X.to.brow = 1;
      yield 0.9;
    },
    // aceno de rainha: só o pulso
    *rainha() {
      X.to.pitch = -0.1;
      set(RH, { p: V(-1.45, 2.35, 0.6), f: V(0, 1, 0.1), n: V(0.1, 0, 1), g: 'rest', w: 8 });
      yield 0.35;
      yield* beats(5, 0.24, (i) => {
        aim(V(0, 1, 0.1), V(i % 2 ? 0.8 : -0.7, 0, 0.8), RH.want);
        X.to.roll = i % 2 ? 0.05 : -0.05;
      });
    },
    *bobo() {
      both((s) => palm(s * 1.9, 3.0, 0.7, s * 0.3, 11));
      yield* beats(6, 0.17, (i) => {
        X.to.hop = i % 2 ? 0.34 : 0;
        both((s) =>
          palm(s * (1.9 + (i % 2) * 0.2), 3.0 - (i % 2) * 0.4, 0.7, s * (i % 2 ? 0.7 : 0), 16),
        );
        X.to.roll = i % 2 ? 0.2 : -0.2;
      });
      X.to.hop = 0;
    },
    // aparece no fumo e faz a saudação
    *ninja() {
      k.ghost(true);
      spark(0.9, 'smoke', V(0, 2.2, 0));
      yield 0.35;
      k.ghost(false);
      k.stow(true);
      set(RH, { p: V(-0.35, 2.0, 0.75), f: V(0.9, 0.45, 0), n: V(0.4, 0, -1), g: 'fist', w: 18 });
      set(LH, { p: V(0.25, 2.0, 0.85), f: V(-0.35, 1, 0), n: V(-1, 0, -0.1), g: 'blade', w: 18 });
      yield 0.45;
      lean.to.set(0.3, 0, 0);
      X.to.pitch = 0.12;
      yield 0.6;
      k.stow(false);
    },
    // desce do céu
    *alien() {
      X.jump('hop', -4.2);
      X.to.hop = 0.15;
      spark(1.6);
      both((s) => ({
        p: V(s * 1.9, 2.6, 0.5),
        f: V(s * 0.6, 0.6, 0.4),
        n: V(0, -0.5, 0.8),
        g: 'open',
        w: 5,
      }));
      yield 1.1;
      set(RH, { p: V(-1.4, 2.6, 0.8), f: V(0, 1, 0.1), n: V(0.1, 0, 1), g: 'vulcan', w: 9 });
      hold();
      yield 0.9;
    },
    // gato da sorte
    *gato() {
      set(RH, { p: V(-1.3, 3.1, 0.55), f: V(0, 1, 0.1), n: V(0, 0, 1), g: 'paw', w: 11 });
      yield 0.3;
      yield* beats(6, 0.2, (i) => {
        aim(i % 2 ? V(0, 1, 0.1) : V(0, 0.1, 1), i % 2 ? V(0, 0, 1) : V(0, -1, 0.1), RH.want);
        X.to.roll = 0.12;
      });
    },
    // dois dedos-pistola e chapéu
    *cowboy() {
      k.stow(true);
      both((s) => ({
        p: V(s * 1.3, 1.9, 1.1),
        f: V(s * 0.05, 0.1, 1),
        n: V(-s, 0, 0),
        g: 'gun',
        w: 17,
      }));
      yield 0.35;
      both((s) => ({
        p: V(s * 1.3, 2.25, 0.8),
        f: V(s * 0.05, 0.7, 1),
        n: V(-s, 0, 0),
        g: 'gun',
        w: 24,
      }));
      X.to.wink = 1;
      yield 0.3;
      X.to.wink = 0;
      k.stow(false);
      hold();
      set(RH, {
        p: V(-1.25, 4.45, 0.55),
        f: V(0.7, 0.55, 0.1),
        n: V(0.4, -0.9, 0),
        g: 'pinch',
        w: 11,
      });
      yield 0.4;
      X.to.pitch = 0.18;
      X.to.hat = 0.16;
      yield 0.45;
      X.to.pitch = 0;
      X.to.hat = 0;
      yield 0.2;
    },
    // levanta os braços devagar
    *mumia() {
      k.stow(true);
      both((s) => ({ p: V(s * 0.9, 0.2, 0.3), f: V(0, -0.5, 1), n: V(0, -1, 0), g: 'rest', w: 6 }));
      X.to.pitch = 0.3;
      yield 0.5;
      yield* beats(4, 0.38, (i) => {
        both((s) => ({
          p: V(s * 0.8, 2.2 + (i % 2 ? s : -s) * 0.18, 1.5),
          f: V(0, 0.05, 1),
          n: V(0, -1, 0),
          g: 'rest',
          w: 5,
        }));
        X.to.pitch = -0.04;
        X.to.roll = i % 2 ? 0.2 : -0.16;
        twist.to.set(0, i % 2 ? 0.1 : -0.1, 0);
      });
      k.stow(false);
    },
    // ruge com as asas abertas
    *dragao() {
      both((s) => ({
        p: V(s * 2.2, 2.2, 0.6),
        f: V(s * 0.3, 0.8, 0.5),
        n: V(-s * 0.3, -0.2, 1),
        g: 'claw',
        w: 10,
      }));
      lean.to.set(-0.1, 0, 0);
      X.to.wing = 1.2;
      look.to.set(0, 6, 8);
      yield 0.45;
      X.to.jaw = 0.65;
      look.to.set(0, 4.3, 12);
      lean.to.set(0.1, 0, 0);
      k.shake(0.12);
      spark(0.9, 'fire', V(0, 3.4, 7));
      yield 1.0;
      X.to.jaw = 0;
      X.to.wing = 0;
      yield 0.25;
    },
    // atira um beijo
    *diva() {
      set(RH, { p: V(-0.35, 2.75, 0.6), f: V(0.35, 0.9, 0.2), n: V(0, 0.2, -1), g: 'open', w: 8 });
      X.to.roll = 0.12;
      yield 0.65;
      set(RH, { p: V(-0.85, 2.35, 1.35), f: V(-0.1, 0.25, 1), n: V(0, 1, 0.1), g: 'open', w: 7 });
      spark(1, 'kiss', V(-0.4, 3, 6));
      yield 0.55;
      X.to.wink = 1;
      yield 0.22;
      X.to.wink = 0;
      X.to.roll = -0.06;
      yield 0.4;
    },
  };

  // ---------- enquanto espera ----------
  const IDLE = {
    // ajeita o laço
    *croupier() {
      set(RH, {
        p: V(-0.42, 2.25, 0.62),
        f: V(0.8, 0.6, -0.1),
        n: V(0.2, 0, -1),
        g: 'pinch',
        w: 9,
      });
      X.to.pitch = -0.1;
      yield 0.5;
      yield* beats(4, 0.14, (i) => (X.to.roll = i % 2 ? 0.07 : -0.07));
    },
    // tamborila as unhas
    *casino() {
      set(RH, { p: V(-1.15, 0.52, 0.75), f: V(0.25, -0.2, 1), n: V(0, -1, 0), g: 'rest', w: 10 });
      look.to.set(3, 3, 8);
      k.drum(1.5);
      yield 1.6;
    },
    *robo() {
      X.add.headYaw -= 2 * PI;
      yield 0.5;
      set(RH, { p: V(-1.5, 1.6, 0.9), f: V(0, 0.6, 0.8), n: V(0.3, -0.3, 1), g: 'open', w: 18 });
      yield 0.3;
      yield* beats(4, 0.16, (i) => (RH.grip = i % 2 ? 'open' : 'fist'));
    },
    // tira a cabeça para a ver melhor
    *esqueleto() {
      k.stow(true);
      both((s) => ({
        p: V(s * 0.98, 3.75, -0.1),
        f: V(-s * 0.15, 0.95, 0.3),
        n: V(-s, 0, 0),
        g: 'open',
        w: 10,
      }));
      yield 0.45;
      X.to.headLift = 0.95;
      both((s) => ({
        p: V(s * 0.98, 4.7, -0.1),
        f: V(-s * 0.15, 0.95, 0.3),
        n: V(-s, 0, 0),
        g: 'open',
        w: 8,
      }));
      yield 0.5;
      X.add.headYaw += 2 * PI;
      X.chatter = 0.9;
      yield 1.0;
      X.to.headLift = 0;
      both((s) => ({
        p: V(s * 0.98, 3.75, -0.1),
        f: V(-s * 0.15, 0.95, 0.3),
        n: V(-s, 0, 0),
        g: 'open',
        w: 8,
      }));
      yield 0.5;
      k.stow(false);
    },
    // afaga a barba
    *feiticeiro() {
      look.to.set(-2, 5, 8);
      yield* beats(3, 0.55, (i) =>
        set(RH, {
          p: V(-0.3, i % 2 ? 1.9 : 2.75, 0.85),
          f: V(0.6, 0.7, 0),
          n: V(0.3, 0, -1),
          g: 'hold',
          w: 6,
        }),
      );
    },
    // moeda de ouro ao ar
    *pirata() {
      set(RH, { p: V(-1.35, 1.5, 1.0), f: V(0.1, 0.2, 1), n: V(0, 1, 0), g: 'fist', w: 11 });
      yield 0.4;
      for (let i = 0; i < 2; i++) {
        RH.pos.v.y += 5;
        yield* during(0.75, (u) => {
          k.coin(V(-1.3, 2.0 + sin(u * PI) * 1.5, 1.7), u * 22);
          look.to.set(-1.3, 2 + sin(u * PI) * 1.5, 2);
        });
      }
      k.coin(null);
    },
    // esconde a cara com a capa
    *vampiro() {
      set(RH, { p: V(0.35, 3.15, 0.75), f: V(1, 0.1, 0.1), n: V(0, 0, -1), g: 'rest', w: 7 });
      twist.to.set(0, 0.25, 0);
      look.to.set(-3, 3.8, 9);
      yield 1.1;
      set(RH, { p: V(-1.9, 2.6, 0.7), f: V(-0.5, 0.8, 0.3), n: V(0.3, 0, 1), g: 'claw', w: 10 });
      twist.to.set(0, 0, 0);
      player();
      X.to.brow = 1;
      yield 0.6;
    },
    // ajeita a coroa
    *rainha() {
      set(RH, { p: V(-0.9, 4.75, 0.1), f: V(0.5, 0.85, 0), n: V(0.8, -0.4, 0), g: 'pinch', w: 9 });
      X.to.pitch = -0.08;
      yield 0.55;
      X.to.roll = 0.09;
      yield 0.25;
      X.to.roll = -0.05;
      yield 0.25;
      X.to.roll = 0;
    },
    // abana os guizos
    *bobo() {
      look.to.set(0, 4, 12);
      yield* beats(7, 0.13, (i) => (X.to.roll = i % 2 ? 0.34 : -0.34));
      both((s) => palm(s * 1.4, 3.3, 0.5, -s * 0.2, 14));
      X.to.brow = 1;
      yield 0.45;
    },
    // medita
    *ninja() {
      k.stow(true);
      both((s) => ({
        p: V(s * 0.1, 1.8, 0.8),
        f: V(-s * 0.1, 1, 0.2),
        n: V(-s, 0, 0),
        g: 'two',
        w: 10,
      }));
      X.to.sleep = 1;
      X.to.pitch = 0.1;
      yield 1.5;
      X.to.sleep = 0;
      X.to.pitch = 0;
      yield 0.15;
      for (const s of [-1, 1]) {
        set(s < 0 ? RH : LH, {
          p: V(s * 0.5, 2.2, 1.7),
          f: V(0, 0.1, 1),
          n: V(-s, 0, 0),
          g: 'blade',
          w: 30,
        });
        yield 0.16;
      }
      k.stow(false);
    },
    // flutua e inclina a cabeça
    *alien() {
      X.to.hop = 0.3;
      both((s) => ({
        p: V(s * 1.9, 1.5, 0.5),
        f: V(s * 0.5, -0.1, 0.8),
        n: V(0, -1, 0),
        g: 'open',
        w: 4,
      }));
      yield* beats(3, 0.6, (i) => {
        X.to.roll = i % 2 ? 0.35 : -0.35;
        look.to.set(i % 2 ? 3 : -3, 4, 9);
      });
      X.to.hop = 0;
      X.to.roll = 0;
      hold();
      yield 0.3;
    },
    // lambe a pata e esfrega a orelha
    *gato() {
      set(RH, { p: V(-0.4, 2.9, 0.75), f: V(0.35, 0.9, 0.1), n: V(0.2, 0.2, -1), g: 'paw', w: 10 });
      X.to.sleep = 0.8;
      yield 0.45;
      yield* beats(3, 0.2, (i) => {
        X.to.pitch = i % 2 ? 0.02 : 0.16;
      });
      yield* beats(3, 0.28, (i) => {
        set(RH, {
          p: V(-0.95, i % 2 ? 4.0 : 4.75, 0.3),
          f: V(0.4, 0.9, 0),
          n: V(0.7, -0.1, -0.5),
          g: 'paw',
          w: 10,
        });
        X.to.roll = -0.2;
        X.to.pitch = 0.1;
      });
      X.to.sleep = 0;
    },
    // puxa a aba do chapéu
    *cowboy() {
      set(RH, {
        p: V(-1.3, 4.45, 0.55),
        f: V(0.7, 0.5, 0.1),
        n: V(0.4, -0.9, 0),
        g: 'pinch',
        w: 9,
      });
      yield 0.45;
      X.to.pitch = 0.2;
      look.to.set(0, 3, 12);
      yield 0.6;
      X.to.pitch = 0;
      X.to.hat = 0.25;
      RH.pos.to.y += 0.25;
      yield 0.35;
      X.to.hat = 0;
      yield 0.1;
    },
    // adormece e acorda de repente
    *mumia() {
      X.to.pitch = 0.42;
      X.to.sleep = 0.9;
      yield 1.2;
      X.to.pitch = -0.1;
      X.to.sleep = 0;
      X.to.roll = 0.3;
      both((s) => ({
        p: V(s * 1.5, 2.4, 1.0),
        f: V(s * 0.1, 0.7, 0.6),
        n: V(-s * 0.2, -0.3, 1),
        g: 'claw',
        w: 14,
      }));
      yield 0.5;
    },
    // boceja e sai-lhe fumo
    *dragao() {
      look.to.set(-1, 6, 8);
      X.to.jaw = 0.5;
      X.to.sleep = 0.8;
      X.to.wing = 1;
      lean.to.set(-0.07, 0, 0);
      yield 1.0;
      X.to.jaw = 0;
      X.to.sleep = 0;
      X.to.wing = 0;
      player();
      lean.to.set(0, 0, 0);
      yield 0.2;
      spark(0.9, 'smoke', V(0, 3.6, 1.1));
      yield 0.6;
    },
    // atira o cabelo para trás
    *diva() {
      set(RH, {
        p: V(-0.95, 3.2, 0.35),
        f: V(0.1, 0.9, -0.3),
        n: V(0.9, 0, -0.2),
        g: 'open',
        w: 8,
      });
      X.to.roll = 0.14;
      look.to.set(3, 4, 8);
      yield 0.5;
      set(RH, { p: V(-2.0, 3.0, 0.1), f: V(-0.8, 0.4, -0.2), n: V(0, 0.4, 0.9), g: 'open', w: 9 });
      X.to.roll = -0.16;
      X.to.pitch = -0.12;
      look.to.set(-2, 4.5, 8);
      yield 0.6;
      player();
      X.to.roll = 0;
      X.to.pitch = 0;
      yield 0.2;
    },
  };
  Object.assign(HELLO, {
    // nasce de uma explosão
    *cosmos() {
      const w = k.who(),
        c = V(0, 3, 0);
      k.ghost(true);
      k.stow(true);
      w.orb = 0.05;
      w.star(c, 0.7);
      yield 0.45;
      w.star(c, 9);
      spark(0.3, 'star', c);
      yield 0.14;
      k.ghost(false);
      k.shake(0.12);
      X.jump('pow', 1.3);
      X.to.pow = 0.8;
      X.to.hop = 0.35;
      w.orb = 1.12;
      w.star(null, 0);
      both((s) => ({
        p: V(s * 2.2, 1.9, 0.9),
        f: V(s * 0.5, 0.35, 0.8),
        n: V(0, 0.9, 0.5),
        g: 'open',
        w: 9,
      }));
      for (const h of k.H2)
        set(h, {
          p: V(h.s * 2.5, 4.3, 0.5),
          f: V(h.s * 0.4, 1, 0.1),
          n: V(-h.s * 0.2, 0, 1),
          g: 'two',
          w: 8,
        });
      look.to.set(0, 4, 12);
      yield 1.3;
      X.to.pow = 0;
      w.orb = 1;
      X.to.pitch = 0.1;
      yield 0.4;
      X.to.pitch = 0;
    },
    // sobe do chão em fogo frio
    *ceifeiro() {
      const w = k.who();
      X.jump('hop', -4.6);
      X.to.hop = 0.15;
      X.to.pow = 1.1;
      w.play('rise');
      w.time(18);
      spark(0.9, 'soul', V(0, 0.4, 0.9));
      spark(0.5, 'smoke', V(0, 1.2, 0.4));
      both((s) => ({
        p: V(s * 2.1, 2.5, 0.8),
        f: V(s * 0.2, 0.9, 0.5),
        n: V(-s * 0.3, -0.1, 1),
        g: 'claw',
        w: 7,
      }));
      yield 0.95;
      X.to.jaw = 0.55;
      k.shake(0.08);
      look.to.set(0, 4, 12);
      yield 0.6;
      X.to.jaw = 0;
      X.to.pow = 0;
      X.to.hop = 0;
      w.time(1);
      hold();
      yield 0.35;
    },
  });
  Object.assign(IDLE, {
    // chama um planeta à palma da mão
    *cosmos() {
      const w = k.who();
      set(RH, { p: V(-1.35, 2.05, 1.15), f: V(0.1, 0.1, 1), n: V(0, 1, 0), g: 'open', w: 6 });
      w.palm = { i: 1, p: () => RH.pos.x.clone().add(V(0.02, 0.6, 0.4)) };
      look.to.set(-1.3, 2.8, 2.4);
      X.to.roll = 0.12;
      yield 1.5;
      set(k.H2[0], {
        p: V(-1.95, 3.35, 1.0),
        f: V(0.5, -0.7, 0.5),
        n: V(0.3, -0.5, -0.5),
        g: 'gun',
        w: 7,
      });
      yield 0.6;
      w.star(V(-1.33, 2.65, 1.9), 1.5);
      yield 0.35;
      w.star(null, 0);
      w.palm = null;
      X.to.roll = 0;
      player();
      yield 0.4;
    },
    // roda a foice por cima da cabeça
    *ceifeiro() {
      k.stow(true);
      k.who().play('spin');
      X.to.pow = 0.6;
      both((s) => ({
        p: V(s * 1.95, 3.5, 0.6),
        f: V(-s * 0.3, 1, 0.1),
        n: V(-s * 0.6, 0, 0.8),
        g: 'claw',
        w: 8,
      }));
      look.to.set(0, 5.5, 8);
      yield 2.0;
      X.to.pow = 0;
      hold();
      player();
      yield 0.4;
    },
  });
  return { DEAL, FLIP, SHUFFLE, HELLO, IDLE, calmDown };
}
