CREATE TABLE public.flyboard_flights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aircraft_id uuid NOT NULL REFERENCES public.flyboard_aircraft(id) ON DELETE CASCADE,
  departure_time timestamptz NOT NULL,
  arrival_time timestamptz NOT NULL,
  flight_date date NOT NULL,
  departure_field text REFERENCES public.flyboard_airports(ident) ON DELETE SET NULL,
  arrival_field text REFERENCES public.flyboard_airports(ident) ON DELETE SET NULL,
  duration_seconds integer NOT NULL CHECK (duration_seconds >= 0),
  distance_nm numeric(10,2) NOT NULL DEFAULT 0 CHECK (distance_nm >= 0),
  track_points jsonb,
  member_key_id integer REFERENCES public.roster_members(key_id) ON DELETE SET NULL,
  is_rental boolean NOT NULL DEFAULT false,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (arrival_time >= departure_time)
);
CREATE UNIQUE INDEX flyboard_flights_identity_idx ON public.flyboard_flights (aircraft_id, departure_time, arrival_time);
CREATE INDEX flyboard_flights_date_idx ON public.flyboard_flights (flight_date);
CREATE INDEX flyboard_flights_member_idx ON public.flyboard_flights (member_key_id, flight_date);
CREATE INDEX flyboard_flights_arrival_idx ON public.flyboard_flights (arrival_field, flight_date);
GRANT SELECT ON public.flyboard_flights TO authenticated;
GRANT ALL ON public.flyboard_flights TO service_role;
ALTER TABLE public.flyboard_flights ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_provider_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flight_id uuid NOT NULL REFERENCES public.flyboard_flights(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('flyitaly', 'opensky', 'example')),
  provider_flight_key text NOT NULL,
  raw_payload jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_flight_key)
);
GRANT SELECT ON public.flyboard_provider_observations TO authenticated;
GRANT ALL ON public.flyboard_provider_observations TO service_role;
ALTER TABLE public.flyboard_provider_observations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_flight_dismissals (
  flight_id uuid NOT NULL REFERENCES public.flyboard_flights(id) ON DELETE CASCADE,
  key_id integer NOT NULL REFERENCES public.roster_members(key_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (flight_id, key_id)
);
GRANT SELECT, INSERT, DELETE ON public.flyboard_flight_dismissals TO authenticated;
GRANT ALL ON public.flyboard_flight_dismissals TO service_role;
ALTER TABLE public.flyboard_flight_dismissals ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('flyitaly', 'opensky', 'example')),
  status text NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  flights_added integer NOT NULL DEFAULT 0,
  error_message text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX flyboard_sync_runs_started_idx ON public.flyboard_sync_runs (started_at DESC);
GRANT SELECT ON public.flyboard_sync_runs TO authenticated;
GRANT ALL ON public.flyboard_sync_runs TO service_role;
ALTER TABLE public.flyboard_sync_runs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_member_field_totals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_key_id integer REFERENCES public.roster_members(key_id) ON DELETE SET NULL,
  field_ident text NOT NULL REFERENCES public.flyboard_airports(ident) ON DELETE CASCADE,
  visits integer NOT NULL DEFAULT 0 CHECK (visits >= 0),
  first_visit date NOT NULL,
  last_visit date NOT NULL,
  last_aircraft_id uuid REFERENCES public.flyboard_aircraft(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX flyboard_member_field_unique_idx ON public.flyboard_member_field_totals (member_key_id, field_ident) NULLS NOT DISTINCT;
CREATE INDEX flyboard_member_field_field_idx ON public.flyboard_member_field_totals (field_ident, visits DESC);
GRANT SELECT ON public.flyboard_member_field_totals TO authenticated;
GRANT ALL ON public.flyboard_member_field_totals TO service_role;
ALTER TABLE public.flyboard_member_field_totals ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_field_totals (
  field_ident text PRIMARY KEY REFERENCES public.flyboard_airports(ident) ON DELETE CASCADE,
  first_member_key_id integer REFERENCES public.roster_members(key_id) ON DELETE SET NULL,
  first_visit date NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.flyboard_field_totals TO authenticated;
GRANT ALL ON public.flyboard_field_totals TO service_role;
ALTER TABLE public.flyboard_field_totals ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_route_totals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  departure_field text NOT NULL REFERENCES public.flyboard_airports(ident) ON DELETE CASCADE,
  arrival_field text NOT NULL REFERENCES public.flyboard_airports(ident) ON DELETE CASCADE,
  member_key_id integer REFERENCES public.roster_members(key_id) ON DELETE SET NULL,
  flights_count integer NOT NULL DEFAULT 0 CHECK (flights_count >= 0),
  first_flight date NOT NULL,
  last_flight date NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX flyboard_route_unique_idx ON public.flyboard_route_totals (departure_field, arrival_field, member_key_id) NULLS NOT DISTINCT;
GRANT SELECT ON public.flyboard_route_totals TO authenticated;
GRANT ALL ON public.flyboard_route_totals TO service_role;
ALTER TABLE public.flyboard_route_totals ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_member_totals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_key_id integer REFERENCES public.roster_members(key_id) ON DELETE SET NULL,
  flights_count integer NOT NULL DEFAULT 0,
  duration_seconds bigint NOT NULL DEFAULT 0,
  distance_nm numeric(12,2) NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX flyboard_member_totals_member_idx ON public.flyboard_member_totals (member_key_id) NULLS NOT DISTINCT;
GRANT SELECT ON public.flyboard_member_totals TO authenticated;
GRANT ALL ON public.flyboard_member_totals TO service_role;
ALTER TABLE public.flyboard_member_totals ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.flyboard_chapter_totals (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  flights_count integer NOT NULL DEFAULT 0,
  duration_seconds bigint NOT NULL DEFAULT 0,
  distance_nm numeric(14,2) NOT NULL DEFAULT 0,
  journey_distance_nm numeric(14,2) NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.flyboard_chapter_totals TO authenticated;
GRANT ALL ON public.flyboard_chapter_totals TO service_role;
ALTER TABLE public.flyboard_chapter_totals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Officers read Flyboard flights" ON public.flyboard_flights FOR SELECT TO authenticated USING (public.flyboard_is_officer());
CREATE POLICY "Officers read provider observations" ON public.flyboard_provider_observations FOR SELECT TO authenticated USING (public.flyboard_is_officer());
CREATE POLICY "Members read own flight dismissals" ON public.flyboard_flight_dismissals FOR SELECT TO authenticated USING (key_id = public.flyboard_current_key_id() OR public.flyboard_is_officer());
CREATE POLICY "Members create own flight dismissals" ON public.flyboard_flight_dismissals FOR INSERT TO authenticated WITH CHECK (key_id = public.flyboard_current_key_id());
CREATE POLICY "Members delete own flight dismissals" ON public.flyboard_flight_dismissals FOR DELETE TO authenticated USING (key_id = public.flyboard_current_key_id());
CREATE POLICY "Officers read Flyboard sync runs" ON public.flyboard_sync_runs FOR SELECT TO authenticated USING (public.flyboard_is_officer());
CREATE POLICY "Officers read member field totals" ON public.flyboard_member_field_totals FOR SELECT TO authenticated USING (public.flyboard_is_officer());
CREATE POLICY "Officers read field totals" ON public.flyboard_field_totals FOR SELECT TO authenticated USING (public.flyboard_is_officer());
CREATE POLICY "Officers read route totals" ON public.flyboard_route_totals FOR SELECT TO authenticated USING (public.flyboard_is_officer());
CREATE POLICY "Officers read member totals" ON public.flyboard_member_totals FOR SELECT TO authenticated USING (public.flyboard_is_officer());
CREATE POLICY "Officers read chapter totals" ON public.flyboard_chapter_totals FOR SELECT TO authenticated USING (public.flyboard_is_officer());

INSERT INTO public.flyboard_chapter_totals (singleton) VALUES (true);
