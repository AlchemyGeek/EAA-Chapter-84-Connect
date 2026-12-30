-- Fixtures roll back when the final success exception is raised.
DO $$
DECLARE me integer := 990000071; other integer := 990000072; allowed boolean; n integer;
BEGIN
  INSERT INTO public.roster_members(key_id,email) VALUES(me,'reminder-fixture@example.test'),(other,'other-reminder-fixture@example.test');
  INSERT INTO public.member_profile_reminders(key_id) VALUES(other);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated','email','REMINDER-fixture@example.test')::text,true);
  SET LOCAL ROLE authenticated;
  IF NOT public.claim_profile_reminder(me) THEN RAISE EXCEPTION 'FAIL first exposure not claimed'; END IF;
  IF public.claim_profile_reminder(me) THEN RAISE EXCEPTION 'FAIL repeated exposure within 30 days'; END IF;
  UPDATE public.member_profile_reminders SET last_reminded_at=now()-interval '30 days'+interval '1 second' WHERE key_id=me;
  IF public.claim_profile_reminder(me) THEN RAISE EXCEPTION 'FAIL reminder returned before 30 days'; END IF;
  UPDATE public.member_profile_reminders SET last_reminded_at=now()-interval '30 days' WHERE key_id=me;
  IF NOT public.claim_profile_reminder(me) THEN RAISE EXCEPTION 'FAIL reminder missing at 30 days'; END IF;
  UPDATE public.member_profile_reminders SET disabled=true,last_reminded_at=now()-interval '60 days' WHERE key_id=me;
  IF public.claim_profile_reminder(me) THEN RAISE EXCEPTION 'FAIL permanent opt-out ignored'; END IF;
  SELECT count(*) INTO n FROM public.member_profile_reminders WHERE key_id=other;
  IF n<>0 THEN RAISE EXCEPTION 'FAIL another member preference readable'; END IF;
  UPDATE public.member_profile_reminders SET disabled=true WHERE key_id=other;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'FAIL another member preference writable'; END IF;
  allowed:=false;
  BEGIN
    PERFORM public.claim_profile_reminder(other);
    allowed:=true;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF allowed THEN RAISE EXCEPTION 'FAIL another member reminder claim allowed'; END IF;
  INSERT INTO public.member_chapter_data(key_id,application_status,pending_roster_update) VALUES(me,NULL,NULL);
  IF NOT (SELECT contact_visible_in_directory AND aviation_visible_in_directory AND volunteering_visible_in_directory FROM public.member_chapter_data WHERE key_id=me) THEN RAISE EXCEPTION 'FAIL directory defaults not visible'; END IF;
  UPDATE public.member_chapter_data SET contact_visible_in_directory=false,aviation_visible_in_directory=false WHERE key_id=me;
  IF (SELECT contact_visible_in_directory OR aviation_visible_in_directory FROM public.member_chapter_data WHERE key_id=me) THEN RAISE EXCEPTION 'FAIL explicit opt-out lost'; END IF;
  RESET ROLE;
  IF has_table_privilege('anon','public.member_profile_reminders','SELECT') OR has_function_privilege('anon','public.claim_profile_reminder(integer)','EXECUTE') THEN RAISE EXCEPTION 'FAIL anonymous reminder access'; END IF;
  RAISE EXCEPTION 'ALL CHECKS PASSED: 30-day exposure, permanent opt-out, owner isolation, visible defaults and explicit privacy; fixtures rolled back';
END $$;