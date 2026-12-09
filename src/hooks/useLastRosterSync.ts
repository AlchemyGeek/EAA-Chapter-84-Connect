import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const LAST_ROSTER_SYNC_KEY = ["roster-sync-checkpoint"];

/** Chapter-wide "marked synced" checkpoint, the same for every officer and device. */
export function useLastRosterSync() {
  return useQuery({
    queryKey: LAST_ROSTER_SYNC_KEY,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("roster_sync_checkpoints")
        .select("synced_at, synced_by_name")
        .order("synced_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}
