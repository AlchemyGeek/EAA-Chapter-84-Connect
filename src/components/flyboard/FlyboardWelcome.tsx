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
    <div className="mt-4 grid gap-4 text-base sm:grid-cols-2 lg:grid-cols-4">
      <div className="flex flex-col items-start gap-2 rounded-lg border-[0.5px] border-primary/20 bg-background/60 p-4">
        <h3 className="flex items-center gap-2 font-semibold"><MapPinned aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />Flight chart</h3>
        <p className="text-muted-foreground">See where our chapter’s wings have taken us. Explore routes, catch recent flights, and follow the journey we’re growing together.</p>
      </div>
      <div className="flex flex-col items-start gap-2 rounded-lg border-[0.5px] border-primary/20 bg-background/60 p-4">
        <h3 className="flex items-center gap-2 font-semibold"><Award aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />Badges &amp; jackets</h3>
        <p className="text-muted-foreground">Turn adventures into patches. Discover flight milestones, see what fellow pilots have earned, and watch your digital jacket tell your story.</p>
      </div>
      <div className="flex flex-col items-start gap-2 rounded-lg border-[0.5px] border-primary/20 bg-background/60 p-4">
        <h3 className="flex items-center gap-2 font-semibold"><Plane aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />Aircraft &amp; logging</h3>
        <p className="text-muted-foreground">Put your wings on the map: add your tail number or claim a rental flight. Recorded flights grow our chapter journey and can earn patches for your jacket.</p>
      </div>
      <div className="flex flex-col items-start gap-2 rounded-lg border-[0.5px] border-primary/20 bg-background/60 p-4">
        <h3 className="flex items-center gap-2 font-semibold"><MessageCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />Ask a member</h3>
        <p className="text-muted-foreground">Heading somewhere new? Search an airport or tap a dot to find members who’ve been there. Ask about the approach, fuel, parking—or that great lunch spot.</p>
      </div>
    </div>
    {dismiss.isError && <p role="alert" className="mt-3 text-base text-destructive">Couldn’t save your dismissal. Please try again.</p>}
  </section>;
}