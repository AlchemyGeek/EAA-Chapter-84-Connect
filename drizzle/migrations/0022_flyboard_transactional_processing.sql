CREATE OR REPLACE FUNCTION public.flyboard_attribute_flight(_flight_id uuid, _member_key_id integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.flyboard_flights%ROWTYPE;
BEGIN
  SELECT * INTO f FROM public.flyboard_flights WHERE id = _flight_id FOR UPDATE;
  IF NOT FOUND OR _member_key_id IS NULL THEN RAISE EXCEPTION 'Invalid flight attribution'; END IF;
  INSERT INTO public.flyboard_member_totals (member_key_id,flights_count,duration_seconds,distance_nm)
    VALUES (_member_key_id,1,f.duration_seconds,f.distance_nm)
    ON CONFLICT (member_key_id) WHERE member_key_id IS NOT NULL DO UPDATE SET
      flights_count = flyboard_member_totals.flights_count + 1,
      duration_seconds = flyboard_member_totals.duration_seconds + EXCLUDED.duration_seconds,
      distance_nm = flyboard_member_totals.distance_nm + EXCLUDED.distance_nm, updated_at = now();
  IF f.arrival_field IS NOT NULL THEN
    INSERT INTO public.flyboard_member_field_totals (member_key_id,field_ident,visits,first_visit,last_visit,last_aircraft_id)
      VALUES (_member_key_id,f.arrival_field,1,f.flight_date,f.flight_date,f.aircraft_id)
      ON CONFLICT (member_key_id,field_ident) WHERE member_key_id IS NOT NULL DO UPDATE SET
        visits = flyboard_member_field_totals.visits + 1,
        first_visit = LEAST(flyboard_member_field_totals.first_visit,EXCLUDED.first_visit),
        last_visit = GREATEST(flyboard_member_field_totals.last_visit,EXCLUDED.last_visit),
        last_aircraft_id = CASE WHEN EXCLUDED.last_visit >= flyboard_member_field_totals.last_visit THEN EXCLUDED.last_aircraft_id ELSE flyboard_member_field_totals.last_aircraft_id END,updated_at=now();
    UPDATE public.flyboard_field_totals SET first_member_key_id = _member_key_id WHERE field_ident=f.arrival_field AND first_member_key_id IS NULL AND first_visit=f.flight_date;
  END IF;
  IF f.departure_field IS NOT NULL AND f.arrival_field IS NOT NULL THEN
    INSERT INTO public.flyboard_route_totals (departure_field,arrival_field,member_key_id,flights_count,first_flight,last_flight,is_chapter_total)
      VALUES (f.departure_field,f.arrival_field,_member_key_id,1,f.flight_date,f.flight_date,false)
      ON CONFLICT (departure_field,arrival_field,member_key_id) WHERE member_key_id IS NOT NULL DO UPDATE SET
        flights_count=flyboard_route_totals.flights_count+1, first_flight=LEAST(flyboard_route_totals.first_flight,EXCLUDED.first_flight),last_flight=GREATEST(flyboard_route_totals.last_flight,EXCLUDED.last_flight),updated_at=now();
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_attribute_flight(uuid,integer) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_attribute_flight(uuid,integer) TO service_role;

CREATE OR REPLACE FUNCTION public.flyboard_process_flight(_flight jsonb, _provider text, _provider_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _aircraft uuid := (_flight->>'aircraft_id')::uuid;
  _departure timestamptz := (_flight->>'departure_time')::timestamptz;
  _arrival timestamptz := (_flight->>'arrival_time')::timestamptz;
  _date date := (_departure AT TIME ZONE 'America/Los_Angeles')::date;
  _departure_field text := _flight->>'departure_field';
  _arrival_field text := _flight->>'arrival_field';
  _distance numeric := COALESCE((_flight->>'distance_nm')::numeric,0);
  _duration integer;
  _id uuid;
  _member integer;
  _owners integer;
  _launch date;
BEGIN
  IF _provider NOT IN ('flyitaly','opensky') OR length(_provider_key)>500 OR _provider_key IS NULL THEN RAISE EXCEPTION 'Invalid provider identity'; END IF;
  IF _arrival < _departure OR _departure > now() OR _departure < now()-interval '90 days' OR _distance < 0 OR _distance > 20000 THEN RAISE EXCEPTION 'Invalid flight values'; END IF;
  _duration := EXTRACT(epoch FROM (_arrival-_departure))::integer;
  IF _duration > 172800 THEN RAISE EXCEPTION 'Invalid flight duration'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_aircraft::text));
  SELECT flight_id INTO _id FROM public.flyboard_provider_observations WHERE provider=_provider AND provider_flight_key=_provider_key;
  IF _id IS NOT NULL THEN RETURN jsonb_build_object('id',_id,'added',false); END IF;
  IF NOT EXISTS (SELECT 1 FROM public.flyboard_airports WHERE ident=_departure_field) THEN _departure_field:=NULL; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.flyboard_airports WHERE ident=_arrival_field) THEN _arrival_field:=NULL; END IF;
  SELECT id INTO _id FROM public.flyboard_flights WHERE aircraft_id=_aircraft
    AND abs(EXTRACT(epoch FROM (departure_time-_departure)))<=120
    AND abs(EXTRACT(epoch FROM (arrival_time-_arrival)))<=300
    AND (departure_field IS NULL OR _departure_field IS NULL OR departure_field=_departure_field)
    AND (arrival_field IS NULL OR _arrival_field IS NULL OR arrival_field=_arrival_field)
    ORDER BY abs(EXTRACT(epoch FROM (departure_time-_departure))) LIMIT 1;
  IF _id IS NOT NULL THEN
    INSERT INTO public.flyboard_provider_observations (flight_id,provider,provider_flight_key) VALUES (_id,_provider,_provider_key) ON CONFLICT DO NOTHING;
    RETURN jsonb_build_object('id',_id,'added',false);
  END IF;
  SELECT count(*),min(key_id) INTO _owners,_member FROM public.flyboard_member_aircraft WHERE aircraft_id=_aircraft AND relationship='owned';
  IF _owners<>1 THEN _member:=NULL; END IF;
  INSERT INTO public.flyboard_flights (aircraft_id,departure_time,arrival_time,flight_date,departure_field,arrival_field,duration_seconds,distance_nm,track_points,member_key_id,processed_at)
    VALUES (_aircraft,_departure,_arrival,_date,_departure_field,_arrival_field,_duration,_distance,_flight->'track_points',_member,now()) RETURNING id INTO _id;
  INSERT INTO public.flyboard_provider_observations (flight_id,provider,provider_flight_key) VALUES (_id,_provider,_provider_key);
  SELECT member_launch_date INTO _launch FROM public.flyboard_config WHERE singleton;
  INSERT INTO public.flyboard_chapter_totals (singleton,flights_count,duration_seconds,distance_nm,journey_distance_nm)
    VALUES (true,1,_duration,_distance,CASE WHEN _launch IS NOT NULL AND _date>=_launch THEN _distance ELSE 0 END)
    ON CONFLICT (singleton) DO UPDATE SET flights_count=flyboard_chapter_totals.flights_count+1,duration_seconds=flyboard_chapter_totals.duration_seconds+EXCLUDED.duration_seconds,distance_nm=flyboard_chapter_totals.distance_nm+EXCLUDED.distance_nm,journey_distance_nm=flyboard_chapter_totals.journey_distance_nm+EXCLUDED.journey_distance_nm,updated_at=now();
  IF _arrival_field IS NOT NULL THEN
    INSERT INTO public.flyboard_field_totals (field_ident,first_member_key_id,first_visit) VALUES (_arrival_field,_member,_date)
      ON CONFLICT (field_ident) DO UPDATE SET first_member_key_id=CASE WHEN EXCLUDED.first_visit<flyboard_field_totals.first_visit THEN EXCLUDED.first_member_key_id ELSE flyboard_field_totals.first_member_key_id END,first_visit=LEAST(flyboard_field_totals.first_visit,EXCLUDED.first_visit);
  END IF;
  IF _departure_field IS NOT NULL AND _arrival_field IS NOT NULL THEN
    INSERT INTO public.flyboard_route_totals (departure_field,arrival_field,member_key_id,flights_count,first_flight,last_flight,is_chapter_total)
      VALUES (_departure_field,_arrival_field,NULL,1,_date,_date,true)
      ON CONFLICT (departure_field,arrival_field) WHERE is_chapter_total DO UPDATE SET flights_count=flyboard_route_totals.flights_count+1,first_flight=LEAST(flyboard_route_totals.first_flight,EXCLUDED.first_flight),last_flight=GREATEST(flyboard_route_totals.last_flight,EXCLUDED.last_flight),updated_at=now();
  END IF;
  IF _member IS NOT NULL THEN PERFORM public.flyboard_attribute_flight(_id,_member); END IF;
  RETURN jsonb_build_object('id',_id,'added',true);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_process_flight(jsonb,text,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_process_flight(jsonb,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.flyboard_claim_flight(_flight_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.flyboard_flights%ROWTYPE; _member integer:=public.flyboard_current_key_id();
BEGIN
  IF NOT public.flyboard_is_officer() OR _member IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
  SELECT * INTO f FROM public.flyboard_flights WHERE id=_flight_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Flight not found'; END IF;
  IF f.member_key_id IS NOT NULL THEN RAISE EXCEPTION 'This flight is already taken'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.flyboard_member_aircraft WHERE key_id=_member AND aircraft_id=f.aircraft_id) THEN RAISE EXCEPTION 'Register this aircraft before claiming'; END IF;
  UPDATE public.flyboard_flights SET member_key_id=_member WHERE id=_flight_id;
  PERFORM public.flyboard_attribute_flight(_flight_id,_member);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_claim_flight(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_claim_flight(uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.flyboard_cleanup_flights()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _removed integer;
BEGIN
  DELETE FROM public.flyboard_flights WHERE flight_date<(now() AT TIME ZONE 'America/Los_Angeles')::date-90 AND processed_at IS NOT NULL;
  GET DIAGNOSTICS _removed = ROW_COUNT;
  RETURN _removed;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_cleanup_flights() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_cleanup_flights() TO service_role;
