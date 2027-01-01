-- Final success exception rolls every fixture back.
DO $$
DECLARE me integer := 990000081; other integer := 990000082; renumbered integer := 990000083; affected integer;
BEGIN
  INSERT INTO public.roster_members(key_id,email,current_standing,member_type) VALUES
    (me,'renting-fixture@example.test','Active','Regular'),
    (other,'other-renting-fixture@example.test','Active','Regular'),
    (renumbered,'renumbered-renting-fixture@example.test','Active','Regular');
  INSERT INTO public.member_chapter_data(key_id,application_status,pending_roster_update) VALUES(other,NULL,NULL);
  IF (SELECT renting FROM public.member_chapter_data WHERE key_id=other) THEN RAISE EXCEPTION 'FAIL Renting defaults checked'; END IF;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated','email','RENTING-fixture@example.test')::text,true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.member_chapter_data(key_id,renting,application_status,pending_roster_update) VALUES(me,true,NULL,NULL);
  IF NOT (SELECT renting FROM public.member_chapter_data WHERE key_id=me) THEN RAISE EXCEPTION 'FAIL owner insert'; END IF;
  UPDATE public.member_chapter_data SET renting=false WHERE key_id=me;
  IF (SELECT renting FROM public.member_chapter_data WHERE key_id=me) THEN RAISE EXCEPTION 'FAIL owner uncheck'; END IF;
  UPDATE public.member_chapter_data SET contact_visible_in_directory=false WHERE key_id=me;
  UPDATE public.member_chapter_data SET renting=true WHERE key_id=me;
  IF NOT (SELECT renting FROM public.member_chapter_data WHERE key_id=me)
    OR (SELECT application_status FROM public.member_chapter_data WHERE key_id=me) IS NOT NULL
    OR (SELECT pending_roster_update FROM public.member_chapter_data WHERE key_id=me) IS NOT NULL
    OR (SELECT contact_visible_in_directory FROM public.member_chapter_data WHERE key_id=me)
  THEN RAISE EXCEPTION 'FAIL existing chapter settings changed during Renting update'; END IF;
  UPDATE public.member_chapter_data SET renting=true WHERE key_id=other;
  GET DIAGNOSTICS affected=ROW_COUNT;
  IF affected<>0 THEN RAISE EXCEPTION 'FAIL other member edit allowed'; END IF;
  RESET ROLE;
  -- EAA imports update roster rows only; the chapter preference remains untouched.
  UPDATE public.roster_members SET aircraft_owned='Imported aircraft',ratings='Private Pilot' WHERE key_id=me;
  IF NOT (SELECT renting FROM public.member_chapter_data WHERE key_id=me) THEN RAISE EXCEPTION 'FAIL ordinary roster update erased Renting'; END IF;
  PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
  PERFORM public.move_member_chapter_records(me,renumbered);
  IF NOT (SELECT renting FROM public.member_chapter_data WHERE key_id=renumbered) OR EXISTS(SELECT 1 FROM public.roster_members WHERE key_id=me) THEN RAISE EXCEPTION 'FAIL reconciliation lost Renting'; END IF;
  RAISE EXCEPTION 'ALL CHECKS PASSED: Renting default, owner insert/update/uncheck, protected settings preservation, other-member isolation, roster preservation and reconciliation; fixtures rolled back';
END $$;