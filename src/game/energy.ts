import { AIR, BATTERY, GENERATOR, H, LAVA, LOG, BIRCH, PLANKS, POWER_DOOR, POWER_LAMP, SHOCK_FENCE, SOLAR_PANEL, TURRET, type World } from './world';
import { POWER_PARTS, powerKey } from './power';

export const BATTERY_CAPACITY = 180;
export const FUEL_SECONDS: Record<number, number> = { [LOG]: 60, [BIRCH]: 60, [PLANKS]: 30, [LAVA]: 120 };
export type DeviceEnergy = { fuel: number; charge: number };
type Circuit = { keys: string[]; generators: string[]; solar: string[]; batteries: string[]; demand: number };
const consumers = new Set([POWER_DOOR, POWER_LAMP, SHOCK_FENCE, TURRET]);
const directions = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const;

/** Cached circuits; only stored fuel/charge and sunlight change during simulation. */
export class EnergySystem {
  devices: Record<string, DeviceEnergy> = {};
  private circuits: Circuit[] = [];
  private exposed = new Set<string>();
  private version = -1;

  rebuild(world: World) {
    if (this.version === world.structureVersion) return;
    this.version = world.structureVersion; this.circuits = []; this.exposed.clear();
    const seen = new Set<string>(), retained = new Set<string>();
    for (let i = 0; i < world.data.length; i++) {
      const block = world.data[i];
      if (block === undefined || !POWER_PARTS.has(block)) continue;
      const x = i % world.w, z = Math.floor(i / world.w) % world.d, y = Math.floor(i / (world.w * world.d));
      if (seen.has(powerKey(x, y, z))) continue;
      const circuit: Circuit = { keys: [], generators: [], solar: [], batteries: [], demand: 0 };
      const queue: [number, number, number][] = [[x,y,z]];
      for (let q = 0; q < queue.length; q++) {
        const cell = queue[q]; if (!cell) continue;
        const [cx, cy, cz] = cell, key = powerKey(cx, cy, cz), part = world.get(cx, cy, cz);
        if (seen.has(key) || !POWER_PARTS.has(part)) continue;
        seen.add(key); circuit.keys.push(key);
        if (consumers.has(part)) circuit.demand++;
        if (part === GENERATOR || part === BATTERY) {
          retained.add(key); this.devices[key] ??= { fuel: 0, charge: 0 };
          (part === GENERATOR ? circuit.generators : circuit.batteries).push(key);
        }
        if (part === SOLAR_PANEL) {
          circuit.solar.push(key);
          let clear = true;
          for (let sy = cy + 1; sy < H; sy++) if (world.get(cx, sy, cz) !== AIR) { clear = false; break; }
          if (clear) this.exposed.add(key);
        }
        for (const [dx,dy,dz] of directions) if (world.inBounds(cx+dx,cy+dy,cz+dz)) queue.push([cx+dx,cy+dy,cz+dz]);
      }
      this.circuits.push(circuit);
    }
    for (const key of Object.keys(this.devices)) if (!retained.has(key)) delete this.devices[key];
  }

  step(dt: number, night: boolean, unlimited: boolean) {
    const powered = new Set<string>();
    for (const c of this.circuits) {
      const gens = c.generators.filter((key) => unlimited || (this.devices[key]?.fuel ?? 0) > 0);
      let supply = gens.reduce((n, key) => n + (unlimited || dt === 0 ? 4 : 4 * Math.min(1, (this.devices[key]?.fuel ?? 0) / dt)), 0);
      if (!night) supply += c.solar.filter((key) => this.exposed.has(key)).length * 4;
      const batterySupply = c.batteries.reduce((n, key) => n + Math.min(4, (this.devices[key]?.charge ?? 0) / (dt || 0.05)), 0);
      if (supply + batterySupply < c.demand || supply + batterySupply === 0) continue;
      for (const key of c.keys) powered.add(key);
      if (dt === 0) continue;
      let balance = (supply - c.demand) * dt;
      for (const key of c.batteries) {
        const device = this.devices[key]; if (!device) continue;
        if (balance >= 0) { const stored = Math.min(BATTERY_CAPACITY - device.charge, balance, 4 * dt); device.charge += stored; balance -= stored; }
        else { const taken = Math.min(device.charge, -balance, 4 * dt); device.charge -= taken; balance += taken; }
      }
      const needsFuel = c.demand > 0 || c.batteries.some((key) => (this.devices[key]?.charge ?? 0) < BATTERY_CAPACITY);
      if (!unlimited && needsFuel) for (const key of gens) {
        const device = this.devices[key]; if (device) device.fuel = Math.max(0, device.fuel - dt);
      }
    }
    return powered;
  }
}