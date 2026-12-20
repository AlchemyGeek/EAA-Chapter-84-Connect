CREATE TABLE public.flyboard_patches(
  id text PRIMARY KEY CHECK(id ~ '^[a-z0-9-]{1,60}$'),
  scope text NOT NULL CHECK(scope IN('pilot','chapter')),
  name text NOT NULL CHECK(length(name) BETWEEN 1 AND 60),
  description text NOT NULL CHECK(length(description) BETWEEN 1 AND 200),
  emblem text NOT NULL CHECK(length(emblem) BETWEEN 1 AND 40),
  color text NOT NULL CHECK(length(color) BETWEEN 1 AND 40),
  tiered boolean NOT NULL DEFAULT false,
  silver_threshold integer CHECK(silver_threshold>0),
  gold_threshold integer CHECK(gold_threshold>0),
  tier_unit text,
  hidden boolean NOT NULL DEFAULT false,
  start_date date,
  end_date date,
  retired_at timestamptz,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.flyboard_patches TO service_role;
ALTER TABLE public.flyboard_patches ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_patch_awards(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patch_id text NOT NULL REFERENCES public.flyboard_patches(id) ON DELETE CASCADE,
  member_key_id integer REFERENCES public.roster_members(key_id) ON DELETE CASCADE,
  tier smallint NOT NULL DEFAULT 1 CHECK(tier BETWEEN 1 AND 3),
  flight_id uuid REFERENCES public.flyboard_flights(id) ON DELETE SET NULL,
  earner_key_id integer REFERENCES public.roster_members(key_id) ON DELETE SET NULL,
  earned_on date NOT NULL,
  detail text,
  earned_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX flyboard_patch_awards_member_once ON public.flyboard_patch_awards(patch_id,member_key_id) WHERE member_key_id IS NOT NULL;
CREATE UNIQUE INDEX flyboard_patch_awards_chapter_once ON public.flyboard_patch_awards(patch_id) WHERE member_key_id IS NULL;
CREATE INDEX flyboard_patch_awards_member_idx ON public.flyboard_patch_awards(member_key_id);
CREATE INDEX flyboard_patch_awards_flight_idx ON public.flyboard_patch_awards(flight_id);
CREATE INDEX flyboard_patch_awards_earner_idx ON public.flyboard_patch_awards(earner_key_id);
GRANT ALL ON public.flyboard_patch_awards TO service_role;
ALTER TABLE public.flyboard_patch_awards ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_patch_marks(
  member_key_id integer REFERENCES public.roster_members(key_id) ON DELETE CASCADE,
  kind text NOT NULL CHECK(kind IN('week','season','aircraft','weekend')),
  mark text NOT NULL CHECK(length(mark) BETWEEN 1 AND 60)
);
CREATE UNIQUE INDEX flyboard_patch_marks_once ON public.flyboard_patch_marks((COALESCE(member_key_id,0)),kind,mark);
GRANT ALL ON public.flyboard_patch_marks TO service_role;
ALTER TABLE public.flyboard_patch_marks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_field_groups(
  group_key text NOT NULL CHECK(group_key IN('san_juan','pacific_coast','east_of_crest')),
  field_ident text NOT NULL CHECK(length(field_ident) BETWEEN 2 AND 5),
  PRIMARY KEY(group_key,field_ident)
);
CREATE INDEX flyboard_field_groups_field_idx ON public.flyboard_field_groups(field_ident);
GRANT ALL ON public.flyboard_field_groups TO service_role;
ALTER TABLE public.flyboard_field_groups ENABLE ROW LEVEL SECURITY;

INSERT INTO public.flyboard_field_groups(group_key,field_ident)
SELECT 'san_juan',unnest(ARRAY['81W','FHR','ORS','S31','W33','W49'])
UNION ALL SELECT 'pacific_coast',unnest(ARRAY['S16','W04','14S','HQM','7W1','UIL','S18','2S9'])
UNION ALL SELECT 'east_of_crest',unnest(ARRAY['00W','09S','0S0','0S7','16W','1S5','1S9','1WA','27W','2S0','2S4','2S5','2S8','2W1','33S','3W7','43D','4S6','5W1','63S','68S','69S','6S9','70S','72S','73S','80T','8S2','8W3','ALW','DEW','EAT','ELN','EPH','ESW','GEG','M94','MWH','OMK','PSC','PUW','R49','RLD','S10','S20','S23','S35','S40','S52','S70','S93','S94','S95','S97','SFF','W01','W09','W12','W20','YKM','DLS']);

INSERT INTO public.flyboard_patches(id,scope,name,description,emblem,color,tiered,silver_threshold,gold_threshold,tier_unit,sort_order) VALUES
('on-the-chart','pilot','On the Chart','Add a tail number or claim a rental flight.','pin','sky',false,NULL,NULL,NULL,10),
('first-ink','pilot','First Ink','Have your first flight drawn on the chart.','pen','slate',false,NULL,NULL,NULL,20),
('island-hopper','pilot','Island Hopper','Land at any San Juan Islands field.','sailboat','sea',false,NULL,NULL,NULL,30),
('cascade-crossing','pilot','Cascade Crossing','Fly between fields on opposite sides of the Cascade crest.','mountain','forest',false,NULL,NULL,NULL,40),
('coast-run','pilot','Coast Run','Land at a field on the Pacific coast.','waves','sea',false,NULL,NULL,NULL,50),
('out-of-state','pilot','Out of State','Land outside Washington.','signpost','rust',false,NULL,NULL,NULL,60),
('grass-roots','pilot','Grass Roots','Land at a field with a turf runway.','sprout','forest',false,NULL,NULL,NULL,70),
('high-ground','pilot','High Ground','Land at a field above 3,000 ft elevation.','mountain-snow','slate',false,NULL,NULL,NULL,80),
('trailblazer','pilot','Trailblazer','Be the first member to land at a field no member has reached.','flag','sunset',false,NULL,NULL,NULL,90),
('dawn-patrol','pilot','Dawn Patrol','Take off before 7:00 am.','sunrise','sunset',false,NULL,NULL,NULL,100),
('burger-run','pilot','Burger Run','Land away around lunchtime, stay a while, and fly back the same day.','utensils','rust',false,NULL,NULL,NULL,110),
('long-legs','pilot','Long Legs','Fly a single flight of more than 300 nm.','ruler','berry',false,NULL,NULL,NULL,120),
('four-seasons','pilot','Four Seasons','Fly at least once in each of four seasons in a row.','leaf','forest',false,NULL,NULL,NULL,130),
('winter-wings','pilot','Winter Wings','Fly in December, January or February.','snowflake','sky',false,NULL,NULL,NULL,140),
('regular','pilot','Regular','Fly at least once a week for four weeks in a row.','calendar-check','sand',true,8,12,'weeks in a row',150),
('crossed-paths','pilot','Crossed Paths','Be at the same away field on the same day as another member.','handshake','berry',false,NULL,NULL,NULL,160),
('flight-of-two','pilot','Flight of Two','Depart and arrive within 15 minutes of another member.','users','sky',false,NULL,NULL,NULL,170),
('local-guide','pilot','Local Guide','Visit an away field at least three times, more than any other member.','map','sand',false,NULL,NULL,NULL,180),
('type-collector','pilot','Type Collector','Fly three different aircraft.','layers','slate',false,NULL,NULL,NULL,190),
('compass-rose','chapter','Compass Rose','Land in all six Fly Washington Passport regions between us.','compass','sunset',false,NULL,NULL,NULL,200),
('passport','chapter','Passport','Land at 25 Fly Washington Passport airports between us.','stamp','berry',true,50,101,'airports',210),
('full-house','chapter','Full House','Ten different members flying on the same weekend.','house','rust',false,NULL,NULL,NULL,220),
('every-weekend','chapter','Every Weekend','A chapter flight on every weekend of a calendar quarter.','calendar-days','sand',false,NULL,NULL,NULL,230),
('fly-out','chapter','Fly-Out','Five members at the same away field on the same day.','tent','forest',false,NULL,NULL,NULL,240),
('new-ink','chapter','New Ink','Chart five new fields in one calendar quarter.','feather','sea',false,NULL,NULL,NULL,250);

INSERT INTO public.flyboard_patches(id,scope,name,description,emblem,color,sort_order)
SELECT 'journey-leg-'||s.position,'chapter',s.name,'Carry the chapter miles to '||s.name||'.','globe',(ARRAY['sky','forest','sunset','berry','sand','slate','sea','rust'])[1+(s.position % 8)],100+s.position
FROM public.flyboard_journey_stops s WHERE s.position>0;

CREATE FUNCTION public.flyboard_real_flights() RETURNS SETOF public.flyboard_flights LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT f.* FROM public.flyboard_flights f
  WHERE f.flight_date<=(now() AT TIME ZONE 'America/Los_Angeles')::date
    AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example')
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_real_flights() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_real_flights() TO service_role;

CREATE FUNCTION public.flyboard_award(_patch text,_member integer,_tier integer,_flight uuid,_field text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.flyboard_patches; f public.flyboard_flights; _on date; _fieldname text; _detail text; _earner integer;
BEGIN
  SELECT * INTO p FROM public.flyboard_patches WHERE id=_patch;
  IF NOT FOUND OR p.retired_at IS NOT NULL OR _tier IS NULL OR _tier NOT BETWEEN 1 AND 3 THEN RETURN; END IF;
  IF (p.scope='pilot') IS DISTINCT FROM (_member IS NOT NULL) THEN RETURN; END IF;
  IF _flight IS NOT NULL THEN SELECT * INTO f FROM public.flyboard_flights WHERE id=_flight; END IF;
  _on:=COALESCE(f.flight_date,(now() AT TIME ZONE 'America/Los_Angeles')::date);
  IF (p.start_date IS NOT NULL AND _on<p.start_date) OR (p.end_date IS NOT NULL AND _on>p.end_date) THEN RETURN; END IF;
  SELECT name INTO _fieldname FROM public.flyboard_airports WHERE ident=COALESCE(_field,f.arrival_field);
  _detail:=CASE WHEN _fieldname IS NOT NULL THEN 'reached '||_fieldname WHEN f.id IS NOT NULL THEN 'flew that day' ELSE NULL END;
  _earner:=COALESCE(_member,f.member_key_id);
  IF _member IS NOT NULL THEN
    INSERT INTO public.flyboard_patch_awards(patch_id,member_key_id,tier,flight_id,earner_key_id,earned_on,detail) VALUES(_patch,_member,_tier,f.id,_earner,_on,_detail)
    ON CONFLICT(patch_id,member_key_id) WHERE member_key_id IS NOT NULL DO UPDATE SET tier=EXCLUDED.tier,flight_id=EXCLUDED.flight_id,earned_on=EXCLUDED.earned_on,detail=EXCLUDED.detail,updated_at=now() WHERE public.flyboard_patch_awards.tier<EXCLUDED.tier;
  ELSE
    INSERT INTO public.flyboard_patch_awards(patch_id,member_key_id,tier,flight_id,earner_key_id,earned_on,detail) VALUES(_patch,NULL,_tier,f.id,_earner,_on,_detail)
    ON CONFLICT(patch_id) WHERE member_key_id IS NULL DO UPDATE SET tier=EXCLUDED.tier,flight_id=EXCLUDED.flight_id,earner_key_id=EXCLUDED.earner_key_id,earned_on=EXCLUDED.earned_on,detail=EXCLUDED.detail,updated_at=now() WHERE public.flyboard_patch_awards.tier<EXCLUDED.tier;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_award(text,integer,integer,uuid,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_award(text,integer,integer,uuid,text) TO service_role;

CREATE FUNCTION public.flyboard_longest_run(_member integer,_kind text) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT COALESCE(max(c),0)::integer FROM (SELECT count(*) c FROM (SELECT mark::integer-row_number() OVER(ORDER BY mark::integer) g FROM public.flyboard_patch_marks WHERE member_key_id=_member AND kind=_kind) s GROUP BY g) x
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_longest_run(integer,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_longest_run(integer,text) TO service_role;

CREATE FUNCTION public.flyboard_evaluate_member(_m integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record; _latest uuid; _n integer; _field text; p public.flyboard_patches;
BEGIN
  IF _m IS NULL OR NOT EXISTS(SELECT 1 FROM public.roster_members WHERE key_id=_m) THEN RETURN; END IF;
  INSERT INTO public.flyboard_patch_marks(member_key_id,kind,mark)
  SELECT DISTINCT _m,k.kind,k.mark FROM public.flyboard_real_flights() f
  CROSS JOIN LATERAL (VALUES('week',((f.flight_date-DATE '2000-01-03')/7)::text),('season',((extract(year FROM f.flight_date)::integer*12+extract(month FROM f.flight_date)::integer)/3)::text),('aircraft',f.aircraft_id::text)) k(kind,mark)
  WHERE f.member_key_id=_m ON CONFLICT DO NOTHING;

  SELECT f.id INTO _latest FROM public.flyboard_real_flights() f WHERE f.member_key_id=_m ORDER BY f.departure_time DESC LIMIT 1;
  IF _latest IS NOT NULL OR EXISTS(SELECT 1 FROM public.flyboard_member_aircraft WHERE key_id=_m) THEN PERFORM public.flyboard_award('on-the-chart',_m,1,NULL); END IF;

  FOR r IN
    WITH mf AS MATERIALIZED (
      SELECT f.id,f.departure_time,f.arrival_time,f.flight_date,f.departure_field,f.arrival_field,f.distance_nm,
        (f.departure_time AT TIME ZONE 'America/Los_Angeles') AS dl,(f.arrival_time AT TIME ZONE 'America/Los_Angeles') AS al,
        COALESCE(da.is_washington,false) AS dwa,COALESCE(aa.is_washington,false) AS awa,aa.elevation_ft,aa.runway_surface,
        EXISTS(SELECT 1 FROM public.flyboard_field_groups g WHERE g.group_key='east_of_crest' AND g.field_ident=f.departure_field) AS deast,
        EXISTS(SELECT 1 FROM public.flyboard_field_groups g WHERE g.group_key='east_of_crest' AND g.field_ident=f.arrival_field) AS aeast
      FROM public.flyboard_real_flights() f LEFT JOIN public.flyboard_airports da ON da.ident=f.departure_field LEFT JOIN public.flyboard_airports aa ON aa.ident=f.arrival_field
      WHERE f.member_key_id=_m
    ), others AS MATERIALIZED (
      SELECT f.departure_time,f.arrival_time,f.departure_field,f.arrival_field,(f.arrival_time AT TIME ZONE 'America/Los_Angeles')::date AS aday
      FROM public.flyboard_real_flights() f WHERE f.member_key_id IS NOT NULL AND f.member_key_id<>_m
    ), hits AS (
      SELECT 'first-ink'::text AS patch,id,departure_time FROM mf
      UNION ALL SELECT 'island-hopper',id,departure_time FROM mf WHERE arrival_field IN(SELECT field_ident FROM public.flyboard_field_groups WHERE group_key='san_juan')
      UNION ALL SELECT 'coast-run',id,departure_time FROM mf WHERE arrival_field IN(SELECT field_ident FROM public.flyboard_field_groups WHERE group_key='pacific_coast')
      UNION ALL SELECT 'cascade-crossing',id,departure_time FROM mf WHERE dwa AND awa AND deast<>aeast
      UNION ALL SELECT 'out-of-state',id,departure_time FROM mf WHERE arrival_field IS NOT NULL AND NOT awa
      UNION ALL SELECT 'grass-roots',id,departure_time FROM mf WHERE runway_surface ~* '(TURF|GRASS)'
      UNION ALL SELECT 'high-ground',id,departure_time FROM mf WHERE elevation_ft>3000
      UNION ALL SELECT 'dawn-patrol',id,departure_time FROM mf WHERE dl::time<TIME '07:00'
      UNION ALL SELECT 'long-legs',id,departure_time FROM mf WHERE distance_nm>300
      UNION ALL SELECT 'winter-wings',id,departure_time FROM mf WHERE extract(month FROM flight_date) IN(12,1,2)
      UNION ALL SELECT 'trailblazer',mf.id,mf.departure_time FROM mf JOIN public.flyboard_field_totals ft ON ft.field_ident=mf.arrival_field AND ft.first_member_key_id=_m AND ft.first_visit=mf.flight_date WHERE mf.arrival_field<>'S43'
      UNION ALL SELECT 'burger-run',a.id,a.departure_time FROM mf a JOIN mf b ON b.departure_field=a.arrival_field AND b.departure_time>=a.arrival_time+interval '30 minutes' AND b.departure_time<=a.arrival_time+interval '150 minutes' AND b.dl::date=a.al::date
        WHERE a.arrival_field<>'S43' AND a.arrival_field IS DISTINCT FROM a.departure_field AND a.al::time BETWEEN TIME '11:00' AND TIME '14:00'
      UNION ALL SELECT 'crossed-paths',mf.id,mf.departure_time FROM mf WHERE mf.arrival_field<>'S43' AND EXISTS(SELECT 1 FROM others o WHERE o.arrival_field=mf.arrival_field AND o.aday=mf.al::date)
      UNION ALL SELECT 'flight-of-two',mf.id,mf.departure_time FROM mf WHERE EXISTS(SELECT 1 FROM others o WHERE o.departure_field=mf.departure_field AND o.arrival_field=mf.arrival_field AND abs(extract(epoch FROM (o.departure_time-mf.departure_time)))<=900 AND abs(extract(epoch FROM (o.arrival_time-mf.arrival_time)))<=900)
    )
    SELECT DISTINCT ON(patch) patch,id FROM hits ORDER BY patch,departure_time
  LOOP
    PERFORM public.flyboard_award(r.patch,_m,1,r.id);
  END LOOP;

  IF public.flyboard_longest_run(_m,'season')>=4 THEN PERFORM public.flyboard_award('four-seasons',_m,1,_latest); END IF;
  SELECT * INTO p FROM public.flyboard_patches WHERE id='regular';
  _n:=public.flyboard_longest_run(_m,'week');
  IF _n>=4 THEN PERFORM public.flyboard_award('regular',_m,CASE WHEN _n>=COALESCE(p.gold_threshold,12) THEN 3 WHEN _n>=COALESCE(p.silver_threshold,8) THEN 2 ELSE 1 END,_latest); END IF;
  IF (SELECT count(*) FROM public.flyboard_patch_marks WHERE member_key_id=_m AND kind='aircraft')>=3 THEN PERFORM public.flyboard_award('type-collector',_m,1,_latest); END IF;
  SELECT t.field_ident INTO _field FROM public.flyboard_member_field_totals t
    WHERE t.member_key_id=_m AND t.visits>=3 AND t.field_ident<>'S43'
      AND t.visits>COALESCE((SELECT max(o.visits) FROM public.flyboard_member_field_totals o WHERE o.field_ident=t.field_ident AND o.member_key_id IS DISTINCT FROM _m AND o.member_key_id IS NOT NULL),0)
    ORDER BY t.visits DESC,t.field_ident LIMIT 1;
  IF _field IS NOT NULL THEN PERFORM public.flyboard_award('local-guide',_m,1,(SELECT f.id FROM public.flyboard_real_flights() f WHERE f.member_key_id=_m AND f.arrival_field=_field ORDER BY f.departure_time DESC LIMIT 1),_field); END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_evaluate_member(integer) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_evaluate_member(integer) TO service_role;

CREATE FUNCTION public.flyboard_evaluate_chapter(_flight uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_evaluate_chapter(uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_evaluate_chapter(uuid) TO service_role;

CREATE FUNCTION public.flyboard_evaluate_flight(_flight uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE f public.flyboard_flights; r record;
BEGIN
  SELECT * INTO f FROM public.flyboard_real_flights() x WHERE x.id=_flight;
  IF NOT FOUND THEN RETURN; END IF;
  PERFORM public.flyboard_evaluate_member(f.member_key_id);
  IF f.member_key_id IS NOT NULL THEN
    FOR r IN SELECT DISTINCT o.member_key_id FROM public.flyboard_real_flights() o WHERE o.member_key_id IS NOT NULL AND o.member_key_id<>f.member_key_id AND o.arrival_field=f.arrival_field AND o.flight_date BETWEEN f.flight_date-1 AND f.flight_date+1
    LOOP PERFORM public.flyboard_evaluate_member(r.member_key_id); END LOOP;
  END IF;
  PERFORM public.flyboard_evaluate_chapter(_flight);
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_evaluate_flight(uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_evaluate_flight(uuid) TO service_role;

CREATE FUNCTION public.flyboard_evaluate_all() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record;
BEGIN
  FOR r IN SELECT key_id FROM public.flyboard_member_aircraft UNION SELECT member_key_id FROM public.flyboard_flights WHERE member_key_id IS NOT NULL
  LOOP PERFORM public.flyboard_evaluate_member(r.key_id); END LOOP;
  PERFORM public.flyboard_evaluate_chapter(NULL);
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_evaluate_all() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_evaluate_all() TO service_role;

CREATE FUNCTION public.flyboard_patch_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  BEGIN
    IF TG_TABLE_NAME='flyboard_member_aircraft' THEN
      PERFORM public.flyboard_evaluate_member(NEW.key_id);
    ELSIF TG_TABLE_NAME='flyboard_provider_observations' THEN
      IF NEW.provider<>'example' THEN PERFORM public.flyboard_evaluate_flight(NEW.flight_id); END IF;
    ELSE
      PERFORM public.flyboard_evaluate_flight(NEW.id);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Flyboard patch evaluation skipped: %',SQLERRM;
  END;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_patch_trigger() FROM public,anon,authenticated;

CREATE CONSTRAINT TRIGGER flyboard_patches_after_observation AFTER INSERT ON public.flyboard_provider_observations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.flyboard_patch_trigger();
CREATE CONSTRAINT TRIGGER flyboard_patches_after_claim AFTER UPDATE ON public.flyboard_flights DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (OLD.member_key_id IS DISTINCT FROM NEW.member_key_id) EXECUTE FUNCTION public.flyboard_patch_trigger();
CREATE CONSTRAINT TRIGGER flyboard_patches_after_tail AFTER INSERT ON public.flyboard_member_aircraft DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.flyboard_patch_trigger();

CREATE FUNCTION public.flyboard_patch_json(p public.flyboard_patches,a public.flyboard_patch_awards,_earner text) RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$
  SELECT jsonb_build_object('id',(p).id,'scope',(p).scope,'name',(p).name,'description',(p).description,'emblem',(p).emblem,'color',(p).color,'tiered',(p).tiered,'silver_threshold',(p).silver_threshold,'gold_threshold',(p).gold_threshold,'tier_unit',(p).tier_unit,'until',(p).end_date,'tier',COALESCE((a).tier,0),'earned_on',(a).earned_on,'detail',(a).detail,'earner',_earner,'is_new',COALESCE((a).updated_at>now()-interval '7 days',false))
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_patch_json(public.flyboard_patches,public.flyboard_patch_awards,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.flyboard_patch_json(public.flyboard_patches,public.flyboard_patch_awards,text) TO service_role;

CREATE FUNCTION public.flyboard_jackets() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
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
      WHERE p.scope='chapter' AND (a.id IS NOT NULL OR (p.retired_at IS NULL AND (p.end_date IS NULL OR p.end_date>=_today) AND (NOT p.hidden OR EXISTS(SELECT 1 FROM public.flyboard_patch_awards x WHERE x.patch_id=p.id))))),'[]'::jsonb)
  ) INTO result;
  RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_jackets() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_jackets() TO authenticated,service_role;

CREATE FUNCTION public.flyboard_member_jacket(_key_id integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _m integer:=public.flyboard_current_key_id(); result jsonb;
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
  IF _key_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.roster_members WHERE key_id=_key_id) THEN RAISE EXCEPTION 'Member not found'; END IF;
  IF _key_id IS DISTINCT FROM _m AND NOT COALESCE((SELECT show_name FROM public.flyboard_member_settings WHERE key_id=_key_id),true) THEN RAISE EXCEPTION 'This jacket is private'; END IF;
  SELECT jsonb_build_object('name',concat_ws(' ',r.first_name,r.last_name),'patches',COALESCE((SELECT jsonb_agg(public.flyboard_patch_json(p,a,NULL) ORDER BY p.sort_order,p.id) FROM public.flyboard_patch_awards a JOIN public.flyboard_patches p ON p.id=a.patch_id WHERE a.member_key_id=_key_id),'[]'::jsonb)) INTO result FROM public.roster_members r WHERE r.key_id=_key_id;
  RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_member_jacket(integer) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_member_jacket(integer) TO authenticated,service_role;

CREATE FUNCTION public.flyboard_welcome() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _m integer:=public.flyboard_current_key_id(); _today date:=(now() AT TIME ZONE 'America/Los_Angeles')::date; _pending boolean; result jsonb;
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
  IF _m IS NULL THEN RETURN jsonb_build_object('pending',false); END IF;
  _pending:=(SELECT welcomed_at FROM public.flyboard_member_settings WHERE key_id=_m) IS NULL AND EXISTS(SELECT 1 FROM public.flyboard_patch_awards WHERE member_key_id=_m AND patch_id='on-the-chart');
  IF NOT _pending THEN RETURN jsonb_build_object('pending',false); END IF;
  SELECT jsonb_build_object('pending',true,
    'flights',(SELECT count(*) FROM public.flyboard_real_flights() f WHERE f.member_key_id=_m AND f.flight_date>=_today-30),
    'miles',(SELECT COALESCE(round(sum(f.distance_nm)),0) FROM public.flyboard_real_flights() f WHERE f.member_key_id=_m AND f.flight_date>=_today-30),
    'patches',COALESCE((SELECT jsonb_agg(public.flyboard_patch_json(p,a,NULL) ORDER BY p.sort_order,p.id) FROM public.flyboard_patch_awards a JOIN public.flyboard_patches p ON p.id=a.patch_id WHERE a.member_key_id=_m),'[]'::jsonb)) INTO result;
  RETURN result;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_welcome() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_welcome() TO authenticated,service_role;

CREATE FUNCTION public.flyboard_welcome_done() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _m integer:=public.flyboard_current_key_id();
BEGIN
  IF NOT public.flyboard_is_officer() OR _m IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
  INSERT INTO public.flyboard_member_settings(key_id,welcomed_at) VALUES(_m,now()) ON CONFLICT(key_id) DO UPDATE SET welcomed_at=COALESCE(public.flyboard_member_settings.welcomed_at,now());
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_welcome_done() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_welcome_done() TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.flyboard_visit_summary() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _member integer:=public.flyboard_current_key_id(); _previous timestamptz; _now timestamptz:=now(); _flights integer:=0; _fields integer:=0; _patches integer:=0; _discovered jsonb; _latest jsonb; BEGIN
IF NOT public.flyboard_is_officer() OR _member IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
INSERT INTO public.flyboard_member_settings(key_id) VALUES(_member) ON CONFLICT DO NOTHING;
SELECT last_visited_at INTO _previous FROM public.flyboard_member_settings WHERE key_id=_member FOR UPDATE;
IF _previous IS NOT NULL THEN
SELECT count(*),count(DISTINCT CASE WHEN ft.first_visit=f.flight_date THEN f.arrival_field END) INTO _flights,_fields FROM public.flyboard_flights f LEFT JOIN public.flyboard_field_totals ft ON ft.field_ident=f.arrival_field WHERE f.created_at>_previous AND f.created_at<=_now AND f.flight_date<=(now() AT TIME ZONE 'America/Los_Angeles')::date AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example');
SELECT count(*) INTO _patches FROM public.flyboard_patch_awards a WHERE a.member_key_id=_member AND a.updated_at>_previous AND a.updated_at<=_now;
SELECT jsonb_build_object('member',CASE WHEN a.earner_key_id IS NULL OR NOT COALESCE(s.show_name,true) THEN 'A chapter member' ELSE r.first_name END,'name',p.name) INTO _discovered
FROM public.flyboard_patches p JOIN LATERAL (SELECT x.* FROM public.flyboard_patch_awards x WHERE x.patch_id=p.id ORDER BY x.earned_at,x.id LIMIT 1) a ON true
LEFT JOIN public.roster_members r ON r.key_id=a.earner_key_id LEFT JOIN public.flyboard_member_settings s ON s.key_id=a.earner_key_id
WHERE p.hidden AND a.earned_at>_previous AND a.earned_at<=_now ORDER BY a.earned_at DESC LIMIT 1;
END IF;
SELECT jsonb_build_object('date',f.flight_date,'departure_field',f.departure_field,'arrival_field',f.arrival_field) INTO _latest FROM public.flyboard_flights f WHERE f.member_key_id=_member AND f.flight_date<=(now() AT TIME ZONE 'America/Los_Angeles')::date AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example') ORDER BY f.departure_time DESC LIMIT 1;
UPDATE public.flyboard_member_settings SET last_visited_at=_now WHERE key_id=_member;
RETURN jsonb_build_object('new_flights',_flights,'new_fields',_fields,'new_patches',_patches,'discovered',_discovered,'latest',_latest); END $$;

SELECT public.flyboard_evaluate_all();