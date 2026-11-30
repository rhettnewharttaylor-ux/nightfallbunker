import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { passwordSignIn } from "./password.functions";
import { usernameSchema } from "./password-rules";

export function PasswordAccount({ beforeSignIn }: { beforeSignIn: () => void }) {
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const login = useServerFn(passwordSignIn);
  const switchMode = (next: typeof mode) => { setMode(next); setMessage(""); setPassword(""); };
  return <div className="border-b border-hud-track pb-4">
    <div className="mb-3 flex gap-2">
      <Button size="sm" variant={mode === "login" ? "default" : "outline"} onClick={() => switchMode("login")}>Sign in</Button>
      <Button size="sm" variant={mode === "signup" ? "default" : "outline"} onClick={() => switchMode("signup")}>Create account</Button>
    </div>
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault(); setBusy(true); setMessage("");
      try {
        if (mode === "reset") {
          const { error } = await supabase.auth.resetPasswordForEmail(identifier.trim(), { redirectTo: `${window.location.origin}/reset-password` });
          if (error) throw error;
          setMessage("If that email has an account, a password reset link is on its way. Check your inbox and spam folder.");
        } else if (mode === "signup") {
          const handle = usernameSchema.parse(username);
          beforeSignIn();
          const { data, error } = await supabase.auth.signUp({ email: identifier.trim(), password, options: { emailRedirectTo: window.location.origin, data: { username: handle, display_name: handle } } });
          if (error) throw new Error(error.message.includes("Database") ? "Could not create your account. Try another username, or sign in if you already have an account." : error.message);
          setPassword("");
          if (!data.session) setMessage("Check your email to confirm your account, then sign in with your email or username.");
        } else {
          beforeSignIn();
          const tokens = await login({ data: { identifier, password } });
          const { error } = await supabase.auth.setSession(tokens);
          if (error) throw error;
          setPassword("");
        }
      } catch (error) { setMessage(error instanceof Error ? error.message : "Could not sign in. Try again."); }
      finally { setBusy(false); }
    }} onKeyDown={(e) => e.stopPropagation()}>
      {mode === "reset" && <h3 className="font-display text-sm">Reset password</h3>}
      <label className="block text-xs">{mode === "login" ? "Email or username" : "Email"}<input aria-label={mode === "login" ? "Email or username" : "Email"} type={mode === "login" ? "text" : "email"} autoComplete={mode === "login" ? "username" : "email"} required maxLength={254} className="mt-1 h-10 w-full bg-hud-track px-3 text-base" value={identifier} onChange={(e) => setIdentifier(e.target.value)} /></label>
      {mode === "signup" && <label className="block text-xs">Username<input aria-label="Username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" autoComplete="username" className="mt-1 h-10 w-full bg-hud-track px-3 text-base" value={username} onChange={(e) => setUsername(e.target.value)} /><span className="mt-1 block text-hud-ink/70">3–24 letters, numbers, or underscores</span></label>}
      {mode !== "reset" && <label className="block text-xs">Password<input aria-label="Password" type="password" required minLength={mode === "signup" ? 8 : 1} maxLength={128} autoComplete={mode === "signup" ? "new-password" : "current-password"} className="mt-1 h-10 w-full bg-hud-track px-3 text-base" value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
      <Button type="submit" className="w-full" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in with password"}</Button>
      {mode === "login" && <Button type="button" variant="ghost" size="sm" onClick={() => switchMode("reset")}>Forgot password?</Button>}
      {message && <p role="status" className="break-words text-sm">{message}</p>}
    </form>
  </div>;
}