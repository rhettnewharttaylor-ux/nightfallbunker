ALTER TABLE public.world_saves ADD COLUMN invite_code text UNIQUE;

CREATE TABLE public.world_members (
  world_id uuid NOT NULL REFERENCES public.world_saves(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (world_id, user_id)
);
GRANT SELECT, DELETE ON public.world_members TO authenticated;
GRANT ALL ON public.world_members TO service_role;
ALTER TABLE public.world_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX world_members_user_idx ON public.world_members (user_id, world_id);
CREATE POLICY members_read_own ON public.world_members FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY members_leave_own ON public.world_members FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

DROP POLICY worlds_read_own ON public.world_saves;
CREATE POLICY worlds_read_own ON public.world_saves FOR SELECT TO authenticated USING (
  user_id = (select auth.uid()) OR id IN (SELECT world_id FROM public.world_members WHERE user_id = (select auth.uid()))
);

CREATE OR REPLACE FUNCTION public.join_world(code text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE wid uuid; owner uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT id, user_id INTO wid, owner FROM public.world_saves WHERE invite_code = upper(trim(code));
  IF wid IS NULL THEN RAISE EXCEPTION 'Invite code not found'; END IF;
  IF owner <> auth.uid() THEN
    IF (SELECT count(*) FROM public.world_members WHERE world_id = wid) >= 7 THEN RAISE EXCEPTION 'This world is full'; END IF;
    INSERT INTO public.world_members (world_id, user_id) VALUES (wid, auth.uid()) ON CONFLICT DO NOTHING;
  END IF;
  RETURN wid;
END $$;
REVOKE EXECUTE ON FUNCTION public.join_world(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_world(text) TO authenticated;