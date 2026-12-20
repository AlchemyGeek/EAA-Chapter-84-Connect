ALTER TABLE public.flyboard_aircraft ADD CONSTRAINT flyboard_aircraft_registration_length CHECK (length(registration) <= 6);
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
  IF length(_tail) > 6 OR _tail !~ '^N[1-9]([0-9]{0,4}|[0-9]{0,3}[A-HJ-NP-Z]{1,2})$' THEN
    RAISE EXCEPTION 'That does not look like a US registration';
  END IF;
  _rest := substring(_tail from 2);
  FOR _i IN 1..length(_rest) LOOP
    _char := substring(_rest from _i for 1);
    IF _i = 5 THEN _count := _count + position(_char in _all); EXIT;
    ELSIF position(_char in _letters) > 0 THEN
      _suffix := substring(_rest from _i);
      _count := _count + 25 * (position(_char in _letters) - 1) + 1;
      IF length(_suffix) = 2 THEN _count := _count + position(substring(_suffix from 2 for 1) in _letters); END IF;
      EXIT;
    ELSE
      _count := _count + CASE _i WHEN 1 THEN (_char::integer - 1) * 101711 WHEN 2 THEN _char::integer * 10111 + 601 WHEN 3 THEN _char::integer * 951 + 601 WHEN 4 THEN _char::integer * 35 + 601 END;
    END IF;
  END LOOP;
  RETURN lpad(to_hex(10485760 + _count), 6, '0');
END;
$$;