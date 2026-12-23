-- Self-rolling-back fixtures: yearly distance survives path retention, not rental removal.
DO $$
DECLARE officer uuid; aircraft uuid; f1 uuid; f2 uuid; f3 uuid; f4 uuid; rental uuid; _me integer; _leg numeric; _base27 numeric; _base28 numeric; _seen timestamptz; j jsonb;
BEGIN
 SELECT user_id INTO officer FROM public.user_roles WHERE role IN('admin','officer') LIMIT 1;
 IF officer IS NULL THEN RAISE EXCEPTION 'Officer fixture required'; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',officer,'role','authenticated','email','annual-distance-fixture@example.test')::text,true);
 _me:=public.flyboard_current_key_id();
 SELECT COALESCE(sum(distance_nm),0) INTO _base27 FROM public.flyboard_year_distance_flights WHERE year=2027;
 SELECT COALESCE(sum(distance_nm),0) INTO _base28 FROM public.flyboard_year_distance_flights WHERE year=2028;
 SELECT public.flyboard_distance_nm(a.latitude,a.longitude,b.latitude,b.longitude)::numeric INTO _leg FROM public.flyboard_journey_stops a JOIN public.flyboard_journey_stops b ON b.position=1 WHERE a.position=0;
 _leg:=round(_leg,2);
 INSERT INTO public.roster_members(key_id,first_name,last_name,email) VALUES(990000067,'Annual','Fixture','annual-distance-fixture@example.test');
 _me:=public.flyboard_current_key_id();
 INSERT INTO public.flyboard_aircraft(registration) VALUES('N990DY') RETURNING id INTO aircraft;
 INSERT INTO public.flyboard_flights(aircraft_id,departure_time,arrival_time,flight_date,duration_seconds,distance_nm,counted) VALUES(aircraft,'2026-12-31 23:00:00-08','2027-01-01 00:00:00-08','2026-12-31',3600,1000,true) RETURNING id INTO f1;
 IF EXISTS(SELECT 1 FROM public.flyboard_year_distance_flights WHERE flight_id=f1) OR EXISTS(SELECT 1 FROM public.flyboard_patches WHERE id='distance-2026') THEN RAISE EXCEPTION 'FAIL 2026 included'; END IF;
 INSERT INTO public.flyboard_flights(aircraft_id,departure_time,arrival_time,flight_date,duration_seconds,distance_nm,counted) VALUES(aircraft,'2027-12-31 23:00:00-08','2028-01-01 00:00:00-08','2027-12-31',3600,_leg+1,true) RETURNING id INTO f2;
 INSERT INTO public.flyboard_flights(aircraft_id,departure_time,arrival_time,flight_date,duration_seconds,distance_nm,counted) VALUES(aircraft,'2028-01-01 01:00:00-08','2028-01-01 02:00:00-08','2028-01-01',3600,50,true) RETURNING id INTO f3;
 IF (SELECT sum(distance_nm) FROM public.flyboard_year_distance_flights WHERE year=2027)<>_base27+_leg+1 OR (SELECT sum(distance_nm) FROM public.flyboard_year_distance_flights WHERE year=2028)<>_base28+50 THEN RAISE EXCEPTION 'FAIL year boundary'; END IF;
 IF (SELECT count(*) FROM public.flyboard_patch_awards WHERE patch_id='distance-2027' AND member_key_id IS NULL)<>1 THEN RAISE EXCEPTION 'FAIL one annual badge'; END IF;
 IF (SELECT detail FROM public.flyboard_patch_awards WHERE patch_id='distance-2027' AND member_key_id IS NULL) NOT LIKE 'reached Oshkosh%' THEN RAISE EXCEPTION 'FAIL farthest stop'; END IF;
 SELECT updated_at INTO _seen FROM public.flyboard_patch_awards WHERE patch_id='distance-2027' AND member_key_id IS NULL;
 UPDATE public.flyboard_flights SET distance_nm=distance_nm WHERE id=f2;
 INSERT INTO public.flyboard_provider_observations(flight_id,provider,provider_flight_key) VALUES(f2,'flyitaly','annual-test-f2');
 INSERT INTO public.flyboard_provider_observations(flight_id,provider,provider_flight_key) VALUES(f2,'opensky','annual-test-f2-alt');
 IF (SELECT sum(distance_nm) FROM public.flyboard_year_distance_flights WHERE year=2027)<>_base27+_leg+1 THEN RAISE EXCEPTION 'FAIL duplicate contribution'; END IF;
 IF (SELECT updated_at FROM public.flyboard_patch_awards WHERE patch_id='distance-2027' AND member_key_id IS NULL) IS DISTINCT FROM _seen THEN RAISE EXCEPTION 'FAIL repeated celebration without new stop'; END IF;
 -- Example identity arriving after a flight cannot contribute.
 INSERT INTO public.flyboard_flights(aircraft_id,departure_time,arrival_time,flight_date,duration_seconds,distance_nm,counted) VALUES(aircraft,'2028-02-01 01:00:00-08','2028-02-01 02:00:00-08','2028-02-01',3600,200,true) RETURNING id INTO f4;
 INSERT INTO public.flyboard_provider_observations(flight_id,provider,provider_flight_key) VALUES(f4,'example','annual-example');
 IF (SELECT distance_nm FROM public.flyboard_year_distance_flights WHERE flight_id=f4)<>0 THEN RAISE EXCEPTION 'FAIL example contribution'; END IF;
 -- Normal old-path deletion keeps permanent year history and its badge.
 DELETE FROM public.flyboard_flights WHERE id=f2;
 IF (SELECT sum(distance_nm) FROM public.flyboard_year_distance_flights WHERE year=2027)<>_base27+_leg+1 OR NOT EXISTS(SELECT 1 FROM public.flyboard_patch_awards WHERE patch_id='distance-2027') THEN RAISE EXCEPTION 'FAIL retention erased annual history'; END IF;
 IF _me IS NULL THEN RAISE EXCEPTION 'Officer member fixture required'; END IF;
 INSERT INTO public.flyboard_flights(aircraft_id,departure_time,arrival_time,flight_date,duration_seconds,distance_nm,counted,member_key_id,is_rental) VALUES(aircraft,'2028-02-02 01:00:00-08','2028-02-02 02:00:00-08','2028-02-02',3600,_leg+1,true,990000067,true) RETURNING id INTO rental;
 PERFORM public.flyboard_remove_rental_flight(rental);
 IF (SELECT distance_nm FROM public.flyboard_year_distance_flights WHERE flight_id=rental)<>0 OR (SELECT sum(distance_nm) FROM public.flyboard_year_distance_flights WHERE year=2028)<>_base28+50 THEN RAISE EXCEPTION 'FAIL rental correction'; END IF;
 j:=public.flyboard_jackets();
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(j->'chapter') p WHERE p->>'id' LIKE 'journey-leg-%') THEN RAISE EXCEPTION 'FAIL lifetime stop patches still shown'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(j->'chapter') p WHERE p->>'name'='2027 Distance Badge') THEN RAISE EXCEPTION 'FAIL yearly badge missing from jacket'; END IF;
 IF has_table_privilege('authenticated','public.flyboard_year_distance_flights','INSERT') OR has_function_privilege('authenticated','public.flyboard_sync_distance_badge(integer)','EXECUTE') THEN RAISE EXCEPTION 'FAIL direct member write'; END IF;
 PERFORM set_config('request.jwt.claims','{}',true);
 BEGIN
   PERFORM public.flyboard_journey(); RAISE EXCEPTION 'FAIL outsider accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Officer access required%' THEN RAISE; END IF; END;
 RAISE EXCEPTION 'ALL CHECKS PASSED: 2027 start, calendar boundary, single farthest-stop badge, duplicate and example exclusion, retention, rental correction, jacket and access; fixtures rolled back';
END $$;
