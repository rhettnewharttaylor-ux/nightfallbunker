import { describe, expect, it } from "vitest";
import { Euler, Vector3 } from "three";
import { Game } from "@/game/sim";

describe("look controls and mining defaults", () => {
  it("uses tunnel mining on a fresh game and every new world", () => {
    const game = new Game();
    expect(game.digMode).toBe("tunnel");
    game.digMode = "room"; game.start(42);
    expect(game.digMode).toBe("tunnel");
  });
  it.each([["ArrowDown", -1], ["ArrowUp", 1]] as const)("%s points both the mining ray and camera in the same vertical direction", (key, sign) => {
    const game = new Game(); game.start(42); game.keys.add(key); game.step(0.05);
    const look = game.look();
    const cameraDirection = new Vector3(0, 0, -1).applyEuler(new Euler(game.p.pitch, game.p.yaw, 0, "YXZ"));
    expect(look[1] * sign).toBeGreaterThan(0);
    expect(cameraDirection.y * sign).toBeGreaterThan(0);
    expect(cameraDirection.y).toBeCloseTo(look[1]);
  });
});