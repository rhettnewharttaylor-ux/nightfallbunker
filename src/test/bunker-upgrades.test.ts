import { describe, it, expect } from "vitest";
import { Game, RECIPES, HOTBAR, BOMB } from "@/game/sim";
import { AIR, STONE, ORE, STEEL, VENT, BLAST_DOOR, CONCRETE, WATER, LAVA, SHRUB, BLOCKS } from "@/game/world";

function room() {
  const g = new Game(); g.start(42); g.world.data.fill(AIR);
  for (let x = 25; x <= 40; x++) for (let z = 25; z <= 40; z++) g.world.set(x, 10, z, STONE);
  g.p = { ...g.p, x: 32.5, y: 11, z: 32.5, pitch: 0, yaw: 0 };
  return g;
}
function advance(g: Game, seconds: number) { for (let i = 0; i < seconds * 20; i++) g.step(0.05); }

describe("bunker upgrades", () => {
  it.each([
    ["vent", VENT, 2, { [STEEL]: 1, [ORE]: 1 }],
    ["blast", BLAST_DOOR, 1, { [STEEL]: 4, [ORE]: 2 }],
    ["concrete", CONCRETE, 4, { [STONE]: 4, [ORE]: 1 }],
    ["bomb", BOMB, 1, { [STONE]: 4, [ORE]: 6 }],
  ] as const)("crafts %s from its supplies", (id, out, qty, inv) => {
    const g = room(); g.inv = { ...inv }; const r = RECIPES.find((r) => r.id === id);
    if (!r) throw new Error("Missing recipe");
    expect(g.craft(r)).toBe(true); expect(g.count(out)).toBe(qty);
    for (const [item] of r.cost) expect(g.count(item)).toBe(0);
  });
  it("blast doors place two cells for one item and block zombies only", () => {
    const g = room(); g.inv = { [BLAST_DOOR]: 1 }; g.selected = HOTBAR.indexOf(BLAST_DOOR);
    g.target = { x: 32, y: 10, z: 30, n: [0, 1, 0] }; g.place();
    expect(g.world.get(32, 11, 30)).toBe(BLAST_DOOR); expect(g.world.get(32, 12, 30)).toBe(BLAST_DOOR);
    expect(g.count(BLAST_DOOR)).toBe(0); expect(g.world.solid(32, 11, 30)).toBe(false);
    expect(g.world.solid(32, 11, 30, true)).toBe(true);
    expect(BLOCKS[BLAST_DOOR]?.hp).toBe(90);
  });
  it("blocked door headroom rejects the entire placement", () => {
    const g = room(); g.inv = { [BLAST_DOOR]: 1 }; g.selected = HOTBAR.indexOf(BLAST_DOOR);
    g.world.set(32, 12, 30, STONE); g.target = { x: 32, y: 10, z: 30, n: [0, 1, 0] }; g.place();
    expect(g.world.get(32, 11, 30)).toBe(AIR); expect(g.count(BLAST_DOOR)).toBe(1);
  });
  it("room excavation clears a three-wide, three-high face", () => {
    const g = room(); g.digMode = "room";
    for (let x = 31; x <= 33; x++) for (let y = 11; y <= 13; y++) g.world.set(x, y, 31, STONE);
    g.mouseL = true; advance(g, 14.6); g.mouseL = false;
    expect(g.count(STONE)).toBe(9);
    for (let x = 31; x <= 33; x++) for (let y = 11; y <= 13; y++) expect(g.world.get(x, y, 31)).toBe(AIR);
  });
  it("wall building consumes exactly nine blocks", () => {
    const g = room(); g.buildMode = "wall"; g.inv = { [CONCRETE]: 9 }; g.selected = HOTBAR.indexOf(CONCRETE);
    g.target = { x: 32, y: 10, z: 30, n: [0, 1, 0] }; g.place();
    expect(g.count(CONCRETE)).toBe(0);
    for (let x = 31; x <= 33; x++) for (let y = 11; y <= 13; y++) expect(g.world.get(x, y, 30)).toBe(CONCRETE);
  });
  it("3141 unlocks local cheats, but other codes do not", () => {
    const g = room(); expect(g.unlockSandbox("1234")).toBe(false); expect(g.setCheat("infinite", true)).toBe(false);
    expect(g.unlockSandbox("3141")).toBe(true); expect(g.setCheat("infinite", true)).toBe(true);
    expect(g.count(CONCRETE)).toBe(Infinity); g.add(CONCRETE, -100000); expect(g.count(CONCRETE)).toBe(Infinity);
    g.setCheat("invincible", true); g.p.health = 1; g.step(0.05); expect(g.p.health).toBe(100);
    g.start(42); expect(g.sandbox).toBe(false); expect(g.infinite).toBe(false);
  });
  it("bombs wait three seconds, clear a four-block radius, and preserve the bottom and fluids", () => {
    const g = room(); g.inv = { [BOMB]: 1 }; g.selected = HOTBAR.indexOf(BOMB);
    g.world.set(32, 12, 30, STONE); g.world.set(32, 12, 34, STONE); g.world.set(32, 12, 35, STONE);
    g.world.set(33, 11, 30, WATER); g.world.set(31, 11, 30, LAVA); g.world.set(32, 0, 30, STONE);
    g.target = { x: 32, y: 10, z: 30, n: [0, 1, 0] }; g.place();
    expect(g.count(BOMB)).toBe(0); advance(g, 2.9); expect(g.world.get(32, 12, 30)).toBe(STONE);
    advance(g, 0.2); expect(g.world.get(32, 12, 30)).toBe(AIR);
    expect(g.world.get(32, 12, 35)).toBe(STONE); expect(g.world.get(33, 11, 30)).toBe(WATER);
    expect(g.world.get(31, 11, 30)).toBe(LAVA); expect(g.world.get(32, 0, 30)).toBe(STONE); expect(g.bombs).toHaveLength(0);
  });
  it("the nearby bunker can be entered on foot and has a buried room", () => {
    const g = new Game(); g.start(42); const b = g.world.bunkers[0]; if (!b) throw new Error("No bunker");
    g.p.x = b.entrance[0]; g.p.y = b.entrance[1]; g.p.z = b.entrance[2]; g.p.yaw = Math.PI;
    g.keys.add("KeyW"); advance(g, 2.1); g.keys.clear();
    expect(g.p.z).toBeGreaterThan(b.z + 1); expect(g.p.y).toBeLessThan(b.entrance[1] - 3);
    expect(g.world.get(b.x + 3, b.y + 1, b.z + 3)).toBe(AIR);
    expect(g.world.get(b.x + 3, b.y + 3, b.z + 3)).toBe(CONCRETE);
  });
  it("maps contain shrubs and hidden bunkers", () => {
    const g = new Game(); g.start(42); expect(g.world.data.includes(SHRUB)).toBe(true);
    expect(g.world.bunkers.some((b) => b.hidden)).toBe(true);
    expect(g.world.solid(1, 20, 1)).toBe(false);
    g.world.set(1, 20, 1, VENT); expect(g.world.solid(1, 20, 1, true)).toBe(true);
  });
});