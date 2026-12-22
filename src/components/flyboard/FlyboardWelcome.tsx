import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, MapPinned, MessageCircle, Plane, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export function FlyboardWelcome({ userId }: { userId: string }) {
  const client = useQueryClient();
  const queryKey = ["flyboard-welcome", userId];
  const { data, isSuccess } = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase.from("flyboard_welcome_dismissals").select("user_id").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
  const dismiss = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("flyboard_welcome_dismissals").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
      if (error) throw error;
    },
    onSuccess: () => client.setQueryData(queryKey, true),
  });
  if (!isSuccess || data) return null;
  return <section aria-labelledby="flyboard-welcome-title" className="relative rounded-lg border-[0.5px] border-primary/20 bg-primary/5 p-4 sm:p-5">
    <Button variant="ghost" size="icon" aria-label="Dismiss Flyboard welcome" disabled={dismiss.isPending} onClick={() => dismiss.mutate()} className="absolute right-2 top-2 h-11 w-11 shadow-none"><X className="h-5 w-5" /></Button>
    <div className="flex items-center gap-3 pr-12"><Plane aria-hidden="true" className="h-9 w-9 shrink-0 -rotate-12 text-primary" /><div><h2 id="flyboard-welcome-title" className="text-xl font-semibold">Your chapter. Your next adventure.</h2><p className="text-base text-muted-foreground">Flyboard connects our flights—and the people who know the way.</p></div></div>
    <div className="mt-4 grid grid-cols-2 gap-3 text-base sm:grid-cols-4">
      <span className="flex items-center gap-2"><MapPinned aria-hidden="true" className="h-5 w-5 shrink-0 text-secondary" />Explore flights</span>
      <span className="flex items-center gap-2"><Plane aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />Add your aircraft</span>
      <span className="flex items-center gap-2"><Award aria-hidden="true" className="h-5 w-5 shrink-0 text-secondary" />Collect patches</span>
      <span className="flex items-center gap-2"><MessageCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />Ask a member</span>
    </div>
    {dismiss.isError && <p role="alert" className="mt-3 text-base text-destructive">Couldn’t save your dismissal. Please try again.</p>}
  </section>;
}