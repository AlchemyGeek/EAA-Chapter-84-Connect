CREATE OR REPLACE FUNCTION public.flyboard_activity_summary(_days integer DEFAULT 30,_include_examples boolean DEFAULT false,_my_flights_only boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE result jsonb; _member integer:=public.flyboard_current_key_id(); _all_time jsonb; _today date:=(now() AT TIME ZONE 'America/Los_Angeles')::date; BEGIN
IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
IF _days NOT IN(7,30,60,90) OR _days IS NULL THEN RAISE EXCEPTION 'Choose 7, 30, 60, or 90 days'; END IF;
WITH retained AS MATERIALIZED (
SELECT f.*,COALESCE(ms.show_name,true) AS visible,concat_ws(' ',r.first_name,r.last_name) AS member_name FROM public.flyboard_flights f LEFT JOIN public.flyboard_member_settings ms ON ms.key_id=f.member_key_id LEFT JOIN public.roster_members r ON r.key_id=f.member_key_id WHERE f.counted AND (NOT COALESCE(_my_flights_only,false) OR f.member_key_id=_member) AND f.flight_date<=_today AND (_include_examples OR NOT EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example'))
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
IF COALESCE(_my_flights_only,false) THEN
 SELECT jsonb_build_object('flights',COALESCE(t.flights_count,0),'hours',round(COALESCE(t.duration_seconds,0)/3600.0,1),'fields',(SELECT count(DISTINCT field_ident) FROM public.flyboard_member_field_totals WHERE member_key_id=_member),'members',CASE WHEN COALESCE(t.flights_count,0)>0 THEN 1 ELSE 0 END) INTO _all_time
 FROM (SELECT 1) seed LEFT JOIN public.flyboard_member_totals t ON t.member_key_id=_member;
ELSE
 SELECT jsonb_build_object('flights',COALESCE(t.flights_count,0),'hours',round(COALESCE(t.duration_seconds,0)/3600.0,1),'fields',(SELECT count(*) FROM public.flyboard_field_totals),'members',(SELECT count(DISTINCT member_key_id) FROM public.flyboard_member_totals WHERE member_key_id IS NOT NULL AND flights_count>0)) INTO _all_time
 FROM (SELECT 1) seed LEFT JOIN public.flyboard_chapter_totals t ON t.singleton;
END IF;
RETURN result || jsonb_build_object('all_time',_all_time,'my_flights_only',COALESCE(_my_flights_only,false)); END $$;
REVOKE ALL ON FUNCTION public.flyboard_activity_summary(integer,boolean,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_activity_summary(integer,boolean,boolean) TO authenticated,service_role;


