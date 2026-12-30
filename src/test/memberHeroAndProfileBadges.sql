-- Self-rolling-back fixtures: one hero per member, explicit hero removal/restoration, and badge read access.
DO $$
DECLARE officer uuid; me integer:=990000061; shown integer:=990000062; hidden integer:=990000063; a uuid; b uuid; patch text; n integer;
BEGIN
  SELECT user_id INTO officer FROM public.user_roles WHERE role IN ('admin','officer') LIMIT 1;
  IF officer IS NULL THEN RAISE EXCEPTION 'Officer fixture required'; END IF;
  INSERT INTO public.roster_members(key_id,first_name,last_name,email) VALUES
    (me,'Hero','Fixture','hero-fixture@example.test'),(shown,'Shown','Fixture',NULL),(hidden,'Hidden','Fixture',NULL);

  -- Hero picture: choosing a new one clears the previous choice.
  INSERT INTO public.member_images(key_id,storage_path,sort_order,is_hero) VALUES(me,'fixture/a.jpg',0,true) RETURNING id INTO a;
  INSERT INTO public.member_images(key_id,storage_path,sort_order) VALUES(me,'fixture/b.jpg',1) RETURNING id INTO b;
  UPDATE public.member_images SET is_hero=true WHERE id=b;
  SELECT count(*) INTO n FROM public.member_images WHERE key_id=me AND is_hero;
  IF n<>1 OR NOT (SELECT is_hero FROM public.member_images WHERE id=b) THEN RAISE EXCEPTION 'FAIL exactly one hero, the newest choice'; END IF;
  INSERT INTO public.member_images(key_id,storage_path,sort_order,is_hero) VALUES(me,'fixture/c.jpg',2,true);
  SELECT count(*) INTO n FROM public.member_images WHERE key_id=me AND is_hero;
  IF n<>1 THEN RAISE EXCEPTION 'FAIL a new hero photo must replace the old one'; END IF;

  -- Badges: one earned pilot patch each.
  SELECT id INTO patch FROM public.flyboard_patches WHERE scope='pilot' ORDER BY sort_order LIMIT 1;
  IF patch IS NULL THEN RAISE EXCEPTION 'Pilot patch fixture required'; END IF;
  INSERT INTO public.flyboard_patch_awards(patch_id,member_key_id,tier,earned_on) VALUES(patch,me,1,current_date),(patch,shown,1,current_date),(patch,hidden,1,current_date);
  INSERT INTO public.flyboard_member_settings(key_id,show_name) VALUES(hidden,false);
  INSERT INTO public.member_chapter_data(key_id,hero_image_removed,application_status,pending_roster_update) VALUES(shown,false,NULL,NULL);

  -- An officer sees members who show their name, not hidden ones.
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',officer,'role','authenticated')::text,true);
  IF jsonb_array_length(public.flyboard_profile_badges(shown))<>1 THEN RAISE EXCEPTION 'FAIL officer should see a shown member''s badge'; END IF;
  IF (public.flyboard_profile_badges(shown)->0->>'is_new')::boolean THEN RAISE EXCEPTION 'FAIL profile badges are never marked new'; END IF;
  IF jsonb_array_length(public.flyboard_profile_badges(hidden))<>0 THEN RAISE EXCEPTION 'FAIL hidden member exposed to officer'; END IF;

  -- A regular member sees their own badges and nobody else's.
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated','email','HERO-fixture@example.test')::text,true);
  IF jsonb_array_length(public.flyboard_profile_badges(me))<>1 THEN RAISE EXCEPTION 'FAIL member should see own badges'; END IF;
  IF jsonb_array_length(public.flyboard_profile_badges(shown))<>0 THEN RAISE EXCEPTION 'FAIL member saw another member''s badges'; END IF;

  -- A member can explicitly remove their own hero, including a first-time preference row.
  INSERT INTO public.member_chapter_data(key_id,hero_image_removed,application_status,pending_roster_update) VALUES(me,true,NULL,NULL);
  IF NOT (SELECT hero_image_removed FROM public.member_chapter_data WHERE key_id=me) THEN RAISE EXCEPTION 'FAIL member could not remove own hero'; END IF;

  -- Choosing a hero again restores the banner and keeps exactly one choice.
  UPDATE public.member_images SET is_hero=true WHERE id=a;
  IF (SELECT hero_image_removed FROM public.member_chapter_data WHERE key_id=me) THEN RAISE EXCEPTION 'FAIL choosing a hero did not restore it'; END IF;
  SELECT count(*) INTO n FROM public.member_images WHERE key_id=me AND is_hero;
  IF n<>1 OR NOT (SELECT is_hero FROM public.member_images WHERE id=a) THEN RAISE EXCEPTION 'FAIL restoring hero must keep one chosen photo'; END IF;

  -- Re-selecting the photo already marked as hero must restore a removed banner too.
  UPDATE public.member_chapter_data SET hero_image_removed=true WHERE key_id=me;
  UPDATE public.member_images SET is_hero=true WHERE id=a;
  IF (SELECT hero_image_removed FROM public.member_chapter_data WHERE key_id=me) THEN RAISE EXCEPTION 'FAIL re-selecting the current hero did not restore it'; END IF;

  -- Signed-out callers get nothing.
  PERFORM set_config('request.jwt.claims','{}',true);
  IF jsonb_array_length(public.flyboard_profile_badges(me))<>0 THEN RAISE EXCEPTION 'FAIL outsider saw badges'; END IF;
  IF has_function_privilege('anon','public.flyboard_profile_badges(integer)','EXECUTE') THEN RAISE EXCEPTION 'FAIL anonymous grant'; END IF;
  RAISE EXCEPTION 'ALL CHECKS PASSED: single hero picture, explicit removal, restore and same-photo reselection, officer/self badge access, hidden members and outsiders; fixtures rolled back';
END $$;
