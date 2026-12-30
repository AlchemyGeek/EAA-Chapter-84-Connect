REVOKE ALL ON public.member_profile_reminders FROM anon, PUBLIC;
REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.member_profile_reminders FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON public.member_profile_reminders TO authenticated;