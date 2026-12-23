CREATE FUNCTION public.flyboard_visited_airports() RETURNS TABLE(ident text,name text,latitude double precision,longitude double precision,member_count bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
RETURN QUERY SELECT a.ident,a.name,a.latitude,a.longitude,count(DISTINCT t.member_key_id) FROM public.flyboard_member_field_totals t JOIN public.flyboard_airports a ON a.ident=t.field_ident WHERE t.member_key_id IS NOT NULL GROUP BY a.ident,a.name,a.latitude,a.longitude ORDER BY a.ident;
END $$;
REVOKE ALL ON FUNCTION public.flyboard_visited_airports() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_visited_airports() TO authenticated,service_role;
COMMENT ON FUNCTION public.flyboard_visited_airports() IS 'All-time member-visited airports and distinct member counts for officer preview; no identities or retained-path cutoff.';