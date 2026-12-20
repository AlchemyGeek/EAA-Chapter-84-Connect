import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type Visit = { new_flights: number; new_fields: number; new_patches?: number; discovered?: { member: string; name: string } | null; latest: { date: string; departure_field: string | null; arrival_field: string | null } | null };

export function VisitGreeting({ keyId }: { keyId: number }) {
  const { data } = useQuery({
    queryKey: ["flyboard-visit", keyId],
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_visit_summary");
      if (error) throw error;
      return data as unknown as Visit;
    },
  });
  if (!data) return null;
  const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;
  const parts = [
    data.new_flights > 0 && count(data.new_flights, "new flight", "new flights"),
    data.new_fields > 0 && count(data.new_fields, "newly charted field", "newly charted fields"),
    (data.new_patches ?? 0) > 0 && count(data.new_patches ?? 0, "patch earned", "patches earned"),
  ].filter(Boolean) as string[];
  const discovered = data.discovered ? <p className="mt-1 text-base text-muted-foreground">{data.discovered.member} discovered a new patch: {data.discovered.name}.</p> : null;
  if (parts.length) return <><p className="mt-1 text-base text-muted-foreground">Since your last visit: {parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0]}.</p>{discovered}</>;
  if (discovered) return discovered;
  if (!data.latest) return null;
  return <p className="mt-1 text-base text-muted-foreground">Your most recent flight: {data.latest.departure_field || "Unknown field"} → {data.latest.arrival_field || "Unknown field"}, {new Date(`${data.latest.date}T12:00:00`).toLocaleDateString()}.</p>;
}