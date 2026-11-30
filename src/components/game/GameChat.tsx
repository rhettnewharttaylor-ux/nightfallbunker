import { Suspense, useEffect, useRef, useState } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { MessageSquare, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { CHAT_MAX_LENGTH, canSendChat, chatBodySchema } from "@/game/chat";

const messagesQuery = (worldId: string) => queryOptions({
  queryKey: ["world-chat", worldId],
  queryFn: async () => {
    const { data, error } = await supabase.from("world_messages").select("id,user_id,sender_name,body,created_at").eq("world_id", worldId).order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error("Could not load chat.");
    return (data ?? []).reverse();
  },
});

export function GameChat({ worldId, playerId, onTyping }: { worldId: string; playerId: string; onTyping: (typing: boolean) => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea,form")) return;
      if (e.code === "KeyT" && !e.repeat) { e.preventDefault(); setOpen(true); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return <div className="absolute bottom-32 left-4 z-40 w-[min(340px,calc(100vw-32px))]" onMouseDown={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
    {!open ? <Button size="sm" className="bg-hud text-hud-ink border border-hud-track" onClick={() => setOpen(true)}><MessageSquare size={16} />Chat</Button> : <section className="hud-panel !p-3" aria-label="World chat">
      <header className="mb-2 flex items-center justify-between"><h2 className="font-display text-sm">World chat</h2><Button size="icon" variant="ghost" aria-label="Close chat" onClick={() => { onTyping(false); setOpen(false); }}><X size={16} /></Button></header>
      <Suspense fallback={<p role="status" className="text-sm">Connecting…</p>}><ChatMessages worldId={worldId} playerId={playerId} onTyping={onTyping} /></Suspense>
    </section>}
  </div>;
}

function ChatMessages({ worldId, playerId, onTyping }: { worldId: string; playerId: string; onTyping: (typing: boolean) => void }) {
  const client = useQueryClient();
  const query = messagesQuery(worldId);
  const { data } = useSuspenseQuery(query);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lastSent = useRef(-Infinity);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [data]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { if (timer) return; timer = setTimeout(() => { timer = undefined; void client.invalidateQueries({ queryKey: ["world-chat", worldId] }); }, 150); };
    const channel = supabase.channel(`chat-${worldId}-${crypto.randomUUID()}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "world_messages", filter: `world_id=eq.${worldId}` }, refresh).subscribe((status) => { if (status === "SUBSCRIBED") refresh(); });
    return () => { if (timer) clearTimeout(timer); void supabase.removeChannel(channel); onTyping(false); };
  }, [worldId, client, onTyping]);
  return <>
    <div role="log" aria-label="Chat messages" aria-live="polite" className="max-h-[min(220px,30dvh)] space-y-2 overflow-y-auto text-sm select-text">
      {data.length === 0 && <p className="text-hud-ink/60">No messages yet.</p>}
      {data.map((m) => <p key={m.id} className="break-words"><span className={m.user_id === playerId ? "text-primary font-semibold" : "text-hud-ink font-semibold"}>{m.sender_name}</span><span className="text-hud-ink/50"> · {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span><br />{m.body}</p>)}<div ref={end} />
    </div>
    <form className="mt-3 flex gap-2" onSubmit={async (event) => {
      event.preventDefault();
      if (busy || !canSendChat(body, lastSent.current, Date.now())) { setError("Wait a second, or write a message first."); return; }
      setBusy(true); setError("");
      try {
        const { error: failure } = await supabase.from("world_messages").insert({ world_id: worldId, user_id: playerId, body: chatBodySchema.parse(body) });
        if (failure) throw new Error(failure.message.includes("Wait a second") ? "Wait a second before sending again." : "Message not sent. Check your connection and world membership.");
        lastSent.current = Date.now(); setBody(""); await client.invalidateQueries({ queryKey: ["world-chat", worldId] });
      } catch (failure) { setError(failure instanceof Error ? failure.message : "Message not sent."); } finally { setBusy(false); }
    }}>
      <input autoFocus aria-label="Chat message" placeholder="Message your team…" maxLength={CHAT_MAX_LENGTH} value={body} className="h-10 w-full min-w-0 rounded border border-hud-track bg-hud text-hud-ink px-2 text-sm select-text" onFocus={() => onTyping(true)} onBlur={() => onTyping(false)} onChange={(e) => setBody(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
      <Button size="icon" type="submit" aria-label="Send message" disabled={busy || !body.trim()}><Send size={16} /></Button>
    </form>
    {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
  </>;
}