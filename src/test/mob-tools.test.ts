import { describe, expect, it } from "vitest";
import { Game } from "@/game/sim";
import { defaultPreferences, preferencesSchema } from "@/game/preferences";

function populatedGame() {
  const g = new Game();
  g.p = { ...g.p, x: 32, y: 20, z: 32 };
  g.zombies = [{ id: 1, x: 64, y: 20, z: 32, vy: 0, hp: 60, cd: 0, breakT: 0, ground: false, hurt: 0, yaw: 0 }];
  g.animals = [{ id: 2, kind: "deer", x: 32, y: 20, z: 32, vy: 0, ground: true, yaw: 0, hp: 30, turn: 0, hurt: 0 }];
  g.fish = [{ id: 3, x: 32, y: 52.01, z: 32, yaw: 0, turn: 0 }];
  g.mobCharges = [{ x: 32, y: 20, z: 32, fuse: 1, kind: "brute", count: 5 }];
  return g;
}

describe("mob tools", () => {
  it("3141 clears hostiles, animals, fish and queued charges without awarding kills", () => {
    const g = populatedGame(); g.spawnQuota = 10; g.spawnedThisNight = 2;
    g.unlockSandbox("3141"); expect(g.clearAllMobs()).toBe(true);
    expect(g.zombies).toHaveLength(0); expect(g.animals).toHaveLength(0); expect(g.fish).toHaveLength(0);
    expect(g.mobCharges).toHaveLength(0); expect(g.spawnedThisNight).toBe(10); expect(g.kills).toBe(0);
  });
  it("clearing requires a sandbox unlock", () => {
    const g = populatedGame(); expect(g.clearAllMobs()).toBe(false);
    expect(g.mobCounts().total).toBe(3); expect(g.mobCharges).toHaveLength(1);
  });
  it("nearby counts use a 32-block 3D radius including its boundary", () => {
    const g = populatedGame();
    expect(g.mobCounts(true)).toEqual({ hostiles: 1, animals: 1, fish: 0, total: 2 });
    expect(g.mobCounts()).toEqual({ hostiles: 1, animals: 1, fish: 1, total: 3 });
  });
  it("more codes can be entered without revoking previous unlocks", () => {
    const g = new Game(); g.unlockSandbox("3141"); g.unlockSandbox("LIAM2014");
    expect(g.unlockSandbox("invalid")).toBe(false); expect(g.unlockSandbox("3141")).toBe(true);
    expect(g.sandbox).toBe(true); expect(g.extendedSandbox).toBe(true);
  });
  it("the optional counter survives preference serialization with old settings defaulting off", () => {
    expect(preferencesSchema.parse({}).showMobCounter).toBe(false);
    expect(preferencesSchema.parse(JSON.parse(JSON.stringify({ ...defaultPreferences, showMobCounter: true }))).showMobCounter).toBe(true);
  });
});