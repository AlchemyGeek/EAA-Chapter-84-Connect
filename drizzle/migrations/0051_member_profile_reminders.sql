CREATE TABLE public.member_profile_reminders (
 key_id integer PRIMARY KEY REFERENCES public.roster_members(key_id) ON DELETE CASCADE,
 last_reminded_at timestamptz,
 disabled boolean NOT NULL DEFAULT false
);
GRANT SELECT, INSERT, UPDATE ON public.member_profile_reminders TO authenticated;
GRANT ALL ON public.member_profile_reminders TO service_role;
ALTER TABLE public.member_profile_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own profile reminders" ON public.member_profile_reminders FOR SELECT TO authenticated USING (public.is_roster_self(key_id) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Create own profile reminders" ON public.member_profile_reminders FOR INSERT TO authenticated WITH CHECK (public.is_roster_self(key_id) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Update own profile reminders" ON public.member_profile_reminders FOR UPDATE TO authenticated USING (public.is_roster_self(key_id) OR (select public.has_role((select auth.uid()), 'admin'))) WITH CHECK (public.is_roster_self(key_id) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE FUNCTION public.claim_profile_reminder(_key_id integer) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE claimed integer;
BEGIN
 INSERT INTO public.member_profile_reminders(key_id,last_reminded_at) VALUES(_key_id,now())
 ON CONFLICT(key_id) DO UPDATE SET last_reminded_at=now()
 WHERE NOT member_profile_reminders.disabled AND (member_profile_reminders.last_reminded_at IS NULL OR member_profile_reminders.last_reminded_at <= now()-interval '30 days');
 GET DIAGNOSTICS claimed=ROW_COUNT;
 RETURN claimed > 0;
END; $$;
REVOKE ALL ON FUNCTION public.claim_profile_reminder(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_profile_reminder(integer) TO authenticated, service_role;