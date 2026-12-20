CREATE OR REPLACE FUNCTION public.flyboard_is_officer()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'officer'::public.app_role)
    OR public.is_officer(auth.jwt() ->> 'email')
  )
$$;
REVOKE ALL ON public.flyboard_aircraft FROM authenticated;
GRANT SELECT ON public.flyboard_aircraft TO authenticated;
REVOKE ALL ON public.flyboard_member_aircraft FROM authenticated;
GRANT SELECT ON public.flyboard_member_aircraft TO authenticated;
DROP POLICY "Members create Flyboard aircraft" ON public.flyboard_aircraft;
DROP POLICY "Members add own tail links" ON public.flyboard_member_aircraft;
DROP POLICY "Members remove own tail links" ON public.flyboard_member_aircraft;
ALTER POLICY "Officers read all Flyboard aircraft" ON public.flyboard_aircraft USING (public.flyboard_is_officer());
ALTER POLICY "Members read own tail links" ON public.flyboard_member_aircraft USING (public.flyboard_is_officer());
ALTER POLICY "Members read own Flyboard settings" ON public.flyboard_member_settings USING (public.flyboard_is_officer());
ALTER POLICY "Members create own Flyboard settings" ON public.flyboard_member_settings WITH CHECK (public.flyboard_is_officer() AND key_id = public.flyboard_current_key_id());
ALTER POLICY "Members update own Flyboard settings" ON public.flyboard_member_settings USING (public.flyboard_is_officer() AND key_id = public.flyboard_current_key_id()) WITH CHECK (public.flyboard_is_officer() AND key_id = public.flyboard_current_key_id());
ALTER POLICY "Signed-in users read airport reference data" ON public.flyboard_airports USING (public.flyboard_is_officer());
ALTER POLICY "Members read own flight dismissals" ON public.flyboard_flight_dismissals USING (public.flyboard_is_officer() AND key_id = public.flyboard_current_key_id());
ALTER POLICY "Members create own flight dismissals" ON public.flyboard_flight_dismissals WITH CHECK (public.flyboard_is_officer() AND key_id = public.flyboard_current_key_id());
ALTER POLICY "Members delete own flight dismissals" ON public.flyboard_flight_dismissals USING (public.flyboard_is_officer() AND key_id = public.flyboard_current_key_id());

CREATE OR REPLACE FUNCTION public.flyboard_icao24(_registration text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  _tail text := upper(trim(_registration));
  _rest text;
  _letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  _all text := 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  _count integer := 1;
  _i integer;
  _char text;
  _suffix text;
BEGIN
  IF _tail !~ '^N[1-9]([0-9]{0,4}|[0-9]{0,3}[A-HJ-NP-Z]{1,2})$' THEN
    RAISE EXCEPTION 'That does not look like a US registration';
  END IF;
  _rest := substring(_tail from 2);
  FOR _i IN 1..length(_rest) LOOP
    _char := substring(_rest from _i for 1);
    IF _i = 5 THEN
      _count := _count + position(_char in _all);
      EXIT;
    ELSIF position(_char in _letters) > 0 THEN
      _suffix := substring(_rest from _i);
      _count := _count + 25 * (position(_char in _letters) - 1) + 1;
      IF length(_suffix) = 2 THEN _count := _count + position(substring(_suffix from 2 for 1) in _letters); END IF;
      EXIT;
    ELSE
      _count := _count + CASE _i
        WHEN 1 THEN (_char::integer - 1) * 101711
        WHEN 2 THEN _char::integer * 10111 + 601
        WHEN 3 THEN _char::integer * 951 + 601
        WHEN 4 THEN _char::integer * 35 + 601
      END;
    END IF;
  END LOOP;
  RETURN lpad(to_hex(10485760 + _count), 6, '0');
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_icao24(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.flyboard_icao24(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.flyboard_register_tail(_registration text, _relationship text DEFAULT 'owned', _icao24 text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _key_id integer := public.flyboard_current_key_id();
  _normalized text := replace(upper(trim(_registration)), 'N-', 'N');
  _aircraft_id uuid;
  _computed_icao24 text;
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Flyboard is currently for officers only'; END IF;
  IF _key_id IS NULL THEN RAISE EXCEPTION 'No chapter member is linked to this account'; END IF;
  IF _relationship NOT IN ('owned', 'rental') THEN RAISE EXCEPTION 'Invalid aircraft relationship'; END IF;
  _computed_icao24 := public.flyboard_icao24(_normalized);
  INSERT INTO public.flyboard_aircraft (registration, icao24) VALUES (_normalized, _computed_icao24)
    ON CONFLICT (registration) DO UPDATE SET icao24 = EXCLUDED.icao24 RETURNING id INTO _aircraft_id;
  INSERT INTO public.flyboard_member_aircraft (key_id, aircraft_id, relationship) VALUES (_key_id, _aircraft_id, _relationship)
    ON CONFLICT (key_id, aircraft_id, relationship) DO NOTHING;
  INSERT INTO public.flyboard_member_settings (key_id) VALUES (_key_id) ON CONFLICT (key_id) DO NOTHING;
  RETURN _aircraft_id;
END;
$$;
CREATE OR REPLACE FUNCTION public.flyboard_unregister_tail(_aircraft_id uuid, _relationship text DEFAULT 'owned')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.flyboard_is_officer() THEN RAISE EXCEPTION 'Flyboard is currently for officers only'; END IF;
  DELETE FROM public.flyboard_member_aircraft WHERE key_id = public.flyboard_current_key_id() AND aircraft_id = _aircraft_id AND relationship = _relationship;
END;
$$;

ALTER TABLE public.flyboard_route_totals ADD COLUMN is_chapter_total boolean NOT NULL DEFAULT false;
UPDATE public.flyboard_route_totals SET is_chapter_total = true WHERE member_key_id IS NULL;
DROP INDEX public.flyboard_route_unique_idx;
CREATE UNIQUE INDEX flyboard_route_member_unique_idx ON public.flyboard_route_totals (departure_field, arrival_field, member_key_id) WHERE member_key_id IS NOT NULL;
CREATE UNIQUE INDEX flyboard_route_chapter_unique_idx ON public.flyboard_route_totals (departure_field, arrival_field) WHERE is_chapter_total;
DROP INDEX public.flyboard_member_field_unique_idx;
CREATE UNIQUE INDEX flyboard_member_field_unique_idx ON public.flyboard_member_field_totals (member_key_id, field_ident) WHERE member_key_id IS NOT NULL;
DROP INDEX public.flyboard_member_totals_member_idx;
CREATE UNIQUE INDEX flyboard_member_totals_member_idx ON public.flyboard_member_totals (member_key_id) WHERE member_key_id IS NOT NULL;
