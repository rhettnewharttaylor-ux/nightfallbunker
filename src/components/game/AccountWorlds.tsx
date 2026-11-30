import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { lovable } from "@/integrations/lovable";
import { PasswordAccount } from "@/components/auth/PasswordAccount";
import { getLoginName, setLoginName } from "@/components/auth/password.functions";
import { useAccount } from "@/components/auth/AccountProvider";
import { getProfile, updateProfile } from "@/game/worlds.functions";
import { snapshotGame } from "@/game/saves";
import type { Game } from "@/game/sim";
import type { useWorldManager } from "./useWorldManager";
import { Button } from "@/components/ui/button";
import { Trash2, FolderOpen, Save, X, UserPlus, LogOut } from "lucide-react";

export function AccountWorlds({ game, manager, close, onOpened }: { game: Game; manager: ReturnType<typeof useWorldManager>; close: () => void; onOpened: () => void }) {
  const { user, loading, signOut } = useAccount();
  const [error, setError] = useState(""); const [authBusy, setAuthBusy] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [handle, setHandle] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const queryClient = useQueryClient();
  const fetchProfile = useServerFn(getProfile), editProfile = useServerFn(updateProfile);
  const fetchHandle = useServerFn(getLoginName), editHandle = useServerFn(setLoginName);
  const loginName = useQuery({ queryKey: ["login-name", user?.id], queryFn: () => fetchHandle(), enabled: !!user, retry: 1 });
  const preserveWorld = () => { if (game.status !== "title") sessionStorage.setItem("nightfall-oauth-world", JSON.stringify({ name: manager.name, snapshot: snapshotGame(game) })); };
  const profile = useQuery({ queryKey: ["profile", user?.id], queryFn: () => fetchProfile(), enabled: !!user, retry: 1 });
  const signIn = async (provider: "google" | "apple" | "lovable") => {
    setAuthBusy(true); setError("");
    try {
      preserveWorld();
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
    } catch (e) { setError(e instanceof Error ? e.message : "Sign-in failed. Try again."); }
    finally { setAuthBusy(false); }
  };
  const logout = async () => {
    setAuthBusy(true); setError("");
    try {
      if (game.status !== "title" && !(await manager.save())) return;
      await signOut(); game.status = "title"; game.paused = false; game.clearInput(); sessionStorage.removeItem("nightfall-oauth-world"); close();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not sign out"); }
    finally { setAuthBusy(false); }
  };
  return <div className="absolute inset-0 z-50 flex items-center justify-center bg-overlay/80 p-3" onMouseDown={(e) => e.stopPropagation()}>
    <section role="dialog" aria-label="Account and worlds" className="hud-panel max-h-[92dvh] w-[min(540px,96vw)] overflow-y-auto !p-5">
      <header className="flex items-center justify-between gap-3"><h2 className="font-display text-xl">{user ? "Your worlds" : "Save your worlds"}</h2><Button variant="ghost" size="icon" aria-label="Close account" className="text-hud-ink" onClick={close}><X /></Button></header>
      {loading ? <p className="my-5">Checking account…</p> : !user ? <div className="my-5 space-y-3">
        <PasswordAccount beforeSignIn={preserveWorld} />
        <Button className="google-sign-in w-full" disabled={authBusy} onClick={() => void signIn("google")}><svg aria-hidden="true" viewBox="0 0 24 24" className="!size-[18px]"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continue with Google</Button>
        <Button className="apple-sign-in w-full" disabled={authBusy} onClick={() => void signIn("apple")}>Continue with Apple</Button>
        <Button variant="outline" className="w-full text-hud-ink" disabled={authBusy} onClick={() => void signIn("lovable")}>Sign in with Lovable</Button>
      </div> : <>
        <form className="my-4 flex flex-wrap items-end gap-2" onSubmit={async (e) => { e.preventDefault(); setError(""); try { await editProfile({ data: { name: draftName ?? profile.data?.display_name ?? "Survivor" } }); await queryClient.invalidateQueries({ queryKey: ["profile", user.id] }); setError("Display name saved"); } catch (e) { setError(e instanceof Error ? e.message : "Could not save profile"); } }}>
          <label className="min-w-0 flex-1 text-xs">Display name<input aria-label="Display name" maxLength={40} required className="mt-1 h-10 w-full bg-hud-track px-3 text-base" value={draftName ?? profile.data?.display_name ?? ""} onChange={(e) => setDraftName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></label>
          <Button type="submit" disabled={profile.isPending}>Save name</Button>
        </form>
        <form className="my-4 flex flex-wrap items-end gap-2" onSubmit={async (e) => { e.preventDefault(); setError(""); try { const result = await editHandle({ data: { username: handle ?? loginName.data ?? "" } }); setHandle(result.username); await queryClient.invalidateQueries({ queryKey: ["login-name", user.id] }); setError("Username saved"); } catch (e) { setError(e instanceof Error ? e.message : "Could not save username"); } }}>
          <label className="min-w-0 flex-1 text-xs">Username<input aria-label="Username" minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required autoComplete="username" className="mt-1 h-10 w-full bg-hud-track px-3 text-base" value={handle ?? loginName.data ?? ""} onChange={(e) => setHandle(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></label>
          <Button type="submit" disabled={loginName.isPending}>Save username</Button>
        </form>
        {profile.isError && <p role="alert" className="text-sm text-destructive">{profile.error.message}</p>}
        {game.status !== "title" && <div className="my-4 border-y border-hud-track py-4"><label className="text-xs">Current world<input aria-label="World name" maxLength={60} className="my-2 h-10 w-full bg-hud-track px-3 text-base" value={manager.name} onChange={(e) => manager.setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></label><Button className="w-full" disabled={manager.pending} onClick={() => void manager.save()}><Save />{manager.pending ? "Saving…" : "Save world"}</Button><p className="mt-2 text-xs text-hud-ink/70">Autosaves every minute while playing.</p>
          {!(manager.online && !manager.online.host) && <Button variant="outline" className="mt-2 w-full text-hud-ink" disabled={manager.pending} onClick={() => void manager.invite()}><UserPlus />Invite friends</Button>}
          {manager.online?.code && <p className="mt-2 text-sm">Invite code: <strong className="font-display tracking-widest">{manager.online.code}</strong></p>}</div>}
        <form className="my-4 flex items-end gap-2" onSubmit={async (e) => { e.preventDefault(); if (await manager.join(code)) { setCode(""); onOpened(); } }}>
          <label className="min-w-0 flex-1 text-xs">Join with invite code<input aria-label="Invite code" maxLength={12} required className="mt-1 h-10 w-full bg-hud-track px-3 text-base uppercase" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></label>
          <Button type="submit" disabled={manager.pending || code.trim().length < 4}>Join</Button>
        </form>
        <h3 className="mb-3 font-display text-sm">Saved worlds</h3>
        {manager.worlds.isPending ? <p>Loading worlds…</p> : manager.worlds.isError ? <div><p role="alert">Could not load your worlds.</p><Button variant="ghost" onClick={() => void manager.worlds.refetch()}>Retry</Button></div> : manager.worlds.data?.length === 0 ? <p className="my-5 text-sm text-hud-ink/70">No saved worlds yet.</p> : <div className="space-y-2">{manager.worlds.data?.map((world) => <div key={world.id} className="flex items-center gap-2 border-b border-hud-track py-3">
          <div className="min-w-0 flex-1"><p className="break-words font-display text-sm">{world.name}</p><p className="text-xs text-hud-ink/70">Day {world.day} · {world.size} · {new Date(world.updated_at).toLocaleDateString()}</p></div>
          <Button variant="ghost" size="icon" className="text-hud-ink" aria-label={`Open ${world.name}`} disabled={manager.pending} onClick={async () => { if (await manager.open(world.id)) onOpened(); }}><FolderOpen /></Button>
          <Button variant="ghost" size="icon" className="text-hud-ink" aria-label={`Delete ${world.name}`} disabled={manager.pending} onClick={() => void manager.remove(world.id)}><Trash2 /></Button>
        </div>)}</div>}
        {!!manager.shared.data?.length && <><h3 className="mb-3 mt-5 font-display text-sm">Shared with you</h3><div className="space-y-2">{manager.shared.data.map((world) => <div key={world.id} className="flex items-center gap-2 border-b border-hud-track py-3">
          <div className="min-w-0 flex-1"><p className="break-words font-display text-sm">{world.name}</p><p className="text-xs text-hud-ink/70">Day {world.day} · {world.size}</p></div>
          <Button variant="ghost" size="icon" className="text-hud-ink" aria-label={`Open ${world.name}`} disabled={manager.pending} onClick={async () => { if (await manager.open(world.id)) onOpened(); }}><FolderOpen /></Button>
          <Button variant="ghost" size="icon" className="text-hud-ink" aria-label={`Leave ${world.name}`} onClick={() => void manager.leave(world.id)}><LogOut /></Button>
        </div>)}</div></>}
        <Button variant="ghost" className="mt-5 w-full text-hud-ink" disabled={authBusy || manager.pending} onClick={() => void logout()}>Sign out{game.status !== "title" ? " & save" : ""}</Button>
      </>}
      {(error || manager.message) && <p className="mt-3 break-words text-sm text-hud-ink" role="status">{error || manager.message}</p>}
    </section>
  </div>;
}