CREATE TABLE public.flyboard_welcome_dismissals (
 user_id uuid PRIMARY KEY DEFAULT auth.uid(),
 dismissed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.flyboard_welcome_dismissals TO authenticated;
GRANT ALL ON public.flyboard_welcome_dismissals TO service_role;
ALTER TABLE public.flyboard_welcome_dismissals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own welcome dismissal" ON public.flyboard_welcome_dismissals FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Dismiss own welcome" ON public.flyboard_welcome_dismissals FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());