import { describe, expect, it } from "vitest";
import { Game } from "@/game/sim";
import { AIR, GENERATOR, POWER_DOOR, POWER_LAMP, WIRE } from "@/game/world";
import { poweredNetwork, powerKey } from "@/game/power";

describe("electricity", () => {
  it("opens a powered door only when wired to a generator", () => {
    const g = new Game(); g.start(5);
    for (let x = 2; x <= 4; x++) g.world.set(x, 50, 2, AIR);
    g.world.set(2, 50, 2, GENERATOR); g.world.set(4, 50, 2, POWER_DOOR);
    g.updatePower(); expect(g.world.solid(4, 50, 2)).toBe(true);
    g.world.set(3, 50, 2, WIRE); g.updatePower();
    expect(g.world.solid(4, 50, 2)).toBe(false);
    expect(g.world.solid(4, 50, 2, true)).toBe(true);
  });
  it("creative worlds start with unlimited blocks and no damage", () => {
    const g = new Game(); g.start(5, { creative: true });
    expect(g.infinite && g.invincible && g.instantDig).toBe(true);
    const n = new Game(); n.start(5); expect(n.invincible).toBe(false);
  });
  it("deep bunkers come with working emergency lights", () => {
    const g = new Game(); g.start(5);
    const b = g.world.bunkers.find((x) => x.variant === "deep"); expect(b).toBeDefined(); if (!b) return;
    const floor = b.y - 1;
    expect(g.world.get(b.x + 6, floor + 3, b.z + 6)).toBe(POWER_LAMP);
    expect(poweredNetwork(g.world, new Set()).has(powerKey(b.x + 6, floor + 3, b.z + 6))).toBe(true);
  });
});
