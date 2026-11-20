import { describe, it, expect } from "vitest";
import { Game, RECIPES, DAY_LEN, HOTBAR, BOMB } from "@/game/sim";
import { LOG, PLANKS, STONE, BRICK, AIR, LADDER, DOOR, WATER, LAVA, SPIKES, VENT, BLAST_DOOR, CONCRETE, STEEL, ORE, SHRUB, BLOCKS } from "@/game/world";

describe("game rules", () => {
  it("1 log crafts 4 planks", () => {
    const g = new Game(); g.start(1); g.inv = { [LOG]: 1 };
    g.craft(RECIPES.find((r) => r.id === "planks")!);
    expect(g.count(PLANKS)).toBe(4); expect(g.count(LOG)).toBe(0);
  });
  it("2 stone crafts 1 brick", () => {
    const g = new Game(); g.start(1); g.inv = { [STONE]: 3 };
    g.craft(RECIPES.find((r) => r.id === "brick")!);
    expect(g.count(BRICK)).toBe(1); expect(g.count(STONE)).toBe(1);
  });
  it("night 1 spawns 5 zombies", () => {
    const g = new Game(); g.start(1); g.time = DAY_LEN - 0.01;
    for (let i = 0; i < 1500; i++) { g.step(0.05); g.p.health = 100; }
    expect(g.spawnQuota).toBe(5); expect(g.spawnedThisNight).toBe(5);
  });
});

describe("underground bunker access", () => {
  function room() {
    const g = new Game(); g.start(42); g.world.data.fill(AIR);
    for (let x = 30; x <= 34; x++) for (let z = 28; z <= 34; z++) g.world.set(x, 10, z, STONE);
    g.p = { ...g.p, x: 32.5, y: 11, z: 32.5, pitch: 0, yaw: 0 };
    return g;
  }
  function advance(g: Game, seconds: number) { for (let i = 0; i < seconds * 20; i++) g.step(0.05); }

  it("wall mining clears a two-block-tall entrance and lets the player walk inside", () => {
    const g = room();
    for (let y = 11; y <= 14; y++) g.world.set(32, y, 31, STONE);
    g.mouseL = true; advance(g, 3.3); g.mouseL = false;
    expect(g.world.get(32, 11, 31)).toBe(AIR);
    expect(g.world.get(32, 12, 31)).toBe(AIR);
    expect(g.world.get(32, 13, 31)).toBe(STONE);
    expect(g.count(STONE)).toBe(2);
    g.keys.add("KeyW"); advance(g, 0.4);
    expect(g.p.z).toBeLessThan(31);
    expect(g.p.y).toBe(11);
  });

  it("mining both wall blocks charges their full hardness", () => {
    const g = room(); g.world.set(32, 11, 31, STONE); g.world.set(32, 12, 31, STONE);
    g.mouseL = true; advance(g, 1.7);
    expect(g.world.get(32, 11, 31)).toBe(STONE);
    expect(g.world.get(32, 12, 31)).toBe(STONE);
    expect(g.count(STONE)).toBe(0);
  });

  it("a one-block-wide shaft lets the player dig and fall underground", () => {
    const g = new Game(); g.start(42); const surface = g.p.y;
    g.p.pitch = -1.5; g.mouseL = true; advance(g, 7); g.mouseL = false;
    expect(g.p.y).toBeLessThan(surface - 4);
    expect(g.p.x).toBe(32.5); expect(g.p.z).toBe(32.5);
  });

  it("ladders hold the player still and allow climbing out of a shaft", () => {
    const g = room();
    for (let y = 11; y < 16; y++) g.world.set(32, y, 32, LADDER);
    advance(g, 1); expect(g.p.y).toBeCloseTo(11);
    g.keys.add("Space"); advance(g, 1);
    expect(g.p.y).toBeCloseTo(14.5);
    g.keys.clear(); advance(g, 0.5); expect(g.p.y).toBeCloseTo(14.5);
  });

  it("touch movement can climb both up and down a ladder", () => {
    const g = room();
    for (let y = 11; y < 18; y++) {
      g.world.set(32, y, 32, LADDER);
      g.world.set(32, y, 31, STONE); g.world.set(32, y, 33, STONE);
    }
    g.stick.y = 1; advance(g, 1); expect(g.p.y).toBeCloseTo(14.5);
    g.stick.y = -1; advance(g, 1); expect(g.p.y).toBeCloseTo(11.5);
  });

  it("starting another world clears old digging and movement input", () => {
    const g = room(); g.keys.add("KeyW"); g.mouseL = true; g.jumpHeld = true;
    g.stick = { x: 1, y: 1 }; g.target = { x: 32, y: 10, z: 32, n: [0, 1, 0] };
    g.mining = { key: "old", t: 1, need: 2 }; g.start(42);
    expect(g.keys.size).toBe(0); expect(g.mouseL).toBe(false); expect(g.jumpHeld).toBe(false);
    expect(g.stick).toEqual({ x: 0, y: 0 }); expect(g.target).toBeNull(); expect(g.mining.t).toBe(0);
  });

  it("a placed bunker door consumes inventory and is passable to the player only", () => {
    const g = room(); g.inv = { [DOOR]: 1 }; g.selected = 6;
    g.target = { x: 32, y: 10, z: 31, n: [0, 1, 0] }; g.place();
    expect(g.world.get(32, 11, 31)).toBe(DOOR); expect(g.count(DOOR)).toBe(0);
    expect(g.world.solid(32, 11, 31, true)).toBe(true);
    g.keys.add("KeyW"); advance(g, 0.4); expect(g.p.z).toBeLessThan(31);
  });

  it("placing a block inside the player is rejected without consuming inventory", () => {
    const g = room(); g.inv = { [PLANKS]: 1 }; g.selected = 1;
    g.target = { x: 32, y: 10, z: 32, n: [0, 1, 0] }; g.place();
    expect(g.world.get(32, 11, 32)).toBe(AIR); expect(g.count(PLANKS)).toBe(1);
  });

  it("the player can swim upward in water", () => {
    const g = room(); for (let y = 11; y < 16; y++) g.world.set(32, y, 32, WATER);
    g.keys.add("Space"); advance(g, 0.5); expect(g.p.y).toBeGreaterThan(12);
    expect(g.p.health).toBe(100);
  });

  it("lava damages the player while spike traps damage zombies", () => {
    const g = room(); g.time = g.dayLen + 1; g.world.set(32, 11, 32, LAVA);
    advance(g, 1); expect(g.p.health).toBeCloseTo(70);
    g.world.set(30, 11, 30, SPIKES);
    g.zombies = [{ id: 1, x: 30.5, y: 11, z: 30.5, vy: 0, hp: 100, cd: 0, breakT: 0, ground: true, hurt: 0, yaw: 0 }];
    g.step(0.05); expect(g.zombies[0]?.hp).toBeCloseTo(98.5);
  });
});

describe("bunker parts", () => {
  it("bunker door blocks zombies but not the player", async () => {
    const { DOOR } = await import("@/game/world");
    const g = new Game(); g.start(1); g.world.set(5, 20, 5, DOOR);
    expect(g.world.solid(5, 20, 5, true)).toBe(true);
    expect(g.world.solid(5, 20, 5, false)).toBe(false);
  });
});

import { World as W2, SEA as SEA2, STONE as ST, ORE as OR, LADDER as LD, PASSABLE as PS } from "@/game/world";
import { RECIPES as RC } from "@/game/sim";
describe("underground depth", () => {
  it("spawn has at least 15 blocks of diggable ground below", () => {
    const w = new W2(); w.generate(42);
    const s = w.surface(32, 32);
    expect(s).toBeGreaterThanOrEqual(SEA2);
    let solid = 0; for (let y = 3; y < s; y++) if ([ST, OR, 1, 2, 12].includes(w.get(32, y, 32))) solid++;
    expect(solid).toBeGreaterThanOrEqual(15);
  });
  it("ladders are craftable and walk-through", () => {
    expect(RC.find((r) => r.out === LD)).toBeTruthy();
    expect(PS.has(LD)).toBe(true);
  });
});

import { describe as d2, it as i2, expect as e2 } from "vitest";
import { Game as G2 } from "@/game/sim";
d2("world settings", () => {
  i2("large map is 128 wide and same seed gives same world", () => {
    const a = new G2(); a.start("bunker", { size: "large" });
    const b = new G2(); b.start("bunker", { size: "large" });
    e2(a.world.w).toBe(128);
    e2(a.world.data).toEqual(b.world.data);
  });
  i2("long day lasts 280s", () => {
    const g = new G2(); g.start(3, { dayLen: 280 }); g.time = 200;
    e2(g.isNight).toBe(false);
  });
  i2("every seed has underground bunkers and a hidden bunker", () => {
    for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const g = new G2(); g.start(s);
      e2(g.world.bunkers.length).toBeGreaterThanOrEqual(2);
      e2(g.world.bunkers.some((b) => b.hidden)).toBe(true);
      e2(g.world.data.includes(CONCRETE)).toBe(true);
    }
  });
});
