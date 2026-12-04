import { z } from "zod";
import { Game, HOTBAR, HOTBAR_SLOTS } from "./sim";
import { H, MAP_SIZES, BLOCKS } from "./world";
import { BATTERY_CAPACITY } from "./energy";

const number = z.number().finite();
const count = number.int().nonnegative().max(1e9);
const position = { x: number, y: number, z: number };
const bunker = z.object({ ...position, entrance: z.tuple([number, number, number]), hidden: z.boolean(), variant: z.enum(["entry", "store", "deep"]).optional(), vents: z.boolean().optional() });
export const snapshotSchema = z.object({
  version: z.literal(1), seed: number.int().nonnegative().max(0xffffffff), size: z.enum(["small", "medium", "large", "huge", "colossal"]),
  dayLen: number.min(30).max(1000),
  blocks: z.array(z.tuple([count.refine((id) => id === 0 || Boolean(BLOCKS[id]), "Unknown block"), count.positive()])).max(256 * 256 * H),
  bunkers: z.array(bunker).max(100),
  p: z.object({ ...position, vy: number, ground: z.boolean(), yaw: number, pitch: number, health: number.min(0).max(100) }),
  inv: z.record(z.string(), count), tools: z.object({ pick: z.boolean(), sword: z.boolean() }),
  time: number.nonnegative(), day: count.positive(), nightsSurvived: count, kills: count,
  selected: count.max(9), hotbar: z.array(count.refine((n) => HOTBAR.includes(n))).length(HOTBAR_SLOTS),
  zombies: z.array(z.object({ ...position, id: count, vy: number, hp: number, cd: number, breakT: number, ground: z.boolean(), hurt: number, yaw: number, kind: z.enum(["walker", "runner", "brute"]).optional() })).max(200),
  animals: z.array(z.object({ ...position, id: count, kind: z.enum(["deer", "boar"]), vy: number, ground: z.boolean(), yaw: number, hp: number, turn: number, hurt: number })).max(400).default([]),
  fish: z.array(z.object({ ...position, id: count, yaw: number, turn: number })).max(64).optional(),
  waterFlow: z.array(z.tuple([count.max(256 * 256 * H - 1), count.min(1).max(7)])).max(256 * 256 * H).default([]),
  keypadDoors: z.array(z.tuple([z.string().regex(/^\d+,\d+,\d+$/), z.object({ pin: z.string().regex(/^\d{4}$/), open: z.boolean() })])).max(10000).default([]),
  keypadPin: z.union([z.literal(""), z.string().regex(/^\d{4}$/)]).default(""),
  energyDevices: z.record(z.string().regex(/^\d+,\d+,\d+$/), z.object({ fuel: number.min(0).max(600), charge: number.min(0).max(BATTERY_CAPACITY) })).optional(),
  unlimitedEnergy: z.boolean().default(false),
  sirenDay: count.default(0),
  nextId: count, spawnedThisNight: count, spawnQuota: count, spawnT: number,
  air: number.min(0).max(10), digMode: z.enum(["single", "tunnel", "room"]), buildMode: z.enum(["single", "wall", "floor"]),
  sandbox: z.boolean(), infinite: z.boolean(), invincible: z.boolean(), instantDig: z.boolean(), creative: z.boolean().default(false),
  extendedSandbox: z.boolean().default(false),
  flight: z.boolean().default(false), invisible: z.boolean().default(false), alwaysDay: z.boolean().default(false),
  radar: z.boolean().default(false), mini: z.boolean().default(false), mirror: z.boolean().default(false),
  mobLoadout: z.object({ kind: z.enum(["walker", "runner", "brute", "deer", "boar"]), count: count.min(1).max(25) }).default({ kind: "walker", count: 5 }),
  mobCharges: z.array(z.object({ ...position, fuse: number.min(0).max(3), kind: z.enum(["walker", "runner", "brute", "deer", "boar"]), count: count.min(1).max(25) })).max(8).default([]),
  decoys: z.array(z.object({ ...position, id: count, yaw: number, life: number.min(0).max(30) })).max(8).default([]),
  bombs: z.array(z.object({ ...position, fuse: number.min(0).max(3) })).max(1000),
}).superRefine((s, ctx) => {
  const width = MAP_SIZES[s.size];
  if (s.blocks.reduce((sum, [, n]) => sum + n, 0) !== width * width * H) ctx.addIssue({ code: "custom", message: "Incomplete world terrain" });
  if (new Set(s.hotbar).size !== HOTBAR_SLOTS) ctx.addIssue({ code: "custom", message: "Duplicate hotbar items" });
  if (!s.extendedSandbox && (s.flight || s.invisible || s.alwaysDay || s.radar || s.mini || s.mirror || s.mobCharges.length || s.decoys.length)) ctx.addIssue({ code: "custom", message: "Extended tools not unlocked" });
});
export type WorldSnapshot = z.infer<typeof snapshotSchema>;

export function snapshotGame(g: Game): WorldSnapshot {
  const size = (Object.keys(MAP_SIZES) as (keyof typeof MAP_SIZES)[]).find((key) => MAP_SIZES[key] === g.world.w);
  if (!size) throw new Error("Unsupported world size");
  const blocks: [number, number][] = [];
  for (const block of g.world.data) {
    const last = blocks[blocks.length - 1];
    if (last && last[0] === block) last[1]++;
    else blocks.push([block, 1]);
  }
  return snapshotSchema.parse({
    version: 1, size, seed: g.seed, dayLen: g.dayLen, blocks, bunkers: g.world.bunkers,
    fish: g.fish, waterFlow: [...g.world.waterLevels], keypadDoors: [...g.world.keypadDoors], keypadPin: g.keypadPin,
    energyDevices: g.energy.devices, unlimitedEnergy: g.unlimitedEnergy,
    p: g.p, inv: g.inv, tools: g.tools, time: g.time, day: g.day, nightsSurvived: g.nightsSurvived,
    kills: g.kills, selected: g.selected, hotbar: g.hotbar, zombies: g.zombies, animals: g.animals, nextId: g.nextId,
    sirenDay: g.sirenDay, spawnedThisNight: g.spawnedThisNight, spawnQuota: g.spawnQuota, spawnT: g.spawnT,
    air: g.air, digMode: g.digMode, buildMode: g.buildMode, sandbox: g.sandbox,
    infinite: g.infinite, invincible: g.invincible, instantDig: g.instantDig, creative: g.creative, bombs: g.bombs,
    extendedSandbox: g.extendedSandbox, flight: g.flight, invisible: g.invisible, alwaysDay: g.alwaysDay,
    radar: g.radar, mini: g.mini, mirror: g.mirror, mobLoadout: g.mobLoadout, mobCharges: g.mobCharges, decoys: g.decoys,
  });
}

export function restoreGame(g: Game, input: unknown) {
  const s = snapshotSchema.parse(input);
  g.start(s.seed, { size: s.size, dayLen: s.dayLen });
  let offset = 0;
  for (const [block, length] of s.blocks) { g.world.data.fill(block, offset, offset + length); offset += length; }
  g.world.bunkers = s.bunkers; g.world.waterLevels = new Map(s.waterFlow); g.world.invalidateMeshes(); g.world.resumeWater();
  g.world.keypadDoors = new Map(s.keypadDoors);
  const { version, seed, size, blocks, bunkers, dayLen, fish, waterFlow, keypadDoors, energyDevices, ...state } = s;
  Object.assign(g, state);
  // Old saves receive a finite emergency reserve instead of suddenly losing all power.
  g.energy.devices = energyDevices ?? {};
  g.energy.rebuild(g.world);
  if (!energyDevices) for (const device of Object.values(g.energy.devices)) device.fuel = 120;
  if (fish) g.fish = fish; else g.spawnFish();
  g.status = s.p.health > 0 ? "playing" : "dead";
  g.paused = false; g.clearInput(); g.events = []; g.toasts = [];
  g.updatePower();
  g.toast("World restored");
}