import { describe, expect, it } from "vitest";
import { Game, RECIPES, type Zombie } from "@/game/sim";
import { AIR, BED, CONCRETE, GENERATOR, ORE, PLANKS, STEEL, STEEL_BARRICADE, TURRET, WIRE, WOOD_BARRICADE } from "@/game/world";
import { clearShot, hordeQuota, hordeSpeed } from "@/game/defense";
import { restoreGame, snapshotGame } from "@/game/saves";

function arena() {
  const g = new Game(); g.start(7);
  g.world.data.fill(AIR); g.world.bunkers = []; g.world.version++;
  for (let x = 0; x < 64; x++) for (let z = 0; z < 64; z++) g.world.set(x, 10, z, CONCRETE);
  g.p.x = 32.5; g.p.y = 11; g.p.z = 32.5; g.p.ground = true;
  g.zombies = []; g.animals = [];
  return g;
}
function zombie(g: Game, x = 36.5) {
  const z: Zombie = { id: 999, x, y: 11, z: 32.5, hp: 100, vy: 0, cd: 0, breakT: 0, ground: true, hurt: 0, yaw: 0 };
  g.zombies.push(z); return z;
}
function seal(g: Game) {
  for (let x = 30; x <= 34; x++) for (let z = 30; z <= 34; z++) for (let y = 11; y <= 14; y++) {
    if (x === 30 || x === 34 || z === 30 || z === 34 || y === 14) g.world.set(x, y, z, CONCRETE);
  }
  g.world.set(31, 11, 32, BED); g.time = g.dayLen + 1;
}

describe("bunker defenses", () => {
  it.each([STEEL, STEEL_BARRICADE])("steel defense %s cannot be broken through by any zombie kind", (block) => {
    for (const kind of ["walker", "runner", "brute"] as const) {
      const g = arena(); g.time = g.dayLen + 1; g.spawnQuota = 0; g.invincible = true;
      for (let z = 0; z < 64; z++) for (let y = 11; y <= 14; y++) g.world.set(34, y, z, block);
      const attacker = zombie(g, 35.5); attacker.kind = kind; attacker.breakT = 999;
      for (let i = 0; i < 600; i++) g.step(0.05);
      expect(g.zombies).toContain(attacker);
      expect(attacker.x).toBeGreaterThanOrEqual(35.3);
      for (let z = 0; z < 64; z++) for (let y = 11; y <= 14; y++) expect(g.world.get(34, y, z)).toBe(block);
      expect(g.world.solid(34, 11, 32, true)).toBe(true);
    }
  });
  it("later nights increase horde size and movement speed, with a bounded quota", () => {
    expect(hordeQuota(1)).toBe(5); expect(hordeQuota(4)).toBe(14);
    expect(hordeQuota(100)).toBe(100);
    expect(hordeSpeed(4)).toBeGreaterThan(hordeSpeed(1));
  });
  it("warns at dusk once and starts the escalating horde at nightfall", () => {
    const g = arena(); g.time = g.dayLen - 15.01; g.step(0.02); g.step(0.02);
    expect(g.events.filter((e) => e === "siren")).toHaveLength(1);
    g.day = 4; g.time = g.dayLen - 0.01; g.step(0.02);
    expect(g.spawnQuota).toBe(14); expect(g.events).toContain("night");
  });
  it("a turret fires only with power, deals damage, and waits between shots", () => {
    const g = arena(); g.world.set(32, 11, 32, TURRET); const z = zombie(g);
    g.updatePower(); g.updateTurrets(0.01); expect(z.hp).toBe(100);
    g.world.set(31, 11, 32, WIRE); g.world.set(30, 11, 32, GENERATOR);
    g.updatePower(); g.updateTurrets(0.01); expect(z.hp).toBe(76);
    g.updateTurrets(0.3); expect(z.hp).toBe(76);
    g.updateTurrets(0.3); expect(z.hp).toBe(52); expect(g.shots).toHaveLength(2);
    g.world.set(31, 11, 32, AIR); g.updatePower(); g.updateTurrets(1); expect(z.hp).toBe(52);
  });
  it("turrets cannot shoot beyond range or through concrete", () => {
    const g = arena(); g.world.set(32, 11, 32, TURRET); g.world.set(31, 11, 32, GENERATOR);
    const z = zombie(g, 48.5); g.updatePower(); g.updateTurrets(1); expect(z.hp).toBe(100);
    z.x = 36.5; g.world.set(34, 11, 32, CONCRETE); g.updatePower(); g.updateTurrets(1); expect(z.hp).toBe(100);
  });
  it.each([WOOD_BARRICADE, STEEL_BARRICADE])("barricade %s blocks bodies but permits a shot through its slit", (block) => {
    const g = arena(); g.world.set(34, 11, 32, block);
    expect(g.world.solid(34, 11, 32)).toBe(true);
    expect(g.world.solid(34, 11, 32, true)).toBe(true);
    expect(clearShot(g.world, [32.5, 11.65, 32.5], [36.5, 11.9, 32.5])).toBe(true);
  });
  it("sleep advances to dawn only with a nearby cot in a sealed room", () => {
    const g = arena(); seal(g);
    expect(g.sleep()).toBe(true); expect(g.isNight).toBe(false); expect(g.day).toBe(2);
    expect(g.nightsSurvived).toBe(1); expect(g.time).toBe(g.cycle);
  });
  it("an open bunker prevents sleeping", () => {
    const g = arena(); seal(g); g.world.set(30, 12, 32, AIR);
    expect(g.sleep()).toBe(false); expect(g.day).toBe(1);
  });
  it("nearby zombies prevent sleeping", () => {
    const g = arena(); seal(g); zombie(g);
    expect(g.sleep()).toBe(false); expect(g.isNight).toBe(true);
  });
  it("sleep needs nightfall and a nearby cot", () => {
    const g = arena(); seal(g); g.time = 12; expect(g.sleep()).toBe(false);
    g.time = g.dayLen + 1; g.world.set(31, 11, 32, AIR); expect(g.sleep()).toBe(false);
  });
  it.each([TURRET, WOOD_BARRICADE, STEEL_BARRICADE, BED])("defense part %s can be crafted and assigned on all controls", (block) => {
    const g = arena(), recipe = RECIPES.find((r) => r.out === block);
    expect(recipe).toBeDefined(); if (!recipe) return;
    g.inv = { [STEEL]: 10, [ORE]: 10, [PLANKS]: 10, 5: 10 };
    expect(g.craft(recipe)).toBe(true); expect(g.count(block)).toBe(recipe.qty);
    expect(g.equip(block, 9)).toBe(true); expect(g.hotbar[9]).toBe(block);
  });
  it("saved worlds restore the new parts and their power without losing terrain", () => {
    const g = arena(); g.world.set(32, 11, 32, TURRET); g.world.set(31, 11, 32, GENERATOR);
    g.world.set(33, 11, 32, BED); g.world.set(34, 11, 32, STEEL_BARRICADE); g.equip(TURRET, 9);
    const restored = new Game(); restoreGame(restored, snapshotGame(g));
    expect(restored.world.get(32, 11, 32)).toBe(TURRET); expect(restored.hotbar[9]).toBe(TURRET);
    expect(restored.powered.has("32,11,32")).toBe(true); expect(restored.defenseParts).toHaveLength(3);
  });
});