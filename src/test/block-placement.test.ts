import { describe, expect, it } from "vitest";
import { Game } from "@/game/sim";
import { AIR, PLANKS, STONE, WATER, raycast } from "@/game/world";

describe("block placement targeting", () => {
  it("a quick press places immediately without waiting for a simulation frame", () => {
    const game = new Game(); game.start(42); game.world.data.fill(AIR);
    game.p = { ...game.p, x: 32.5, y: 11, z: 32.5, yaw: 0, pitch: 0 };
    game.world.set(32, 12, 30, STONE);
    game.target = { x: 32, y: 12, z: 30, n: [0, 0, 1] };
    game.inv[PLANKS] = 2; game.equip(PLANKS);
    game.beginPlacement(); game.placeHeld = false;
    expect(game.world.get(32, 12, 31)).toBe(PLANKS);
    expect(game.count(PLANKS)).toBe(1);
  });
  it("places an owned block on a wall when water fills the player's eye cell", () => {
    const game = new Game(); game.start(42); game.world.data.fill(AIR);
    game.p = { ...game.p, x: 32.5, y: 11, z: 32.5, yaw: 0, pitch: 0 };
    game.world.set(32, 12, 32, WATER); game.world.set(32, 12, 31, WATER); game.world.set(32, 12, 30, STONE);
    game.inv[PLANKS] = 2; game.equip(PLANKS);
    const target = raycast(game.world, game.eye(), game.look(), 5.5, true);
    if (!target) throw new Error("Missing underwater target");
    expect(target.n).toEqual([0, 0, 1]);
    game.target = target; game.place();
    expect(game.world.get(32, 12, 31)).toBe(PLANKS);
    expect(game.count(PLANKS)).toBe(1);
    expect(game.world.get(32, 12, 32)).toBe(WATER);
  });
});