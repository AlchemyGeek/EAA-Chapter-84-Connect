CREATE OR REPLACE FUNCTION public.flyboard_sync_distance_badge(_year integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _total numeric; _stop text; _position integer; _last integer; _date date; _detail text; _id text:='distance-'||_year;
BEGIN
 IF _year<2027 THEN RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('flyboard-distance-'||_year));
 SELECT COALESCE(sum(distance_nm),0),max(flight_date) FILTER(WHERE distance_nm>0) INTO _total,_date FROM public.flyboard_year_distance_flights WHERE year=_year;
 SELECT max(position) INTO _last FROM public.flyboard_journey_stops;
 WITH legs AS (
 SELECT position,name,public.flyboard_distance_nm(lag(latitude) OVER w,lag(longitude) OVER w,latitude,longitude) AS d FROM public.flyboard_journey_stops WINDOW w AS (ORDER BY position)
 ), stops AS (SELECT position,name,sum(d) OVER(ORDER BY position) AS threshold FROM legs WHERE position>(SELECT min(position) FROM public.flyboard_journey_stops))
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
