import { describe, expect, it } from "vitest";
import { Game, BOMB } from "@/game/sim";
import { AIR, STONE, PLANKS } from "@/game/world";
import { restoreGame, snapshotGame, snapshotSchema } from "@/game/saves";

describe("persistent worlds", () => {
  it("restores terrain, health, supplies, bunkers, and all ten quick slots", () => {
    const game = new Game(); game.start(42, { dayLen: 280 });
    game.world.set(5, 10, 5, AIR); game.world.set(6, 10, 5, STONE);
    game.p.health = 73; game.inv[PLANKS] = 29; game.equip(BOMB, 9);
    game.day = 4; game.kills = 7;
    const saved = snapshotGame(game);
    const restored = new Game(); restoreGame(restored, JSON.parse(JSON.stringify(saved)));
    expect(restored.world.data).toEqual(game.world.data);
    expect(restored.world.bunkers).toEqual(game.world.bunkers);
    expect(restored.p.health).toBe(73); expect(restored.count(PLANKS)).toBe(29);
    expect(restored.hotbar).toHaveLength(10); expect(restored.hotbar[9]).toBe(BOMB);
    expect(restored.selected).toBe(9); expect(restored.dayLen).toBe(280);
    expect(restored.day).toBe(4); expect(restored.kills).toBe(7);
  });
  it("saves the full unsigned seed range used by text-based worlds", () => {
    const game = new Game(); game.start(0xffffffff);
    const saved = snapshotGame(game);
    expect(saved.seed).toBe(4294967295);
    const restored = new Game(); restoreGame(restored, saved);
    expect(restored.seed).toBe(4294967295);
  });
  it("rejects incomplete terrain before modifying the current game", () => {
    const game = new Game(); game.start(8);
    const saved = snapshotGame(game); saved.blocks = [[STONE, 1]];
    expect(snapshotSchema.safeParse(saved).success).toBe(false);
    expect(() => restoreGame(game, saved)).toThrow();
    expect(game.seed).toBe(8);
  });
  it("restoring clears held input so a saved world cannot mine or move by itself", () => {
    const game = new Game(); game.start(42); const saved = snapshotGame(game);
    game.keys.add("KeyW"); game.placeHeld = true; game.mouseL = true;
    game.stick = { x: 1, y: 1 }; game.paused = true;
    restoreGame(game, saved);
    expect(game.keys.size).toBe(0); expect(game.placeHeld).toBe(false);
    expect(game.mouseL).toBe(false); expect(game.stick).toEqual({ x: 0, y: 0 });
    expect(game.status).toBe("playing"); expect(game.paused).toBe(false);
  });
});