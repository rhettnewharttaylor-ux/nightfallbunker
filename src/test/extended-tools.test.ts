import { describe, expect, it } from "vitest";
import { Game, MOB_BOMB } from "@/game/sim";
import { AIR, STONE } from "@/game/world";
import { restoreGame, snapshotGame } from "@/game/saves";

function game() {
  const g = new Game(); g.start(42); g.world.data.fill(AIR); g.animals = []; g.fish = [];
  for (let x = 20; x < 45; x++) for (let z = 20; z < 45; z++) g.world.set(x, 10, z, STONE);
  g.p = { ...g.p, x: 32.5, y: 11.01, z: 32.5, yaw: 0, pitch: 0 };
  return g;
}
function advance(g: Game, seconds: number) { for (let i = 0; i < seconds * 20; i++) g.step(0.05); }

describe("extended local tools", () => {
  it("liam2014 is case insensitive and includes 3141 tools", () => {
    const g = game(); expect(g.unlockSandbox("LIAm2014")).toBe(true);
    expect(g.extendedSandbox).toBe(true); expect(g.setCheat("infinite", true)).toBe(true);
    expect(g.setExtendedCheat("flight", true)).toBe(true);
  });
  it("3141 cannot unlock extended tools", () => {
    const g = game(); g.unlockSandbox("3141");
    expect(g.setExtendedCheat("invisible", true)).toBe(false);
    expect(g.giveMobCharge("brute", 5)).toBe(false); expect(g.equip(MOB_BOMB)).toBe(false);
    expect(g.flight).toBe(false);
  });
  it("always day stays daylight through a full cycle and rejects night changes", () => {
    const g = game(); g.unlockSandbox("liam2014"); g.setExtendedCheat("alwaysDay", true);
    advance(g, g.cycle + 1); g.setSun(true);
    expect(g.time).toBe(12); expect(g.isNight).toBe(false); expect(g.zombies).toHaveLength(0);
    g.setExtendedCheat("alwaysDay", false); advance(g, g.dayLen);
    expect(g.isNight).toBe(true);
  });
  it("flight rises with Space, hovers idle, and descends with touch input", () => {
    const g = game(); g.unlockSandbox("liam2014"); g.setExtendedCheat("flight", true);
    g.keys.add("Space"); advance(g, 1); g.keys.clear();
    expect(g.p.y).toBeCloseTo(15.61, 1); const y = g.p.y;
    advance(g, 1); expect(g.p.y).toBeCloseTo(y, 4);
    g.flightLift = -1; advance(g, 0.5); expect(g.p.y).toBeLessThan(y - 2);
    g.clearInput(); expect(g.flightLift).toBe(0);
  });
  it("invisible players are not attacked by nearby zombies", () => {
    const g = game(); g.unlockSandbox("liam2014"); g.setExtendedCheat("invisible", true);
    g.time = g.dayLen + 1;
    g.zombies = [{ id: 900, x: g.p.x, y: g.p.y, z: g.p.z + 0.7, hp: 100, vy: 0, cd: 0, breakT: 0, ground: false, hurt: 0, yaw: 0, kind: "walker" }];
    advance(g, 0.1); expect(g.p.health).toBe(100);
    g.setExtendedCheat("invisible", false);
    g.step(0.05); expect(g.p.health).toBe(88);
  });
  it("mob charges retain their chosen type and count and wait for the fuse", () => {
    const g = game(); g.unlockSandbox("liam2014"); g.time = g.dayLen + 1;
    expect(g.giveMobCharge("brute", 5)).toBe(true);
    g.target = { x: 30, y: 10, z: 28, n: [0, 1, 0] }; g.place();
    expect(g.count(MOB_BOMB)).toBe(0); expect(g.mobCharges).toHaveLength(1);
    g.giveMobCharge("deer", 3); advance(g, 2.9); expect(g.zombies).toHaveLength(0);
    advance(g, 0.2); expect(g.zombies).toHaveLength(5);
    expect(g.zombies.every((z) => z.kind === "brute")).toBe(true); expect(g.mobCharges).toHaveLength(0);
  });
  it("mob counts cannot exceed 25 or be fractional", () => {
    const g = game(); g.unlockSandbox("liam2014");
    expect(g.giveMobCharge("walker", 26)).toBe(false); expect(g.giveMobCharge("walker", 0)).toBe(false);
    expect(g.giveMobCharge("walker", 1.5)).toBe(false); expect(g.giveMobCharge("walker", 25)).toBe(true);
  });
  it("decoys do not change the player's health and expire", () => {
    const g = game(); g.unlockSandbox("liam2014"); expect(g.addDecoy()).toBe(true);
    expect(g.decoys).toHaveLength(1); advance(g, 30.1);
    expect(g.decoys).toHaveLength(0); expect(g.p.health).toBe(100);
  });
  it("safe teleport moves only a short distance to a solid landing", () => {
    const g = game(); g.unlockSandbox("liam2014"); const p = { ...g.p };
    expect(g.safeTeleport()).toBe(true); expect(Math.hypot(g.p.x - p.x, g.p.z - p.z)).toBeCloseTo(4);
    expect(g.world.get(Math.floor(g.p.x), Math.floor(g.p.y) - 1, Math.floor(g.p.z))).toBe(STONE);
  });
  it("all extended world state survives snapshot restoration and new worlds reset it", () => {
    const g = game(); g.unlockSandbox("liam2014");
    for (const key of ["flight", "invisible", "alwaysDay", "radar", "mini", "mirror"] as const) g.setExtendedCheat(key, true);
    g.giveMobCharge("boar", 4); g.addDecoy(); g.target = { x: 30, y: 10, z: 28, n: [0, 1, 0] }; g.place();
    const s = snapshotGame(g); const restored = new Game(); restoreGame(restored, s);
    expect(snapshotGame(restored)).toEqual(s);
    restored.start(43); expect(restored.extendedSandbox).toBe(false); expect(restored.flight).toBe(false);
    expect(restored.mobCharges).toHaveLength(0); expect(restored.decoys).toHaveLength(0);
  });
  it("old snapshots without extended fields remain readable", () => {
    const g = game(); const s: Record<string, unknown> = { ...snapshotGame(g) };
    for (const key of ["extendedSandbox", "flight", "invisible", "alwaysDay", "radar", "mini", "mirror", "mobLoadout", "mobCharges", "decoys"]) delete s[key];
    const restored = new Game(); restoreGame(restored, s);
    expect(restored.extendedSandbox).toBe(false); expect(restored.mobLoadout).toEqual({ kind: "walker", count: 5 });
  });
});