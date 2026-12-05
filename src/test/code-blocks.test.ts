import { describe, expect, it } from "vitest";
import { Game } from "@/game/sim";
import { AIR, BARRIER, CONCRETE, KEYPAD_DOOR } from "@/game/world";
import { restoreGame, snapshotGame } from "@/game/saves";

function arena() {
  const g = new Game(); g.start(7);
  g.world.data.fill(AIR); g.world.bunkers = []; g.world.invalidateMeshes();
  for (let x = 0; x < 64; x++) for (let z = 0; z < 64; z++) g.world.set(x, 10, z, CONCRETE);
  g.p = { x: 32.5, y: 11, z: 32.5, yaw: 0, pitch: 0, health: 100, vy: 0, ground: true };
  g.zombies = []; g.animals = []; g.fish = [];
  g.target = { x: 32, y: 10, z: 30, n: [0, 1, 0] };
  return g;
}

describe("sandbox barrier and keypad doors", () => {
  it("only sandbox players can equip code blocks", () => {
    const g = arena();
    expect(g.giveCodeBlock(BARRIER)).toBe(false);
    expect(g.equip(KEYPAD_DOOR)).toBe(false);
    g.unlockSandbox("3141");
    expect(g.giveCodeBlock(BARRIER)).toBe(true);
    expect(g.hotbar[g.selected]).toBe(BARRIER);
  });
  it("barriers stop all zombie kinds without breaking", () => {
    for (const kind of ["walker", "runner", "brute"] as const) {
      const g = arena(); g.time = g.dayLen + 1; g.invincible = true;
      for (let z = 0; z < 64; z++) for (let y = 11; y <= 14; y++) g.world.set(34, y, z, BARRIER);
      const attacker = { id: 999, x: 35.5, y: 11, z: 32.5, hp: 100, vy: 0, cd: 0, breakT: 999, ground: true, hurt: 0, yaw: 0, kind };
      g.zombies.push(attacker);
      for (let i = 0; i < 600; i++) g.step(0.05);
      expect(attacker.x).toBeGreaterThanOrEqual(35.3);
      expect(g.world.get(34, 12, 32)).toBe(BARRIER);
    }
  });
  it("barriers cannot be mined but sandbox builders can explicitly remove them", () => {
    const g = arena(); g.world.set(32, 12, 30, BARRIER);
    g.target = { x: 32, y: 12, z: 30, n: [0, 0, 1] };
    expect(g.removeTargetBarrier()).toBe(false);
    g.unlockSandbox("3141"); g.instantDig = true;
    g.mouseL = true; for (let i = 0; i < 30; i++) g.step(0.05);
    expect(g.world.get(32, 12, 30)).toBe(BARRIER);
    expect(g.removeTargetBarrier()).toBe(true);
    expect(g.world.get(32, 12, 30)).toBe(AIR);
  });
  it("requires exactly four digits and places both door cells atomically", () => {
    const g = arena(); g.unlockSandbox("3141");
    for (const pin of ["123", "12345", "12ab"]) expect(g.giveCodeBlock(KEYPAD_DOOR, pin)).toBe(false);
    expect(g.giveCodeBlock(KEYPAD_DOOR, "0427")).toBe(true);
    g.world.set(32, 12, 30, CONCRETE); g.place();
    expect(g.world.get(32, 11, 30)).toBe(AIR);
    expect(g.count(KEYPAD_DOOR)).toBe(1);
    g.world.set(32, 12, 30, AIR); g.place();
    expect(g.world.get(32, 11, 30)).toBe(KEYPAD_DOOR);
    expect(g.world.get(32, 12, 30)).toBe(KEYPAD_DOOR);
    expect(g.count(KEYPAD_DOOR)).toBe(0);
    expect(g.world.keypadDoors.get("32,11,30")).toEqual({ pin: "0427", open: false });
  });
  it("only the correct PIN opens the door; zombies remain blocked", () => {
    const g = arena(); g.unlockSandbox("3141"); g.giveCodeBlock(KEYPAD_DOOR, "0427"); g.place();
    expect(g.useKeypad(32, 11, 30, "9999")).toBe(false);
    expect(g.world.solid(32, 12, 30)).toBe(true);
    expect(g.useKeypad(32, 11, 30, "0427")).toBe(true);
    expect(g.world.solid(32, 12, 30)).toBe(false);
    expect(g.world.solid(32, 12, 30, true)).toBe(true);
    g.p.x = 32.5; g.p.z = 30.5;
    expect(g.useKeypad(32, 11, 30, "0427")).toBe(false);
    g.p.z = 32.5;
    expect(g.useKeypad(32, 11, 30, "0427")).toBe(true);
  });
  it("preserves barrier and keypad access in a saved world", () => {
    const g = arena(); g.unlockSandbox("3141"); g.giveCodeBlock(KEYPAD_DOOR, "0427"); g.place();
    g.world.set(33, 11, 30, BARRIER); g.useKeypad(32, 11, 30, "0427");
    const restored = new Game(); restoreGame(restored, snapshotGame(g));
    expect(restored.world.get(33, 11, 30)).toBe(BARRIER);
    expect(restored.world.keypadDoors.get("32,11,30")).toEqual({ pin: "0427", open: true });
    expect(restored.useKeypad(32, 11, 30, "0427")).toBe(true);
  });
});