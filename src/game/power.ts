import { GENERATOR, WIRE, POWER_LAMP, POWER_DOOR, SHOCK_FENCE, TURRET, SOLAR_PANEL, BATTERY, type World } from "./world";

export const POWER_PARTS = new Set([GENERATOR, WIRE, POWER_LAMP, POWER_DOOR, SHOCK_FENCE, TURRET, SOLAR_PANEL, BATTERY]);
export const powerKey = (x: number, y: number, z: number) => `${x},${y},${z}`;
export function poweredNetwork(world: World, disabled: Set<string>) {
  const powered = new Set<string>();
  const queue: [number, number, number][] = [];
  for (let i = 0; i < world.data.length; i++) {
    if (world.data[i] !== GENERATOR) continue;
    const x = i % world.w, z = Math.floor(i / world.w) % world.d, y = Math.floor(i / (world.w * world.d));
    const key = powerKey(x, y, z);
    if (!disabled.has(key)) { powered.add(key); queue.push([x, y, z]); }
  }
  const neighbors: [number, number, number][] = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]; if (!cell) continue;
    for (const [dx, dy, dz] of neighbors) {
      const x = cell[0] + dx, y = cell[1] + dy, z = cell[2] + dz, key = powerKey(x, y, z);
      if (powered.has(key) || disabled.has(key) || !POWER_PARTS.has(world.get(x, y, z))) continue;
      powered.add(key); queue.push([x, y, z]);
    }
  }
  return powered;
}