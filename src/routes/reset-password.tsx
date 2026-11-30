import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useAccount } from "@/components/auth/AccountProvider";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Reset Password | Nightfall: Bunker Survival" },
    { name: "description", content: "Securely reset your Nightfall account password and return to your saved bunker worlds." },
    { property: "og:title", content: "Reset Password | Nightfall: Bunker Survival" },
    { property: "og:description", content: "Reset your Nightfall account password." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ResetPassword,
});

function ResetPassword() {
  const { user, loading, recovery } = useAccount();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  return <main className="flex min-h-dvh items-center justify-center bg-background p-5 text-foreground">
    <section className="w-full max-w-sm space-y-4">
      <h1 className="font-display text-xl">Nightfall · Reset password</h1>
      {loading ? <p>Checking reset link…</p> : done ? <p>Password updated. You can sign in with your new password.</p> : !recovery || !user ? <p>This reset link is invalid or expired. Request a new one from the account screen.</p> : <form className="space-y-4" onSubmit={async (event) => {
        event.preventDefault(); setMessage("");
        if (password !== confirm) { setMessage("Passwords do not match."); return; }
        setBusy(true);
        try {
          const { error } = await supabase.auth.updateUser({ password });
          if (error) throw error;
          setDone(true); setPassword(""); setConfirm("");
        } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update your password."); }
        finally { setBusy(false); }
      }}>
        <label className="block text-sm">New password<input aria-label="New password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className="mt-1 h-11 w-full rounded border border-input bg-background px-3" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <label className="block text-sm">Confirm password<input aria-label="Confirm password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required className="mt-1 h-11 w-full rounded border border-input bg-background px-3" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
        <Button type="submit" disabled={busy} className="w-full">{busy ? "Saving…" : "Set new password"}</Button>
      </form>}
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
      <Link to="/" className="block text-sm underline">Back to game</Link>
    </section>
  </main>;
}