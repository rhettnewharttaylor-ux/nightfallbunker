CREATE OR REPLACE FUNCTION public.can_join_game_topic(topic text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE wid uuid;
BEGIN
 IF auth.uid() IS NULL OR topic !~ '^world:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RETURN false; END IF;
 wid := substring(topic from 7)::uuid;
 RETURN EXISTS(SELECT 1 FROM public.world_saves WHERE id=wid AND user_id=auth.uid()) OR EXISTS(SELECT 1 FROM public.world_members WHERE world_id=wid AND user_id=auth.uid());
END $$;
REVOKE EXECUTE ON FUNCTION public.can_join_game_topic(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_join_game_topic(text) TO authenticated, service_role;
CREATE POLICY nightfall_game_receive ON realtime.messages FOR SELECT TO authenticated USING (public.can_join_game_topic(realtime.topic()));
CREATE POLICY nightfall_game_send ON realtime.messages FOR INSERT TO authenticated WITH CHECK (public.can_join_game_topic(realtime.topic()));