import { describe, it, expect } from "vitest";
import { Game, RECIPES, DAY_LEN } from "@/game/sim";
import { LOG, PLANKS, STONE, BRICK } from "@/game/world";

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
