CREATE TABLE public.flyboard_journey_stops(position integer PRIMARY KEY CHECK(position>=0),name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90),longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180));
GRANT SELECT ON public.flyboard_journey_stops TO authenticated;
GRANT ALL ON public.flyboard_journey_stops TO service_role;
ALTER TABLE public.flyboard_journey_stops ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Officers read journey stops" ON public.flyboard_journey_stops FOR SELECT TO authenticated USING(public.flyboard_is_officer());
INSERT INTO public.flyboard_journey_stops(position,name,latitude,longitude) VALUES
(0,'Harvey Field',47.9083,-122.2815),(1,'Oshkosh',43.9844,-88.557),(2,'Goose Bay',53.3192,-60.4258),(3,'Narsarsuaq',61.1605,-45.426),(4,'Reykjavik',64.13,-21.9406),(5,'Wick',58.4589,-3.0931),(6,'Friedrichshafen',47.6713,9.5115),(7,'Athens',37.9364,23.9445),(8,'Dubai',25.2528,55.3644),(9,'Mumbai',19.0896,72.8656),(10,'Bangkok',13.69,100.7501),(11,'Tokyo',35.5494,139.7798),(12,'Anchorage',61.1743,-149.9983),(13,'Harvey Field',47.9083,-122.2815);
CREATE OR REPLACE FUNCTION public.flyboard_journey() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE result jsonb; BEGIN
IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
SELECT jsonb_build_object('launch_date',c.member_launch_date,'distance_nm',CASE WHEN c.member_launch_date IS NULL OR c.member_launch_date>(now() AT TIME ZONE 'America/Los_Angeles')::date THEN 0 ELSE COALESCE(t.journey_distance_nm,0) END,'stops',(SELECT jsonb_agg(jsonb_build_object('position',s.position,'name',s.name,'latitude',s.latitude,'longitude',s.longitude) ORDER BY s.position) FROM public.flyboard_journey_stops s)) INTO result FROM public.flyboard_config c LEFT JOIN public.flyboard_chapter_totals t ON t.singleton WHERE c.singleton;
RETURN result; END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_journey() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_journey() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.flyboard_distance_nm(_lat1 double precision,_lon1 double precision,_lat2 double precision,_lon2 double precision) RETURNS double precision LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT 6880.13*asin(least(1.0,sqrt(power(sin(radians(_lat2-_lat1)/2),2)+cos(radians(_lat1))*cos(radians(_lat2))*power(sin(radians(_lon2-_lon1)/2),2)))); $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_distance_nm(double precision,double precision,double precision,double precision) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_distance_nm(double precision,double precision,double precision,double precision) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.flyboard_activity(_days integer DEFAULT 30,_include_examples boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE result jsonb; _today date:=(now() AT TIME ZONE 'America/Los_Angeles')::date; BEGIN
IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
IF _days NOT IN(30,60,90) OR _days IS NULL THEN RAISE EXCEPTION 'Choose 30, 60, or 90 days'; END IF;
WITH retained AS MATERIALIZED (
SELECT f.*,COALESCE(ms.show_name,true) AS visible,concat_ws(' ',r.first_name,r.last_name) AS member_name FROM public.flyboard_flights f LEFT JOIN public.flyboard_member_settings ms ON ms.key_id=f.member_key_id LEFT JOIN public.roster_members r ON r.key_id=f.member_key_id WHERE f.flight_date<=_today AND (_include_examples OR NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example'))
), recent AS MATERIALIZED (SELECT * FROM retained WHERE flight_date>=_today-(_days-1)),
new_ink AS (
SELECT DISTINCT ON(f.arrival_field) 'new_ink'::text AS kind,f.flight_date AS moment_date,f.arrival_field AS field,a.name AS field_name,CASE WHEN f.visible AND f.member_key_id IS NOT NULL THEN jsonb_build_array(f.member_name) ELSE '[]'::jsonb END AS names,NULL::numeric AS distance_nm FROM recent f JOIN public.flyboard_field_totals ft ON ft.field_ident=f.arrival_field AND ft.first_visit=f.flight_date JOIN public.flyboard_airports a ON a.ident=f.arrival_field ORDER BY f.arrival_field,f.departure_time
), crossed AS (
SELECT 'crossed_paths'::text AS kind,f.flight_date AS moment_date,f.arrival_field AS field,a.name AS field_name,jsonb_agg(DISTINCT f.member_name ORDER BY f.member_name) AS names,NULL::numeric AS distance_nm FROM recent f JOIN public.flyboard_airports a ON a.ident=f.arrival_field WHERE f.arrival_field<>'S43' AND f.member_key_id IS NOT NULL AND f.visible GROUP BY f.arrival_field,a.name,f.flight_date HAVING count(DISTINCT f.member_key_id)>=2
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
REVOKE EXECUTE ON FUNCTION public.flyboard_activity(integer,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_activity(integer,boolean) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.flyboard_visit_summary() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _member integer:=public.flyboard_current_key_id(); _previous timestamptz; _now timestamptz:=now(); _flights integer:=0; _fields integer:=0; _latest jsonb; BEGIN
IF NOT public.flyboard_is_officer() OR _member IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
INSERT INTO public.flyboard_member_settings(key_id) VALUES(_member) ON CONFLICT DO NOTHING;
SELECT last_visited_at INTO _previous FROM public.flyboard_member_settings WHERE key_id=_member FOR UPDATE;
IF _previous IS NOT NULL THEN
SELECT count(*),count(DISTINCT CASE WHEN ft.first_visit=f.flight_date THEN f.arrival_field END) INTO _flights,_fields FROM public.flyboard_flights f LEFT JOIN public.flyboard_field_totals ft ON ft.field_ident=f.arrival_field WHERE f.created_at>_previous AND f.created_at<=_now AND f.flight_date<=(now() AT TIME ZONE 'America/Los_Angeles')::date AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example');
END IF;
SELECT jsonb_build_object('date',f.flight_date,'departure_field',f.departure_field,'arrival_field',f.arrival_field) INTO _latest FROM public.flyboard_flights f WHERE f.member_key_id=_member AND f.flight_date<=(now() AT TIME ZONE 'America/Los_Angeles')::date AND NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example') ORDER BY f.departure_time DESC LIMIT 1;
UPDATE public.flyboard_member_settings SET last_visited_at=_now WHERE key_id=_member;
RETURN jsonb_build_object('new_flights',_flights,'new_fields',_fields,'latest',_latest); END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_visit_summary() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_visit_summary() TO authenticated,service_role;