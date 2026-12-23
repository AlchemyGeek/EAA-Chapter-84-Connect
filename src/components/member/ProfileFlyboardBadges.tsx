import { useQuery } from "@tanstack/react-query";
import { Shirt } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import type { FlyboardPatch } from "@/lib/flyboard/patches";
import { Patch } from "@/components/flyboard/Patch";

/** Earned Flyboard badges at the end of a profile; renders nothing when there are none to show. */
export function ProfileFlyboardBadges({ keyId }: { keyId: number }) {
  const { data: badges = [] } = useQuery({
    queryKey: ["profile-flyboard-badges", keyId],
    enabled: Number.isFinite(keyId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_profile_badges", { _key_id: keyId });
      if (error) throw error;
      return ((data as unknown as FlyboardPatch[]) ?? []).filter((patch) => patch.tier > 0);
    },
  });
  if (badges.length === 0) return null;
  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Shirt className="h-4 w-4 text-secondary" />
          <h2 id="profile-flyboard-badges" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Flyboard Badges
          </h2>
        </div>
        <ul aria-labelledby="profile-flyboard-badges" className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
          {badges.map((patch) => <Patch key={patch.id} patch={patch} />)}
        </ul>
      </CardContent>
    </Card>
  );
}
