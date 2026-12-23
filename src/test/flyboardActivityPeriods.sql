-- Self-rolling-back fixture checks. Only newly created fixture rows are written.
DO $$
DECLARE
  officer uuid; aircraft uuid := gen_random_uuid(); flight uuid;
  me integer := 990000021; other_member integer := 990000022;
  today date := (now() AT TIME ZONE 'America/Los_Angeles')::date;
  age integer; period integer; expected integer; result jsonb; example_result jsonb;
BEGIN
  SELECT user_id INTO officer FROM public.user_roles WHERE role IN ('admin','officer') LIMIT 1;
  IF officer IS NULL THEN RAISE EXCEPTION 'Test requires an existing officer identity'; END IF;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',officer,'email','flyboard-period-fixture@example.invalid','role','authenticated')::text,true);
  INSERT INTO public.roster_members(key_id,email,first_name,last_name,member_type,current_standing) VALUES
    (me,'flyboard-period-fixture@example.invalid','Period','Fixture','Prospect','Inactive'),
    (other_member,'flyboard-other-fixture@example.invalid','Other','Fixture','Prospect','Inactive');
  INSERT INTO public.flyboard_aircraft(id,registration) VALUES(aircraft,'N99021');
  FOREACH age IN ARRAY ARRAY[0,6,7,29,30,59,60,89,90] LOOP
    INSERT INTO public.flyboard_flights(aircraft_id,departure_time,arrival_time,flight_date,departure_field,arrival_field,duration_seconds,distance_nm,member_key_id,counted)
    VALUES(aircraft,(today-age)+time '12:00',(today-age)+time '13:00',today-age,'PAE','PAE',3600,25,me,true),
          (aircraft,(today-age)+time '14:00',(today-age)+time '15:00',today-age,'PAE','PAE',3600,25,other_member,true);
  END LOOP;
  INSERT INTO public.flyboard_flights(aircraft_id,departure_time,arrival_time,flight_date,duration_seconds,distance_nm,member_key_id,counted)
    VALUES(aircraft,today+time '16:00',today+time '17:00',today,3600,25,me,true) RETURNING id INTO flight;
  INSERT INTO public.flyboard_provider_observations(flight_id,provider,provider_flight_key) VALUES(flight,'example',flight::text);
  INSERT INTO public.flyboard_member_totals(member_key_id,flights_count,duration_seconds,distance_nm) VALUES(me,20,72000,500);
  INSERT INTO public.flyboard_member_field_totals(member_key_id,field_ident,visits,first_visit,last_visit) VALUES(me,'PAE',20,today-200,today);
  FOREACH period IN ARRAY ARRAY[7,30,60,90] LOOP
    expected := CASE period WHEN 7 THEN 2 WHEN 30 THEN 4 WHEN 60 THEN 6 ELSE 8 END;
    result := public.flyboard_activity_summary(period,false,true);
    IF (result->>'flights')::integer <> expected OR (result->>'hours')::numeric <> expected THEN RAISE EXCEPTION 'FAIL % days personal counts: %',period,result; END IF;
    IF (result->>'fields')::integer <> 1 OR (result->>'members')::integer <> 1 THEN RAISE EXCEPTION 'FAIL personal fields/members: %',result; END IF;
    IF result->'all_time' <> '{"flights":20,"hours":20.0,"fields":1,"members":1}'::jsonb THEN RAISE EXCEPTION 'FAIL permanent personal totals: %',result; END IF;
    example_result := public.flyboard_activity_summary(period,true,true);
    IF (example_result->>'flights')::integer <> expected+1 OR example_result->'all_time' <> result->'all_time' THEN RAISE EXCEPTION 'FAIL example separation'; END IF;
    SELECT count(*) INTO expected FROM public.flyboard_flights f WHERE f.counted AND f.flight_date BETWEEN today-(period-1) AND today AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example');
    result := public.flyboard_activity_summary(period,false,false);
    IF (result->>'flights')::integer <> expected THEN RAISE EXCEPTION 'FAIL chapter scope'; END IF;
  END LOOP;
  BEGIN
    PERFORM public.flyboard_activity_summary(31,false,false);
    RAISE EXCEPTION 'FAIL invalid period accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'Choose 7, 30, 60, or 90 days%' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claims','{}',true);
  BEGIN
    PERFORM public.flyboard_activity_summary(30,false,false);
    RAISE EXCEPTION 'FAIL outsider accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE 'Officer access required%' THEN RAISE; END IF;
  END;
  RAISE EXCEPTION 'ALL CHECKS PASSED: periods, personal/chapter scope, permanent totals, examples and access; fixtures rolled back';
END $$;
