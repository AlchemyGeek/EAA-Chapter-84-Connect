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
  WHERE f.flight_date >= (now() AT TIME ZONE 'America/Los_Angeles')::date-90
  ORDER BY f.flight_date DESC,f.id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_chart_flights() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_chart_flights() TO authenticated,service_role;