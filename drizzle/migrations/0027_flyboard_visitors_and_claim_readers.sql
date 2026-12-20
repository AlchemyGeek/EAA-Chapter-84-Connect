CREATE OR REPLACE FUNCTION public.flyboard_validate_claim_date(_date date) RETURNS void LANGUAGE plpgsql STABLE SET search_path=public AS $$ BEGIN IF _date IS NULL OR _date >= (now() AT TIME ZONE 'America/Los_Angeles')::date OR _date < (now() AT TIME ZONE 'America/Los_Angeles')::date-30 THEN RAISE EXCEPTION 'Choose yesterday or an earlier date within the last 30 days'; END IF; END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_validate_claim_date(date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_validate_claim_date(date) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.flyboard_matching_flights(_aircraft_id uuid,_date date) RETURNS TABLE(id uuid,registration text,flight_date date,departure_time timestamptz,departure_field text,arrival_field text,duration_seconds integer,distance_nm numeric,taken boolean,example boolean) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.flyboard_is_officer() OR public.flyboard_current_key_id() IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
PERFORM public.flyboard_validate_claim_date(_date);
IF NOT EXISTS(SELECT 1 FROM public.flyboard_member_aircraft WHERE key_id=public.flyboard_current_key_id() AND aircraft_id=_aircraft_id) THEN RAISE EXCEPTION 'Register this aircraft before looking up flights'; END IF;
RETURN QUERY SELECT f.id,a.registration,f.flight_date,f.departure_time,f.departure_field,f.arrival_field,f.duration_seconds,f.distance_nm,f.member_key_id IS NOT NULL,EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example') FROM public.flyboard_flights f JOIN public.flyboard_aircraft a ON a.id=f.aircraft_id WHERE f.aircraft_id=_aircraft_id AND f.flight_date=_date ORDER BY f.departure_time;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_matching_flights(uuid,date) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_matching_flights(uuid,date) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.flyboard_shared_flights() RETURNS TABLE(id uuid,registration text,flight_date date,departure_time timestamptz,departure_field text,arrival_field text,duration_seconds integer,distance_nm numeric,taken boolean,example boolean) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
RETURN QUERY SELECT f.id,a.registration,f.flight_date,f.departure_time,f.departure_field,f.arrival_field,f.duration_seconds,f.distance_nm,false,EXISTS(SELECT 1 FROM public.flyboard_provider_observations o WHERE o.flight_id=f.id AND o.provider='example') FROM public.flyboard_flights f JOIN public.flyboard_aircraft a ON a.id=f.aircraft_id WHERE f.member_key_id IS NULL AND f.flight_date >= (now() AT TIME ZONE 'America/Los_Angeles')::date-30 AND f.flight_date < (now() AT TIME ZONE 'America/Los_Angeles')::date AND EXISTS(SELECT 1 FROM public.flyboard_member_aircraft ma WHERE ma.aircraft_id=f.aircraft_id AND ma.key_id=public.flyboard_current_key_id() AND ma.relationship='owned') AND (SELECT count(*) FROM public.flyboard_member_aircraft ma WHERE ma.aircraft_id=f.aircraft_id AND ma.relationship='owned')>1 AND NOT EXISTS(SELECT 1 FROM public.flyboard_flight_dismissals d WHERE d.flight_id=f.id AND d.key_id=public.flyboard_current_key_id()) ORDER BY f.departure_time DESC;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_shared_flights() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_shared_flights() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.flyboard_dismiss_flight(_flight_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.flyboard_is_officer() OR NOT EXISTS(SELECT 1 FROM public.flyboard_shared_flights() WHERE id=_flight_id) THEN RAISE EXCEPTION 'This flight is not available'; END IF;
INSERT INTO public.flyboard_flight_dismissals(flight_id,key_id) VALUES(_flight_id,public.flyboard_current_key_id()) ON CONFLICT DO NOTHING;
END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_dismiss_flight(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_dismiss_flight(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.flyboard_claim_flight(_flight_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE f public.flyboard_flights%ROWTYPE; _member integer:=public.flyboard_current_key_id(); BEGIN
IF NOT public.flyboard_is_officer() OR _member IS NULL THEN RAISE EXCEPTION 'Officer access required'; END IF;
SELECT * INTO f FROM public.flyboard_flights WHERE id=_flight_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Flight not found'; END IF;
PERFORM public.flyboard_validate_claim_date(f.flight_date);
IF f.member_key_id IS NOT NULL THEN RAISE EXCEPTION 'This flight is already taken'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.flyboard_member_aircraft WHERE key_id=_member AND aircraft_id=f.aircraft_id) THEN RAISE EXCEPTION 'Register this aircraft before claiming'; END IF;
UPDATE public.flyboard_flights SET member_key_id=_member,is_rental=NOT EXISTS(SELECT 1 FROM public.flyboard_member_aircraft WHERE key_id=_member AND aircraft_id=f.aircraft_id AND relationship='owned') WHERE id=_flight_id;
PERFORM public.flyboard_attribute_flight(_flight_id,_member);
END $$;
CREATE OR REPLACE FUNCTION public.flyboard_field_visitors(_field text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE result jsonb; BEGIN
IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Officer access required'; END IF;
SELECT jsonb_build_object('member_count',(SELECT count(*) FROM public.flyboard_member_field_totals t WHERE t.field_ident=_field AND t.member_key_id IS NOT NULL),'first_visit',ft.first_visit,'first_name',CASE WHEN ft.first_member_key_id=public.flyboard_current_key_id() OR COALESCE(s.show_name,true) THEN concat_ws(' ',rm.first_name,rm.last_name) ELSE NULL END,'visitors',COALESCE((SELECT jsonb_agg(jsonb_build_object('key_id',t.member_key_id,'name',concat_ws(' ',r.first_name,r.last_name),'registration',a.registration,'visits',t.visits,'last_visit',t.last_visit,'own',t.member_key_id=public.flyboard_current_key_id(),'most_visits',t.visits=(SELECT max(v.visits) FROM public.flyboard_member_field_totals v WHERE v.field_ident=_field AND (v.member_key_id=public.flyboard_current_key_id() OR COALESCE((SELECT ms.show_name FROM public.flyboard_member_settings ms WHERE ms.key_id=v.member_key_id),true)))) ORDER BY r.last_name,r.first_name,t.member_key_id) FROM public.flyboard_member_field_totals t JOIN public.roster_members r ON r.key_id=t.member_key_id LEFT JOIN public.flyboard_member_settings ms ON ms.key_id=t.member_key_id LEFT JOIN public.flyboard_aircraft a ON a.id=t.last_aircraft_id WHERE t.field_ident=_field AND (t.member_key_id=public.flyboard_current_key_id() OR COALESCE(ms.show_name,true))),'[]'::jsonb)) INTO result FROM public.flyboard_field_totals ft LEFT JOIN public.roster_members rm ON rm.key_id=ft.first_member_key_id LEFT JOIN public.flyboard_member_settings s ON s.key_id=ft.first_member_key_id WHERE ft.field_ident=_field;
RETURN COALESCE(result,jsonb_build_object('member_count',0,'first_visit',NULL,'first_name',NULL,'visitors','[]'::jsonb)); END $$;
REVOKE EXECUTE ON FUNCTION public.flyboard_field_visitors(text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.flyboard_field_visitors(text) TO authenticated,service_role;