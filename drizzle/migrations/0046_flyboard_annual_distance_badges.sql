CREATE TABLE public.flyboard_year_distance_flights (
 flight_id uuid PRIMARY KEY,
 year integer NOT NULL CHECK(year>=2027),
 distance_nm numeric NOT NULL CHECK(distance_nm>=0),
 flight_date date NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.flyboard_year_distance_flights IS 'Permanent distance-only accounting; no flight foreign key so normal path retention cannot erase annual progress. Zero distance reverses an uncounted rental flight.';
CREATE INDEX flyboard_year_distance_flights_year_idx ON public.flyboard_year_distance_flights(year);
GRANT ALL ON public.flyboard_year_distance_flights TO service_role;
REVOKE ALL ON public.flyboard_year_distance_flights FROM anon,authenticated;
ALTER TABLE public.flyboard_year_distance_flights ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.flyboard_sync_distance_badge(_year integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _total numeric; _stop text; _position integer; _last integer; _date date; _detail text; _id text:='distance-'||_year;
BEGIN
 IF _year<2027 THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('flyboard-distance-'||_year));
 SELECT COALESCE(sum(distance_nm),0),max(flight_date) FILTER(WHERE distance_nm>0) INTO _total,_date FROM public.flyboard_year_distance_flights WHERE year=_year;
 SELECT max(position) INTO _last FROM public.flyboard_journey_stops;
 WITH legs AS (
 SELECT position,name,public.flyboard_distance_nm(lag(latitude) OVER w,lag(longitude) OVER w,latitude,longitude) AS d FROM public.flyboard_journey_stops WINDOW w AS (ORDER BY position)
 ), stops AS (SELECT position,name,sum(d) OVER(ORDER BY position) AS threshold FROM legs WHERE d IS NOT NULL)
 SELECT position,name INTO _position,_stop FROM stops WHERE threshold<=_total ORDER BY position DESC LIMIT 1;
 INSERT INTO public.flyboard_patches(id,scope,name,description,emblem,color,start_date,end_date,sort_order)
 VALUES(_id,'chapter',_year||' Distance Badge','Carry the chapter miles from Harvey Field to Oshkosh and beyond during '||_year||'. One badge records the farthest stop reached that year.','globe','sky',make_date(_year,1,1),make_date(_year,12,31),100+_year)
 ON CONFLICT(id) DO NOTHING;
 IF _position IS NULL THEN
   DELETE FROM public.flyboard_patch_awards WHERE patch_id=_id AND member_key_id IS NULL;
   RETURN;
 END IF;
 _detail:=CASE WHEN _position=_last THEN 'completed the world route' ELSE 'reached '||_stop END||' · '||round(_total)||' nm in '||_year;
 INSERT INTO public.flyboard_patch_awards(patch_id,member_key_id,tier,earned_on,detail)
 VALUES(_id,NULL,1,_date,_detail)
 ON CONFLICT(patch_id) WHERE member_key_id IS NULL DO UPDATE
 SET detail=EXCLUDED.detail,
     updated_at=CASE WHEN split_part(public.flyboard_patch_awards.detail,' · ',1) IS DISTINCT FROM split_part(EXCLUDED.detail,' · ',1) THEN now() ELSE public.flyboard_patch_awards.updated_at END;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_sync_distance_badge(integer) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_sync_distance_badge(integer) TO service_role;

CREATE FUNCTION public.flyboard_account_year_distance() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.flyboard_flights; _id uuid; _oldyear integer; _year integer; _distance numeric;
BEGIN
 IF TG_TABLE_NAME='flyboard_flights' THEN _id:=NEW.id; ELSE _id:=NEW.flight_id; END IF;
 SELECT * INTO f FROM public.flyboard_flights WHERE id=_id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 _year:=extract(year FROM f.flight_date)::integer;
 SELECT year INTO _oldyear FROM public.flyboard_year_distance_flights WHERE flight_id=_id;
 _distance:=CASE WHEN f.counted AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations WHERE flight_id=_id AND provider='example') THEN f.distance_nm ELSE 0 END;
 IF _year>=2027 THEN
   INSERT INTO public.flyboard_year_distance_flights(flight_id,year,distance_nm,flight_date) VALUES(_id,_year,_distance,f.flight_date)
   ON CONFLICT(flight_id) DO UPDATE SET year=EXCLUDED.year,distance_nm=EXCLUDED.distance_nm,flight_date=EXCLUDED.flight_date,updated_at=now()
   WHERE (flyboard_year_distance_flights.year,flyboard_year_distance_flights.distance_nm,flyboard_year_distance_flights.flight_date) IS DISTINCT FROM (EXCLUDED.year,EXCLUDED.distance_nm,EXCLUDED.flight_date);
 ELSE
   UPDATE public.flyboard_year_distance_flights SET distance_nm=0 WHERE flight_id=_id;
 END IF;
 IF _oldyear IS NOT NULL AND _oldyear<>_year THEN PERFORM public.flyboard_sync_distance_badge(_oldyear); END IF;
 IF _year>=2027 THEN PERFORM public.flyboard_sync_distance_badge(_year); END IF;
 RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_account_year_distance() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_account_year_distance() TO service_role;
CREATE TRIGGER flyboard_account_year_distance AFTER INSERT OR UPDATE OF counted,distance_nm,flight_date ON public.flyboard_flights FOR EACH ROW EXECUTE FUNCTION public.flyboard_account_year_distance();
CREATE TRIGGER flyboard_account_year_observation AFTER INSERT ON public.flyboard_provider_observations FOR EACH ROW EXECUTE FUNCTION public.flyboard_account_year_distance();

INSERT INTO public.flyboard_year_distance_flights(flight_id,year,distance_nm,flight_date)
 SELECT f.id,extract(year FROM f.flight_date)::integer,f.distance_nm,f.flight_date FROM public.flyboard_real_flights() f WHERE f.flight_date>=DATE '2027-01-01';
DO $$ DECLARE y integer; BEGIN
 PERFORM public.flyboard_sync_distance_badge(2027);
 FOR y IN SELECT DISTINCT year FROM public.flyboard_year_distance_flights LOOP PERFORM public.flyboard_sync_distance_badge(y); END LOOP;
END $$;
UPDATE public.flyboard_patches SET retired_at=COALESCE(retired_at,now()) WHERE id LIKE 'journey-leg-%';
COMMENT ON COLUMN public.flyboard_chapter_totals.journey_distance_nm IS 'Legacy lifetime total; annual chapter journey reads flyboard_year_distance_flights instead.';

CREATE OR REPLACE FUNCTION public.flyboard_journey() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _year integer:=GREATEST(2027,extract(year FROM now() AT TIME ZONE 'America/Los_Angeles')::integer);
BEGIN
 IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
 RETURN jsonb_build_object('year',_year,'distance_nm',(SELECT COALESCE(sum(distance_nm),0) FROM public.flyboard_year_distance_flights WHERE year=_year),
 'stops',(SELECT jsonb_agg(jsonb_build_object('position',position,'name',name,'latitude',latitude,'longitude',longitude) ORDER BY position) FROM public.flyboard_journey_stops));
END $$;

CREATE OR REPLACE FUNCTION public.flyboard_evaluate_chapter(_flight uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; _total numeric; _n integer; p public.flyboard_patches; _today date:=(now() AT TIME ZONE 'America/Los_Angeles')::date;
BEGIN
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

CREATE OR REPLACE FUNCTION public.flyboard_jackets() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _m integer:=public.flyboard_current_key_id(); _today date:=(now() AT TIME ZONE 'America/Los_Angeles')::date; result jsonb;
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
  SELECT jsonb_build_object(
    'mine',COALESCE((SELECT jsonb_agg(public.flyboard_patch_json(p,a,NULL) ORDER BY (a.id IS NULL),p.sort_order,p.id)
      FROM public.flyboard_patches p LEFT JOIN public.flyboard_patch_awards a ON a.patch_id=p.id AND a.member_key_id=_m
      WHERE p.scope='pilot' AND (a.id IS NOT NULL OR (p.retired_at IS NULL AND (p.end_date IS NULL OR p.end_date>=_today) AND (NOT p.hidden OR EXISTS(SELECT 1 FROM public.flyboard_patch_awards x WHERE x.patch_id=p.id))))),'[]'::jsonb),
    'chapter',COALESCE((SELECT jsonb_agg(public.flyboard_patch_json(p,a,CASE WHEN a.id IS NULL OR a.earner_key_id IS NULL THEN NULL WHEN COALESCE(s.show_name,true) THEN r.first_name ELSE 'A chapter member' END) ORDER BY (a.id IS NULL),p.sort_order,p.id)
      FROM public.flyboard_patches p LEFT JOIN public.flyboard_patch_awards a ON a.patch_id=p.id AND a.member_key_id IS NULL
      LEFT JOIN public.roster_members r ON r.key_id=a.earner_key_id LEFT JOIN public.flyboard_member_settings s ON s.key_id=a.earner_key_id
      WHERE p.scope='chapter' AND p.id NOT LIKE 'journey-leg-%' AND (a.id IS NOT NULL OR (p.retired_at IS NULL AND (p.end_date IS NULL OR p.end_date>=_today) AND (NOT p.hidden OR EXISTS(SELECT 1 FROM public.flyboard_patch_awards x WHERE x.patch_id=p.id))))),'[]'::jsonb)
  ) INTO result;
  IF NOT EXISTS(SELECT 1 FROM public.flyboard_patches WHERE id='distance-'||GREATEST(2027,extract(year FROM _today)::integer)) THEN
    result:=jsonb_set(result,'{chapter}',(result->'chapter')||jsonb_build_array(jsonb_build_object(
      'id','distance-'||GREATEST(2027,extract(year FROM _today)::integer),'scope','chapter','name',GREATEST(2027,extract(year FROM _today)::integer)||' Distance Badge',
      'description','Carry the chapter miles from Harvey Field to Oshkosh and beyond during '||GREATEST(2027,extract(year FROM _today)::integer)||'. One badge records the farthest stop reached that year.',
      'emblem','globe','color','sky','tier',0,'tiered',false,'until',make_date(GREATEST(2027,extract(year FROM _today)::integer),12,31),'is_new',false)));
  END IF;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.flyboard_patch_news() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _m integer:=public.flyboard_current_key_id(); s public.flyboard_member_settings; _mine_since timestamptz; _chapter_since timestamptz; result jsonb;
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
  IF _m IS NULL THEN RETURN jsonb_build_object('mine','[]'::jsonb,'chapter','[]'::jsonb); END IF;
  SELECT * INTO s FROM public.flyboard_member_settings WHERE key_id=_m;
  -- The one-time welcome presents a member's first patches; celebrations start after it.
  IF s.welcomed_at IS NOT NULL THEN _mine_since:=GREATEST(COALESCE(s.patches_seen_at,s.welcomed_at),now()-interval '30 days'); END IF;
  _chapter_since:=GREATEST(s.chapter_patches_seen_at,now()-interval '14 days');
  SELECT jsonb_build_object(
    'mine',COALESCE((SELECT jsonb_agg(public.flyboard_patch_json(p,a,NULL) ORDER BY a.updated_at DESC,p.sort_order,p.id)
      FROM public.flyboard_patch_awards a JOIN public.flyboard_patches p ON p.id=a.patch_id
      WHERE a.member_key_id=_m AND _mine_since IS NOT NULL AND a.updated_at>_mine_since),'[]'::jsonb),
    'chapter',COALESCE((SELECT jsonb_agg(public.flyboard_patch_json(p,a,NULL) ORDER BY a.updated_at DESC,p.sort_order,p.id)
      FROM public.flyboard_patch_awards a JOIN public.flyboard_patches p ON p.id=a.patch_id
      WHERE a.member_key_id IS NULL AND p.scope='chapter' AND p.id NOT LIKE 'journey-leg-%' AND a.updated_at>_chapter_since),'[]'::jsonb)
  ) INTO result;
  RETURN result;
END $$;
