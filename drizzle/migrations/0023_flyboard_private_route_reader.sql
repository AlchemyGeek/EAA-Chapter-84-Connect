CREATE OR REPLACE FUNCTION public.flyboard_chart_routes()
RETURNS TABLE(id uuid,departure_field text,arrival_field text,flights_count integer,own boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
  RETURN QUERY SELECT r.id,r.departure_field,r.arrival_field,r.flights_count,
    EXISTS (SELECT 1 FROM public.flyboard_route_totals m WHERE NOT m.is_chapter_total AND m.member_key_id=public.flyboard_current_key_id() AND m.departure_field=r.departure_field AND m.arrival_field=r.arrival_field)
    FROM public.flyboard_route_totals r WHERE r.is_chapter_total;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_chart_routes() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_chart_routes() TO authenticated,service_role;
REVOKE SELECT ON public.flyboard_route_totals,public.flyboard_flights,public.flyboard_provider_observations,public.flyboard_member_field_totals,public.flyboard_field_totals,public.flyboard_member_totals FROM authenticated;
