// Voxel world: pure data, generation, meshing, raycasting. No React/three imports.
export const W = 48, D = 48, H = 28;
export const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, LOG = 4, LEAVES = 5, PLANKS = 6, BRICK = 7, ORE = 8, STEEL = 9;

export const BLOCKS: Record<number, { name: string; color: [number, number, number]; hardness: number; hp: number }> = {
  [GRASS]: { name: "Grass", color: [0.42, 0.62, 0.28], hardness: 0.5, hp: 1.5 },
  [DIRT]: { name: "Dirt", color: [0.52, 0.37, 0.24], hardness: 0.5, hp: 1.5 },
  [STONE]: { name: "Stone", color: [0.5, 0.5, 0.52], hardness: 1.6, hp: 5 },
  [LOG]: { name: "Log", color: [0.45, 0.31, 0.18], hardness: 1.1, hp: 3 },
  [LEAVES]: { name: "Leaves", color: [0.24, 0.48, 0.2], hardness: 0.2, hp: 0.6 },
  [PLANKS]: { name: "Planks", color: [0.74, 0.56, 0.33], hardness: 0.9, hp: 3.5 },
  [BRICK]: { name: "Brick", color: [0.66, 0.3, 0.24], hardness: 2.4, hp: 9 },
  [ORE]: { name: "Scrap ore", color: [0.62, 0.55, 0.45], hardness: 2, hp: 6 },
  [STEEL]: { name: "Steel plate", color: [0.62, 0.68, 0.74], hardness: 4, hp: 22 },
};

function hash(x: number, z: number, seed: number) {
  let h = (x * 374761393 + z * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smooth(x: number, z: number, seed: number) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi, seed), b = hash(xi + 1, zi, seed), c = hash(xi, zi + 1, seed), d = hash(xi + 1, zi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export class World {
  data = new Uint8Array(W * D * H);
  version = 0;
  idx(x: number, y: number, z: number) { return x + z * W + y * W * D; }
  inBounds(x: number, y: number, z: number) { return x >= 0 && z >= 0 && y >= 0 && x < W && z < D && y < H; }
  get(x: number, y: number, z: number) { return this.inBounds(x, y, z) ? (this.data[this.idx(x, y, z)] as number) : AIR; }
  set(x: number, y: number, z: number, b: number) {
    if (!this.inBounds(x, y, z)) return;
    this.data[this.idx(x, y, z)] = b; this.version++;
  }
  /** Collision: world edges and floor are solid. */
  solid(x: number, y: number, z: number) {
    if (y < 0 || x < 0 || z < 0 || x >= W || z >= D) return true;
    if (y >= H) return false;
    return this.data[this.idx(x, y, z)] !== AIR;
  }
  surface(x: number, z: number) {
    for (let y = H - 1; y >= 0; y--) if (this.get(x, y, z) !== AIR && this.get(x, y, z) !== LEAVES) return y + 1;
    return 1;
  }
  generate(seed: number) {
    this.data.fill(0);
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const n = smooth(x / 11, z / 11, seed) * 0.7 + smooth(x / 4, z / 4, seed + 7) * 0.3;
      const dc = Math.hypot(x - W / 2, z - D / 2);
      const flat = Math.min(1, dc / 9);
      const h = Math.floor(6 + (n * 7 - 2) * flat);
      for (let y = 0; y < h; y++) {
        let b = y < h - 3 ? STONE : y < h - 1 ? DIRT : GRASS;
        if (b === STONE && hash(x * 7 + y, z * 13 - y, seed + 3) < 0.07) b = ORE;
        this.data[this.idx(x, y, z)] = b;
      }
    }
    for (let x = 3; x < W - 3; x++) for (let z = 3; z < D - 3; z++) {
      if (Math.hypot(x - W / 2, z - D / 2) < 6) continue;
      if (hash(x, z, seed + 11) > 0.022) continue;
      const y0 = this.surface(x, z);
      const th = 4 + Math.floor(hash(z, x, seed) * 2);
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = th - 2; dy <= th + 1; dy++) {
        if (Math.abs(dx) + Math.abs(dz) + Math.max(0, dy - th) * 2 > 3) continue;
        if (this.get(x + dx, y0 + dy, z + dz) === AIR) this.set(x + dx, y0 + dy, z + dz, LEAVES);
      }
      for (let y = 0; y < th; y++) this.set(x, y0 + y, z, LOG);
    }
    this.version++;
  }
}

const FACES: { n: [number, number, number]; c: [number, number, number][]; shade: number }[] = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: 0.8 },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: 0.8 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.5 },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], shade: 0.9 },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], shade: 0.7 },
];

export function buildMesh(w: World) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], ind: number[] = [];
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const b = w.data[w.idx(x, y, z)] as number;
    if (!b) continue;
    const base = BLOCKS[b]!.color;
    const tint = 0.9 + hash(x * 3 + y, z * 5 - y, 99) * 0.2;
    for (const f of FACES) {
      const nb = w.get(x + f.n[0], y + f.n[1], z + f.n[2]);
      if (nb !== AIR && !(nb === LEAVES && b !== LEAVES)) continue;
      if (f.n[1] === -1 && y === 0) continue;
      const i0 = pos.length / 3;
      let s = f.shade * tint;
      let c = base;
      if (b === GRASS && f.n[1] !== 1) c = f.n[1] === -1 ? BLOCKS[DIRT]!.color : [0.5, 0.45, 0.26];
      for (let k = 0; k < 4; k++) {
        const cc = f.c[k]!; pos.push(x + cc[0], y + cc[1], z + cc[2]);
        nor.push(f.n[0], f.n[1], f.n[2]);
        col.push(c[0] * s, c[1] * s, c[2] * s);
      }
      uv.push(0, 0, 0, 1, 1, 1, 1, 0);
      ind.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), uv: new Float32Array(uv), ind: new Uint32Array(ind) };
}

export function raycast(w: World, o: [number, number, number], d: [number, number, number], max: number) {
  let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
  const sx = Math.sign(d[0]), sy = Math.sign(d[1]), sz = Math.sign(d[2]);
  const tdx = Math.abs(1 / d[0]), tdy = Math.abs(1 / d[1]), tdz = Math.abs(1 / d[2]);
  let tx = (sx > 0 ? x + 1 - o[0] : o[0] - x) * tdx;
  let ty = (sy > 0 ? y + 1 - o[1] : o[1] - y) * tdy;
  let tz = (sz > 0 ? z + 1 - o[2] : o[2] - z) * tdz;
  let n: [number, number, number] = [0, 0, 0];
  let t = 0;
  while (t <= max) {
    if (w.get(x, y, z) !== AIR) return { x, y, z, n, dist: t };
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; n = [-sx, 0, 0]; }
    else if (ty < tz) { y += sy; t = ty; ty += tdy; n = [0, -sy, 0]; }
    else { z += sz; t = tz; tz += tdz; n = [0, 0, -sz]; }
  }
  return null;
}
