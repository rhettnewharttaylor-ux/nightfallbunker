import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Game } from "@/game/sim";
import { z } from "zod";
import { BLOCKS, MAP_SIZES, H, KEYPAD_DOOR } from "@/game/world";
import { snapshotGame } from "@/game/saves";
import { actionSchema, applySharedAttack, applySharedState, coordinator, playerStateSchema, sharedState, terrainSchema, type SharedPlayer } from "@/game/multiplayer";

type NetState = SharedPlayer;
type Edit = [number, number, number, number];
const NET_TICK = 0.5;
const EDIT_FLUSH = 0.25;
const editSchema = z.array(z.tuple([z.number().int(), z.number().int(), z.number().int(), z.number().int().refine((b) => b === 0 || Boolean(BLOCKS[b]))])).max(400);
const tmp = new THREE.Vector3();
const COLORS = ["#d9a441", "#4a90c2", "#c2554a", "#6fae5a", "#9a6fc2", "#c27d4a", "#4ac2b3"];

/** Shares one world between signed-in players: positions, block edits, roster. */
export function Multiplayer({ game, worldId, ownerId, playerId, name, onRoster }: { game: Game; worldId: string; ownerId: string; playerId: string; name: string; onRoster: (names: string[]) => void }) {
  const [ids, setIds] = useState<string[]>([]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const roster = useRef(new Set<string>());
  const states = useRef(new Map<string, NetState>());
  const meshes = useRef(new Map<string, THREE.Group>());
  const outbox = useRef<Edit[]>([]);
  const applying = useRef(false);
  const acc = useRef(0), editAcc = useRef(0);
  const last = useRef({ x: 0, y: 0, z: 0, ry: 0, at: -10 });
  const rosterCb = useRef(onRoster); rosterCb.current = onRoster;
  const nameRef = useRef(name); nameRef.current = name;
  const host = useRef<string | null>(null);
  const sequence = useRef(0), received = useRef(-1);
  const ready = useRef(false);
  const initial = useRef<{ transfer: string; total: number; chunks: Map<number, string> } | null>(null);
  const transfers = useRef<{ target: string; transfer: string; index: number; total: number; data: string }[]>([]);
  const lastAttack = useRef(new Map<string, number>());
  const seenActions = useRef(new Set<string>());
  const send = (event: string, payload: object) => { void channelRef.current?.send({ type: "broadcast", event, payload }); };

  useEffect(() => {
    ready.current = false; received.current = -1; states.current.clear(); outbox.current = []; transfers.current = [];
    const channel = supabase.channel(`world:${worldId}`, { config: { private: true, broadcast: { self: false }, presence: { key: playerId } } });
    const toolsAllowed = () => game.netSharedTools && [...states.current.values()].every((p) => p.shareTools) && states.current.size === roster.current.size;
    game.netToolsAllowed = toolsAllowed;
    game.onNetAction = (action) => send("action", { id: playerId, nonce: crypto.randomUUID(), action });
    game.onNetDamage = (id, damage) => send("damage", { id: playerId, target: id, damage });
    channel
      .on("broadcast", { event: "state" }, ({ payload }) => { const result = playerStateSchema.safeParse(payload); if (result.success && roster.current.has(result.data.id)) { states.current.set(result.data.id, result.data); game.netPlayers = [...states.current.values()]; } })
      .on("broadcast", { event: "edits" }, ({ payload }) => {
        if (!roster.current.has(payload.id)) return;
        const result = editSchema.safeParse(payload.edits); if (!result.success) return;
        const list = result.data;
        applying.current = true;
        try {
          for (const [x, y, z, b] of list) if (game.world.inBounds(x, y, z)) game.world.set(x, y, z, b);
          const doors = sharedState(game).keypadDoors;
          if (Array.isArray(payload.doors)) for (const raw of payload.doors) {
            const parsed = sharedState(game); parsed.keypadDoors = [raw];
            const valid = terrainSchema.safeParse({}); // Door metadata is validated below without changing terrain.
            void valid;
            if (!Array.isArray(raw) || typeof raw[0] !== "string" || !/^\d+,\d+,\d+$/.test(raw[0]) || !raw[1] || typeof raw[1].pin !== "string" || !/^\d{4}$/.test(raw[1].pin)) continue;
            const [x,y,z] = raw[0].split(",").map(Number);
            if (x === undefined || y === undefined || z === undefined || game.world.get(x,y,z) !== KEYPAD_DOOR) continue;
            if (!game.world.keypadDoors.has(raw[0])) game.world.keypadDoors.set(raw[0], { pin: raw[1].pin, open: false });
          }
          void doors;
        } finally { applying.current = false; }
        if (host.current === playerId && payload.id !== playerId) outbox.current.push(...list);
      })
      .on("broadcast", { event: "shared" }, ({ payload }) => {
        if (payload.id !== host.current || host.current === playerId || !Number.isInteger(payload.sequence) || payload.sequence <= received.current) return;
        applying.current = true;
        try { if (applySharedState(game, payload.state)) received.current = payload.sequence; } finally { applying.current = false; }
      })
      .on("broadcast", { event: "request" }, ({ payload }) => {
        if (host.current !== playerId || !roster.current.has(payload.id)) return;
        const snapshot = snapshotGame(game);
        const data = JSON.stringify(terrainSchema.parse(snapshot));
        const transfer = crypto.randomUUID(), total = Math.ceil(data.length / 24000);
        transfers.current = transfers.current.filter((p) => p.target !== payload.id);
        for (let index=0; index<total; index++) transfers.current.push({ target: payload.id, transfer, index, total, data: data.slice(index*24000,(index+1)*24000) });
      })
      .on("broadcast", { event: "terrain" }, ({ payload }) => {
        if (payload.id !== host.current || payload.target !== playerId || typeof payload.transfer !== "string" || typeof payload.data !== "string" || payload.data.length > 24000 || !Number.isInteger(payload.total) || payload.total < 1 || payload.total > 400 || !Number.isInteger(payload.index) || payload.index < 0 || payload.index >= payload.total) return;
        if (initial.current?.transfer !== payload.transfer) initial.current = { transfer: payload.transfer, total: payload.total, chunks: new Map() };
        initial.current.chunks.set(payload.index, payload.data);
        if (initial.current.chunks.size !== initial.current.total) return;
        try {
          const raw = Array.from({ length: payload.total }, (_,i) => initial.current?.chunks.get(i) ?? "").join("");
          const terrain = terrainSchema.parse(JSON.parse(raw));
          if (MAP_SIZES[terrain.size] !== game.world.w || terrain.blocks.reduce((n,[,count])=>n+count,0) !== game.world.w*game.world.d*H) return;
          let offset=0; for (const [block,count] of terrain.blocks) { game.world.data.fill(block,offset,offset+count); offset+=count; }
          game.world.waterLevels = new Map(terrain.waterFlow); game.world.bunkers = terrain.bunkers; game.seed = terrain.seed;
          game.world.invalidateMeshes(); game.world.resumeWater(); game.updatePower(); ready.current = true; initial.current = null;
        } catch { game.toast("Live world could not be received. Rejoin the world."); }
      })
      .on("broadcast", { event: "damage" }, ({ payload }) => {
        if (payload.id !== host.current || payload.target !== playerId || !Number.isFinite(payload.damage) || payload.damage < 0 || payload.damage > 20) return;
        if (!game.invincible && game.status === "playing") { game.p.health = Math.max(0, game.p.health-payload.damage); game.hurtFlash = 0.35; game.events.push("hurt"); if (game.p.health === 0) game.status="dead"; }
      })
      .on("broadcast", { event: "action" }, ({ payload }) => {
        if (host.current !== playerId || !roster.current.has(payload.id) || typeof payload.nonce !== "string" || seenActions.current.has(payload.nonce)) return;
        const result = actionSchema.safeParse(payload.action), player = states.current.get(payload.id);
        if (!result.success || !player) return;
        seenActions.current.add(payload.nonce); if (seenActions.current.size > 2000) seenActions.current.clear();
        const action=result.data;
        if (action.type === "attack") {
          const now=performance.now(); if (now-(lastAttack.current.get(player.id)??-1000)<250) return;
          lastAttack.current.set(player.id,now); applySharedAttack(game,player,action.mob,action.animal); return;
        }
        if (action.type === "bomb" || action.type === "charge") {
          const part=action.type === "bomb" ? action.bomb : action.charge;
          if (player.health <= 0 || Math.hypot(part.x-player.x,part.y-player.y,part.z-player.z)>6 || !game.world.inBounds(Math.floor(part.x),Math.floor(part.y),Math.floor(part.z))) return;
          if (action.type === "bomb" && game.bombs.length < 100) game.bombs.push(action.bomb);
          if (action.type === "charge" && toolsAllowed() && game.mobCharges.length < 8) game.mobCharges.push(action.charge);
          return;
        }
        if (!toolsAllowed()) return;
        if (action.type === "clear") { game.zombies=[]; game.animals=[]; game.fish=[]; game.mobCharges=[]; game.spawnedThisNight=game.spawnQuota; game.spawnT=0; }
        if (action.type === "sun" && !(action.night && game.alwaysDay)) game.time=Math.floor(game.time/game.cycle)*game.cycle+(action.night?game.dayLen+1:12);
        if (action.type === "alwaysDay" && game.extendedSandbox) { game.alwaysDay=action.on; if(action.on) game.time=Math.floor(game.time/game.cycle)*game.cycle+12; }
      })
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ name: string }>();
        const others = Object.keys(state).filter((id) => id !== playerId);
        roster.current = new Set(others);
        for (const id of [...states.current.keys()]) if (!roster.current.has(id)) states.current.delete(id);
        setIds(others);
        const next=coordinator(Object.keys(state),ownerId);
        if (next !== host.current) { host.current=next; received.current=-1; sequence.current=0; }
        game.netRole=next===playerId?"host":"follower";
        game.netPlayers=[...states.current.values()];
        if (next===playerId) ready.current=true;
        else if (!ready.current && next) send("request", { id: playerId });
        rosterCb.current(others.map((id) => state[id]?.[0]?.name ?? "Survivor"));
      })
      .subscribe((status) => { console.log("[net] channel:", status); if (status === "SUBSCRIBED") void channel.track({ name: nameRef.current }); });
    channelRef.current = channel;
    return () => { channelRef.current = null; game.world.onEdit = null; game.netRole=null; game.netPlayers=[]; game.onNetAction=null; game.onNetDamage=null; game.netToolsAllowed=null; void supabase.removeChannel(channel); rosterCb.current([]); };
  }, [worldId, ownerId, playerId, game]);

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    game.world.onEdit = (x, y, z, b) => { if (!applying.current) outbox.current.push([x, y, z, b]); };
    const k = 1 - Math.exp(-12 * dt);
    for (const [id, s] of states.current) {
      const g = meshes.current.get(id); if (!g) continue;
      g.visible = s.health > 0 && !s.invisible; g.scale.setScalar(s.mini ? 0.55 : 1); tmp.set(s.x, s.y, s.z);
      if (g.position.distanceTo(tmp) > 5) g.position.copy(tmp); else g.position.lerp(tmp, k);
      const dy = s.ry - g.rotation.y; g.rotation.y += Math.atan2(Math.sin(dy), Math.cos(dy)) * k;
    }
    const channel = channelRef.current;
    if (!channel || document.hidden) return;
    editAcc.current += Math.min(raw, 1);
    if (editAcc.current >= EDIT_FLUSH && outbox.current.length) {
      editAcc.current = 0;
      const edits = outbox.current.splice(0, 400);
      void channel.send({ type: "broadcast", event: "edits", payload: { id: playerId, edits, doors: [...game.world.keypadDoors] } });
    }
    acc.current += Math.min(raw, 1); if (acc.current < NET_TICK) return; acc.current = 0;
    if (host.current === playerId) {
      send("shared", { id: playerId, sequence: ++sequence.current, state: sharedState(game) });
      const part=transfers.current.shift(); if(part) send("terrain", { id: playerId,...part });
    }
    const r = (v: number) => Math.round(v * 100) / 100;
    const x = r(game.p.x), y = r(game.p.y), z = r(game.p.z), ry = r(game.p.yaw + Math.PI);
    const l = last.current;
    if (Math.abs(x - l.x) + Math.abs(y - l.y) + Math.abs(z - l.z) + Math.abs(ry - l.ry) < 0.01 && clock.elapsedTime - l.at < 1) return;
    last.current = { x, y, z, ry, at: clock.elapsedTime };
    void channel.send({ type: "broadcast", event: "state", payload: { id: playerId, x, y, z, ry, yaw:game.p.yaw, pitch:game.p.pitch, health:game.p.health, sword:game.tools.sword, invisible:game.invisible, flight:game.flight, mini:game.mini, shareTools:game.netSharedTools } });
  });

  return <>{ids.map((id, i) => {
    const shirt = COLORS[i % COLORS.length] ?? "#d9a441";
    return <group key={id} visible={false} ref={(g) => { if (g) meshes.current.set(id, g); else meshes.current.delete(id); }}>
      <mesh position={[0, 1.55, 0]}><boxGeometry args={[0.45, 0.45, 0.45]} /><meshLambertMaterial color="#e0b48a" /></mesh>
      <mesh position={[0, 1.6, 0.23]}><boxGeometry args={[0.3, 0.08, 0.02]} /><meshBasicMaterial color="#2b2f3a" /></mesh>
      <mesh position={[0, 1.0, 0]}><boxGeometry args={[0.55, 0.7, 0.3]} /><meshLambertMaterial color={shirt} /></mesh>
      <mesh position={[-0.36, 1.0, 0]}><boxGeometry args={[0.16, 0.65, 0.16]} /><meshLambertMaterial color={shirt} /></mesh>
      <mesh position={[0.36, 1.0, 0]}><boxGeometry args={[0.16, 0.65, 0.16]} /><meshLambertMaterial color={shirt} /></mesh>
      <mesh position={[-0.13, 0.33, 0]}><boxGeometry args={[0.22, 0.65, 0.26]} /><meshLambertMaterial color="#3b4a5a" /></mesh>
      <mesh position={[0.13, 0.33, 0]}><boxGeometry args={[0.22, 0.65, 0.26]} /><meshLambertMaterial color="#3b4a5a" /></mesh>
    </group>;
  })}</>;
}
