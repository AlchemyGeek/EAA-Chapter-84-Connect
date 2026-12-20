import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { FlyboardPatch } from "@/lib/flyboard/patches";
import { Patch } from "./Patch";

type MemberJacket = { name: string; patches: FlyboardPatch[] };

export function MemberJacketDialog({ member, onClose }: { member: { key_id: number; name: string } | null; onClose: () => void }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["flyboard-member-jacket", member?.key_id],
    enabled: !!member,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("flyboard_member_jacket", { _key_id: member!.key_id });
      if (error) throw error;
      return data as unknown as MemberJacket;
    },
  });
  return <Dialog open={!!member} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto shadow-none sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{member?.name}'s jacket</DialogTitle>
        <DialogDescription className="text-base">Patches earned on Flyboard.</DialogDescription>
      </DialogHeader>
      {isLoading ? <p className="text-base text-muted-foreground">Loading jacket…</p> : error ? <p role="alert" className="text-base text-destructive">This jacket could not be shown.</p> : data && (data.patches.length
        ? <ul aria-label={`${data.name}'s patches`} className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">{data.patches.map((patch) => <Patch key={patch.id} patch={patch} />)}</ul>
        : <p className="text-base text-muted-foreground">No patches yet.</p>)}
    </DialogContent>
  </Dialog>;
}
