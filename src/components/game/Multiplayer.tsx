import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Game } from "@/game/sim";

type NetState = { id: string; x: number; y: number; z: number; ry: number };
type Edit = [number, number, number, number];
const NET_TICK = 1 / 6; // up to 8 players stays under the realtime budget
const EDIT_FLUSH = 0.1;
const tmp = new THREE.Vector3();
const COLORS = ["#d9a441", "#4a90c2", "#c2554a", "#6fae5a", "#9a6fc2", "#c27d4a", "#4ac2b3"];

/** Shares one world between signed-in players: positions, block edits, roster. */
export function Multiplayer({ game, worldId, playerId, name, onRoster }: { game: Game; worldId: string; playerId: string; name: string; onRoster: (names: string[]) => void }) {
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

  useEffect(() => {
    const channel = supabase.channel(`world:${worldId}`, { config: { broadcast: { self: false }, presence: { key: playerId } } });
    channel
      .on("broadcast", { event: "state" }, ({ payload }) => { const s = payload as NetState; if (roster.current.has(s.id)) states.current.set(s.id, s); })
      .on("broadcast", { event: "edits" }, ({ payload }) => {
        const list = (payload as { edits: Edit[] }).edits;
        applying.current = true;
        try { for (const [x, y, z, b] of list) game.world.set(x, y, z, b); } finally { applying.current = false; }
      })
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ name: string }>();
        const others = Object.keys(state).filter((id) => id !== playerId);
        roster.current = new Set(others);
        for (const id of [...states.current.keys()]) if (!roster.current.has(id)) states.current.delete(id);
        setIds(others);
        rosterCb.current(others.map((id) => state[id]?.[0]?.name ?? "Survivor"));
      })
      .subscribe((status) => { console.log("[net] channel:", status); if (status === "SUBSCRIBED") void channel.track({ name: nameRef.current }); });
    channelRef.current = channel;
    return () => { channelRef.current = null; game.world.onEdit = null; void supabase.removeChannel(channel); rosterCb.current([]); };
  }, [worldId, playerId, game]);

  useFrame(({ clock }, raw) => {
    const dt = Math.min(raw, 0.05);
    game.world.onEdit = (x, y, z, b) => { if (!applying.current) outbox.current.push([x, y, z, b]); };
    const k = 1 - Math.exp(-12 * dt);
    for (const [id, s] of states.current) {
      const g = meshes.current.get(id); if (!g) continue;
      g.visible = true; tmp.set(s.x, s.y, s.z);
      if (g.position.distanceTo(tmp) > 5) g.position.copy(tmp); else g.position.lerp(tmp, k);
      const dy = s.ry - g.rotation.y; g.rotation.y += Math.atan2(Math.sin(dy), Math.cos(dy)) * k;
    }
    const channel = channelRef.current;
    if (!channel || document.hidden) return;
    editAcc.current += dt;
    if (editAcc.current >= EDIT_FLUSH && outbox.current.length) {
      editAcc.current = 0;
      const edits = outbox.current.splice(0, 400);
      void channel.send({ type: "broadcast", event: "edits", payload: { edits } });
    }
    acc.current += dt; if (acc.current < NET_TICK) return; acc.current = 0;
    const r = (v: number) => Math.round(v * 100) / 100;
    const x = r(game.p.x), y = r(game.p.y), z = r(game.p.z), ry = r(game.p.yaw + Math.PI);
    const l = last.current;
    if (Math.abs(x - l.x) + Math.abs(y - l.y) + Math.abs(z - l.z) + Math.abs(ry - l.ry) < 0.01 && clock.elapsedTime - l.at < 1) return;
    last.current = { x, y, z, ry, at: clock.elapsedTime };
    void channel.send({ type: "broadcast", event: "state", payload: { id: playerId, x, y, z, ry } });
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
