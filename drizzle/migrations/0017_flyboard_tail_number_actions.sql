CREATE OR REPLACE FUNCTION public.flyboard_register_tail(_registration text, _relationship text DEFAULT 'owned', _icao24 text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _key_id integer := public.flyboard_current_key_id();
  _normalized text := upper(trim(_registration));
  _aircraft_id uuid;
BEGIN
  IF _key_id IS NULL THEN
    RAISE EXCEPTION 'No chapter member is linked to this account';
  END IF;
  IF _relationship NOT IN ('owned', 'rental') THEN
    RAISE EXCEPTION 'Invalid aircraft relationship';
  END IF;
  IF _normalized !~ '^N[1-9]([0-9]{0,4}|[0-9]{0,3}[A-HJ-NP-Z]{1,2})$' THEN
    RAISE EXCEPTION 'That does not look like a US registration';
  END IF;
  IF _icao24 IS NOT NULL AND _icao24 !~ '^[a-f0-9]{6}$' THEN
    RAISE EXCEPTION 'Invalid transponder address';
  END IF;

  INSERT INTO public.flyboard_aircraft (registration, icao24)
  VALUES (_normalized, _icao24)
  ON CONFLICT (registration) DO UPDATE
    SET icao24 = COALESCE(public.flyboard_aircraft.icao24, EXCLUDED.icao24)
  RETURNING id INTO _aircraft_id;

  INSERT INTO public.flyboard_member_aircraft (key_id, aircraft_id, relationship)
  VALUES (_key_id, _aircraft_id, _relationship)
  ON CONFLICT (key_id, aircraft_id, relationship) DO NOTHING;

  INSERT INTO public.flyboard_member_settings (key_id)
  VALUES (_key_id)
  ON CONFLICT (key_id) DO NOTHING;

  RETURN _aircraft_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_register_tail(text, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.flyboard_register_tail(text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.flyboard_unregister_tail(_aircraft_id uuid, _relationship text DEFAULT 'owned')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _key_id integer := public.flyboard_current_key_id();
BEGIN
  IF _key_id IS NULL THEN
    RAISE EXCEPTION 'No chapter member is linked to this account';
  END IF;
  DELETE FROM public.flyboard_member_aircraft
  WHERE key_id = _key_id AND aircraft_id = _aircraft_id AND relationship = _relationship;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_unregister_tail(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.flyboard_unregister_tail(uuid, text) TO authenticated, service_role;
