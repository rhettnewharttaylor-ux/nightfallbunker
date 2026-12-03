import { describe, expect, it } from "vitest";
import { Game, RECIPES, WATER_VACUUM } from "@/game/sim";
import { AIR, LAVA, ORE, STEEL, STONE, WATER } from "@/game/world";
import { restoreGame, snapshotGame } from "@/game/saves";

function setup() {
  const g = new Game(); g.start(42); g.world.data.fill(AIR);
  g.p = { ...g.p, x: 32.5, y: 11, z: 32.5, yaw: 0, pitch: 0 };
  g.inv[WATER_VACUUM] = 1; g.equip(WATER_VACUUM);
  return g;
}

describe("water vacuum", () => {
  it("sucks up connected water immediately without consuming the tool or damaging terrain or lava", () => {
    const g = setup();
    g.world.set(32, 12, 30, WATER); g.world.set(33, 12, 30, WATER);
    g.world.set(34, 12, 30, LAVA); g.world.set(32, 11, 30, STONE);
    const edits: number[] = []; g.world.onEdit = (_x, _y, _z, b) => edits.push(b);
    const structure = g.world.structureVersion;
    g.beginPlacement(); g.placeHeld = false;
    expect(g.world.get(32, 12, 30)).toBe(AIR);
    expect(g.world.get(33, 12, 30)).toBe(AIR);
    expect(g.world.get(34, 12, 30)).toBe(LAVA);
    expect(g.world.get(32, 11, 30)).toBe(STONE);
    expect(g.count(WATER_VACUUM)).toBe(1);
    expect(edits).toEqual([AIR, AIR]);
    expect(g.world.structureVersion).toBe(structure);
  });
  it("cannot suck water through solid walls or beyond aiming reach", () => {
    const g = setup(); g.world.set(32, 12, 31, STONE); g.world.set(32, 12, 30, WATER);
    g.place(); expect(g.world.get(32, 12, 30)).toBe(WATER);
    g.world.set(32, 12, 31, AIR); g.world.set(32, 12, 30, AIR); g.world.set(32, 12, 25, WATER);
    g.place(); expect(g.world.get(32, 12, 25)).toBe(WATER);
  });
  it("limits each use to a connected 5×5×5 area, leaving separated water alone", () => {
    const g = setup();
    for (let x = 32; x <= 35; x++) g.world.set(x, 12, 30, WATER);
    g.world.set(32, 13, 31, WATER);
    g.place();
    expect(g.world.get(34, 12, 30)).toBe(AIR);
    expect(g.world.get(35, 12, 30)).toBe(WATER);
    expect(g.world.get(32, 13, 31)).toBe(WATER);
  });
  it("works underwater, but not when paused or unowned", () => {
    const g = setup(); g.world.set(32, 12, 32, WATER);
    g.paused = true; g.place(); expect(g.world.get(32, 12, 32)).toBe(WATER);
    g.paused = false; g.inv[WATER_VACUUM] = 0; g.place(); expect(g.world.get(32, 12, 32)).toBe(WATER);
    g.inv[WATER_VACUUM] = 1; g.place(); expect(g.world.get(32, 12, 32)).toBe(AIR);
  });
  it("is craftable and retains its equipped slot and drained terrain through a save", () => {
    const g = setup(); g.inv[WATER_VACUUM] = 0; g.inv[STEEL] = 2; g.inv[ORE] = 3;
    const recipe = RECIPES.find((r) => r.out === WATER_VACUUM);
    if (!recipe) throw new Error("Missing water vacuum recipe");
    g.craft(recipe); expect(g.count(WATER_VACUUM)).toBe(1);
    expect(g.count(STEEL)).toBe(0); expect(g.count(ORE)).toBe(0);
    g.world.set(32, 12, 30, WATER); g.place();
    const restored = new Game(); restoreGame(restored, snapshotGame(g));
    expect(restored.hotbar[restored.selected]).toBe(WATER_VACUUM);
    expect(restored.count(WATER_VACUUM)).toBe(1);
    expect(restored.world.get(32, 12, 30)).toBe(AIR);
  });
});