CREATE TABLE public.login_names (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_]{3,24}$')
);
GRANT SELECT, INSERT, UPDATE ON public.login_names TO authenticated;
GRANT ALL ON public.login_names TO service_role;
ALTER TABLE public.login_names ENABLE ROW LEVEL SECURITY;
CREATE POLICY login_names_read_own ON public.login_names FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY login_names_insert_own ON public.login_names FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY login_names_update_own ON public.login_names FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TABLE public.login_attempts (
 bucket text PRIMARY KEY,
 started_at timestamptz NOT NULL DEFAULT now(),
 attempts integer NOT NULL DEFAULT 1
);
GRANT ALL ON public.login_attempts TO service_role;
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.resolve_login_name(handle text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE total integer; result text;
BEGIN
 INSERT INTO public.login_attempts(bucket) VALUES (lower(handle))
 ON CONFLICT (bucket) DO UPDATE SET
 attempts = CASE WHEN login_attempts.started_at < now() - interval '15 minutes' THEN 1 ELSE login_attempts.attempts + 1 END,
 started_at = CASE WHEN login_attempts.started_at < now() - interval '15 minutes' THEN now() ELSE login_attempts.started_at END
 RETURNING attempts INTO total;
 IF total > 20 THEN RETURN NULL; END IF;
 SELECT u.email INTO result FROM public.login_names n JOIN auth.users u ON u.id = n.user_id WHERE n.username = lower(handle);
 RETURN result;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.resolve_login_name(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_login_name(text) TO service_role;