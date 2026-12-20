ALTER TABLE public.flyboard_flights ADD COLUMN counted boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.flyboard_flights.counted IS 'False while a flight of a rental-only aircraft is an unclaimed lookup candidate: hidden from the chart and excluded from every total until a member claims it.';

CREATE FUNCTION public.flyboard_count_flight(_flight_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.flyboard_flights%ROWTYPE;
BEGIN
  SELECT * INTO f FROM public.flyboard_flights WHERE id=_flight_id FOR UPDATE;
  IF NOT FOUND OR f.counted THEN RETURN; END IF;
  UPDATE public.flyboard_flights SET counted=true WHERE id=_flight_id;
  INSERT INTO public.flyboard_chapter_totals (singleton,flights_count,duration_seconds,distance_nm,journey_distance_nm)
    VALUES (true,1,f.duration_seconds,f.distance_nm,f.distance_nm)
    ON CONFLICT (singleton) DO UPDATE SET flights_count=flyboard_chapter_totals.flights_count+1,duration_seconds=flyboard_chapter_totals.duration_seconds+EXCLUDED.duration_seconds,distance_nm=flyboard_chapter_totals.distance_nm+EXCLUDED.distance_nm,journey_distance_nm=flyboard_chapter_totals.journey_distance_nm+EXCLUDED.journey_distance_nm,updated_at=now();
  IF f.arrival_field IS NOT NULL THEN
    INSERT INTO public.flyboard_field_totals (field_ident,first_member_key_id,first_visit) VALUES (f.arrival_field,f.member_key_id,f.flight_date)
      ON CONFLICT (field_ident) DO UPDATE SET first_member_key_id=CASE WHEN EXCLUDED.first_visit<flyboard_field_totals.first_visit THEN EXCLUDED.first_member_key_id ELSE flyboard_field_totals.first_member_key_id END,first_visit=LEAST(flyboard_field_totals.first_visit,EXCLUDED.first_visit);
  END IF;
  IF f.departure_field IS NOT NULL AND f.arrival_field IS NOT NULL THEN
    INSERT INTO public.flyboard_route_totals (departure_field,arrival_field,member_key_id,flights_count,first_flight,last_flight,is_chapter_total)
      VALUES (f.departure_field,f.arrival_field,NULL,1,f.flight_date,f.flight_date,true)
      ON CONFLICT (departure_field,arrival_field) WHERE is_chapter_total DO UPDATE SET flights_count=flyboard_route_totals.flights_count+1,first_flight=LEAST(flyboard_route_totals.first_flight,EXCLUDED.first_flight),last_flight=GREATEST(flyboard_route_totals.last_flight,EXCLUDED.last_flight),updated_at=now();
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_count_flight(uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_count_flight(uuid) TO service_role;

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
  INSERT INTO public.flyboard_flights (aircraft_id,departure_time,arrival_time,flight_date,departure_field,arrival_field,duration_seconds,distance_nm,track_points,member_key_id,processed_at,counted)
    VALUES (_aircraft,_departure,_arrival,_date,_departure_field,_arrival_field,_duration,_distance,_flight->'track_points',_member,now(),false) RETURNING id INTO _id;
  INSERT INTO public.flyboard_provider_observations (flight_id,provider,provider_flight_key) VALUES (_id,_provider,_provider_key);
  IF _owners>=1 THEN PERFORM public.flyboard_count_flight(_id); END IF;
  IF _member IS NOT NULL THEN PERFORM public.flyboard_attribute_flight(_id,_member); END IF;
  RETURN jsonb_build_object('id',_id,'added',true);
END;
$$;

CREATE OR REPLACE FUNCTION public.flyboard_claim_flight(_flight_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE f public.flyboard_flights%ROWTYPE; _member integer:=public.flyboard_current_key_id(); BEGIN
IF NOT public.flyboard_is_officer() OR _member IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
SELECT * INTO f FROM public.flyboard_flights WHERE id=_flight_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Flight not found'; END IF;
PERFORM public.flyboard_validate_claim_date(f.flight_date);
IF f.member_key_id IS NOT NULL THEN RAISE EXCEPTION 'This flight is already taken'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.flyboard_member_aircraft WHERE key_id=_member AND aircraft_id=f.aircraft_id) THEN RAISE EXCEPTION 'Register this aircraft before claiming'; END IF;
UPDATE public.flyboard_flights SET member_key_id=_member,is_rental=NOT EXISTS(SELECT 1 FROM public.flyboard_member_aircraft WHERE key_id=_member AND aircraft_id=f.aircraft_id AND relationship='owned') WHERE id=_flight_id;
PERFORM public.flyboard_count_flight(_flight_id);
PERFORM public.flyboard_attribute_flight(_flight_id,_member);
END $$;

CREATE OR REPLACE FUNCTION public.flyboard_chart_flights()
RETURNS TABLE(id uuid, departure_field text, arrival_field text, flight_date date, own boolean, example boolean, track_points jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
  RETURN QUERY SELECT f.id,f.departure_field,f.arrival_field,f.flight_date,
    COALESCE(f.member_key_id=public.flyboard_current_key_id(),false),
    EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example'),
    COALESCE((SELECT jsonb_agg(jsonb_build_object('latitude',p->'latitude','longitude',p->'longitude') ORDER BY ordinal)
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(f.track_points)='array' THEN f.track_points ELSE '[]'::jsonb END) WITH ORDINALITY AS points(p,ordinal)
      WHERE jsonb_typeof(p->'latitude')='number' AND jsonb_typeof(p->'longitude')='number'
        AND (p->>'latitude')::numeric BETWEEN -90 AND 90 AND (p->>'longitude')::numeric BETWEEN -180 AND 180),'[]'::jsonb)
  FROM public.flyboard_flights f
  WHERE f.counted AND f.flight_date >= (now() AT TIME ZONE 'America/Los_Angeles')::date-90
  ORDER BY f.flight_date DESC,f.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.flyboard_activity(_days integer DEFAULT 30,_include_examples boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE result jsonb; _today date:=(now() AT TIME ZONE 'America/Los_Angeles')::date; BEGIN
IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
IF _days NOT IN(30,60,90) OR _days IS NULL THEN RAISE EXCEPTION 'Choose 30, 60, or 90 days'; END IF;
WITH retained AS MATERIALIZED (
SELECT f.*,COALESCE(ms.show_name,true) AS visible,concat_ws(' ',r.first_name,r.last_name) AS member_name FROM public.flyboard_flights f LEFT JOIN public.flyboard_member_settings ms ON ms.key_id=f.member_key_id LEFT JOIN public.roster_members r ON r.key_id=f.member_key_id WHERE f.counted AND f.flight_date<=_today AND (_include_examples OR NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example'))
), recent AS MATERIALIZED (SELECT * FROM retained WHERE flight_date>=_today-(_days-1)),
new_ink AS (
SELECT DISTINCT ON(f.arrival_field) 'new_ink'::text AS kind,f.flight_date AS moment_date,f.arrival_field AS field,a.name AS field_name,'[]'::jsonb AS names,NULL::numeric AS distance_nm FROM recent f JOIN public.flyboard_field_totals ft ON ft.field_ident=f.arrival_field AND ft.first_visit=f.flight_date JOIN public.flyboard_airports a ON a.ident=f.arrival_field ORDER BY f.arrival_field,f.departure_time
), crossed AS (
SELECT 'crossed_paths'::text AS kind,(f.arrival_time AT TIME ZONE 'America/Los_Angeles')::date AS moment_date,f.arrival_field AS field,a.name AS field_name,jsonb_agg(DISTINCT f.member_name ORDER BY f.member_name) AS names,NULL::numeric AS distance_nm FROM retained f JOIN public.flyboard_airports a ON a.ident=f.arrival_field WHERE f.arrival_field<>'S43' AND f.member_key_id IS NOT NULL AND f.visible AND (f.arrival_time AT TIME ZONE 'America/Los_Angeles')::date BETWEEN _today-(_days-1) AND _today GROUP BY f.arrival_field,a.name,(f.arrival_time AT TIME ZONE 'America/Los_Angeles')::date HAVING count(DISTINCT f.member_key_id)>=2
), farthest AS (
SELECT 'farthest'::text AS kind,max(f.flight_date) AS moment_date,a.ident AS field,a.name AS field_name,'[]'::jsonb AS names,round(public.flyboard_distance_nm(47.9083,-122.2815,a.latitude,a.longitude)::numeric,1) AS distance_nm FROM recent f JOIN public.flyboard_airports a ON a.ident=f.arrival_field WHERE a.ident<>'S43' GROUP BY a.ident,a.name,a.latitude,a.longitude ORDER BY distance_nm DESC,a.ident LIMIT 1
), gaps AS (SELECT f.*,lag(f.flight_date) OVER(PARTITION BY f.member_key_id ORDER BY f.departure_time) AS previous_date FROM retained f WHERE f.member_key_id IS NOT NULL),
back AS (
SELECT 'back_in_air'::text AS kind,f.flight_date AS moment_date,f.arrival_field AS field,a.name AS field_name,jsonb_build_array(f.member_name) AS names,NULL::numeric AS distance_nm FROM gaps f LEFT JOIN public.flyboard_airports a ON a.ident=f.arrival_field WHERE f.visible AND f.flight_date>=_today-(_days-1) AND f.flight_date-f.previous_date>=60
), moments AS (SELECT * FROM crossed UNION ALL SELECT * FROM new_ink UNION ALL SELECT * FROM back UNION ALL SELECT * FROM farthest),
chosen AS (SELECT DISTINCT ON(kind) * FROM moments ORDER BY kind,moment_date DESC,field),
limited AS (SELECT * FROM chosen ORDER BY CASE kind WHEN 'crossed_paths' THEN 0 WHEN 'new_ink' THEN 1 WHEN 'back_in_air' THEN 2 ELSE 3 END,moment_date DESC LIMIT 3)
SELECT jsonb_build_object('days',_days,'include_examples',_include_examples,'flights',(SELECT count(*) FROM recent),'hours',(SELECT round(COALESCE(sum(duration_seconds),0)/3600.0,1) FROM recent),'fields',(SELECT count(DISTINCT arrival_field) FROM recent),'members',(SELECT count(DISTINCT member_key_id) FROM recent),'moments',COALESCE((SELECT jsonb_agg(jsonb_build_object('kind',kind,'date',moment_date,'field',field,'field_name',field_name,'names',names,'distance_nm',distance_nm) ORDER BY CASE kind WHEN 'crossed_paths' THEN 0 WHEN 'new_ink' THEN 1 WHEN 'back_in_air' THEN 2 ELSE 3 END) FROM limited),'[]'::jsonb)) INTO result;
RETURN result; END $$;

CREATE OR REPLACE FUNCTION public.flyboard_visit_summary() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _member integer:=public.flyboard_current_key_id(); _previous timestamptz; _now timestamptz:=now(); _flights integer:=0; _fields integer:=0; _patches integer:=0; _discovered jsonb; _latest jsonb; BEGIN
IF NOT public.flyboard_is_officer() OR _member IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
INSERT INTO public.flyboard_member_settings(key_id) VALUES(_member) ON CONFLICT DO NOTHING;
SELECT last_visited_at INTO _previous FROM public.flyboard_member_settings WHERE key_id=_member FOR UPDATE;
IF _previous IS NOT NULL THEN
SELECT count(*),count(DISTINCT CASE WHEN ft.first_visit=f.flight_date THEN f.arrival_field END) INTO _flights,_fields FROM public.flyboard_flights f LEFT JOIN public.flyboard_field_totals ft ON ft.field_ident=f.arrival_field WHERE f.counted AND f.created_at>_previous AND f.created_at<=_now AND f.flight_date<=(now() AT TIME ZONE 'America/Los_Angeles')::date AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example');
SELECT count(*) INTO _patches FROM public.flyboard_patch_awards a WHERE a.member_key_id=_member AND a.updated_at>_previous AND a.updated_at<=_now;
SELECT jsonb_build_object('member',CASE WHEN a.earner_key_id IS NULL OR NOT COALESCE(s.show_name,true) THEN 'A chapter member' ELSE r.first_name END,'name',p.name) INTO _discovered
FROM public.flyboard_patches p JOIN LATERAL (SELECT x.* FROM public.flyboard_patch_awards x WHERE x.patch_id=p.id ORDER BY x.earned_at,x.id LIMIT 1) a ON true
LEFT JOIN public.roster_members r ON r.key_id=a.earner_key_id LEFT JOIN public.flyboard_member_settings s ON s.key_id=a.earner_key_id
WHERE p.hidden AND a.earned_at>_previous AND a.earned_at<=_now ORDER BY a.earned_at DESC LIMIT 1;
END IF;
SELECT jsonb_build_object('date',f.flight_date,'departure_field',f.departure_field,'arrival_field',f.arrival_field) INTO _latest FROM public.flyboard_flights f WHERE f.member_key_id=_member AND f.flight_date<=(now() AT TIME ZONE 'America/Los_Angeles')::date AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example') ORDER BY f.departure_time DESC LIMIT 1;
UPDATE public.flyboard_member_settings SET last_visited_at=_now WHERE key_id=_member;
RETURN jsonb_build_object('new_flights',_flights,'new_fields',_fields,'new_patches',_patches,'discovered',_discovered,'latest',_latest); END $$;

CREATE OR REPLACE FUNCTION public.flyboard_real_flights() RETURNS SETOF public.flyboard_flights LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT f.* FROM public.flyboard_flights f
  WHERE f.counted AND f.flight_date<=(now() AT TIME ZONE 'America/Los_Angeles')::date
    AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example')
$$;
CREATE OR REPLACE FUNCTION public.flyboard_cleanup_flights() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _removed integer; _today date:=(now() AT TIME ZONE 'America/Los_Angeles')::date;
BEGIN
  DELETE FROM public.flyboard_flights WHERE processed_at IS NOT NULL AND (flight_date<_today-90 OR (NOT counted AND flight_date<_today-31));
  GET DIAGNOSTICS _removed = ROW_COUNT;
  RETURN _removed;
END $$;

-- Stop counting lookup candidates that nobody claimed, and take them back out of the totals.
WITH u AS (
  UPDATE public.flyboard_flights f SET counted=false
  WHERE f.member_key_id IS NULL
    AND NOT EXISTS(SELECT 1 FROM public.flyboard_member_aircraft ma WHERE ma.aircraft_id=f.aircraft_id AND ma.relationship='owned')
    AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example')
  RETURNING f.duration_seconds,f.distance_nm,f.departure_field,f.arrival_field
), t AS (
  UPDATE public.flyboard_chapter_totals c SET flights_count=GREATEST(c.flights_count-s.n,0),duration_seconds=GREATEST(c.duration_seconds-s.d,0),distance_nm=GREATEST(c.distance_nm-s.m,0),journey_distance_nm=GREATEST(c.journey_distance_nm-s.m,0),updated_at=now()
  FROM (SELECT count(*)::integer AS n,COALESCE(sum(duration_seconds),0)::bigint AS d,COALESCE(sum(distance_nm),0) AS m FROM u) s WHERE c.singleton RETURNING 1
)
UPDATE public.flyboard_route_totals r SET flights_count=r.flights_count-s.n,updated_at=now()
FROM (SELECT departure_field,arrival_field,count(*)::integer AS n FROM u WHERE departure_field IS NOT NULL AND arrival_field IS NOT NULL GROUP BY 1,2) s
WHERE r.is_chapter_total AND r.departure_field=s.departure_field AND r.arrival_field=s.arrival_field;
DELETE FROM public.flyboard_route_totals WHERE is_chapter_total AND flights_count<=0;
DELETE FROM public.flyboard_field_totals ft
WHERE EXISTS(SELECT 1 FROM public.flyboard_flights f WHERE NOT f.counted AND f.arrival_field=ft.field_ident)
  AND NOT EXISTS(SELECT 1 FROM public.flyboard_flights f WHERE f.counted AND f.arrival_field=ft.field_ident)
  AND NOT EXISTS(SELECT 1 FROM public.flyboard_member_field_totals m WHERE m.field_ident=ft.field_ident);
UPDATE public.flyboard_field_totals ft SET first_visit=x.flight_date,first_member_key_id=x.member_key_id
FROM (SELECT DISTINCT ON(arrival_field) arrival_field,flight_date,member_key_id FROM public.flyboard_flights WHERE counted AND arrival_field IS NOT NULL ORDER BY arrival_field,flight_date,departure_time) x
WHERE x.arrival_field=ft.field_ident AND x.flight_date>ft.first_visit
  AND EXISTS(SELECT 1 FROM public.flyboard_flights f WHERE NOT f.counted AND f.arrival_field=ft.field_ident AND f.flight_date=ft.first_visit);
-- Chapter patches earned only from those uncounted flights are re-derived from what really counts.
DELETE FROM public.flyboard_patch_awards WHERE member_key_id IS NULL AND (patch_id LIKE 'journey-leg-%' OR patch_id IN ('compass-rose','passport','new-ink'));
DELETE FROM public.flyboard_patch_marks WHERE member_key_id IS NULL AND kind='weekend' AND mark::date>=current_date-90;
SELECT public.flyboard_evaluate_all();