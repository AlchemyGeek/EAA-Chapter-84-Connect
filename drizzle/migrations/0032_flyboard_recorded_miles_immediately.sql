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
  INSERT INTO public.flyboard_chapter_totals (singleton,flights_count,duration_seconds,distance_nm,journey_distance_nm)
    VALUES (true,1,_duration,_distance,_distance)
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

-- Credit previously excluded retained real flights without resetting permanent history.
-- Subtract any retained example mileage that the previous launch-gated total included.
UPDATE public.flyboard_chapter_totals t SET journey_distance_nm = GREATEST(0, t.journey_distance_nm + COALESCE((
  SELECT sum(CASE
    WHEN NOT EXISTS (SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example')
      AND (c.member_launch_date IS NULL OR f.flight_date<c.member_launch_date) THEN f.distance_nm
    WHEN EXISTS (SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example')
      AND c.member_launch_date IS NOT NULL AND f.flight_date>=c.member_launch_date THEN -f.distance_nm
    ELSE 0 END)
  FROM public.flyboard_flights f CROSS JOIN public.flyboard_config c WHERE c.singleton
),0)), updated_at=now() WHERE t.singleton;

CREATE OR REPLACE FUNCTION public.flyboard_journey() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
  SELECT jsonb_build_object('launch_date',c.member_launch_date,'distance_nm',COALESCE(t.journey_distance_nm,0),'stops',(SELECT jsonb_agg(jsonb_build_object('position',s.position,'name',s.name,'latitude',s.latitude,'longitude',s.longitude) ORDER BY s.position) FROM public.flyboard_journey_stops s)) INTO result FROM public.flyboard_config c LEFT JOIN public.flyboard_chapter_totals t ON t.singleton WHERE c.singleton;
  RETURN result;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_journey() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_journey() TO authenticated,service_role;