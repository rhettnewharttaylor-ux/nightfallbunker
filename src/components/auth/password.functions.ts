import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { authenticatePassword, passwordLoginSchema, usernameSchema, LOGIN_ERROR } from "./password-rules";

export const passwordSignIn = createServerFn({ method: "POST" })
  .inputValidator((input: { identifier: string; password: string }) => passwordLoginSchema.parse(input))
  .handler(async ({ data }) => {
    const url = process.env['SUPABASE_URL'];
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
    if (!url || !key) throw new Error("Password sign-in is unavailable. Please try again.");
    return authenticatePassword(data, async (username) => {
      if (!usernameSchema.safeParse(username).success) return null;
      // Only this credential flow may resolve a handle; no public email lookup exists.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: email, error } = await supabaseAdmin.rpc("resolve_login_name", { handle: username });
      if (error) throw new Error(LOGIN_ERROR);
      return email || null;
    }, async (email, password) => {
      const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
        method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) return null;
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || !("access_token" in result) || !("refresh_token" in result)
        || typeof result.access_token !== "string" || typeof result.refresh_token !== "string") return null;
      return { access_token: result.access_token, refresh_token: result.refresh_token };
    });
  });

export const getLoginName = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from("login_names").select("username").eq("user_id", context.userId).maybeSingle();
  if (error) throw new Error("Could not load your username.");
  return data?.username ?? "";
});
export const setLoginName = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: { username: string }) => ({ username: usernameSchema.parse(input.username) }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("login_names").upsert({ user_id: context.userId, username: data.username }, { onConflict: "user_id" });
    if (error) throw new Error(error.code === "23505" ? "That username is already taken." : "Could not save your username.");
    return { username: data.username };
  });