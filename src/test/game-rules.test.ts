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
