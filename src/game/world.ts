// Voxel world: pure data, generation, meshing, raycasting. No React/three imports.
export let W = 64, D = 64;
export const H = 56;
export const MAP_SIZES = { small: 64, medium: 96, large: 128, huge: 192, colossal: 256 } as const;
export type MapSize = keyof typeof MAP_SIZES;
/** Sets the world width/depth used by the next World. */
export function setMapSize(n: number) { W = n; D = n; }
export const SEA = 18;
export const TERRAIN_CHUNK = 16;
export const WATER_REACH = 7;
export const RIVER_MIN_DEPTH = 10;
export function riverRadius(width: number) { return Math.max(8, Math.min(18, width * 0.075)); }
/** A continuous river crosses the map north to south, away from the starting shelter. */
export function riverCenter(z: number, width: number, seed: number) {
  return width * 0.22 + Math.sin(z / (width * 0.24) + (seed % 100) / 17) * width * 0.055;
}
export const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, LOG = 4, LEAVES = 5, PLANKS = 6, BRICK = 7, ORE = 8, STEEL = 9, WATER = 10, LAVA = 11, SAND = 12, DOOR = 13, SPIKES = 14, LAMP = 15, BIRCH = 16, LADDER = 17;
export const VENT = 18, BLAST_DOOR = 19, CONCRETE = 20;
export const SHRUB = 21;
export const GENERATOR = 22, WIRE = 23, POWER_LAMP = 24, POWER_DOOR = 25, SHOCK_FENCE = 26;
export const TURRET = 27, WOOD_BARRICADE = 28, STEEL_BARRICADE = 29, BED = 30;
export const GLASS = 31, STONE_BRICKS = 32, IRON_BARS = 33, TORCH = 34;
export const BARRIER = 35, KEYPAD_DOOR = 36, SPONGE = 37, SOLAR_PANEL = 38, BATTERY = 39;
/** Blocks you can walk through. */
export const PASSABLE = new Set([AIR, WATER, LAVA, SPIKES, LADDER, SHRUB, SHOCK_FENCE, BED, TORCH]);
/** Blocks the crosshair passes through. */
export const FLUID = new Set([WATER, LAVA]);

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
  [WATER]: { name: "Water", color: [0.2, 0.42, 0.75], hardness: 0.5, hp: 99 },
  [LAVA]: { name: "Lava", color: [1.0, 0.45, 0.08], hardness: 0.5, hp: 99 },
  [SAND]: { name: "Sand", color: [0.86, 0.8, 0.56], hardness: 0.5, hp: 1.2 },
  [DOOR]: { name: "Bunker door", color: [0.35, 0.4, 0.45], hardness: 3, hp: 30 },
  [SPIKES]: { name: "Spike trap", color: [0.3, 0.27, 0.25], hardness: 0.8, hp: 99 },
  [LAMP]: { name: "Lamp", color: [1.0, 0.88, 0.5], hardness: 0.5, hp: 4 },
  [LADDER]: { name: "Ladder", color: [0.62, 0.44, 0.24], hardness: 0.4, hp: 3 },
  [BIRCH]: { name: "Birch log", color: [0.85, 0.83, 0.76], hardness: 1.1, hp: 3 },
  [VENT]: { name: "Air vent", color: [0.64, 0.76, 0.72], hardness: 2, hp: 25 },
  [BLAST_DOOR]: { name: "Blast door", color: [0.74, 0.78, 0.8], hardness: 5, hp: 90 },
  [CONCRETE]: { name: "Reinforced concrete", color: [0.64, 0.65, 0.6], hardness: 3, hp: 36 },
  [GENERATOR]: { name: "Generator", color: [0.85, 0.6, 0.18], hardness: 2, hp: 24 },
  [WIRE]: { name: "Copper wire", color: [0.9, 0.46, 0.24], hardness: 0.2, hp: 2 },
  [POWER_LAMP]: { name: "Powered light", color: [0.75, 0.94, 0.88], hardness: 0.5, hp: 5 },
  [POWER_DOOR]: { name: "Powered door", color: [0.32, 0.6, 0.62], hardness: 4, hp: 70 },
  [SHOCK_FENCE]: { name: "Shock fence", color: [0.5, 0.72, 0.8], hardness: 1.5, hp: 22 },
  [SHRUB]: { name: "Shrub", color: [0.38, 0.5, 0.23], hardness: 0.2, hp: 1 },
  [TURRET]: { name: "Sentry turret", color: [0.42, 0.53, 0.48], hardness: 3, hp: 35 },
  [WOOD_BARRICADE]: { name: "Wood barricade", color: [0.66, 0.48, 0.29], hardness: 1, hp: 12 },
  [STEEL_BARRICADE]: { name: "Steel barricade", color: [0.54, 0.65, 0.67], hardness: 3, hp: 42 },
  [GLASS]: { name: "Glass", color: [0.72, 0.91, 0.95], hardness: 0.4, hp: 2 },
  [STONE_BRICKS]: { name: "Stone bricks", color: [0.58, 0.61, 0.63], hardness: 2, hp: 12 },
  [IRON_BARS]: { name: "Iron bars", color: [0.58, 0.67, 0.7], hardness: 3, hp: 28 },
  [TORCH]: { name: "Torch", color: [1, 0.72, 0.22], hardness: 0.2, hp: 2 },
  [BED]: { name: "Bunker cot", color: [0.38, 0.52, 0.39], hardness: 0.8, hp: 5 },
  [BARRIER]: { name: "Barrier", color: [0.94, 0.18, 0.15], hardness: Infinity, hp: Infinity },
  [KEYPAD_DOOR]: { name: "Keypad door", color: [0.32, 0.63, 0.58], hardness: 5, hp: Infinity },
  [SPONGE]: { name: "Sponge", color: [0.94, 0.82, 0.27], hardness: 0.5, hp: 3 },
  [SOLAR_PANEL]: { name: "Solar panel", color: [0.23, 0.46, 0.72], hardness: 2, hp: 12 },
  [BATTERY]: { name: "Battery", color: [0.36, 0.66, 0.39], hardness: 2, hp: 20 },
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
  w = W; d = D;
  version = 0;
  structureVersion = 0;
  chunkVersions = new Map<string, number>();
  waterLevels = new Map<number, number>(); // absent = source; 1–7 = spreading water
  private waterQueue = new Set<number>();
  private generating = false;
  private waterTime = 0;
  bunkers: { x: number; y: number; z: number; entrance: [number, number, number]; hidden: boolean; variant?: "entry" | "store" | "deep" | undefined; vents?: boolean | undefined }[] = [];
  poweredDoors = new Set<string>();
  keypadDoors = new Map<string, { pin: string; open: boolean }>();
  private sponges = new Set<number>();
  /** Called for every block change; multiplayer uses it to share edits. */
  onEdit: ((x: number, y: number, z: number, b: number) => void) | null = null;
  idx(x: number, y: number, z: number) { return x + z * this.w + y * this.w * this.d; }
  inBounds(x: number, y: number, z: number) { return x >= 0 && z >= 0 && y >= 0 && x < this.w && z < this.d && y < H; }
  get(x: number, y: number, z: number) { return this.inBounds(x, y, z) ? (this.data[this.idx(x, y, z)] as number) : AIR; }
  set(x: number, y: number, z: number, b: number) {
    if (!this.inBounds(x, y, z)) return;
    const i = this.idx(x, y, z);
    if (this.data[i] === b) {
      // Placing collected water into flowing water creates a settled source.
      if (b === WATER && this.waterLevels.delete(i)) this.waterQueue.add(i);
      return;
    }
    const old = this.data[i];
    if (old === KEYPAD_DOOR) {
      const baseY = this.get(x, y - 1, z) === KEYPAD_DOOR ? y - 1 : y;
      this.keypadDoors.delete(`${x},${baseY},${z}`);
      const partnerY = baseY === y ? y + 1 : y - 1;
      this.data[i] = b;
      if (this.get(x, partnerY, z) === KEYPAD_DOOR) this.set(x, partnerY, z, AIR);
    }
    this.data[i] = b; this.version++;
    if (old === SPONGE) this.sponges.delete(i);
    if (b === SPONGE) this.sponges.add(i);
    if (!([AIR, WATER, LAVA].includes(old ?? AIR) && [AIR, WATER, LAVA].includes(b))) this.structureVersion++;
    this.waterLevels.delete(i);
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      if (this.inBounds(x + dx, y, z + dz)) this.chunkVersions.set(`${Math.floor((x + dx) / TERRAIN_CHUNK)},${Math.floor((z + dz) / TERRAIN_CHUNK)}`, this.version);
    }
    if (!this.generating) {
      if (b === WATER) this.waterQueue.add(i);
      for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const) {
        if (this.get(x + dx, y + dy, z + dz) === WATER) this.waterQueue.add(this.idx(x + dx, y + dy, z + dz));
      }
    }
    this.onEdit?.(x, y, z, b);
    if (b === SPONGE) {
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) {
        if (this.get(x + dx, y + dy, z + dz) === WATER) this.set(x + dx, y + dy, z + dz, AIR);
      }
    }
  }
  invalidateMeshes() {
    this.version++; this.structureVersion++;
    for (let x = 0; x < this.w; x += TERRAIN_CHUNK) for (let z = 0; z < this.d; z += TERRAIN_CHUNK) this.chunkVersions.set(`${x / TERRAIN_CHUNK},${z / TERRAIN_CHUNK}`, this.version);
  }
  doorChanged(x: number, _y: number, z: number) {
    this.version++;
    for (const [dx,dz] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]] as const) {
      this.chunkVersions.set(`${Math.floor((x+dx)/TERRAIN_CHUNK)},${Math.floor((z+dz)/TERRAIN_CHUNK)}`, this.version);
    }
  }
  /** Resume only exposed water after loading; never scan the whole map every frame. */
  resumeWater() {
    this.waterQueue.clear(); this.waterTime = 0;
    this.sponges.clear();
    for (let i = 0; i < this.data.length; i++) if (this.data[i] === SPONGE) this.sponges.add(i);
    for (let i = 0; i < this.data.length; i++) {
      if (this.data[i] !== WATER) continue;
      const x = i % this.w, z = Math.floor(i / this.w) % this.d, y = Math.floor(i / (this.w * this.d));
      if (this.waterLevels.has(i) || this.get(x, y - 1, z) === AIR || [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dz]) => dx !== undefined && dz !== undefined && this.inBounds(x + dx, y, z + dz) && this.get(x + dx, y, z + dz) === AIR)) this.waterQueue.add(i);
    }
  }
  private spongeNear(x: number, y: number, z: number) {
    if (!this.sponges.size) return false;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) {
      if (this.inBounds(x + dx, y + dy, z + dz) && this.sponges.has(this.idx(x + dx, y + dy, z + dz))) return true;
    }
    return false;
  }
  /** Remove placed high sources and all tracked flow, including underground floods. */
  drainFlood() {
    let removed = 0;
    for (let i = 0; i < this.data.length; i++) {
      if (this.data[i] !== WATER) continue;
      const y = Math.floor(i / (this.w * this.d));
      if (y < SEA && !this.waterLevels.has(i)) continue;
      this.set(i % this.w, y, Math.floor(i / this.w) % this.d, AIR); removed++;
    }
    return removed;
  }
  /** Gravity first, then bounded lateral spreading, processed in small batches. */
  stepWater(dt: number) {
    this.waterTime += dt;
    if (this.waterTime < 0.15) return;
    this.waterTime = 0;
    const batch: number[] = [];
    for (const i of this.waterQueue) { batch.push(i); if (batch.length === 96) break; }
    for (const i of batch) {
      this.waterQueue.delete(i);
      if (this.data[i] !== WATER) continue;
      const x = i % this.w, z = Math.floor(i / this.w) % this.d, y = Math.floor(i / (this.w * this.d));
      if (this.spongeNear(x, y, z)) { this.set(x, y, z, AIR); continue; }
      let level = this.waterLevels.get(i) ?? 0;
      if (level > 0) {
        let supplied = WATER_REACH + 1;
        if (this.get(x, y + 1, z) === WATER) supplied = Math.max(1, this.waterLevels.get(this.idx(x, y + 1, z)) ?? 0);
        for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const) {
          if (this.get(x + dx, y, z + dz) !== WATER || [AIR, WATER].includes(this.get(x + dx, y - 1, z + dz))) continue;
          supplied = Math.min(supplied, (this.waterLevels.get(this.idx(x + dx, y, z + dz)) ?? 0) + 1);
        }
        if (supplied > WATER_REACH) { this.set(x, y, z, AIR); continue; }
        if (supplied !== level) {
          level = supplied; this.waterLevels.set(i, level);
          for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,-1,0],[0,0,1],[0,0,-1]] as const) {
            if (this.get(x + dx, y + dy, z + dz) === WATER) this.waterQueue.add(this.idx(x + dx, y + dy, z + dz));
          }
        }
      }
      const spread = (nx: number, ny: number, nz: number, nextLevel: number) => {
        if (!this.inBounds(nx, ny, nz) || ny < 1 || this.get(nx, ny, nz) !== AIR || this.spongeNear(nx, ny, nz)) return;
        this.set(nx, ny, nz, WATER); this.waterLevels.set(this.idx(nx, ny, nz), nextLevel);
      };
      if (y > 1 && this.get(x, y - 1, z) === AIR) { spread(x, y - 1, z, Math.max(1, level)); this.waterQueue.add(i); continue; }
      // Falling columns spread only once they reach a solid bed, not in midair.
      if (this.get(x, y - 1, z) === WATER && this.waterLevels.has(this.idx(x, y - 1, z))) continue;
      if (level >= WATER_REACH) continue;
      for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const) spread(x + dx, y, z + dz, level + 1);
    }
  }
  /** Collision: world edges and floor are solid. */
  solid(x: number, y: number, z: number, zombie = false) {
    if (y < 0 || x < 0 || z < 0 || x >= this.w || z >= this.d) return true;
    if (y >= H) return false;
    const b = this.data[this.idx(x, y, z)] as number;
    if (b === KEYPAD_DOOR) {
      const baseY = this.get(x, y - 1, z) === KEYPAD_DOOR ? y - 1 : y;
      return zombie || !this.keypadDoors.get(`${x},${baseY},${z}`)?.open;
    }
    if (b === POWER_DOOR) return zombie || !this.poweredDoors.has(`${x},${y},${z}`);
    if (b === DOOR || b === BLAST_DOOR) return zombie;
    return !PASSABLE.has(b);
  }
  surface(x: number, z: number) {
    for (let y = H - 1; y >= 0; y--) { const b = this.get(x, y, z); if (b !== AIR && b !== LEAVES && b !== WATER) return y + 1; }
    return 1;
  }
  generate(seed: number) {
    if (this.w !== W || this.d !== D) { this.w = W; this.d = D; this.data = new Uint8Array(W * D * H); }
    this.generating = true; this.waterQueue.clear(); this.waterLevels.clear(); this.waterTime = 0; this.chunkVersions.clear();
    this.data.fill(0);
    this.bunkers = []; this.poweredDoors.clear(); this.keypadDoors.clear(); this.sponges.clear();
    const cx = W / 2, cz = D / 2;
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const n = smooth(x / 14, z / 14, seed) * 0.65 + smooth(x / 5, z / 5, seed + 7) * 0.35;
      const m = Math.max(0, smooth(x / 18, z / 18, seed + 31) - 0.5) * 2; // mountain mask
      const flat = Math.min(1, Math.hypot(x - cx, z - cz) / 10);
      // Keep lowland terrain above water level: the river is the world's one waterway.
      const h = Math.max(SEA + 1, Math.floor(SEA + 1 + ((n * 8 - 3) + m * m * 22) * flat));
      for (let y = 0; y < Math.max(h, 1); y++) {
        let b = y < h - 3 ? STONE : y < h - 1 ? DIRT : GRASS;
        if (h > SEA + 14 && y >= h - 2) b = STONE; // bare peaks
        if (h <= SEA + 1 && y >= h - 3) b = SAND; // beaches
        if (b === STONE && hash(x * 7 + y, z * 13 - y, seed + 3) < 0.07) b = ORE;
        if (b === STONE && y < 3 && y > 0 && hash(x, z * 3 + y, seed + 5) < 0.25) b = LAVA;
        this.data[this.idx(x, y, z)] = b;
      }
    }
    // One broad winding river, with a deep central channel and climbable banks.
    for (let z = 0; z < D; z++) {
      const center = riverCenter(z, W, seed), radius = riverRadius(W);
      for (let x = Math.max(1, Math.floor(center - radius - 2)); x <= Math.min(W - 2, Math.ceil(center + radius + 2)); x++) {
        const distance = Math.abs(x + 0.5 - center);
        if (distance > radius + 2) continue;
        const depth = RIVER_MIN_DEPTH + Math.floor(smooth(0, z / 18, seed + 81) * 3);
        const bank = Math.max(0, (distance / radius - 0.65) / 0.35);
        const bed = distance <= radius ? Math.min(SEA - 2, SEA - 1 - depth + Math.floor(Math.min(1, bank) * (depth - 1))) : SEA + Math.floor(distance - radius);
        for (let y = Math.max(1, bed - 1); y < H; y++) this.data[this.idx(x, y, z)] = y <= bed ? SAND : y < SEA ? WATER : AIR;
      }
    }
    // lava pools on the surface
    for (let i = 0; i < 3; i++) {
      const px = 6 + Math.floor(hash(i, 1, seed + 41) * (W - 12)), pz = 6 + Math.floor(hash(1, i, seed + 43) * (D - 12));
      if (Math.hypot(px - cx, pz - cz) < 14) continue;
      const y = this.surface(px, pz) - 1;
      if (y < SEA || [-1, 0, 1].some((dx) => [-1, 0, 1].some((dz) => this.get(px + dx, SEA - 1, pz + dz) === WATER))) continue;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (Math.abs(dx) + Math.abs(dz) < 2 || hash(dx + px, dz, seed) < 0.5) {
        this.set(px + dx, y, pz + dz, LAVA); this.set(px + dx, y - 1, pz + dz, STONE);
        for (let up = 1; up < 4; up++) this.set(px + dx, y + up, pz + dz, AIR);
      }
    }
    // A nearby bunker has a descending, two-wide entrance facing spawn.
    const bunkers: [number, number][] = [];
    const want = Math.max(2, Math.round((W * D) / 7500));
    const addBunker = (hx: number, hz: number, y0: number) => {
      bunkers.push([hx, hz]); this.buildBunker(hx, y0, hz, bunkers.length > 1, bunkers.length === 1 ? "entry" : bunkers.length % 2 === 0 ? "deep" : "store");
    };
    addBunker(cx - 4, cz + 8, this.surface(cx, cz + 3));
    addBunker(cx - 4, cz - 16, this.surface(cx, cz - 21));
    for (let i = 0; i < 300 && bunkers.length < want; i++) {
      const relaxed = i > 150;
      const hx = 4 + Math.floor(hash(i, 9, seed + 51) * (W - 12)), hz = 4 + Math.floor(hash(9, i, seed + 53) * (D - 12));
      if (Math.hypot(hx - cx, hz - cz) < 10 || bunkers.some(([a, b]) => Math.abs(a - hx) < 12 && Math.abs(b - hz) < 16)) continue;
      const y0 = this.surface(hx + 2, hz + 2);
      if (y0 <= SEA || y0 > SEA + (relaxed ? 16 : 9)) continue;
      addBunker(hx, hz, y0);
    }
    // trees
    for (let x = 3; x < W - 3; x++) for (let z = 3; z < D - 3; z++) {
      if (Math.hypot(x - cx, z - cz) < 6) continue;
      if (bunkers.some(([a, b]) => x > a - 3 && x < a + 11 && z > b - 8 && z < b + 11)) continue;
      const y0 = this.surface(x, z);
      if (this.get(x, y0 - 1, z) !== GRASS) continue;
      if (hash(x, z, seed + 73) < 0.045) this.set(x, y0, z, SHRUB);
      if (hash(x, z, seed + 11) > 0.03) continue;
      const birch = hash(z, x, seed + 61) < 0.35;
      const th = 4 + Math.floor(hash(z, x, seed) * 3);
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = th - 2; dy <= th + 1; dy++) {
        if (Math.abs(dx) + Math.abs(dz) + Math.max(0, dy - th) * 2 > 3) continue;
        if (this.get(x + dx, y0 + dy, z + dz) === AIR) this.set(x + dx, y0 + dy, z + dz, LEAVES);
      }
      for (let y = 0; y < th; y++) this.set(x, y0 + y, z, birch ? BIRCH : LOG);
    }
    this.generating = false; this.invalidateMeshes();
  }
  private buildBunker(hx: number, y0: number, hz: number, hidden: boolean, variant: "entry" | "store" | "deep") {
    const floor = Math.max(3, y0 - (variant === "deep" ? 18 : variant === "store" ? 11 : 6));
    const hasVents = variant !== "deep";
    this.bunkers.push({ x: hx, y: floor + 1, z: hz, entrance: [hx + 3.5, y0, hz - 5.5], hidden, variant, vents: hasVents });
    // Buried 6×6 room, three blocks of headroom, concrete shell.
    for (let x = hx; x < hx + 8; x++) for (let z = hz; z < hz + 8; z++)
      for (let y = floor; y <= floor + 4; y++) {
        const shell = x === hx || x === hx + 7 || z === hz || z === hz + 7 || y === floor || y === floor + 4;
        this.set(x, y, z, shell ? CONCRETE : AIR);
      }
    // Open stairwell: descending steps are also climbable with jump on the return trip.
    const stairLength = y0 - floor - 1;
    this.bunkers[this.bunkers.length - 1]?.entrance.splice(2, 1, hz - stairLength - 0.5);
    for (let s = 0; s <= stairLength; s++) {
      const z = hz - stairLength + s, step = Math.max(floor, y0 - 2 - s);
      for (let x = hx + 2; x <= hx + 5; x++) {
        this.set(x, step, z, CONCRETE);
        for (let y = step + 1; y <= y0 + 2; y++) this.set(x, y, z, x === hx + 2 || x === hx + 5 ? CONCRETE : AIR);
      }
    }
    // Surface portal and a protected, two-block-tall inner doorway.
    for (let x = hx + 2; x <= hx + 5; x++) this.set(x, y0 + 3, hz - stairLength, CONCRETE);
    for (const x of [hx + 3, hx + 4]) {
      this.set(x, floor + 1, hz, BLAST_DOOR); this.set(x, floor + 2, hz, BLAST_DOOR);
      this.set(x, floor + 3, hz, CONCRETE);
    }
    this.set(hx + 1, floor + 3, hz + 1, LAMP);
    this.set(hx + 6, floor + 3, hz + 6, LAMP);
    if (variant === "deep") {
      // Pre-wired emergency power: generator feeds a ceiling light run.
      this.set(hx + 1, floor + 1, hz + 6, GENERATOR); this.set(hx + 1, floor + 2, hz + 6, WIRE);
      for (let x = hx + 2; x < hx + 6; x++) this.set(x, floor + 3, hz + 6, WIRE);
      this.set(hx + 1, floor + 3, hz + 6, POWER_LAMP); this.set(hx + 6, floor + 3, hz + 6, POWER_LAMP);
      for (let x = hx + 4; x <= hx + 6; x++) this.set(x, floor + 1, hz + 1, STEEL);
    }
    if (variant === "store") {
      for (let x = hx + 2; x <= hx + 5; x++) this.set(x, floor + 1, hz + 5, STEEL);
    }
    // Hollow roof shafts: every grille opens directly onto air below it.
    if (hasVents) for (const x of [hx + 2, hx + 5]) {
      for (let y = floor + 1; y <= y0; y++) {
        this.set(x, y, hz + 5, AIR);
        if (y >= floor + 4) for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]] as const) this.set(x + dx, y, hz + 5 + dz, CONCRETE);
      }
      this.set(x, y0 + 1, hz + 5, VENT);
    }
    if (hidden) for (const x of [hx + 3, hx + 4]) {
      this.set(x, y0, hz - stairLength, LEAVES);
      this.set(x, y0 + 1, hz - stairLength, LEAVES);
      this.set(x, y0 + 2, hz - stairLength, SHRUB);
    }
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

export function buildMesh(w: World, layer: "solid" | "water" | "glass" | "barrier" = "solid", bounds = { x: 0, z: 0, width: w.w, depth: w.d }) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], ind: number[] = [];
  for (let y = 0; y < H; y++) for (let z = bounds.z; z < Math.min(w.d, bounds.z + bounds.depth); z++) for (let x = bounds.x; x < Math.min(w.w, bounds.x + bounds.width); x++) {
    const b = w.data[w.idx(x, y, z)] as number;
    if (!b || (layer === "barrier" ? b !== BARRIER : layer === "water" ? b !== WATER : layer === "glass" ? b !== GLASS : b === WATER || b === GLASS || b === BARRIER)) continue;
    const block = BLOCKS[b];
    if (!block) continue;
    if (b === KEYPAD_DOOR) {
      const baseY = w.get(x,y-1,z) === KEYPAD_DOOR ? y-1 : y;
      if (w.keypadDoors.get(`${x},${baseY},${z}`)?.open) continue;
    }
    if ([TURRET, WOOD_BARRICADE, STEEL_BARRICADE, BED, IRON_BARS, TORCH].includes(b)) continue;
    const base = block.color;
    const tint = b === LAMP || b === LAVA ? 1.15 : 0.9 + hash(x * 3 + y, z * 5 - y, 99) * 0.2;
    for (const f of FACES) {
      const nb = w.get(x + f.n[0], y + f.n[1], z + f.n[2]);
      if (nb !== AIR && nb !== BARRIER && !(nb === GLASS && b !== GLASS) && !(nb === LEAVES && b !== LEAVES) && !(FLUID.has(nb) && nb !== b) && !(nb === SPIKES && b !== SPIKES) && !(nb === LADDER && b !== LADDER) && !(nb === SHRUB && b !== SHRUB) && ![TURRET, WOOD_BARRICADE, STEEL_BARRICADE, BED, IRON_BARS, TORCH].includes(nb)) continue;
      if (f.n[1] === -1 && y === 0) continue;
      const i0 = pos.length / 3;
      let s = f.shade * tint;
      let c = base;
      if (b === GRASS && f.n[1] !== 1) c = f.n[1] === -1 ? (BLOCKS[DIRT]?.color ?? base) : [0.5, 0.45, 0.26];
      const top = (b === WATER || b === LAVA) && w.get(x, y + 1, z) === AIR ? 0.12 : b === SPIKES ? 0.55 : 0;
      for (let k = 0; k < 4; k++) {
        const cc = f.c[k]; if (!cc) continue;
        const inset = b === SHRUB ? 0.14 : b === LADDER ? 0.08 : 0;
        const height = b === SHRUB ? 0.65 : 1;
        pos.push(x + inset + cc[0] * (1 - inset * 2), y + cc[1] * height - (cc[1] === 1 ? top : 0), z + inset + cc[2] * (1 - inset * 2));
        nor.push(f.n[0], f.n[1], f.n[2]);
        col.push(c[0] * s, c[1] * s, c[2] * s);
      }
      const tile = b === GLASS ? 15 : b === STONE_BRICKS ? 16 : b === GENERATOR || b === BATTERY ? 12 : b === SOLAR_PANEL ? 16 : b === SHOCK_FENCE ? 13 : b === WIRE ? 14 : b === VENT ? 1 : b === BLAST_DOOR || b === POWER_DOOR || b === KEYPAD_DOOR ? 2 : b === CONCRETE ? 3 : b === LOG || b === BIRCH ? 4 : b === LEAVES || b === SHRUB || b === SPONGE ? 5 : b === STONE || b === ORE ? 6 : b === WATER ? 7 : b === GRASS && f.n[1] === 1 ? 8 : b === DIRT || b === SAND || (b === GRASS && f.n[1] === -1) ? 9 : b === PLANKS || b === LADDER ? 10 : b === BRICK ? 11 : 0;
      uv.push(tile / 17, 0, tile / 17, 1, (tile + 1) / 17, 1, (tile + 1) / 17, 0);
      ind.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), uv: new Float32Array(uv), ind: new Uint32Array(ind) };
}

export function raycast(w: World, o: [number, number, number], d: [number, number, number], max: number, includeFluids = false) {
  let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
  const sx = Math.sign(d[0]), sy = Math.sign(d[1]), sz = Math.sign(d[2]);
  const tdx = Math.abs(1 / d[0]), tdy = Math.abs(1 / d[1]), tdz = Math.abs(1 / d[2]);
  let tx = (sx > 0 ? x + 1 - o[0] : o[0] - x) * tdx;
  let ty = (sy > 0 ? y + 1 - o[1] : o[1] - y) * tdy;
  let tz = (sz > 0 ? z + 1 - o[2] : o[2] - z) * tdz;
  let n: [number, number, number] = [0, 0, 0];
  let t = 0;
  while (t <= max) {
    // Water around the player's eyes has no hit face: target the next cell instead.
    if (!PASSABLE.has(w.get(x, y, z)) || (includeFluids && t > 0 && FLUID.has(w.get(x, y, z))) || w.get(x, y, z) === SPIKES || w.get(x, y, z) === LADDER || w.get(x, y, z) === SHRUB || w.get(x, y, z) === BED || w.get(x, y, z) === SHOCK_FENCE || w.get(x, y, z) === TORCH) return { x, y, z, n, dist: t };
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; n = [-sx, 0, 0]; }
    else if (ty < tz) { y += sy; t = ty; ty += tdy; n = [0, -sy, 0]; }
    else { z += sz; t = tz; tz += tdz; n = [0, 0, -sz]; }
  }
  return null;
}
