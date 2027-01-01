// Escultura por campos de distância: junta formas simples com transições suaves e devolve uma malha.
import * as THREE from '../../assets/three.js';
const { min, max, abs, hypot } = Math;
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));
export const U = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
export const cut = (a, b, k) => -U(-a, b, k);
export const ball = (x, y, z, r) => hypot(x, y, z) - r;
export const egg = (x, y, z, a, b, c) => {
  const k0 = hypot(x / a, y / b, z / c),
    k1 = hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-6 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
};
// cápsula de a para b, com raio a mudar de r1 para r2
export const stick = (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => {
  const px = x - ax,
    py = y - ay,
    pz = z - az,
    dx = bx - ax,
    dy = by - ay,
    dz = bz - az;
  const t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
  return hypot(px - dx * t, py - dy * t, pz - dz * t) - mix(r1, r2, t);
};
export const box = (x, y, z, a, b, c, r) => {
  const qx = abs(x) - a + r,
    qy = abs(y) - b + r,
    qz = abs(z) - c + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
// ruído barato e liso
export const wob = (x, y, z) =>
  Math.sin(x * 1.7 + Math.sin(y * 2.3)) *
  Math.sin(y * 1.9 + Math.sin(z * 1.3)) *
  Math.sin(z * 2.1 + Math.sin(x * 1.1));

// Esculpir demora: as malhas nascem vazias e enchem-se aos bocados, para o jogo nunca parar.
let jobs = [],
  coarse = 1;
export const setDetail = (k) => (coarse = k);
export async function finish() {
  for (const job of jobs.splice(0))
    for (let end = performance.now() + 9; !job.next().done;)
      if (performance.now() > end) {
        await new Promise((ok) => setTimeout(ok, 6));
        end = performance.now() + 9;
      }
}
// malha por "surface nets"; lim = [x0,y0,z0,x1,y1,z1], step = tamanho da célula
// tint(x,y,z) = cor opcional; sx = escala em x, negativa para espelhar
export function sculpt(f, lim, step, tint, sx = 1) {
  const g = new THREE.BufferGeometry();
  jobs.push(carve(g, f, lim, step * coarse, tint, sx));
  return g;
}
// mexer numa malha que ainda pode estar por encher
export function shaped(g, fn) {
  if (g.index) return fn(g);
  jobs.push({ next: () => (fn(g), { done: true }) });
}
function* carve(g, f, lim, step, tint, sx) {
  const nx = Math.ceil((lim[3] - lim[0]) / step) + 1,
    ny = Math.ceil((lim[4] - lim[1]) / step) + 1,
    nz = Math.ceil((lim[5] - lim[2]) / step) + 1,
    v = new Float32Array(nx * ny * nz),
    id = new Int32Array(nx * ny * nz).fill(-1),
    pos = [],
    idx = [],
    at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) {
    yield;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        v[at(i, j, k)] = f(lim[0] + i * step, lim[1] + j * step, lim[2] + k * step);
  }
  const C = [],
    E = [];
  for (let c = 0; c < 8; c++) C.push([c & 1, (c >> 1) & 1, c >> 2]);
  for (let a = 0; a < 8; a++)
    for (let b = a + 1; b < 8; b++) if ([1, 2, 4].includes(a ^ b)) E.push([a, b]);
  for (let k = 0; k < nz - 1; k++) {
    yield;
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const q = C.map(([a, b, c]) => v[at(i + a, j + b, k + c)]);
        let n = 0,
          x = 0,
          y = 0,
          z = 0;
        for (const [a, b] of E) {
          if (q[a] < 0 === q[b] < 0) continue;
          const t = q[a] / (q[a] - q[b]);
          x += mix(C[a][0], C[b][0], t);
          y += mix(C[a][1], C[b][1], t);
          z += mix(C[a][2], C[b][2], t);
          n++;
        }
        if (!n) continue;
        id[at(i, j, k)] = pos.length / 3;
        pos.push(
          lim[0] + (i + x / n) * step,
          lim[1] + (j + y / n) * step,
          lim[2] + (k + z / n) * step,
        );
      }
  }
  const quad = (a, b, c, d, flip) => {
    if (min(a, b, c, d) < 0) return;
    flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = v[at(i, j, k)] < 0;
        if (s !== v[at(i + 1, j, k)] < 0)
          quad(
            id[at(i, j - 1, k - 1)],
            id[at(i, j, k - 1)],
            id[at(i, j, k)],
            id[at(i, j - 1, k)],
            !s,
          );
        if (s !== v[at(i, j + 1, k)] < 0)
          quad(
            id[at(i - 1, j, k - 1)],
            id[at(i - 1, j, k)],
            id[at(i, j, k)],
            id[at(i, j, k - 1)],
            !s,
          );
        if (s !== v[at(i, j, k + 1)] < 0)
          quad(
            id[at(i - 1, j - 1, k)],
            id[at(i, j - 1, k)],
            id[at(i, j, k)],
            id[at(i - 1, j, k)],
            !s,
          );
      }
  const nor = [],
    col = [],
    uv = [],
    h = step * 0.35,
    c = new THREE.Color();
  for (let i = 0; i < pos.length; i += 3) {
    if (i % 900 === 0) yield;
    let [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]],
      gx,
      gy,
      gz;
    for (let r = 0; r < 2; r++) {
      const d = f(x, y, z);
      gx = f(x + h, y, z) - f(x - h, y, z);
      gy = f(x, y + h, z) - f(x, y - h, z);
      gz = f(x, y, z + h) - f(x, y, z - h);
      const l = hypot(gx, gy, gz) || 1;
      gx /= l;
      gy /= l;
      gz /= l;
      const m = clamp(d, -step * 0.5, step * 0.5);
      x -= gx * m;
      y -= gy * m;
      z -= gz * m;
    }
    pos[i] = x * sx;
    pos[i + 1] = y;
    pos[i + 2] = z;
    nor.push(sx < 0 ? -gx : gx, gy, gz);
    uv.push(x + z * 0.6, y);
    if (tint) c.set(tint(x, y, z)).toArray(col, i);
  }
  if (sx < 0) for (let k = 0; k < idx.length; k += 3) [idx[k], idx[k + 1]] = [idx[k + 1], idx[k]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
}
