// Game rules and simulation. Plain TypeScript; the scene only draws this state.
import { EnergySystem, FUEL_SECONDS } from "./energy";
import type { SharedAction, SharedPlayer } from "./multiplayer";
import { clearShot, enclosedRoom, hordeQuota, hordeSpeed, SLEEP_SAFE_RADIUS, TURRET_DAMAGE, TURRET_INTERVAL, TURRET_RANGE } from "./defense";
import { World, W, D, AIR, GRASS, DIRT, STONE, LOG, LEAVES, PLANKS, BRICK, ORE, STEEL, BLOCKS, raycast, WATER, LAVA, DOOR, SPIKES, LAMP, BIRCH, SEA, LADDER, VENT, BLAST_DOOR, CONCRETE, GENERATOR, WIRE, POWER_LAMP, POWER_DOOR, SHOCK_FENCE, TURRET, WOOD_BARRICADE, STEEL_BARRICADE, BED, GLASS, STONE_BRICKS, IRON_BARS, TORCH, SAND, BARRIER, KEYPAD_DOOR, SPONGE, SOLAR_PANEL, BATTERY, setMapSize, MAP_SIZES, type MapSize } from "./world";
export type WorldSettings = { seed: string; size: MapSize; dayLen: number; creative?: boolean };

export const DAY_LEN = 140, NIGHT_LEN = 80, CYCLE = DAY_LEN + NIGHT_LEN;
const GRAVITY = 24, JUMP = 7.6, SPEED = 4.6, REACH = 5.5;
const AIR_MAX = 10, PLACE_REPEAT = 0.25, SAFE_FALL_SPEED = 13, FALL_DMG = 7, DROWN_DPS = 10;
const PW = 0.3, PH = 1.75, EYE = 1.6;

export const BANDAGE = 100, PICKAXE = 101, SWORD = 102, BOMB = 103, MOB_BOMB = 104, WATER_VACUUM = 105;
export const HOTBAR = [DIRT, PLANKS, STONE, BRICK, STEEL, LOG, DOOR, SPIKES, LAMP, LADDER, VENT, BLAST_DOOR, CONCRETE, BOMB, GENERATOR, WIRE, POWER_LAMP, POWER_DOOR, SHOCK_FENCE, TURRET, WOOD_BARRICADE, STEEL_BARRICADE, BED, WATER, LAVA, SAND, GLASS, STONE_BRICKS, IRON_BARS, TORCH, MOB_BOMB, WATER_VACUUM, BARRIER, KEYPAD_DOOR, SPONGE, SOLAR_PANEL, BATTERY];
export const HOTBAR_SLOTS = 10;
export const ITEM_NAMES: Record<number, string> = { [BANDAGE]: "Bandage", [PICKAXE]: "Pickaxe", [SWORD]: "Sword", [LEAVES]: "Fiber", [BOMB]: "Clearing bomb", [MOB_BOMB]: "Mob charge", [WATER_VACUUM]: "Water vacuum" };
export const itemName = (i: number) => ITEM_NAMES[i] ?? BLOCKS[i]?.name ?? "?";

export type Recipe = { id: string; label: string; out: number; qty: number; cost: [number, number][]; tool?: boolean; hint: string };
export const RECIPES: Recipe[] = [
  { id: "water-vacuum", label: "Water vacuum", out: WATER_VACUUM, qty: 1, cost: [[STEEL, 2], [ORE, 3]], hint: "Reusable water-removal tool." },
  { id: "planks", label: "Planks ×4", out: PLANKS, qty: 4, cost: [[LOG, 1]], hint: "Cheap walls. Zombies chew through fast." },
  { id: "brick", label: "Brick ×1", out: BRICK, qty: 1, cost: [[STONE, 2]], hint: "Solid bunker wall." },
  { id: "steel", label: "Steel plate ×1", out: STEEL, qty: 1, cost: [[ORE, 2], [STONE, 1]], hint: "Zombies cannot break through steel." },
  { id: "door", label: "Bunker door", out: DOOR, qty: 1, cost: [[STEEL, 2], [PLANKS, 2]], hint: "You walk through it, zombies can't. Very tough." },
  { id: "spikes", label: "Spike trap ×2", out: SPIKES, qty: 2, cost: [[ORE, 2], [PLANKS, 1]], hint: "Place outside your walls. Shreds zombies standing on it." },
  { id: "lamp", label: "Lamp ×2", out: LAMP, qty: 2, cost: [[ORE, 1], [LEAVES, 2]], hint: "Lights up your bunker." },
  { id: "ladder", label: "Ladder ×3", out: LADDER, qty: 3, cost: [[PLANKS, 2]], hint: "Place in a shaft. Hold Space or W to climb." },
  { id: "vent", label: "Air vent ×2", out: VENT, qty: 2, cost: [[STEEL, 1], [ORE, 1]], hint: "Armored wall grille. Keeps zombies out." },
  { id: "blast", label: "Blast door", out: BLAST_DOOR, qty: 1, cost: [[STEEL, 4], [ORE, 2]], hint: "Two blocks tall. Triple a bunker door's strength." },
  { id: "concrete", label: "Reinforced concrete ×4", out: CONCRETE, qty: 4, cost: [[STONE, 4], [ORE, 1]], hint: "Heavy-duty bunker walls and ceilings." },
  { id: "bomb", label: "Clearing bomb", out: BOMB, qty: 1, cost: [[ORE, 6], [STONE, 4]], hint: "Excavates a 4-block radius after a 3-second fuse." },
  { id: "generator", label: "Generator", out: GENERATOR, qty: 1, cost: [[STEEL, 2], [ORE, 3]], hint: "Burns wood or collected lava to power wired parts." },
  { id: "solar", label: "Solar panel", out: SOLAR_PANEL, qty: 1, cost: [[STEEL, 2], [GLASS, 2], [ORE, 3]], hint: "Produces power in daylight with an unobstructed sky." },
  { id: "battery", label: "Battery", out: BATTERY, qty: 1, cost: [[STEEL, 3], [ORE, 4]], hint: "Stores surplus power for the night." },
  { id: "sponge", label: "Sponge", out: SPONGE, qty: 1, cost: [[LEAVES, 6], [SAND, 2]], hint: "Keeps a 5×5×5 area dry while placed." },
  { id: "wire", label: "Copper wire ×6", out: WIRE, qty: 6, cost: [[ORE, 1]], hint: "Connect a generator to powered parts." },
  { id: "plight", label: "Powered light ×2", out: POWER_LAMP, qty: 2, cost: [[ORE, 1], [STONE, 1]], hint: "Bright when connected to power." },
  { id: "pdoor", label: "Powered door", out: POWER_DOOR, qty: 1, cost: [[STEEL, 3], [ORE, 2]], hint: "Opens for you only while powered. Zombies can never pass." },
  { id: "fence", label: "Shock fence ×2", out: SHOCK_FENCE, qty: 2, cost: [[ORE, 2], [STEEL, 1]], hint: "Powered fences zap zombies standing in them." },
  { id: "turret", label: "Sentry turret", out: TURRET, qty: 1, cost: [[STEEL, 5], [ORE, 6]], hint: "Wire to a generator. Automatically fires at visible zombies." },
  { id: "wood-barricade", label: "Wood barricade ×2", out: WOOD_BARRICADE, qty: 2, cost: [[PLANKS, 4]], hint: "Blocks zombies; firing slits let turret shots through." },
  { id: "steel-barricade", label: "Steel barricade ×2", out: STEEL_BARRICADE, qty: 2, cost: [[STEEL, 3], [ORE, 1]], hint: "Stronger firing-slit protection for your bunker." },
  { id: "bed", label: "Bunker cot", out: BED, qty: 1, cost: [[PLANKS, 4], [LEAVES, 6]], hint: "Sleep until dawn only in a sealed room with no nearby zombies." },
  { id: "glass", label: "Glass ×4", out: GLASS, qty: 4, cost: [[SAND, 2]], hint: "Clear windows for your bunker." },
  { id: "stone-bricks", label: "Stone bricks ×4", out: STONE_BRICKS, qty: 4, cost: [[STONE, 4]], hint: "Strong patterned masonry." },
  { id: "iron-bars", label: "Iron bars ×4", out: IRON_BARS, qty: 4, cost: [[STEEL, 2]], hint: "Metal bars for protected windows." },
  { id: "torch", label: "Torch ×4", out: TORCH, qty: 4, cost: [[PLANKS, 1], [LEAVES, 1]], hint: "Warm light without electricity." },
  { id: "pick", label: "Pickaxe", out: PICKAXE, qty: 1, cost: [[PLANKS, 3], [STONE, 2]], tool: true, hint: "Mine twice as fast." },
  { id: "sword", label: "Sword", out: SWORD, qty: 1, cost: [[PLANKS, 2], [ORE, 3]], tool: true, hint: "Hit zombies 2.5× harder." },
  { id: "bandage", label: "Bandage", out: BANDAGE, qty: 1, cost: [[LEAVES, 3]], hint: "Press H to heal 40." },
];

export type Zombie = { id: number; x: number; y: number; z: number; vy: number; hp: number; cd: number; breakT: number; ground: boolean; hurt: number; yaw: number; kind?: ZombieKind | undefined };
export type ZombieKind = "walker" | "runner" | "brute";
export const ZOMBIE_KINDS: Record<ZombieKind, { speed: number; hp: number; dmg: number; dig: number }> = {
  walker: { speed: 1, hp: 1, dmg: 12, dig: 1 }, runner: { speed: 1.45, hp: 0.6, dmg: 8, dig: 0.7 }, brute: { speed: 0.7, hp: 2.2, dmg: 20, dig: 2 },
};
export type Animal = { id: number; kind: "deer" | "boar"; x: number; y: number; z: number; vy: number; ground: boolean; yaw: number; hp: number; turn: number; hurt: number };
export const SPAWN_MIN = 20, SPAWN_MAX = 30;
export type Fish = { id: number; x: number; y: number; z: number; yaw: number; turn: number };
export type MobKind = ZombieKind | Animal["kind"];
export type ExtendedCheat = "flight" | "invisible" | "alwaysDay" | "radar" | "mini" | "mirror";
export type MobCharge = { x: number; y: number; z: number; fuse: number; kind: MobKind; count: number };
export type Decoy = { id: number; x: number; y: number; z: number; yaw: number; life: number };
type Body = { x: number; y: number; z: number; vy: number; ground: boolean };

export class Game {
  world = new World();
  status: "title" | "playing" | "dead" = "title";
  paused = false;
  netRole: "host" | "follower" | null = null;
  netPlayers: SharedPlayer[] = [];
  netSharedTools = false;
  netToolsAllowed: (() => boolean) | null = null;
  onNetAction: ((action: SharedAction) => void) | null = null;
  onNetDamage: ((id: string, damage: number) => void) | null = null;
  private sharedToolsAllowed() {
    if (!this.netRole || this.netToolsAllowed?.()) return true;
    this.toast("Everyone must enable shared code tools first"); return false;
  }
  dayLen = DAY_LEN; nightLen = NIGHT_LEN;
  get cycle() { return this.dayLen + this.nightLen; }
  p = { x: W / 2, y: 20, z: D / 2, vy: 0, ground: false, yaw: 0, pitch: 0, health: 100 };
  inv: Record<number, number> = {};
  tools = { pick: false, sword: false };
  time = 20; day = 1; nightsSurvived = 0;
  zombies: Zombie[] = [];
  animals: Animal[] = [];
  fish: Fish[] = [];
  nextId = 1; spawnedThisNight = 0; spawnQuota = 0; spawnT = 0;
  keys = new Set<string>();
  mouseL = false;
  selected = 0;
  hotbar = HOTBAR.slice(0, HOTBAR_SLOTS);
  /** Assign an inventory item to a quick slot; swap duplicates rather than losing a slot. */
  equip(item: number, slot = this.selected) {
    if (item === MOB_BOMB && !this.extendedSandbox) return false;
    if ([BARRIER, KEYPAD_DOOR].includes(item) && !this.sandbox) return false;
    if (!HOTBAR.includes(item) || !Number.isInteger(slot) || slot < 0 || slot >= HOTBAR_SLOTS) return false;
    const old = this.hotbar[slot];
    if (old === undefined) return false;
    const existing = this.hotbar.indexOf(item);
    if (existing >= 0) this.hotbar[existing] = old;
    this.hotbar[slot] = item;
    this.selected = slot;
    return true;
  }
  clearInput() {
    this.keys.clear(); this.mouseL = false; this.placeHeld = false; this.jumpHeld = false;
    this.stick = { x: 0, y: 0 }; this.placeCd = 0; this.flightLift = 0;
  }
  mining = { key: "", t: 0, need: 1 };
  target: { x: number; y: number; z: number; n: [number, number, number] } | null = null;
  toasts: { text: string; t: number }[] = [];
  hurtFlash = 0;
  kills = 0;
  seed = 0;
  /** Sound/feedback events drained by the view each frame. */
  events: string[] = [];
  /** Touch movement input, -1..1 */
  stick = { x: 0, y: 0 };
  jumpHeld = false;
  /** Held place button/right mouse: repeats placement. */
  placeHeld = false; placeCd = 0;
  /** Seconds of breath left underwater (max AIR_MAX). */
  air = AIR_MAX;
  digMode: "single" | "tunnel" | "room" = "tunnel";
  buildMode: "single" | "wall" | "floor" = "single";
  sandbox = false;
  extendedSandbox = false;
  flight = false; invisible = false; alwaysDay = false; radar = false; mini = false; mirror = false;
  mobCharges: MobCharge[] = [];
  mobLoadout: { kind: MobKind; count: number } = { kind: "walker", count: 5 };
  decoys: Decoy[] = [];
  /** Touch vertical flight input; shared simulation also reads Space/Control. */
  flightLift = 0;
  creative = false;
  powered = new Set<string>();
  energy = new EnergySystem();
  unlimitedEnergy = false;
  keypadPin = "";
  powerT = 0;
  defenseParts: { x: number; y: number; z: number; block: number; key: string }[] = [];
  decorParts: { x: number; y: number; z: number; block: number; key: string }[] = [];
  turretCooldowns = new Map<string, number>();
  turretAim = new Map<string, number>();
  shots: { from: [number, number, number]; to: [number, number, number]; t: number }[] = [];
  private powerVersion = -1;
  sirenDay = 0;
  infinite = false;
  invincible = false;
  instantDig = false;
  bombs: { x: number; y: number; z: number; fuse: number }[] = [];
  blastFlash = 0;

  /** Local single-player cheats, never an identity or authorization check. */
  unlockSandbox(code: string) {
    if (code.trim().toLowerCase() === "liam2014") { this.sandbox = true; this.extendedSandbox = true; return true; }
    if (code !== "3141") return false;
    this.sandbox = true; return true;
  }
  setExtendedCheat(cheat: ExtendedCheat, on: boolean) {
    if (!this.extendedSandbox) return false;
    if (cheat === "alwaysDay" && this.netRole) {
      if (!this.sharedToolsAllowed()) return false;
      if (this.netRole === "follower") { this.onNetAction?.({ type: "alwaysDay", on }); return true; }
    }
    this[cheat] = on;
    if (cheat === "alwaysDay" && on) this.setSun(false);
    if (cheat === "flight") this.p.vy = 0;
    return true;
  }
  giveMobCharge(kind: MobKind, count: number) {
    if (!this.extendedSandbox || !["walker", "runner", "brute", "deer", "boar"].includes(kind) || !Number.isInteger(count) || count < 1 || count > 25) return false;
    this.mobLoadout = { kind, count }; this.inv[MOB_BOMB] = (this.inv[MOB_BOMB] ?? 0) + 1;
    this.equip(MOB_BOMB); this.toast("Mob charge equipped"); return true;
  }
  safeTeleport() {
    if (!this.extendedSandbox) return false;
    for (let i = 0; i < 16; i++) {
      const angle = this.p.yaw + i * Math.PI / 8;
      const x = this.p.x + Math.sin(angle) * 4, z = this.p.z + Math.cos(angle) * 4;
      if (x < 1 || z < 1 || x >= this.world.w - 1 || z >= this.world.d - 1) continue;
      const y = this.world.surface(Math.floor(x), Math.floor(z));
      if (Math.abs(y - this.p.y) > 4 || this.overlaps(x, y + 0.01, z, PW, PH) || [WATER, LAVA].includes(this.world.get(Math.floor(x), y - 1, Math.floor(z)))) continue;
      this.p.x = x; this.p.y = y + 0.01; this.p.z = z; this.p.vy = 0; this.clearInput(); return true;
    }
    this.toast("No safe nearby landing"); return false;
  }
  addDecoy() {
    if (!this.extendedSandbox || this.decoys.length >= 8) return false;
    this.decoys.push({ id: this.nextId++, x: this.p.x, y: this.p.y, z: this.p.z, yaw: this.p.yaw, life: 30 }); return true;
  }
  setCheat(cheat: "infinite" | "invincible" | "instantDig", on: boolean) {
    if (!this.sandbox) return false;
    this[cheat] = on;
    if (cheat === "infinite" && on) { this.tools.pick = true; this.tools.sword = true; }
    return true;
  }
  setSun(night: boolean) {
    if (!this.sandbox || (night && this.alwaysDay) || !this.sharedToolsAllowed()) return;
    if (this.netRole === "follower") { this.onNetAction?.({ type: "sun", night }); return; }
    this.time = Math.floor(this.time / this.cycle) * this.cycle + (night ? this.dayLen + 1 : 12);
  }
  clearHorde() { if (this.sandbox) this.zombies = []; }
  /** Count real creatures, not decoys or pending charges, within a 32-block sphere. */
  mobCounts(nearby = false) {
    const within = (mob: { x: number; y: number; z: number }) => !nearby || Math.hypot(mob.x - this.p.x, mob.y - this.p.y, mob.z - this.p.z) <= 32;
    const hostiles = this.zombies.filter(within).length;
    const animals = this.animals.filter(within).length;
    const fish = this.fish.filter(within).length;
    return { hostiles, animals, fish, total: hostiles + animals + fish };
  }
  clearAllMobs() {
    if (!this.sandbox) return false;
    if (!this.sharedToolsAllowed()) return false;
    if (this.netRole === "follower") { this.onNetAction?.({ type: "clear" }); return true; }
    const count = this.mobCounts().total;
    this.zombies = []; this.animals = []; this.fish = []; this.mobCharges = [];
    // Cancel this night's remaining wave so the button does not immediately refill it.
    this.spawnedThisNight = this.spawnQuota; this.spawnT = 0;
    this.toast(`Cleared ${count} mobs`);
    return true;
  }
  giveCodeBlock(item: number, pin = "") {
    if (!this.sandbox || ![BARRIER, KEYPAD_DOOR].includes(item)) return false;
    if (item === KEYPAD_DOOR) {
      if (!/^\d{4}$/.test(pin)) return false;
      this.keypadPin = pin;
    }
    this.add(item, 1); this.equip(item); this.toast(`${itemName(item)} equipped`); return true;
  }
  removeTargetBarrier() {
    const t = this.target;
    if (!this.sandbox || !t || this.world.get(t.x,t.y,t.z) !== BARRIER) return false;
    this.world.set(t.x,t.y,t.z,AIR); return true;
  }
  keypadTarget() {
    const t = this.target;
    if (!t || this.world.get(t.x,t.y,t.z) !== KEYPAD_DOOR) return null;
    const y = this.world.get(t.x,t.y-1,t.z) === KEYPAD_DOOR ? t.y-1 : t.y;
    return { x: t.x, y, z: t.z, key: `${t.x},${y},${t.z}` };
  }
  useKeypad(x: number, y: number, z: number, pin: string) {
    const door = this.world.keypadDoors.get(`${x},${y},${z}`);
    if (!door || this.world.get(x,y,z) !== KEYPAD_DOOR || Math.hypot(x+0.5-this.p.x,y+1-this.p.y,z+0.5-this.p.z) > REACH || !/^\d{4}$/.test(pin) || door.pin !== pin) return false;
    const p = this.p;
    if (door.open && p.x + PW > x && p.x - PW < x + 1 && p.z + PW > z && p.z - PW < z + 1 && p.y + PH > y && p.y < y + 2) { this.toast("Step out of the doorway before locking it"); return false; }
    door.open = !door.open; this.world.doorChanged(x,y,z); this.toast(door.open ? "Door unlocked" : "Door locked"); return true;
  }
  drainFlood() {
    if (!this.sandbox) return false;
    const count = this.world.drainFlood(); this.updateFish(0); this.toast(`Drained ${count} floodwater blocks`); return true;
  }
  setUnlimitedEnergy(on: boolean) {
    if (!this.sandbox) return false;
    this.unlimitedEnergy = on; this.updatePower(); return true;
  }
  fuelGenerator(x: number, y: number, z: number, item: number) {
    const seconds = FUEL_SECONDS[item];
    if (!seconds || this.count(item) < 1 || this.world.get(x,y,z) !== GENERATOR || Math.hypot(x+0.5-this.p.x,y+0.5-this.p.y,z+0.5-this.p.z) > REACH) return false;
    this.energy.rebuild(this.world);
    const device = this.energy.devices[`${x},${y},${z}`]; if (!device || device.fuel + seconds > 600) return false;
    this.add(item,-1); device.fuel += seconds; this.updatePower(); this.toast(`Generator fueled: ${Math.ceil(device.fuel)} seconds`); return true;
  }

  start(seed: number | string = Math.floor(Math.random() * 1e6), opts: { size?: MapSize; dayLen?: number; creative?: boolean } = {}) {
    setMapSize(MAP_SIZES[opts.size ?? "small"]);
    this.dayLen = opts.dayLen ?? DAY_LEN; this.nightLen = Math.round(this.dayLen * (NIGHT_LEN / DAY_LEN));
    const n = typeof seed === "number" ? seed : /^\d+$/.test(seed.trim()) ? Number(seed) : [...seed].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
    this.seed = n;
    this.world.generate(n);
    this.energy = new EnergySystem(); this.energy.rebuild(this.world);
    // Existing bunker emergency generators start fueled; player-built ones start empty.
    for (const device of Object.values(this.energy.devices)) device.fuel = 120;
    this.unlimitedEnergy = false; this.keypadPin = "";
    this.p = { x: W / 2 + 0.5, y: this.world.surface(W / 2, D / 2) + 0.01, z: D / 2 + 0.5, vy: 0, ground: false, yaw: Math.PI, pitch: 0, health: 100 };
    this.inv = { [PLANKS]: 6 };
    this.tools = { pick: false, sword: false };
    this.time = 12; this.day = 1; this.nightsSurvived = 0; this.kills = 0;
    this.zombies = []; this.animals = []; this.spawnAnimals(); this.spawnFish(); this.spawnQuota = 0; this.spawnedThisNight = 0;
    this.status = "playing"; this.paused = false; this.toasts = [];
    this.keys.clear(); this.placeHeld = false; this.placeCd = 0; this.air = AIR_MAX; this.mouseL = false; this.jumpHeld = false; this.stick = { x: 0, y: 0 };
    this.target = null; this.mining = { key: "", t: 0, need: 1 };
    this.digMode = "tunnel"; this.buildMode = "single";
    this.selected = 0; this.hotbar = HOTBAR.slice(0, HOTBAR_SLOTS); this.bombs = []; this.blastFlash = 0;
    this.sandbox = false; this.infinite = false; this.invincible = false; this.instantDig = false;
    this.extendedSandbox = false; this.flight = false; this.invisible = false; this.alwaysDay = false; this.radar = false; this.mini = false; this.mirror = false;
    this.flightLift = 0; this.mobCharges = []; this.decoys = []; this.mobLoadout = { kind: "walker", count: 5 };
    this.creative = !!opts.creative; this.powered = new Set(); this.powerT = 0;
    if (this.creative) { this.sandbox = true; this.infinite = true; this.invincible = true; this.instantDig = true; }
    this.defenseParts = []; this.turretCooldowns.clear(); this.turretAim.clear(); this.shots = []; this.powerVersion = -1; this.sirenDay = 0;
    this.updatePower();
    this.toast("Day 1 — gather wood and stone, then seal yourself in before dark.");
  }

  get isNight() { return this.time % this.cycle >= this.dayLen; }
  get phaseLeft() { const t = this.time % this.cycle; return t < this.dayLen ? this.dayLen - t : this.cycle - t; }
  /** 0 = noon light, 1 = full night */
  get darkness() {
    const t = this.time % this.cycle;
    if (t < this.dayLen - 15) return t < 10 ? 1 - t / 10 : 0;
    if (t < this.dayLen) return (t - (this.dayLen - 15)) / 15;
    return this.cycle - t < 10 ? (this.cycle - t) / 10 : 1;
  }
  toast(text: string) { this.toasts.push({ text, t: 4 }); if (this.toasts.length > 3) this.toasts.shift(); }
  count(i: number) { return this.infinite ? Infinity : this.inv[i] ?? 0; }
  add(i: number, n: number) { if (!this.infinite) this.inv[i] = this.count(i) + n; }

  canCraft(r: Recipe) {
    if (r.tool && (r.out === PICKAXE ? this.tools.pick : this.tools.sword)) return false;
    return r.cost.every(([i, n]) => this.count(i) >= n);
  }
  craft(r: Recipe) {
    if (!this.canCraft(r)) return false;
    for (const [i, n] of r.cost) this.add(i, -n);
    if (r.out === PICKAXE) this.tools.pick = true;
    else if (r.out === SWORD) this.tools.sword = true;
    else this.add(r.out, r.qty);
    return true;
  }
  useBandage() {
    if (this.count(BANDAGE) < 1 || this.p.health >= 100) return;
    this.add(BANDAGE, -1); this.p.health = Math.min(100, this.p.health + 40); this.toast("Patched up +40");
  }

  eye(): [number, number, number] { return [this.p.x, this.p.y + EYE, this.p.z]; }
  look(): [number, number, number] {
    const { yaw, pitch } = this.p, c = Math.cos(pitch);
    return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
  }

  private overlaps(x: number, y: number, z: number, hw: number, h: number, zombie = false) {
    const e = 1e-4;
    for (let ix = Math.floor(x - hw); ix <= Math.floor(x + hw - e); ix++)
      for (let iy = Math.floor(y); iy <= Math.floor(y + h - e); iy++)
        for (let iz = Math.floor(z - hw); iz <= Math.floor(z + hw - e); iz++)
          if (this.world.solid(ix, iy, iz, zombie)) return true;
    return false;
  }
  /** Moves a body, returns true if horizontally blocked. */
  private move(b: Body, dx: number, dz: number, dt: number, hw: number, h: number, zombie = false) {
    let blocked = false;
    const inWater = this.world.get(Math.floor(b.x), Math.floor(b.y + 0.4), Math.floor(b.z)) === WATER;
    b.vy -= GRAVITY * dt * (inWater ? 0.3 : 1);
    if (inWater) { b.vy = Math.max(b.vy, -2.5); dx *= 0.6; dz *= 0.6; }
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz), Math.abs(b.vy * dt)) / 0.2) || 1;
    b.ground = false;
    for (let s = 0; s < steps; s++) {
      b.x += dx / steps; if (this.overlaps(b.x, b.y, b.z, hw, h, zombie)) { b.x -= dx / steps; blocked = true; }
      b.z += dz / steps; if (this.overlaps(b.x, b.y, b.z, hw, h, zombie)) { b.z -= dz / steps; blocked = true; }
      const dy = (b.vy * dt) / steps;
      b.y += dy;
      if (this.overlaps(b.x, b.y, b.z, hw, h, zombie)) {
        if (dy < 0) { b.y = Math.floor(b.y) + 1; b.ground = true; } else b.y -= dy;
        b.vy = 0;
      }
    }
    return blocked;
  }

  attackClick() {
    if (this.status !== "playing" || this.paused) return;
    const z = this.zombieInSight();
    if (!z) { this.hitAnimal(); return; }
    if (this.netRole === "follower") { this.onNetAction?.({ type: "attack", mob: z.id, animal: false }); this.events.push("hit"); return; }
    const dmg = this.tools.sword ? 50 : 20;
    z.hp -= dmg; z.hurt = 0.2; this.events.push("hit");
    const [lx, , lz] = this.look();
    z.x += lx * 0.6; z.z += lz * 0.6; z.vy = 4;
    if (z.hp <= 0) {
      this.zombies = this.zombies.filter((q) => q !== z);
      this.kills++;
      if (Math.random() < 0.5) { this.add(ORE, 1); this.toast("Zombie dropped scrap ore"); }
    }
  }
  private hitAnimal() {
    const o = this.eye(), d = this.look();
    const a = this.animals.find((q) => { const cx = q.x - o[0], cy = q.y + 0.5 - o[1], cz = q.z - o[2], t = cx * d[0] + cy * d[1] + cz * d[2]; return t > 0 && t < 3.6 && (cx - d[0] * t) ** 2 + (cy - d[1] * t) ** 2 + (cz - d[2] * t) ** 2 < 0.5; });
    if (!a) return;
    if (this.netRole === "follower") { this.onNetAction?.({ type: "attack", mob: a.id, animal: true }); this.events.push("hit"); return; }
    a.hp -= this.tools.sword ? 50 : 20; a.hurt = 0.2; a.turn = 0; a.yaw = Math.atan2(a.x - this.p.x, a.z - this.p.z); this.events.push("hit");
    if (a.hp <= 0) { this.animals = this.animals.filter((q) => q !== a); this.add(BANDAGE, 1); this.add(LEAVES, 2); this.toast(`The ${a.kind} dropped a bandage and fiber`); }
  }
  spawnAnimals() {
    const n = Math.round((W * D) / 700);
    for (let i = 0; i < n; i++) {
      const x = 3 + Math.random() * (W - 6), z = 3 + Math.random() * (D - 6), y = this.world.surface(Math.floor(x), Math.floor(z));
      if (y <= SEA) continue;
      const kind = Math.random() < 0.6 ? "deer" : "boar";
      this.animals.push({ id: this.nextId++, kind, x, y, z, vy: 0, ground: false, yaw: Math.random() * 6.28, hp: kind === "deer" ? 30 : 50, turn: Math.random() * 3, hurt: 0 });
    }
  }
  spawnFish() {
    this.fish = [];
    const limit = Math.min(64, Math.max(12, Math.round(this.world.w / 3)));
    // Walk a sparse grid, not every voxel; spawn only in deep water.
    for (let z = 2; z < this.world.d && this.fish.length < limit; z += 3) for (let x = 2; x < this.world.w && this.fish.length < limit; x += 3) {
      if (this.world.get(x, SEA - 3, z) !== WATER || this.world.get(x, SEA - 4, z) !== WATER) continue;
      this.fish.push({ id: this.nextId++, x: x + 0.5, y: SEA - 2.5 - (this.fish.length % 3) * 0.7, z: z + 0.5, yaw: (this.fish.length * 2.4) % (Math.PI * 2), turn: 1 + this.fish.length % 4 });
    }
  }
  updateFish(dt: number) {
    for (const fish of this.fish) {
      fish.turn -= dt;
      if (fish.turn <= 0) { fish.yaw += Math.sin(fish.id + this.time) * 1.2; fish.turn = 2 + fish.id % 3; }
      const x = fish.x + Math.sin(fish.yaw) * dt * 1.1, z = fish.z + Math.cos(fish.yaw) * dt * 1.1;
      const y = fish.y + Math.sin(this.time * 1.3 + fish.id) * dt * 0.18;
      const wet = (nx: number, ny: number, nz: number) => this.world.get(Math.floor(nx), Math.floor(ny), Math.floor(nz)) === WATER;
      if (wet(x - 0.15, y, z - 0.3) && wet(x + 0.15, y, z + 0.3)) { fish.x = x; fish.z = z; fish.y = y; }
      else { fish.yaw += Math.PI * 0.65; fish.turn = 1; }
    }
    this.fish = this.fish.filter((fish) => this.world.get(Math.floor(fish.x), Math.floor(fish.y), Math.floor(fish.z)) === WATER);
  }
  zombieInSight() {
    const o = this.eye(), d = this.look();
    const blockDist = this.target ? Math.hypot(this.target.x + 0.5 - o[0], this.target.y + 0.5 - o[1], this.target.z + 0.5 - o[2]) : 99;
    let best: Zombie | null = null, bd = 3.6;
    for (const z of this.zombies) {
      const cx = z.x - o[0], cy = z.y + 0.9 - o[1], cz = z.z - o[2];
      const t = cx * d[0] + cy * d[1] + cz * d[2];
      if (t < 0 || t > bd || (!clearShot(this.world, o, [z.x, z.y + 0.9, z.z]) && t > blockDist + 0.5)) continue;
      const px = cx - d[0] * t, py = cy - d[1] * t, pz = cz - d[2] * t;
      if (px * px + (py * py) / 3 + pz * pz < 0.36) { best = z; bd = t; }
    }
    return best;
  }

  beginPlacement() {
    this.placeHeld = true;
    this.place();
    this.placeCd = PLACE_REPEAT;
  }

  place() {
    if (this.status !== "playing" || this.paused) return;
    const item = this.hotbar[this.selected];
    if (item === undefined) return;
    if ([BARRIER, KEYPAD_DOOR].includes(item) && !this.sandbox) return;
    if (item === KEYPAD_DOOR && !/^\d{4}$/.test(this.keypadPin)) { this.toast("Set a four-digit door PIN in Codes first"); return; }
    if (this.count(item) < 1) { this.toast(`Out of ${itemName(item)}`); return; }
    if (item === WATER_VACUUM) { this.suckWater(); return; }
    if (!this.target) return;
    const placementTarget = [WATER, LAVA].includes(this.world.get(this.target.x, this.target.y, this.target.z))
      ? raycast(this.world, this.eye(), this.look(), REACH) ?? this.target
      : this.target;
    const { x, y, z, n } = placementTarget;
    const bx = x + n[0], by = y + n[1], bz = z + n[2];
    if (item === MOB_BOMB) {
      if (!this.extendedSandbox || !this.world.inBounds(bx, by, bz) || this.mobCharges.length >= 8) return;
      if (!this.sharedToolsAllowed()) return;
      const charge = { x: bx + 0.5, y: by + 0.5, z: bz + 0.5, fuse: 3, ...this.mobLoadout };
      if (this.netRole === "follower") this.onNetAction?.({ type: "charge", charge });
      else this.mobCharges.push(charge);
      this.add(MOB_BOMB, -1); this.toast("Mob charge armed — 3 seconds"); return;
    }
    if (item === BOMB) {
      if (!this.world.inBounds(bx, by, bz)) return;
      const bomb = { x: bx + 0.5, y: by + 0.5, z: bz + 0.5, fuse: 3 };
      if (this.netRole === "follower") this.onNetAction?.({ type: "bomb", bomb });
      else this.bombs.push(bomb);
      this.add(BOMB, -1); this.toast("Clearing charge armed — 3 seconds"); return;
    }
    if (!this.world.inBounds(bx, by, bz) || ![AIR, WATER].includes(this.world.get(bx, by, bz))) return;
    const hit = (q: { x: number; y: number; z: number }) => q.x + PW > bx && q.x - PW < bx + 1 && q.z + PW > bz && q.z - PW < bz + 1 && q.y + PH > by && q.y < by + 1;
    if (hit(this.p) || this.zombies.some(hit)) return;
    if (item === LADDER && !([[1,0],[-1,0],[0,1],[0,-1]] as const).some(([ox, oz]) => this.world.solid(bx + ox, by, bz + oz, false))) { this.toast("Ladders must be placed against a wall"); return; }
    const cells: { x: number; y: number; z: number }[] = [];
    const door = item === BLAST_DOOR || item === KEYPAD_DOOR;
    const wide = this.buildMode !== "single" && !door && item !== LADDER;
    for (let a = wide ? -1 : 0; a <= (wide ? 1 : 0); a++) for (let b = 0; b < (wide ? 3 : door ? 2 : 1); b++) {
      if (wide && this.buildMode === "floor") cells.push({ x: bx + a, y: by, z: bz + b - 1 });
      else cells.push({ x: bx + (Math.abs(n[2]) >= Math.abs(n[0]) ? a : 0), y: by + b, z: bz + (Math.abs(n[2]) < Math.abs(n[0]) ? a : 0) });
    }
    if (this.count(item) < (door ? 1 : cells.length)) { this.toast(`Need ${cells.length} ${itemName(item)}`); return; }
    for (const { x: cx, y: cy, z: cz } of cells) {
      if (!this.world.inBounds(cx, cy, cz) || ![AIR, WATER].includes(this.world.get(cx, cy, cz))) { this.toast("Not enough clear space"); return; }
      const overlapsCell = (q: { x: number; y: number; z: number }) => q.x + PW > cx && q.x - PW < cx + 1 && q.z + PW > cz && q.z - PW < cz + 1 && q.y + PH > cy && q.y < cy + 1;
      if (overlapsCell(this.p) || this.zombies.some(overlapsCell)) return;
    }
    for (const cell of cells) this.world.set(cell.x, cell.y, cell.z, item);
    if (item === KEYPAD_DOOR) this.world.keypadDoors.set(`${bx},${by},${bz}`, { pin: this.keypadPin, open: false });
    this.events.push("place");
    this.add(item, -(door ? 1 : cells.length));
  }

  /** Drain only connected water in a bounded 5×5×5 area, never through a wall. */
  private suckWater() {
    const eye = this.eye();
    const eyeCell = { x: Math.floor(eye[0]), y: Math.floor(eye[1]), z: Math.floor(eye[2]) };
    const hit = raycast(this.world, eye, this.look(), REACH, true);
    const origin = this.world.get(eyeCell.x, eyeCell.y, eyeCell.z) === WATER ? eyeCell : hit;
    if (!origin || this.world.get(origin.x, origin.y, origin.z) !== WATER) return;
    const queue = [{ x: origin.x, y: origin.y, z: origin.z }];
    const seen = new Set<string>();
    let removed = 0;
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i];
      if (!cell) continue;
      const { x, y, z } = cell, key = `${x},${y},${z}`;
      if (seen.has(key) || Math.abs(x - origin.x) > 2 || Math.abs(y - origin.y) > 2 || Math.abs(z - origin.z) > 2) continue;
      seen.add(key);
      if (this.world.get(x, y, z) !== WATER) continue;
      this.world.set(x, y, z, AIR); removed++;
      for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const) queue.push({ x: x + dx, y: y + dy, z: z + dz });
    }
    if (removed > 0) {
      this.updateFish(0);
      this.events.push("break");
      const message = `Sucked up ${removed} water blocks`;
      const previous = this.toasts.find((t) => t.text.startsWith("Sucked up "));
      if (previous) { previous.text = message; previous.t = 3; } else this.toast(message);
    }
  }

  /** Recomputes which electric parts touch a running generator. */
  updatePower() {
    this.energy.rebuild(this.world);
    this.powered = this.energy.step(0, this.isNight, this.unlimitedEnergy);
    this.applyPoweredDoors();
    this.powerVersion = this.world.structureVersion;
    this.rebuildDefenseParts();
  }
  private applyPoweredDoors() {
    this.world.poweredDoors = new Set([...this.powered].filter((key) => {
      const [x, y, z] = key.split(",").map(Number);
      return x !== undefined && y !== undefined && z !== undefined && this.world.get(x, y, z) === POWER_DOOR;
    }));
  }
  private rebuildDefenseParts() {
    this.defenseParts = []; this.decorParts = [];
    for (let i = 0; i < this.world.data.length; i++) {
      const block = this.world.data[i];
      if (block === undefined || ![TURRET, WOOD_BARRICADE, STEEL_BARRICADE, BED, IRON_BARS, TORCH].includes(block)) continue;
      const x = i % this.world.w, z = Math.floor(i / this.world.w) % this.world.d, y = Math.floor(i / (this.world.w * this.world.d));
      const part = { x, y, z, block, key: `${x},${y},${z}` };
      if (block === IRON_BARS || block === TORCH) this.decorParts.push(part);
      else this.defenseParts.push(part);
    }
    const keys = new Set(this.defenseParts.filter((part) => part.block === TURRET).map((part) => part.key));
    for (const key of this.turretCooldowns.keys()) if (!keys.has(key)) { this.turretCooldowns.delete(key); this.turretAim.delete(key); }
  }

  /** All controls share the same safety check; sleeping never clears a nearby horde. */
  sleep() {
    if (this.status !== "playing") return false;
    if (this.netRole === "follower") { this.toast("Ask the host to sleep until dawn"); return false; }
    this.updatePower();
    const cot = this.defenseParts.find((part) => part.block === BED && Math.hypot(part.x + 0.5 - this.p.x, part.y - this.p.y, part.z + 0.5 - this.p.z) <= 3);
    if (!cot) { this.toast("Get close to a bunker cot first"); return false; }
    if (!this.isNight) { this.toast("You can sleep after nightfall"); return false; }
    if (!enclosedRoom(this.world, this.p.x, this.p.y, this.p.z)) { this.toast("Seal the room before sleeping"); return false; }
    if (this.zombies.some((z) => z.hp > 0 && Math.hypot(z.x - this.p.x, z.y - this.p.y, z.z - this.p.z) < SLEEP_SAFE_RADIUS)) { this.toast("Zombies nearby — it is not safe to sleep"); return false; }
    this.time = (Math.floor(this.time / this.cycle) + 1) * this.cycle;
    this.nightsSurvived++; this.day++; this.spawnQuota = 0; this.spawnedThisNight = 0; this.spawnT = 0;
    this.clearInput(); this.events.push("dawn"); this.toast(`Rested safely. Day ${this.day} begins.`);
    return true;
  }

  updateTurrets(dt: number) {
    for (const part of this.defenseParts) {
      if (part.block !== TURRET) continue;
      const cd = Math.max(0, (this.turretCooldowns.get(part.key) ?? 0) - dt);
      this.turretCooldowns.set(part.key, cd);
      if (!this.powered.has(part.key)) continue;
      const from: [number, number, number] = [part.x + 0.5, part.y + 0.65, part.z + 0.5];
      let target: Zombie | undefined, distance = TURRET_RANGE;
      for (const zombie of this.zombies) {
        if (zombie.hp <= 0) continue;
        const d = Math.hypot(zombie.x - from[0], zombie.y + 0.9 - from[1], zombie.z - from[2]);
        if (d > distance || !clearShot(this.world, from, [zombie.x, zombie.y + 0.9, zombie.z])) continue;
        target = zombie; distance = d;
      }
      if (!target) continue;
      this.turretAim.set(part.key, Math.atan2(target.x - from[0], target.z - from[2]));
      if (cd > 0) continue;
      target.hp -= TURRET_DAMAGE; target.hurt = 0.2;
      this.turretCooldowns.set(part.key, TURRET_INTERVAL);
      this.shots.push({ from, to: [target.x, target.y + 0.9, target.z], t: 0.25 }); this.events.push("turret");
      if (target.hp <= 0) this.kills++;
    }
  }

  /** A wall opening at body height must clear both feet and head to be walkable. */
  private miningBlocks() {
    if (!this.target) return [];
    const { x, y, z, n } = this.target;
    const blocks = [{ x, y, z }];
    // Collect liquids one cell at a time without digging the nearby shore.
    if (this.digMode === "single" || [WATER, LAVA].includes(this.world.get(x, y, z))) return blocks;
    const feet = Math.floor(this.p.y + 0.01);
    if (this.digMode === "room" && n[1] === 0) {
      const room: { x: number; y: number; z: number }[] = [];
      for (let a = -1; a <= 1; a++) for (let dy = 0; dy < 3; dy++) {
        const cx = x + (n[2] !== 0 ? a : 0), cz = z + (n[0] !== 0 ? a : 0), cy = feet + dy;
        const b = this.world.get(cx, cy, cz);
        if (this.world.inBounds(cx, cy, cz) && b !== AIR && b !== WATER && b !== LAVA) room.push({ x: cx, y: cy, z: cz });
      }
      return room;
    }
    if (n[1] === 0 && (y === feet || y === feet + 1)) {
      const otherY = y === feet ? feet + 1 : feet;
      const other = this.world.get(x, otherY, z);
      if (other !== AIR && other !== WATER && other !== LAVA) blocks.push({ x, y: otherY, z });
    }
    return blocks;
  }

  step(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    for (const t of this.toasts) t.t -= dt;
    this.toasts = this.toasts.filter((t) => t.t > 0);
    if (this.status === "title") return;
    const playerActive = this.status === "playing" && !this.paused;
    if (!playerActive && this.netRole !== "host") return;
    const p = this.p;
    if (this.netRole !== "follower") {
    this.world.stepWater(dt); this.updateFish(dt);
    const wasNight = this.isNight;
    if (this.alwaysDay) this.time = Math.floor(this.time / this.cycle) * this.cycle + 12;
    else this.time += dt;
    for (const charge of this.mobCharges) {
      charge.fuse -= dt;
      if (charge.fuse <= 0) this.detonateMobCharge(charge);
    }
    this.mobCharges = this.mobCharges.filter((charge) => charge.fuse > 0);
    for (const decoy of this.decoys) {
      decoy.life -= dt;
      const x = decoy.x - Math.sin(decoy.yaw) * dt, z = decoy.z - Math.cos(decoy.yaw) * dt;
      if (this.world.inBounds(Math.floor(x), Math.floor(decoy.y), Math.floor(z)) && !this.overlaps(x, decoy.y, z, PW, PH) && this.world.solid(Math.floor(x), Math.floor(decoy.y - 0.1), Math.floor(z))) { decoy.x = x; decoy.z = z; }
      else decoy.yaw += dt * 3;
    }
    this.decoys = this.decoys.filter((decoy) => decoy.life > 0);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.blastFlash = Math.max(0, this.blastFlash - dt);
    this.powerT -= dt;
    if (this.powerT <= 0) { this.powerT = 0.25; if (this.powerVersion !== this.world.structureVersion) this.updatePower(); }
    this.powered = this.energy.step(dt, this.isNight, this.unlimitedEnergy); this.applyPoweredDoors();
    this.shots = this.shots.filter((shot) => { shot.t -= dt; return shot.t > 0; });
    this.updateTurrets(dt);
    if (!this.isNight && this.phaseLeft <= 15 && this.sirenDay !== this.day) {
      this.sirenDay = this.day; this.events.push("siren"); this.toast("Dusk warning — secure your bunker!");
    }
    for (const bomb of this.bombs) {
      bomb.fuse -= dt;
      if (bomb.fuse > 0) continue;
      let removed = 0;
      for (let x = Math.floor(bomb.x) - 4; x <= Math.floor(bomb.x) + 4; x++)
        for (let y = Math.max(1, Math.floor(bomb.y) - 4); y <= Math.floor(bomb.y) + 4; y++)
          for (let z = Math.floor(bomb.z) - 4; z <= Math.floor(bomb.z) + 4; z++) {
            if (Math.hypot(x + 0.5 - bomb.x, y + 0.5 - bomb.y, z + 0.5 - bomb.z) > 4) continue;
            const b = this.world.get(x, y, z);
            if (b === AIR || b === WATER || b === LAVA || b === BARRIER) continue;
            this.world.set(x, y, z, AIR); removed++;
          }
      this.events.push("crash"); this.blastFlash = 0.35; this.toast(`Excavated ${removed} blocks`);
    }
    this.bombs = this.bombs.filter((bomb) => bomb.fuse > 0);

    // Phase transitions
    if (!wasNight && this.isNight) {
      this.spawnQuota = hordeQuota(this.day); this.spawnedThisNight = 0; this.spawnT = 0;
      this.events.push("night"); this.toast(`Night ${this.day} — ${this.spawnQuota} zombies incoming. Stay sealed.`);
    } else if (wasNight && !this.isNight) {
      this.events.push("dawn"); this.nightsSurvived++; this.day++;
      this.toast(`You survived night ${this.nightsSurvived}. Day ${this.day} begins.`);
    }
    if (this.isNight && this.spawnedThisNight < this.spawnQuota) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) { this.spawnZombie(); this.spawnT = (this.nightLen * 0.6) / this.spawnQuota; }
    }
    }

    // Player
    if (playerActive) {
    const k = this.keys;
    const turn = (k.has("ArrowLeft") || k.has("KeyQ") ? 1 : 0) - (k.has("ArrowRight") || k.has("KeyE") ? 1 : 0);
    p.yaw += turn * 2.4 * dt;
    const tilt = (k.has("ArrowUp") ? 1 : 0) - (k.has("ArrowDown") ? 1 : 0);
    p.pitch = Math.max(-1.5, Math.min(1.5, p.pitch + tilt * 1.6 * dt));
    const f = (k.has("KeyW") ? 1 : 0) - (k.has("KeyS") ? 1 : 0) + this.stick.y;
    const r = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0) + this.stick.x;
    let mx = -Math.sin(p.yaw) * f + Math.cos(p.yaw) * r;
    let mz = -Math.cos(p.yaw) * f - Math.sin(p.yaw) * r;
    if (this.mirror) { mx *= -1; mz *= -1; }
    const len = Math.max(1, Math.hypot(mx, mz));
    const sp = SPEED * (k.has("ShiftLeft") ? 1.4 : 1);
    mx = (mx / len) * sp * dt; mz = (mz / len) * sp * dt;
    const swim = this.world.get(Math.floor(p.x), Math.floor(p.y + 0.4), Math.floor(p.z)) === WATER;
    if ((k.has("Space") || this.jumpHeld) && (p.ground || swim)) p.vy = swim ? 3.2 : JUMP;
    const onLadder = this.world.get(Math.floor(p.x), Math.floor(p.y + 0.1), Math.floor(p.z)) === LADDER || this.world.get(Math.floor(p.x), Math.floor(p.y + 1), Math.floor(p.z)) === LADDER;
    // move() applies gravity: compensate while attached to a ladder so idle means idle.
    if (onLadder) p.vy = ((k.has("Space") || k.has("KeyW") || this.jumpHeld || this.stick.y > 0.3) ? 3.5 : (k.has("KeyS") || this.stick.y < -0.3) ? -3 : 0) + GRAVITY * dt * (swim ? 0.3 : 1);
    if (this.flight) p.vy = ((k.has("Space") || this.jumpHeld ? 1 : 0) - (k.has("ControlLeft") || k.has("ControlRight") ? 1 : 0) + this.flightLift) * SPEED + GRAVITY * dt * (swim ? 0.3 : 1);
    const wasGround = p.ground, fallVy = p.vy;
    const blocked = this.move(p, mx, mz, dt, PW, PH);
    // Shore exit: swimming into a 1-block ledge hops you out.
    if (swim && blocked && (mx || mz) && !this.world.solid(Math.floor(p.x + Math.sign(mx) * 0.6), Math.floor(p.y + 1.1), Math.floor(p.z + Math.sign(mz) * 0.6))) p.vy = 6;
    // Fall damage on hard landings (water and ladders break the fall).
    const landedIn = this.world.get(Math.floor(p.x), Math.floor(p.y + 0.1), Math.floor(p.z));
    if (!this.flight && p.ground && !wasGround && !onLadder && landedIn !== WATER && fallVy < -SAFE_FALL_SPEED) {
      p.health -= Math.round((-fallVy - SAFE_FALL_SPEED) * FALL_DMG); this.hurtFlash = 0.3; this.events.push("hurt");
    }
    // Breath: drains with head underwater, refills in air.
    const headWet = this.world.get(Math.floor(p.x), Math.floor(p.y + EYE), Math.floor(p.z)) === WATER;
    if (headWet) { this.air = Math.max(0, this.air - dt); if (this.air === 0) { p.health -= DROWN_DPS * dt; this.hurtFlash = 0.15; } }
    else this.air = Math.min(AIR_MAX, this.air + dt * 4);
    if (this.placeHeld) { this.placeCd -= dt; if (this.placeCd <= 0) { this.place(); this.placeCd = PLACE_REPEAT; } } else this.placeCd = 0;
    const feet = this.world.get(Math.floor(p.x), Math.floor(p.y + 0.1), Math.floor(p.z));
    if (feet === LAVA) { p.health -= 30 * dt; this.hurtFlash = 0.2; }
    if (!this.isNight && p.health < 100) p.health = Math.min(100, p.health + dt * 1.5);

    // Target + mining
    const hit = raycast(this.world, this.eye(), this.look(), REACH, true);
    this.target = hit ? { x: hit.x, y: hit.y, z: hit.z, n: hit.n } : null;
    if (this.mouseL && this.target && this.world.get(this.target.x,this.target.y,this.target.z) !== BARRIER && !this.zombieInSight()) {
      const blocks = this.miningBlocks().filter(({x,y,z}) => this.world.get(x,y,z) !== BARRIER);
      const key = blocks.map(({ x, y, z }) => `${x},${y},${z}`).join(";");
      const need = this.instantDig ? 0.05 : blocks.reduce((sum, { x, y, z }) => sum + (BLOCKS[this.world.get(x, y, z)]?.hardness ?? 0), 0) * (this.tools.pick ? 0.5 : 1);
      if (this.mining.key !== key) this.mining = { key, t: 0, need };
      this.mining.t += dt;
      if (this.mining.t >= this.mining.need) {
        for (const { x, y, z } of blocks) {
          const b = this.world.get(x, y, z);
          this.world.set(x, y, z, AIR);
          const drop = b === GRASS ? DIRT : b === BIRCH ? LOG : b;
          if (b === LEAVES) { if (Math.random() < 0.6) this.add(LEAVES, 1); if (Math.random() < 0.1) this.add(LOG, 1); }
          else this.add(drop, 1);
        }
        this.events.push("break");
        this.mining = { key: "", t: 0, need: 1 };
      }
    } else this.mining = { key: "", t: 0, need: 1 };
    }

    // Zombies
    if (this.netRole !== "follower") {
    const zs = hordeSpeed(this.day);
    for (const z of this.zombies) {
      z.cd -= dt; z.hurt = Math.max(0, z.hurt - dt);
      if (!this.isNight) z.hp -= 12 * dt; // sunlight burns
      const k = ZOMBIE_KINDS[z.kind ?? "walker"];
      const targets = [{ ...p, id: "", invisible: this.invisible }, ...this.netPlayers].filter((q) => q.health > 0 && !q.invisible);
      const victim = targets.sort((a, b) => Math.hypot(a.x-z.x,a.y-z.y,a.z-z.z) - Math.hypot(b.x-z.x,b.y-z.y,b.z-z.z))[0];
      const target = victim ?? p;
      const dx = target.x - z.x, dz = target.z - z.z, dist = Math.hypot(dx, dz) || 1;
      // Far away zombies drift side to side; the weave fades as they close in.
      const weave = Math.sin(this.time * 0.6 + z.id * 1.7) * 0.9 * Math.min(1, Math.max(0, (dist - 4) / 12));
      const base = !victim ? z.yaw + Math.sin(this.time + z.id) * dt : Math.atan2(dx, dz) + weave;
      z.yaw = base;
      const ux = Math.sin(base) * k.speed, uz = Math.cos(base) * k.speed;
      const close = !!victim && dist < 0.9;
      const blocked = close ? false : this.move(z, ux * zs * dt, uz * zs * dt, dt, 0.3, 1.8, true);
      if (close) this.move(z, 0, 0, dt, 0.3, 1.8, true);
      const zf = this.world.get(Math.floor(z.x), Math.floor(z.y + 0.1), Math.floor(z.z));
      if (zf === SPIKES) { z.hp -= 30 * dt; z.hurt = 0.1; }
      if (zf === SHOCK_FENCE && this.powered.has(`${Math.floor(z.x)},${Math.floor(z.y + 0.1)},${Math.floor(z.z)}`)) { z.hp -= 45 * dt; z.hurt = 0.1; }
      if (zf === LAVA) z.hp -= 60 * dt;
      if (blocked && z.ground) {
        const fx = Math.floor(z.x + ux * 0.6), fz = Math.floor(z.z + uz * 0.6), fy = Math.floor(z.y + 0.01);
        const foot = this.world.solid(fx, fy, fz, true), head = this.world.solid(fx, fy + 1, fz, true);
        if (foot && !head && !this.world.solid(fx, fy + 2, fz, true) && !this.world.solid(Math.floor(z.x), fy + 2, Math.floor(z.z), true)) z.vy = JUMP * 0.95;
        else {
          const by = head ? fy + 1 : fy;
          const b = this.world.get(fx, by, fz);
          if (b === STEEL || b === STEEL_BARRICADE || b === BARRIER || b === KEYPAD_DOOR) z.breakT = 0;
          else if (b !== AIR && b !== WATER && b !== LAVA && b !== SPIKES) {
            z.breakT += dt * k.dig;
            if (z.breakT >= (BLOCKS[b]?.hp ?? 1)) { this.world.set(fx, by, fz, AIR); z.breakT = 0; this.events.push("crash"); }
          }
        }
      } else z.breakT = Math.max(0, z.breakT - dt * 0.5);
      if (victim && dist < 1.2 && Math.abs(victim.y - z.y) < 1.6 && z.cd <= 0 && clearShot(this.world, [z.x,z.y+0.9,z.z], [victim.x,victim.y+0.9,victim.z])) {
        if (victim.id) this.onNetDamage?.(victim.id, k.dmg);
        else { p.health -= k.dmg; this.events.push("hurt"); this.hurtFlash = 0.35; }
        z.cd = 1;
      }
    }
    this.zombies = this.zombies.filter((z) => z.hp > 0 && z.y > -5);
    for (const a of this.animals) {
      a.turn -= dt; a.hurt = Math.max(0, a.hurt - dt);
      if (a.turn <= 0) { a.turn = 2 + Math.random() * 4; if (a.hurt <= 0) a.yaw += (Math.random() - 0.5) * 2.5; }
      const sp = a.hurt > 0 ? 4 : a.turn % 3 < 1.2 ? 0 : 1.1;
      const blocked = this.move(a, Math.sin(a.yaw) * sp * dt, Math.cos(a.yaw) * sp * dt, dt, 0.35, 1, true);
      if (blocked && a.ground) { a.vy = JUMP * 0.9; a.yaw += 1.5; }
    }
    this.animals = this.animals.filter((a) => a.y > -5);
    }
    if (this.invincible) p.health = 100;
    if (p.health <= 0) { p.health = 0; this.status = "dead"; }
  }

  private detonateMobCharge(charge: MobCharge) {
    const hostile = charge.kind === "walker" || charge.kind === "runner" || charge.kind === "brute";
    const capacity = hostile ? 100 - this.zombies.length : 400 - this.animals.length;
    let spawned = 0;
    for (let i = 0; i < Math.min(charge.count, capacity); i++) {
      const angle = i * 2.4, radius = 1 + Math.sqrt(i) * 0.75;
      const x = charge.x + Math.sin(angle) * radius, z = charge.z + Math.cos(angle) * radius;
      if (x < 1 || z < 1 || x >= this.world.w - 1 || z >= this.world.d - 1) continue;
      const y = this.world.surface(Math.floor(x), Math.floor(z));
      if (this.overlaps(x, y + 0.01, z, PW, PH) || [WATER, LAVA].includes(this.world.get(Math.floor(x), y - 1, Math.floor(z)))) continue;
      if (charge.kind === "walker" || charge.kind === "runner" || charge.kind === "brute") this.zombies.push({ id: this.nextId++, x, y, z, vy: 0, hp: (60 + this.day * 10) * ZOMBIE_KINDS[charge.kind].hp, cd: 1, breakT: 0, ground: false, hurt: 0, yaw: angle, kind: charge.kind });
      else this.animals.push({ id: this.nextId++, kind: charge.kind, x, y, z, vy: 0, ground: false, yaw: angle, hp: charge.kind === "deer" ? 30 : 50, turn: 3, hurt: 0 });
      spawned++;
    }
    this.toast(`Spawned ${spawned} ${charge.kind}${spawned === 1 ? "" : "s"}`);
  }

  spawnZombie() {
    // Spawn out of reach: 20-30 blocks away, preferably behind the player.
    let x = 1.5, z = 1.5;
    for (let tries = 0; tries < 12; tries++) {
      const behind = this.p.yaw + Math.PI + (Math.random() - 0.5) * (tries < 6 ? 2 : 6.28);
      const r = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
      x = Math.min(this.world.w - 1.5, Math.max(1.5, this.p.x - Math.sin(behind) * r));
      z = Math.min(this.world.d - 1.5, Math.max(1.5, this.p.z - Math.cos(behind) * r));
      if (Math.hypot(x - this.p.x, z - this.p.z) >= SPAWN_MIN) break;
    }
    const y = Math.max(SEA, this.world.surface(Math.floor(x), Math.floor(z)));
    const roll = Math.random(), kind: ZombieKind = this.day >= 3 && roll < 0.15 ? "brute" : this.day >= 2 && roll < 0.4 ? "runner" : "walker";
    this.zombies.push({ id: this.nextId++, x, y, z, vy: 0, hp: (60 + this.day * 10) * ZOMBIE_KINDS[kind].hp, cd: 0, breakT: 0, ground: false, hurt: 0, yaw: 0, kind });
    this.spawnedThisNight++; this.events.push("groan");
  }
}
