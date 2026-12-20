CREATE TABLE public.flyboard_patch_milestones(
  patch_id text NOT NULL REFERENCES public.flyboard_patches(id) ON DELETE CASCADE,
  threshold integer NOT NULL CHECK(threshold>0),
  earned_on date,
  flight_id uuid REFERENCES public.flyboard_flights(id) ON DELETE SET NULL,
  awarded_at timestamptz,
  PRIMARY KEY(patch_id,threshold)
);
GRANT ALL ON public.flyboard_patch_milestones TO service_role;
ALTER TABLE public.flyboard_patch_milestones ENABLE ROW LEVEL SECURITY;

INSERT INTO public.flyboard_patches(id,scope,name,description,emblem,color,tiered,sort_order)
VALUES('many-wings','chapter','Many Wings','Have 5, 10, 25, 50, 75 or 100 different members record a flight.','users','sky',false,195);

INSERT INTO public.flyboard_patch_milestones(patch_id,threshold)
SELECT 'many-wings',threshold FROM unnest(ARRAY[5,10,25,50,75,100]) AS thresholds(threshold);

CREATE FUNCTION public.flyboard_sync_participation(_flight uuid,_correct boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _count integer; _changed integer; _on date; _milestone record;
BEGIN
  -- Several flights can finish in one transaction; only one may advance the shared patch.
  PERFORM pg_advisory_xact_lock(hashtext('flyboard-many-wings'));
  SELECT count(*)::integer INTO _count FROM public.flyboard_member_totals
    WHERE member_key_id IS NOT NULL AND flights_count>0;
  SELECT f.flight_date INTO _on FROM public.flyboard_real_flights() f WHERE f.id=_flight;
  _on:=COALESCE(_on,(now() AT TIME ZONE 'America/Los_Angeles')::date);

  UPDATE public.flyboard_patch_milestones m
    SET earned_on=_on,flight_id=_flight,awarded_at=now()
    WHERE m.patch_id='many-wings' AND m.earned_on IS NULL AND m.threshold<=_count;
  GET DIAGNOSTICS _changed=ROW_COUNT;

  -- Only an explicit mistaken-rental correction may take a milestone away.
  IF _correct THEN
    DELETE FROM public.flyboard_patch_milestones WHERE patch_id='many-wings' AND threshold>_count;
  END IF;

  IF _changed>0 OR _correct THEN
    SELECT m.threshold,m.earned_on,m.flight_id,m.awarded_at INTO _milestone
      FROM public.flyboard_patch_milestones m
      WHERE m.patch_id='many-wings' AND m.earned_on IS NOT NULL
      ORDER BY m.threshold DESC LIMIT 1;
    IF NOT FOUND THEN
      DELETE FROM public.flyboard_patch_awards WHERE patch_id='many-wings' AND member_key_id IS NULL;
    ELSE
      INSERT INTO public.flyboard_patch_awards(patch_id,member_key_id,tier,flight_id,earner_key_id,earned_on,detail,updated_at)
      VALUES('many-wings',NULL,1,_milestone.flight_id,NULL,_milestone.earned_on,'reached '||_milestone.threshold||' participating members',CASE WHEN _correct THEN _milestone.awarded_at ELSE now() END)
      ON CONFLICT(patch_id) WHERE member_key_id IS NULL DO UPDATE SET
        tier=1,flight_id=EXCLUDED.flight_id,earner_key_id=NULL,earned_on=EXCLUDED.earned_on,detail=EXCLUDED.detail,
        updated_at=CASE WHEN _correct THEN public.flyboard_patch_awards.updated_at ELSE now() END;
    END IF;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_sync_participation(uuid,boolean) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_sync_participation(uuid,boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.flyboard_patch_json(p public.flyboard_patches,a public.flyboard_patch_awards,_earner text) RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$
  SELECT jsonb_build_object(
    'id',(p).id,'scope',(p).scope,'name',(p).name,'description',(p).description,'emblem',(p).emblem,'color',(p).color,
    'tiered',(p).tiered,'silver_threshold',(p).silver_threshold,'gold_threshold',(p).gold_threshold,'tier_unit',(p).tier_unit,
    'until',(p).end_date,'tier',COALESCE((a).tier,0),'earned_on',(a).earned_on,'detail',(a).detail,'earner',_earner,
    'is_new',COALESCE((a).updated_at>now()-interval '7 days',false),
    'participation',CASE WHEN (p).id='many-wings' THEN jsonb_build_object(
      'count',(SELECT count(*)::integer FROM public.flyboard_member_totals t WHERE t.member_key_id IS NOT NULL AND t.flights_count>0),
      'milestones',COALESCE((SELECT jsonb_agg(jsonb_build_object('threshold',m.threshold,'earned_on',m.earned_on) ORDER BY m.threshold)
        FROM public.flyboard_patch_milestones m WHERE m.patch_id='many-wings'),'[]'::jsonb)
    ) ELSE NULL END
  )
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_patch_json(public.flyboard_patches,public.flyboard_patch_awards,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_patch_json(public.flyboard_patches,public.flyboard_patch_awards,text) TO service_role;

CREATE OR REPLACE FUNCTION public.flyboard_evaluate_chapter(_flight uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; _total numeric; _n integer; p public.flyboard_patches; _today date:=(now() AT TIME ZONE 'America/Los_Angeles')::date;
BEGIN
  SELECT COALESCE(journey_distance_nm,0) INTO _total FROM public.flyboard_chapter_totals WHERE singleton;
  FOR r IN
    SELECT position,sum(d) OVER(ORDER BY position) AS cum FROM (
      SELECT s.position,public.flyboard_distance_nm(lag(s.latitude) OVER w,lag(s.longitude) OVER w,s.latitude,s.longitude) AS d FROM public.flyboard_journey_stops s WINDOW w AS (ORDER BY s.position)
    ) legs WHERE d IS NOT NULL
  LOOP
    IF COALESCE(_total,0)>=r.cum THEN PERFORM public.flyboard_award('journey-leg-'||r.position,NULL,1,_flight); END IF;
  END LOOP;
  IF (SELECT count(DISTINCT a.passport_region) FROM public.flyboard_field_totals t JOIN public.flyboard_airports a ON a.ident=t.field_ident WHERE a.passport_region IS NOT NULL AND a.passport_region<>'Seaplane Bases')>=6 THEN PERFORM public.flyboard_award('compass-rose',NULL,1,_flight); END IF;
  SELECT * INTO p FROM public.flyboard_patches WHERE id='passport';
  SELECT count(*) INTO _n FROM public.flyboard_field_totals t JOIN public.flyboard_airports a ON a.ident=t.field_ident WHERE a.is_passport;
  IF _n>=25 THEN PERFORM public.flyboard_award('passport',NULL,CASE WHEN _n>=COALESCE(p.gold_threshold,101) THEN 3 WHEN _n>=COALESCE(p.silver_threshold,50) THEN 2 ELSE 1 END,_flight); END IF;
  IF EXISTS(SELECT 1 FROM public.flyboard_real_flights() f WHERE f.member_key_id IS NOT NULL AND extract(dow FROM f.flight_date) IN(0,6) GROUP BY f.flight_date-((extract(dow FROM f.flight_date)::integer+1)%7) HAVING count(DISTINCT f.member_key_id)>=10) THEN PERFORM public.flyboard_award('full-house',NULL,1,_flight); END IF;
  IF EXISTS(SELECT 1 FROM public.flyboard_real_flights() f WHERE f.member_key_id IS NOT NULL AND f.arrival_field<>'S43' GROUP BY f.arrival_field,(f.arrival_time AT TIME ZONE 'America/Los_Angeles')::date HAVING count(DISTINCT f.member_key_id)>=5) THEN PERFORM public.flyboard_award('fly-out',NULL,1,_flight); END IF;
  IF EXISTS(SELECT 1 FROM public.flyboard_field_totals t GROUP BY date_trunc('quarter',t.first_visit) HAVING count(*)>=5) THEN PERFORM public.flyboard_award('new-ink',NULL,1,_flight); END IF;
  INSERT INTO public.flyboard_patch_marks(member_key_id,kind,mark)
  SELECT DISTINCT NULL::integer,'weekend',(f.flight_date-((extract(dow FROM f.flight_date)::integer+1)%7))::text FROM public.flyboard_real_flights() f WHERE extract(dow FROM f.flight_date) IN(0,6) ON CONFLICT DO NOTHING;
  IF EXISTS(
    SELECT 1 FROM (SELECT DISTINCT date_trunc('quarter',m.mark::date)::date AS q FROM public.flyboard_patch_marks m WHERE m.member_key_id IS NULL AND m.kind='weekend') qs
    WHERE (qs.q+interval '3 months')::date<=_today
      AND NOT EXISTS(SELECT 1 FROM generate_series(qs.q::timestamp,(qs.q+interval '3 months'-interval '1 day')::timestamp,interval '1 day') d
        WHERE extract(dow FROM d)=6 AND NOT EXISTS(SELECT 1 FROM public.flyboard_patch_marks m WHERE m.member_key_id IS NULL AND m.kind='weekend' AND m.mark=(d::date)::text))
  ) THEN PERFORM public.flyboard_award('every-weekend',NULL,1,_flight); END IF;
  PERFORM public.flyboard_sync_participation(_flight,false);
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_evaluate_chapter(uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_evaluate_chapter(uuid) TO service_role;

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
  -- A removed flight never remains the milestone's evidence; other members can still support it.
  UPDATE public.flyboard_patch_milestones SET flight_id=NULL WHERE patch_id='many-wings' AND flight_id=_flight_id;
  DELETE FROM public.flyboard_patch_awards WHERE flight_id=_flight_id AND patch_id<>'many-wings';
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
    DELETE FROM public.flyboard_patch_awards WHERE member_key_id=_m AND patch_id='local-guide'
      AND detail=(SELECT 'reached '||a.name FROM public.flyboard_airports a WHERE a.ident=f.arrival_field);
  END IF;
  PERFORM public.flyboard_evaluate_member(_m);
  PERFORM public.flyboard_sync_participation(NULL,true);
  PERFORM public.flyboard_evaluate_chapter(NULL);
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_remove_rental_flight(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_remove_rental_flight(uuid) TO authenticated,service_role;

SELECT public.flyboard_evaluate_chapter(NULL);
