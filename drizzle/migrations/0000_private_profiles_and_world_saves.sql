CREATE TABLE public.profiles (
 id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 display_name text NOT NULL DEFAULT 'Survivor' CHECK (char_length(display_name) BETWEEN 1 AND 40)
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read_own ON public.profiles FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));
CREATE POLICY profiles_insert_own ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (SELECT auth.uid()));
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));
CREATE FUNCTION public.create_player_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.profiles (id, display_name) VALUES (NEW.id, left(coalesce(nullif(NEW.raw_user_meta_data->>'full_name', ''), 'Survivor'), 40));
 RETURN NEW;
END;
$$;
CREATE TRIGGER create_player_profile_after_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_player_profile();
CREATE TABLE public.world_saves (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
 name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
 size text NOT NULL CHECK (size IN ('small', 'medium', 'large')),
 day integer NOT NULL CHECK (day >= 1),
 payload jsonb NOT NULL,
 revision integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.world_saves TO authenticated;
GRANT ALL ON public.world_saves TO service_role;
ALTER TABLE public.world_saves ENABLE ROW LEVEL SECURITY;
CREATE POLICY worlds_read_own ON public.world_saves FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY worlds_insert_own ON public.world_saves FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY worlds_update_own ON public.world_saves FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY worlds_delete_own ON public.world_saves FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX world_saves_user_updated_idx ON public.world_saves (user_id, updated_at DESC);