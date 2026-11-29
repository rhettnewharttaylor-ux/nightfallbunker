import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { snapshotSchema } from "./saves";
import type { Json } from "@/integrations/supabase/types";

export const listWorlds = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from("world_saves").select("id,name,size,day,revision,updated_at").eq("user_id", context.userId).order("updated_at", { ascending: false });
  if (error) throw new Error("Could not fetch your worlds. Try again.");
  return data;
});
export const loadWorld = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("world_saves").select("*").eq("id", data.id).single();
    if (error || !row) throw new Error("This world could not be opened.");
    return { ...row, isOwner: row.user_id === context.userId, payload: snapshotSchema.parse(row.payload) };
  });
export const saveWorld = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; name: string; revision: number; snapshot: string }) => z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(60), revision: z.number().int().nonnegative(), snapshot: z.string().max(8_000_000) }).parse(input))
  .handler(async ({ data, context }) => {
    const snapshot = snapshotSchema.parse(JSON.parse(data.snapshot));
    const row = { name: data.name, size: snapshot.size, day: snapshot.day, payload: snapshot as Json, updated_at: new Date().toISOString(), revision: data.revision + 1 };
    const query = data.revision === 0
      ? context.supabase.from("world_saves").insert({ ...row, id: data.id, user_id: context.userId })
      : context.supabase.from("world_saves").update(row).eq("id", data.id).eq("user_id", context.userId).eq("revision", data.revision);
    const { data: saved, error } = await query.select("revision,updated_at").single();
    if (error || !saved) throw new Error("Save failed. If this world is open on another device, reload its latest save before continuing.");
    return saved;
  });
export const deleteWorld = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("world_saves").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error("Could not delete this world.");
    return { success: true };
  });
export const getProfile = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from("profiles").select("display_name").eq("id", context.userId).single();
  if (error) throw new Error("Could not load your profile.");
  return data;
});
export const updateProfile = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { name: string }) => z.object({ name: z.string().trim().min(1).max(40) }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("profiles").update({ display_name: data.name }).eq("id", context.userId);
    if (error) throw new Error("Could not update your display name.");
    return { success: true };
  });
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const createInvite = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase.from("world_saves").select("invite_code").eq("id", data.id).eq("user_id", context.userId).single();
    if (!row) throw new Error("Save this world first, then invite friends.");
    if (row.invite_code) return { code: row.invite_code };
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const code = Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
    const { error } = await context.supabase.from("world_saves").update({ invite_code: code }).eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error("Could not create an invite code.");
    return { code };
  });
export const joinWorld = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { code: string }) => z.object({ code: z.string().trim().min(4).max(12) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("join_world", { code: data.code });
    if (error || !id) throw new Error(error?.message.includes("full") ? "This world is full (8 players max)." : "That invite code wasn't found.");
    return { id };
  });
export const listSharedWorlds = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: members } = await context.supabase.from("world_members").select("world_id").eq("user_id", context.userId);
  const ids = (members ?? []).map((m) => m.world_id);
  if (!ids.length) return [];
  const { data, error } = await context.supabase.from("world_saves").select("id,name,size,day,updated_at").in("id", ids).order("updated_at", { ascending: false });
  if (error) throw new Error("Could not fetch shared worlds.");
  return data;
});
export const leaveWorld = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("world_members").delete().eq("world_id", data.id).eq("user_id", context.userId);
    if (error) throw new Error("Could not leave this world.");
    return { success: true };
  });
