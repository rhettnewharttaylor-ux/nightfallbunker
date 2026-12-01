import { describe, expect, it } from "vitest";
import { Game } from "@/game/sim";
import { AIR, H, SEA, STONE, WATER, WATER_REACH, RIVER_MIN_DEPTH, World, riverCenter, riverRadius, setMapSize } from "@/game/world";
import { restoreGame, snapshotGame } from "@/game/saves";

const runWater = (world: World, seconds = 4) => { for (let i = 0; i < seconds * 10; i++) world.stepWater(0.15); };
const basin = () => {
  setMapSize(64); const world = new World();
  for (let x = 1; x < 63; x++) for (let z = 1; z < 63; z++) world.set(x, 5, z, STONE);
  return world;
};

describe("deep flowing rivers", () => {
  it("has an unbroken deep river from one map edge to the other", () => {
    for (const seed of [7, 42, 3141]) {
      const game = new Game(); game.start(seed);
      for (let z = 0; z < game.world.d; z++) {
        const x = Math.floor(riverCenter(z, game.world.w, seed));
        expect(game.world.get(x, SEA - 1, z)).toBe(WATER);
        expect(game.world.get(x, SEA - 6, z)).toBe(WATER);
      }
      expect(game.world.get(32, SEA, 32)).not.toBe(WATER);
    }
  });
  it("fills a removed shore block without overwriting the rest of the bank", () => {
    const world = basin();
    world.set(20, 6, 20, WATER); world.set(21, 6, 20, STONE); world.set(22, 6, 20, STONE);
    runWater(world); world.set(21, 6, 20, AIR); runWater(world);
    expect(world.get(21, 6, 20)).toBe(WATER);
    expect(world.get(22, 6, 20)).toBe(STONE);
  });
  it("generates one broad winding waterway with a ten-block-deep central channel", () => {
    for (const size of ["small", "colossal"] as const) {
      const game = new Game(); game.start(42, { size });
      const centers: number[] = [];
      for (let z = 0; z < game.world.d; z++) {
        const center = riverCenter(z, game.world.w, 42); centers.push(center);
        const wet: number[] = [];
        for (let x = 0; x < game.world.w; x++) if (game.world.get(x, SEA - 1, z) === WATER) wet.push(x);
        expect(wet.length).toBeGreaterThanOrEqual(16);
        const first = wet[0], last = wet[wet.length - 1];
        if (first === undefined || last === undefined) throw new Error("Missing river");
        expect(last - first + 1).toBe(wet.length);
        expect(wet.length).toBeLessThanOrEqual(Math.ceil(riverRadius(game.world.w) * 2));
        for (let y = SEA - RIVER_MIN_DEPTH; y < SEA; y++) expect(game.world.get(Math.floor(center), y, z)).toBe(WATER);
      }
      expect(Math.max(...centers) - Math.min(...centers)).toBeGreaterThan(game.world.w * 0.08);
    }
    setMapSize(64);
  });
  it("flows down a dug bank, but never climbs above its source", () => {
    const world = basin(); world.set(20, 8, 20, WATER); runWater(world);
    expect(world.get(20, 7, 20)).toBe(WATER);
    expect(world.get(20, 6, 20)).toBe(WATER);
    expect(world.get(20, 9, 20)).toBe(AIR);
  });
  it("limits horizontal spreading instead of flooding the entire map", () => {
    const world = basin(); world.set(20, 6, 20, WATER); runWater(world, 20);
    expect(world.get(20 + WATER_REACH, 6, 20)).toBe(WATER);
    expect(world.get(20 + WATER_REACH + 1, 6, 20)).toBe(AIR);
  });
  it("spawns swimming fish that move while staying inside water", () => {
    const game = new Game(); game.start(42);
    expect(game.fish.length).toBeGreaterThan(0);
    const first = game.fish[0]; if (!first) throw new Error("No fish");
    const before = [first.x, first.y, first.z];
    for (let i = 0; i < 60; i++) game.updateFish(1 / 60);
    expect([first.x, first.y, first.z]).not.toEqual(before);
    for (const fish of game.fish) expect(game.world.get(Math.floor(fish.x), Math.floor(fish.y), Math.floor(fish.z))).toBe(WATER);
  });
  it("saves fish and spreading-water levels and supports older saves", () => {
    const game = new Game(); game.start(42); game.world.set(50, 24, 50, WATER); runWater(game.world);
    const saved = snapshotGame(game), restored = new Game(); restoreGame(restored, saved);
    expect(restored.fish).toEqual(game.fish);
    expect([...restored.world.waterLevels]).toEqual([...game.world.waterLevels]);
    const { fish, waterFlow, ...legacy } = saved; restoreGame(restored, legacy);
    expect(restored.fish.length).toBeGreaterThan(0);
    expect(restored.world.data.length).toBe(64 * 64 * H);
  });
  it("water changes only nearby terrain chunks, not the power graph", () => {
    const world = basin(); world.invalidateMeshes();
    const far = world.chunkVersions.get("3,3"), structures = world.structureVersion;
    world.set(8, 6, 8, WATER); runWater(world);
    expect(world.chunkVersions.get("3,3")).toBe(far);
    expect(world.structureVersion).toBe(structures);
  });
});