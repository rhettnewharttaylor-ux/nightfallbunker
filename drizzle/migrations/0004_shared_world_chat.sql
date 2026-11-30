CREATE TABLE public.world_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 world_id uuid NOT NULL REFERENCES public.world_saves(id) ON DELETE CASCADE,
 user_id uuid NOT NULL DEFAULT auth.uid(),
 sender_name text NOT NULL DEFAULT 'Survivor',
 body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 240),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.world_messages TO authenticated;
GRANT ALL ON public.world_messages TO service_role;
ALTER TABLE public.world_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_read_members ON public.world_messages FOR SELECT TO authenticated USING (
 world_id IN (SELECT id FROM public.world_saves WHERE user_id = (select auth.uid())) OR
 world_id IN (SELECT world_id FROM public.world_members WHERE user_id = (select auth.uid()))
);
CREATE POLICY messages_send_members ON public.world_messages FOR INSERT TO authenticated WITH CHECK (
 user_id = (select auth.uid()) AND (
 world_id IN (SELECT id FROM public.world_saves WHERE user_id = (select auth.uid())) OR
 world_id IN (SELECT world_id FROM public.world_members WHERE user_id = (select auth.uid())))
);
CREATE INDEX world_messages_world_created_idx ON public.world_messages(world_id, created_at DESC);
CREATE INDEX world_messages_user_created_idx ON public.world_messages(user_id, created_at DESC);
CREATE FUNCTION public.validate_world_message() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Cannot send as another player'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::text, 1));
 IF EXISTS (SELECT 1 FROM public.world_messages WHERE user_id = NEW.user_id AND created_at > clock_timestamp() - interval '1 second') THEN RAISE EXCEPTION 'Wait a second before sending another message'; END IF;
 NEW.body := btrim(NEW.body);
 NEW.created_at := clock_timestamp();
 SELECT display_name INTO NEW.sender_name FROM public.profiles WHERE id = NEW.user_id;
 NEW.sender_name := COALESCE(NULLIF(NEW.sender_name, ''), 'Survivor');
 RETURN NEW;
END;
$$;
CREATE TRIGGER validate_world_message BEFORE INSERT ON public.world_messages FOR EACH ROW EXECUTE FUNCTION public.validate_world_message();
ALTER PUBLICATION supabase_realtime ADD TABLE public.world_messages;