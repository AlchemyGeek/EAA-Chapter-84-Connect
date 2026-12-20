CREATE TABLE public.flyboard_config (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  active_provider text NOT NULL DEFAULT 'flyitaly' CHECK (active_provider IN ('flyitaly', 'opensky')),
  member_launch_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.flyboard_config TO authenticated;
GRANT ALL ON public.flyboard_config TO service_role;
ALTER TABLE public.flyboard_config ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_member_settings (
  key_id integer PRIMARY KEY REFERENCES public.roster_members(key_id) ON DELETE CASCADE,
  show_name boolean NOT NULL DEFAULT true,
  welcomed_at timestamptz,
  last_visited_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.flyboard_member_settings TO authenticated;
GRANT ALL ON public.flyboard_member_settings TO service_role;
ALTER TABLE public.flyboard_member_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_aircraft (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration text NOT NULL UNIQUE,
  icao24 text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT flyboard_aircraft_registration_format CHECK (
    registration ~ '^N[1-9]([0-9]{0,4}|[0-9]{0,3}[A-HJ-NP-Z]{1,2})$'
  ),
  CONSTRAINT flyboard_aircraft_icao24_format CHECK (icao24 IS NULL OR icao24 ~ '^[a-f0-9]{6}$')
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flyboard_aircraft TO authenticated;
GRANT ALL ON public.flyboard_aircraft TO service_role;
ALTER TABLE public.flyboard_aircraft ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_member_aircraft (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_id integer NOT NULL REFERENCES public.roster_members(key_id) ON DELETE CASCADE,
  aircraft_id uuid NOT NULL REFERENCES public.flyboard_aircraft(id) ON DELETE CASCADE,
  relationship text NOT NULL DEFAULT 'owned' CHECK (relationship IN ('owned', 'rental')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (key_id, aircraft_id, relationship)
);
CREATE INDEX flyboard_member_aircraft_aircraft_idx ON public.flyboard_member_aircraft (aircraft_id);
GRANT SELECT, INSERT, DELETE ON public.flyboard_member_aircraft TO authenticated;
GRANT ALL ON public.flyboard_member_aircraft TO service_role;
ALTER TABLE public.flyboard_member_aircraft ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_airports (
  ident text PRIMARY KEY,
  name text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  elevation_ft integer,
  state text,
  public_use boolean NOT NULL DEFAULT true,
  runway_surface text,
  passport_region text,
  is_passport boolean NOT NULL DEFAULT false,
  is_washington boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX flyboard_airports_search_idx ON public.flyboard_airports (ident, name);
GRANT SELECT ON public.flyboard_airports TO authenticated;
GRANT ALL ON public.flyboard_airports TO service_role;
ALTER TABLE public.flyboard_airports ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.flyboard_current_key_id()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT rm.key_id
  FROM public.roster_members rm
  WHERE lower(rm.email) = lower(auth.jwt() ->> 'email')
  LIMIT 1
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_current_key_id() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.flyboard_current_key_id() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.flyboard_is_officer()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'officer'::public.app_role)
    OR public.is_officer(auth.jwt() ->> 'email')
$$;
REVOKE EXECUTE ON FUNCTION public.flyboard_is_officer() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.flyboard_is_officer() TO authenticated, service_role;

CREATE POLICY "Officers manage Flyboard configuration"
ON public.flyboard_config FOR ALL TO authenticated
USING (public.flyboard_is_officer()) WITH CHECK (public.flyboard_is_officer());

CREATE POLICY "Members read own Flyboard settings"
ON public.flyboard_member_settings FOR SELECT TO authenticated
USING (key_id = public.flyboard_current_key_id() OR public.flyboard_is_officer());
CREATE POLICY "Members create own Flyboard settings"
ON public.flyboard_member_settings FOR INSERT TO authenticated
WITH CHECK (key_id = public.flyboard_current_key_id());
CREATE POLICY "Members update own Flyboard settings"
ON public.flyboard_member_settings FOR UPDATE TO authenticated
USING (key_id = public.flyboard_current_key_id() OR public.flyboard_is_officer())
WITH CHECK (key_id = public.flyboard_current_key_id() OR public.flyboard_is_officer());

CREATE POLICY "Officers read all Flyboard aircraft"
ON public.flyboard_aircraft FOR SELECT TO authenticated
USING (public.flyboard_is_officer() OR EXISTS (
  SELECT 1 FROM public.flyboard_member_aircraft ma
  WHERE ma.aircraft_id = id AND ma.key_id = public.flyboard_current_key_id()
));
CREATE POLICY "Members create Flyboard aircraft"
ON public.flyboard_aircraft FOR INSERT TO authenticated
WITH CHECK (true);
CREATE POLICY "Officers update Flyboard aircraft"
ON public.flyboard_aircraft FOR UPDATE TO authenticated
USING (public.flyboard_is_officer()) WITH CHECK (public.flyboard_is_officer());
CREATE POLICY "Officers delete Flyboard aircraft"
ON public.flyboard_aircraft FOR DELETE TO authenticated
USING (public.flyboard_is_officer());

CREATE POLICY "Members read own tail links"
ON public.flyboard_member_aircraft FOR SELECT TO authenticated
USING (key_id = public.flyboard_current_key_id() OR public.flyboard_is_officer());
CREATE POLICY "Members add own tail links"
ON public.flyboard_member_aircraft FOR INSERT TO authenticated
WITH CHECK (key_id = public.flyboard_current_key_id());
CREATE POLICY "Members remove own tail links"
ON public.flyboard_member_aircraft FOR DELETE TO authenticated
USING (key_id = public.flyboard_current_key_id() OR public.flyboard_is_officer());

CREATE POLICY "Signed-in users read airport reference data"
ON public.flyboard_airports FOR SELECT TO authenticated
USING (true);

INSERT INTO public.flyboard_config (singleton) VALUES (true);
