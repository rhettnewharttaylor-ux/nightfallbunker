CREATE FUNCTION public.create_signup_login_name() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE handle text;
BEGIN
 SELECT lower(btrim(raw_user_meta_data->>'username')) INTO handle FROM auth.users WHERE id = NEW.id;
 IF handle IS NOT NULL AND handle <> '' THEN
 INSERT INTO public.login_names(user_id, username) VALUES (NEW.id, handle);
 END IF;
 RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_signup_login_name() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER profile_signup_login_name AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.create_signup_login_name();