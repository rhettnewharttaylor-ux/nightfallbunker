import { AIR, BED, WATER, LAVA, SHRUB, LADDER, SPIKES, SHOCK_FENCE, TURRET, WOOD_BARRICADE, STEEL_BARRICADE, World } from './world';

export const TURRET_RANGE = 14, TURRET_DAMAGE = 24, TURRET_INTERVAL = 0.6;
export const SLEEP_SAFE_RADIUS = 16;
export const hordeQuota = (day: number) => Math.min(100, 3 + day * 2 + Math.floor(day / 4) * 3);
export const hordeSpeed = (day: number) => 2 + Math.min(day, 12) * 0.15;

/** Firing slits admit projectiles, but never bodies. */
export function clearShot(world: World, from: [number, number, number], to: [number, number, number]) {
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const steps = Math.ceil(distance * 8);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.floor(from[0] + (to[0] - from[0]) * t), y = Math.floor(from[1] + (to[1] - from[1]) * t), z = Math.floor(from[2] + (to[2] - from[2]) * t);
    const b = world.get(x, y, z);
    if (b === TURRET && x === Math.floor(from[0]) && y === Math.floor(from[1]) && z === Math.floor(from[2])) continue;
    if (b === WOOD_BARRICADE || b === STEEL_BARRICADE) continue;
    if (world.solid(x, y, z, true)) return false;
  }
  return true;
}

/** Flood the room; any path to open air outside a compact enclosure is unsafe. */
export function enclosedRoom(world: World, x: number, y: number, z: number) {
  const walkable = new Set([AIR, BED, SHRUB, LADDER, SPIKES, SHOCK_FENCE]);
  const queue: [number, number, number][] = [[Math.floor(x), Math.floor(y), Math.floor(z)]];
  const seen = new Set<string>();
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]; if (!cell) continue;
    const [cx, cy, cz] = cell, key = `${cx},${cy},${cz}`;
    if (seen.has(key)) continue;
    if (!world.inBounds(cx, cy, cz)) return false;
    const b = world.get(cx, cy, cz);
    if (b === WATER || b === LAVA) return false;
    if (!walkable.has(b)) continue;
    seen.add(key);
    if (seen.size > 512) return false;
    for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const) queue.push([cx + dx, cy + dy, cz + dz]);
  }
  return seen.size > 0;
}