-- Self-rolling-back fixtures; permanent history must not depend on retained flights.
DO $$
DECLARE officer uuid; result record; me integer:=990000051; other_member integer:=990000052;
BEGIN
  SELECT user_id INTO officer FROM public.user_roles WHERE role IN ('admin','officer') LIMIT 1;
  IF officer IS NULL THEN RAISE EXCEPTION 'Officer fixture required'; END IF;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',officer,'role','authenticated')::text,true);
  INSERT INTO public.roster_members(key_id,first_name,last_name) VALUES(me,'Visit','Fixture'),(other_member,'Other','Fixture');
  INSERT INTO public.flyboard_airports(ident,name,latitude,longitude) VALUES('VISITTEST','Visit fixture',47,-122),('EMPTYTEST','Unvisited fixture',48,-122);
  INSERT INTO public.flyboard_member_field_totals(member_key_id,field_ident,visits,first_visit,last_visit) VALUES
  (me,'VISITTEST',30,current_date-400,current_date-200),(other_member,'VISITTEST',1,current_date-300,current_date-200),(NULL,'VISITTEST',5,current_date-400,current_date-200);
  INSERT INTO public.flyboard_member_settings(key_id,show_name) VALUES(other_member,false);
  SELECT * INTO result FROM public.flyboard_visited_airports() WHERE ident='VISITTEST';
  IF result.member_count IS DISTINCT FROM 2::bigint THEN RAISE EXCEPTION 'FAIL count unique members, not visits, regardless of age/privacy'; END IF;
  IF EXISTS(SELECT 1 FROM public.flyboard_visited_airports() WHERE ident='EMPTYTEST') THEN RAISE EXCEPTION 'FAIL unvisited airport shown'; END IF;
  IF has_function_privilege('anon','public.flyboard_visited_airports()','EXECUTE') THEN RAISE EXCEPTION 'FAIL anonymous grant'; END IF;
  PERFORM set_config('request.jwt.claims','{}',true);
  BEGIN
    PERFORM public.flyboard_visited_airports();
    RAISE EXCEPTION 'FAIL outsider accepted';
  EXCEPTION WHEN OTHERS THEN IF SQLERRM NOT LIKE 'Officer access required%' THEN RAISE; END IF; END;
  RAISE EXCEPTION 'ALL CHECKS PASSED: permanent visits, unique counts, hidden identities, unvisited fields and access; fixtures rolled back';
END $$;