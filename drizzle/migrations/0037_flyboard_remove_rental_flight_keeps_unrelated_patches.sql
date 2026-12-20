CREATE OR REPLACE FUNCTION public.flyboard_remove_rental_flight(_flight_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.flyboard_flights%ROWTYPE; ft public.flyboard_field_totals%ROWTYPE; n record;
  _me integer:=public.flyboard_current_key_id(); _officer boolean:=public.flyboard_is_officer();
  _m integer; _example boolean; _uncount boolean; _marks integer:=0;
BEGIN
  IF NOT _officer OR _me IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
  SELECT * INTO f FROM public.flyboard_flights WHERE id=_flight_id FOR UPDATE;
  IF NOT FOUND OR NOT f.is_rental OR f.member_key_id IS NULL THEN RAISE EXCEPTION 'Rental flight not found'; END IF;
  IF f.member_key_id<>_me AND NOT _officer THEN RAISE EXCEPTION 'Only an officer can remove another member''s rental flight'; END IF;
  _m:=f.member_key_id;
  _example:=EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=_flight_id AND o.provider='example');
  -- A rental-only aircraft's flight goes back to being an uncounted lookup candidate.
  _uncount:=f.counted AND NOT _example AND NOT EXISTS(SELECT 1 FROM public.flyboard_member_aircraft WHERE aircraft_id=f.aircraft_id AND relationship='owned');
  UPDATE public.flyboard_flights SET member_key_id=NULL,is_rental=false,counted=(counted AND NOT _uncount) WHERE id=_flight_id;

  UPDATE public.flyboard_member_totals SET flights_count=GREATEST(flights_count-1,0),duration_seconds=GREATEST(duration_seconds-f.duration_seconds,0),distance_nm=GREATEST(distance_nm-f.distance_nm,0),updated_at=now() WHERE member_key_id=_m;

  IF f.arrival_field IS NOT NULL THEN
    DELETE FROM public.flyboard_member_field_totals WHERE member_key_id=_m AND field_ident=f.arrival_field AND visits<=1;
    UPDATE public.flyboard_member_field_totals t SET visits=t.visits-1,
      first_visit=CASE WHEN t.first_visit=f.flight_date THEN COALESCE(x.first_date,t.first_visit) ELSE t.first_visit END,
      last_visit=CASE WHEN t.last_visit=f.flight_date THEN COALESCE(x.last_date,t.last_visit) ELSE t.last_visit END,
      last_aircraft_id=CASE WHEN t.last_visit=f.flight_date THEN COALESCE(x.last_aircraft,t.last_aircraft_id) ELSE t.last_aircraft_id END,
      updated_at=now()
    FROM (SELECT min(g.flight_date) AS first_date,max(g.flight_date) AS last_date,(array_agg(g.aircraft_id ORDER BY g.departure_time DESC))[1] AS last_aircraft
          FROM public.flyboard_flights g WHERE g.counted AND g.member_key_id=_m AND g.arrival_field=f.arrival_field) x
    WHERE t.member_key_id=_m AND t.field_ident=f.arrival_field;
  END IF;

  IF f.departure_field IS NOT NULL AND f.arrival_field IS NOT NULL THEN
    DELETE FROM public.flyboard_route_totals WHERE member_key_id=_m AND NOT is_chapter_total AND departure_field=f.departure_field AND arrival_field=f.arrival_field AND flights_count<=1;
    UPDATE public.flyboard_route_totals t SET flights_count=t.flights_count-1,
      first_flight=CASE WHEN t.first_flight=f.flight_date THEN COALESCE(x.first_date,t.first_flight) ELSE t.first_flight END,
      last_flight=CASE WHEN t.last_flight=f.flight_date THEN COALESCE(x.last_date,t.last_flight) ELSE t.last_flight END,updated_at=now()
    FROM (SELECT min(g.flight_date) AS first_date,max(g.flight_date) AS last_date FROM public.flyboard_flights g
          WHERE g.counted AND g.member_key_id=_m AND g.departure_field=f.departure_field AND g.arrival_field=f.arrival_field) x
    WHERE t.member_key_id=_m AND NOT t.is_chapter_total AND t.departure_field=f.departure_field AND t.arrival_field=f.arrival_field;
  END IF;

  IF _uncount THEN
    UPDATE public.flyboard_chapter_totals SET flights_count=GREATEST(flights_count-1,0),duration_seconds=GREATEST(duration_seconds-f.duration_seconds,0),distance_nm=GREATEST(distance_nm-f.distance_nm,0),journey_distance_nm=GREATEST(journey_distance_nm-f.distance_nm,0),updated_at=now() WHERE singleton;
    IF f.departure_field IS NOT NULL AND f.arrival_field IS NOT NULL THEN
      DELETE FROM public.flyboard_route_totals WHERE is_chapter_total AND departure_field=f.departure_field AND arrival_field=f.arrival_field AND flights_count<=1;
      UPDATE public.flyboard_route_totals t SET flights_count=t.flights_count-1,
        first_flight=CASE WHEN t.first_flight=f.flight_date THEN COALESCE(x.first_date,t.first_flight) ELSE t.first_flight END,
        last_flight=CASE WHEN t.last_flight=f.flight_date THEN COALESCE(x.last_date,t.last_flight) ELSE t.last_flight END,updated_at=now()
      FROM (SELECT min(g.flight_date) AS first_date,max(g.flight_date) AS last_date FROM public.flyboard_flights g
            WHERE g.counted AND g.departure_field=f.departure_field AND g.arrival_field=f.arrival_field) x
      WHERE t.is_chapter_total AND t.departure_field=f.departure_field AND t.arrival_field=f.arrival_field;
    END IF;
  END IF;

  -- The field's first visit: only this flight's own date can have come from it, and anything later is still retained.
  IF f.arrival_field IS NOT NULL THEN
    SELECT * INTO ft FROM public.flyboard_field_totals WHERE field_ident=f.arrival_field FOR UPDATE;
    IF FOUND AND ft.first_visit=f.flight_date THEN
      SELECT g.flight_date,g.member_key_id INTO n FROM public.flyboard_flights g WHERE g.counted AND g.arrival_field=f.arrival_field ORDER BY g.flight_date,(g.member_key_id IS NULL),g.departure_time LIMIT 1;
      IF NOT FOUND THEN
        IF EXISTS(SELECT 1 FROM public.flyboard_member_field_totals WHERE field_ident=f.arrival_field) THEN
          UPDATE public.flyboard_field_totals SET first_member_key_id=NULL,updated_at=now() WHERE field_ident=f.arrival_field AND first_member_key_id=_m;
        ELSE
          DELETE FROM public.flyboard_field_totals WHERE field_ident=f.arrival_field;
        END IF;
      ELSIF n.flight_date<>ft.first_visit OR ft.first_member_key_id IS NOT DISTINCT FROM _m THEN
        UPDATE public.flyboard_field_totals SET first_visit=n.flight_date,first_member_key_id=n.member_key_id,updated_at=now() WHERE field_ident=f.arrival_field;
      END IF;
    END IF;
  END IF;

  -- A mistaken flight leaves no patches behind; whatever other flights still earn is stitched back on.
  DELETE FROM public.flyboard_patch_awards WHERE flight_id=_flight_id;
  IF NOT _example THEN
    WITH gone AS (
      DELETE FROM public.flyboard_patch_marks pm
      WHERE pm.member_key_id=_m
        AND ((pm.kind='week' AND pm.mark=((f.flight_date-DATE '2000-01-03')/7)::text)
          OR (pm.kind='season' AND pm.mark=((extract(year FROM f.flight_date)::integer*12+extract(month FROM f.flight_date)::integer)/3)::text)
          OR (pm.kind='aircraft' AND pm.mark=f.aircraft_id::text))
        AND NOT EXISTS(SELECT 1 FROM public.flyboard_real_flights() g WHERE g.member_key_id=_m AND pm.mark=CASE pm.kind
          WHEN 'week' THEN ((g.flight_date-DATE '2000-01-03')/7)::text
          WHEN 'season' THEN ((extract(year FROM g.flight_date)::integer*12+extract(month FROM g.flight_date)::integer)/3)::text
          ELSE g.aircraft_id::text END)
      RETURNING 1)
    SELECT count(*) INTO _marks FROM gone;
    IF _marks>0 THEN DELETE FROM public.flyboard_patch_awards WHERE member_key_id=_m AND patch_id IN('regular','four-seasons','type-collector'); END IF;
    -- Local Guide depends on visit counts, so it is re-checked only for the field this flight reached.
    DELETE FROM public.flyboard_patch_awards WHERE member_key_id=_m AND patch_id='local-guide'
      AND detail=(SELECT 'reached '||a.name FROM public.flyboard_airports a WHERE a.ident=f.arrival_field);
  END IF;
  PERFORM public.flyboard_evaluate_member(_m);
  PERFORM public.flyboard_evaluate_chapter(NULL);
END $$;