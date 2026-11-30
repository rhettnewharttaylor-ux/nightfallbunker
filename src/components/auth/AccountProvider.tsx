import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const AccountContext = createContext<{ user: User | null; loading: boolean; recovery: boolean; signOut: () => Promise<void> }>({ user: null, loading: true, recovery: false, signOut: async () => {} });
export const useAccount = () => useContext(AccountContext);
export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    if (new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery") setRecovery(true);
    let active = true; let generation = 0;
    const refresh = async () => {
      const current = ++generation;
      const { data } = await supabase.auth.getUser();
      if (active && current === generation) { setUser(data.user); setLoading(false); }
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") { setRecovery(true); queueMicrotask(() => { void refresh(); }); }
      if (event === "SIGNED_OUT") { generation++; setUser(null); setLoading(false); void queryClient.cancelQueries().then(() => queryClient.clear()); void router.invalidate(); }
      else if (event === "SIGNED_IN" || event === "USER_UPDATED") { queueMicrotask(() => { void refresh(); void router.invalidate(); void queryClient.invalidateQueries(); }); }
    });
    void refresh();
    return () => { active = false; subscription.unsubscribe(); };
  }, [queryClient, router]);
  const signOut = async () => {
    await queryClient.cancelQueries(); queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error("Could not sign out. Try again.");
    setUser(null);
  };
  return <AccountContext.Provider value={{ user, loading, recovery, signOut }}>{children}</AccountContext.Provider>;
}