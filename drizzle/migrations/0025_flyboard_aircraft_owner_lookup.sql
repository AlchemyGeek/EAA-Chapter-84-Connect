ALTER POLICY "Officers read all Flyboard aircraft" ON public.flyboard_aircraft USING (
  public.flyboard_is_officer() AND EXISTS (
    SELECT 1 FROM public.flyboard_member_aircraft ma
    WHERE ma.aircraft_id=flyboard_aircraft.id AND ma.key_id=public.flyboard_current_key_id()
  )
);