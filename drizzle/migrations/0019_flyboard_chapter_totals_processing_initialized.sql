DELETE FROM public.flyboard_chapter_totals WHERE singleton = true AND flights_count = 0 AND duration_seconds = 0 AND distance_nm = 0 AND journey_distance_nm = 0;
