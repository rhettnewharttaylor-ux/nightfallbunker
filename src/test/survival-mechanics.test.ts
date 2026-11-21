import { describe, expect, it } from "vitest";
import { Game, HOTBAR } from "@/game/sim";
import { AIR, STONE, WATER, LADDER, DIRT } from "@/game/world";

const flat = () => {
  const g = new Game(); g.start(7);
  for (let x = 24; x < 40; x++) for (let z = 24; z < 40; z++) for (let y = 1; y < 40; y++) g.world.set(x, y, z, y <= 10 ? STONE : AIR);
  g.zombies = []; g.time = 12; g.p.x = 32.5; g.p.z = 32.5; g.p.vy = 0; g.p.health = 100;
  return g;
};
const run = (g: Game, s: number) => { for (let i = 0; i < s * 60; i++) g.step(1 / 60); };

describe("survival mechanics", () => {
  it("a short 3-block drop does no damage", () => {
    const g = flat(); g.p.y = 14; run(g, 1.5); expect(g.p.health).toBe(100);
  });
  it("a 12-block fall hurts", () => {
    const g = flat(); g.p.y = 23; run(g, 2); expect(g.p.health).toBeLessThan(90);
  });
  it("landing in water breaks the fall", () => {
    const g = flat(); for (let x = 31; x <= 33; x++) for (let z = 31; z <= 33; z++) for (let y = 11; y <= 13; y++) g.world.set(x, y, z, WATER);
    g.p.y = 26; run(g, 2.5); expect(g.p.health).toBeGreaterThanOrEqual(99);
  });
  it("breath lasts 10 seconds then you drown", () => {
    const g = flat(); for (let x = 30; x <= 34; x++) for (let z = 30; z <= 34; z++) for (let y = 11; y <= 16; y++) g.world.set(x, y, z, WATER);
    g.p.y = 11; run(g, 9); expect(g.air).toBeGreaterThan(0); expect(g.p.health).toBe(100);
    run(g, 3); expect(g.air).toBe(0); expect(g.p.health).toBeLessThan(100);
  });
  it("ladders can only be placed against a wall", () => {
    const g = flat(); g.p.x = 28.5; g.p.y = 11; g.inv[LADDER] = 3; g.selected = HOTBAR.indexOf(LADDER);
    g.target = { x: 33, y: 10, z: 33, n: [0, 1, 0] }; g.place(); expect(g.world.get(33, 11, 33)).toBe(AIR);
    g.world.set(34, 11, 33, STONE); g.place(); expect(g.world.get(33, 11, 33)).toBe(LADDER);
  });
  it("holding place keeps placing blocks", () => {
    const g = flat(); g.p.y = 11; g.inv[DIRT] = 10; g.selected = HOTBAR.indexOf(DIRT);
    g.p.pitch = -1.5; g.p.x = 28.5; g.placeHeld = true;
    let placed = 0;
    for (let i = 0; i < 60; i++) { g.target = { x: 34, y: 10 + placed, z: 34, n: [0, 1, 0] }; const before = g.count(DIRT); g.step(1 / 60); if (g.count(DIRT) < before) placed++; }
    expect(placed).toBeGreaterThanOrEqual(3);
  });
});
