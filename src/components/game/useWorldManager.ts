import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAccount } from "@/components/auth/AccountProvider";
import { Game } from "@/game/sim";
import { restoreGame, snapshotGame } from "@/game/saves";
import { listWorlds, loadWorld, saveWorld, deleteWorld, createInvite, joinWorld, listSharedWorlds, leaveWorld } from "@/game/worlds.functions";

export function useWorldManager(game: Game) {
  const { user } = useAccount();
  const userRef = useRef(user); userRef.current = user;
  const active = useRef<{ id: string; revision: number; owner: string; guest?: boolean } | null>(null);
  const [online, setOnline] = useState<{ id: string; host: boolean; ownerId: string; code?: string } | null>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [name, setName] = useState("My bunker world");
  const [message, setMessage] = useState("");
  const nameRef = useRef(name); nameRef.current = name;
  const queryClient = useQueryClient();
  const list = useServerFn(listWorlds), load = useServerFn(loadWorld), saveFn = useServerFn(saveWorld), removeFn = useServerFn(deleteWorld);
  const inviteFn = useServerFn(createInvite), joinFn = useServerFn(joinWorld), sharedFn = useServerFn(listSharedWorlds), leaveFn = useServerFn(leaveWorld);
  const shared = useQuery({ queryKey: ["shared-worlds", user?.id], queryFn: () => sharedFn(), enabled: !!user, retry: 1 });
  const worlds = useQuery({ queryKey: ["worlds", user?.id], queryFn: () => list(), enabled: !!user, retry: 1 });
  const newWorld = () => { active.current = null; setOnline(null); setName("My bunker world"); setMessage(""); };

  const save = useCallback(async () => {
    const owner = userRef.current?.id;
    if (!owner) { setMessage("Sign in to save this world."); return false; }
    if (busy.current || game.status === "title") return false;
    if (active.current?.guest) { setMessage("The world's owner saves shared worlds."); return true; }
    busy.current = true; setPending(true); setMessage("Saving…");
    const current = active.current?.owner === owner ? active.current : { id: crypto.randomUUID(), owner, revision: 0 };
    try {
      const result = await saveFn({ data: { id: current.id, revision: current.revision, name: nameRef.current.trim() || "My bunker world", snapshot: JSON.stringify(snapshotGame(game)) } });
      if (userRef.current?.id !== owner) return false;
      active.current = { ...current, revision: result.revision };
      setOnline((o) => o ?? { id: current.id, host: true, ownerId: owner });
      setMessage("Saved to your account");
      await queryClient.invalidateQueries({ queryKey: ["worlds", owner] });
      return true;
    } catch (e) { setMessage(e instanceof Error ? e.message : "Save failed. Please try again."); return false; }
    finally { busy.current = false; setPending(false); }
  }, [game, queryClient, saveFn]);

  const open = async (id: string) => {
    if (busy.current || !user) return false;
    if (game.status !== "title" && !window.confirm("Open another world? Unsaved changes to this world will be lost.")) return false;
    busy.current = true; setPending(true); const owner = user.id;
    try {
      const row = await load({ data: { id } });
      if (userRef.current?.id !== owner) return false;
      restoreGame(game, row.payload); setName(row.name);
      active.current = { id: row.id, revision: row.revision, owner, guest: !row.isOwner };
      setOnline({ id: row.id, host: row.isOwner, ownerId: row.user_id, ...(row.invite_code ? { code: row.invite_code } : {}) });
      setMessage(row.isOwner ? "World restored" : "Joined shared world"); return true;
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not open world"); return false; }
    finally { busy.current = false; setPending(false); }
  };
  const invite = async () => {
    if (!active.current || active.current.guest) { if (!(await save())) return; }
    const id = active.current?.id; if (!id) return;
    try { const { code } = await inviteFn({ data: { id } }); setOnline({ id, host: true, ownerId: user?.id ?? "", code }); setMessage(`Invite code: ${code}`); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not create invite"); }
  };
  const join = async (code: string) => {
    if (!user) return false;
    try { const { id } = await joinFn({ data: { code } }); await queryClient.invalidateQueries({ queryKey: ["shared-worlds", user.id] }); return await open(id); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not join"); return false; }
  };
  const leave = async (id: string) => {
    if (!user || !window.confirm("Leave this shared world?")) return;
    try { await leaveFn({ data: { id } }); await queryClient.invalidateQueries({ queryKey: ["shared-worlds", user.id] }); setMessage("Left shared world"); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not leave"); }
  };
  const remove = async (id: string) => {
    if (busy.current || !user || !window.confirm("Permanently delete this saved world?")) return;
    busy.current = true; setPending(true);
    try { await removeFn({ data: { id } }); if (active.current?.id === id) active.current = null; await queryClient.invalidateQueries({ queryKey: ["worlds", user.id] }); setMessage("World deleted"); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not delete world"); }
    finally { busy.current = false; setPending(false); }
  };
  useEffect(() => {
    const id = setInterval(() => { if (userRef.current && game.status === "playing" && !busy.current) void save(); }, 60_000);
    const beforeUnload = (e: BeforeUnloadEvent) => { if (game.status !== "title") { e.preventDefault(); } };
    window.addEventListener("beforeunload", beforeUnload);
    return () => { clearInterval(id); window.removeEventListener("beforeunload", beforeUnload); };
  }, [game, save]);
  useEffect(() => {
    if (active.current?.owner !== user?.id) active.current = null;
    if (!user) { setMessage(""); return; }
    const pendingWorld = sessionStorage.getItem("nightfall-oauth-world");
    if (pendingWorld) {
      try { const data = JSON.parse(pendingWorld) as { name: string; snapshot: unknown }; if (game.status === "title") { restoreGame(game, data.snapshot); setName(data.name); } }
      catch { setMessage("Your temporary world could not be restored."); }
      sessionStorage.removeItem("nightfall-oauth-world");
    }
  }, [user?.id, game]);
  return { worlds, shared, online, invite, join, leave, save, open, remove, newWorld, name, setName, pending, message };
}