import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plane } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { missingProfileSections, profileReminderDue, profileReminderMessage, type ProfileInformation } from "@/lib/profileCompletion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { QualificationsPicker } from "./QualificationsPicker";

interface Props {
  member: ProfileInformation & { key_id: number };
  contactVisible: boolean;
  aviationVisible: boolean;
  visibilityPending: boolean;
  onVisibilityChange: (field: "contact_visible_in_directory" | "aviation_visible_in_directory", visible: boolean) => void;
  onSave: (updates: Record<string, string | boolean>) => Promise<void>;
}

export function ProfileCompletionCard({ member, contactVisible, aviationVisible, visibilityPending, onVisibilityChange, onSave }: Props) {
  const client = useQueryClient();
  const missing = missingProfileSections(member, aviationVisible);
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"contact" | "aviation">("aviation");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [renting, setRenting] = useState(false);
  const [notice, setNotice] = useState("");
  const attempted = useRef(false);
  const key = ["profile-reminder", member.key_id];
  const { data: preference, isSuccess } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("member_profile_reminders").select("last_reminded_at, disabled").eq("key_id", member.key_id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const claim = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("claim_profile_reminder", { _key_id: member.key_id });
      if (error) throw error;
      return data;
    },
    onSuccess: (claimed) => { setVisible(claimed); client.invalidateQueries({ queryKey: key }); },
  });
  useEffect(() => {
    if (isSuccess && !attempted.current && (missing.contact || missing.aviation)) {
      attempted.current = true;
      if (profileReminderDue(preference)) claim.mutate();
    }
  }, [isSuccess, preference, missing.contact, missing.aviation, claim]);

  const dismiss = useMutation({
    mutationFn: async (disabled: boolean) => {
      const { error } = await supabase.from("member_profile_reminders").upsert({ key_id: member.key_id, last_reminded_at: new Date().toISOString(), disabled });
      if (error) throw error;
    },
    onSuccess: (_, disabled) => {
      setVisible(false);
      setNotice(disabled ? "No more profile reminders. You can still edit your details below anytime." : "Roger that—no profile reminder for 30 days.");
      client.invalidateQueries({ queryKey: key });
    },
  });
  const save = useMutation({
    mutationFn: async () => {
      const updates: Record<string, string | boolean> = Object.fromEntries(Object.entries(draft).filter(([field, value]) => value.trim() && !member[field as keyof ProfileInformation]?.toString().trim()).map(([field, value]) => [field, value.trim()]));
      if (step === "aviation" && renting !== !!member.renting) updates.renting = renting;
      if (step === "contact" && ![updates.email, updates.cell_phone, updates.home_phone].some(Boolean)) throw new Error("Add an email or a phone number, or choose Skip for now.");
      if (Object.keys(updates).length) await onSave(updates);
    },
    onSuccess: () => {
      if (step === "contact" && missing.aviation) { setStep("aviation"); setDraft({}); }
      else finish("Cleared for takeoff—thanks! Your profile is easier for chapter friends to find.");
    },
  });
  function finish(message: string) { setOpen(false); setVisible(false); setNotice(message); }
  function start() { setStep(missing.contact ? "contact" : "aviation"); setDraft({}); setRenting(!!member.renting); save.reset(); setOpen(true); }
  function skip() {
    if (step === "contact" && missing.aviation) { setStep("aviation"); setDraft({}); save.reset(); }
    else finish("All good—your details can be edited below whenever you're ready.");
  }
  const message = profileReminderMessage(missing, member.key_id);
  const contactFields = [["Email", "email"], ["Cell phone (optional)", "cell_phone"], ["Home phone (optional)", "home_phone"]];
  const aircraftFields = [["Aircraft owned (optional)", "aircraft_owned"], ["Aircraft built (optional)", "aircraft_built"], ["Active project (optional)", "aircraft_project"]];
  if (notice) return <p role="status" className="rounded-lg border border-border bg-muted/30 p-4 text-base">{notice}</p>;
  if (!visible || (!missing.contact && !missing.aviation)) return null;
  return (
    <section aria-label="Complete your profile" className="rounded-lg border border-border bg-secondary/5 p-4 space-y-3">
      <div className="flex gap-3"><Plane aria-hidden="true" className="h-6 w-6 shrink-0 text-secondary mt-1" /><div className="space-y-1"><h2 className="font-semibold text-lg">{message.title}</h2><p className="text-base text-muted-foreground">{message.description}</p></div></div>
      <div className="flex flex-wrap gap-2">
        <Button className="min-h-11 text-base" onClick={start}>Finish my profile</Button>
        <Button variant="outline" className="min-h-11 text-base" disabled={dismiss.isPending} onClick={() => dismiss.mutate(false)}>Remind me later</Button>
        <Button variant="ghost" className="min-h-11 text-base" disabled={dismiss.isPending} onClick={() => dismiss.mutate(true)}>Nothing to add</Button>
      </div>
      <p className="text-base text-muted-foreground">At most once every 30 days. “Nothing to add” stops future reminders.</p>
      {dismiss.isError && <p role="alert" className="text-destructive">Couldn't save your reminder choice. Please try again.</p>}
      <Dialog open={open} onOpenChange={(value) => { if (!save.isPending) setOpen(value); }}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg max-h-[85dvh] overflow-y-auto shadow-none [&>button]:min-h-11 [&>button]:min-w-11">
          <DialogHeader>
            <DialogTitle>{step === "contact" ? "How can chapter friends reach you?" : "A little about your aviation life"}</DialogTitle>
            <DialogDescription className="text-base">{step === "contact" ? "Email alone is enough. Phone numbers are optional. Only blank details are shown." : "A rating, renting, an aircraft, a build, or a project helps members find shared interests. Everything here is optional."}</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
            {step === "aviation" && !member.ratings?.trim() && <div><Label className="text-base">Ratings (optional)</Label><QualificationsPicker value={draft.ratings ?? ""} onChange={(value) => setDraft({ ...draft, ratings: value })} disabled={save.isPending} /></div>}
            {(step === "contact" ? contactFields : aircraftFields).filter(([, field]) => !member[field as keyof ProfileInformation]?.toString().trim()).map(([label, field]) => <div key={field}><Label htmlFor={`complete-${field}`} className="text-base">{label}</Label><Input id={`complete-${field}`} className="mt-1 min-h-11 text-base" type={field === "email" ? "email" : field.includes("phone") ? "tel" : "text"} value={draft[field] ?? ""} onChange={(event) => setDraft({ ...draft, [field]: event.target.value })} disabled={save.isPending} /></div>)}
            {step === "aviation" && <label className="flex items-center gap-3 min-h-11 text-base"><Checkbox checked={renting} disabled={save.isPending} onCheckedChange={(checked) => setRenting(checked === true)} />Renting</label>}
            <label className="flex items-center gap-3 min-h-11 text-base"><Checkbox checked={step === "contact" ? contactVisible : aviationVisible} disabled={visibilityPending || save.isPending} onCheckedChange={(checked) => onVisibilityChange(step === "contact" ? "contact_visible_in_directory" : "aviation_visible_in_directory", !!checked)} />{step === "contact" ? "Show my contact information in the directory" : "Show my aviation information in the directory"}</label>
            <p className="text-base text-muted-foreground">Visible by default; uncheck to opt out. {step === "contact" ? "Individual phone and address privacy choices are respected. Your profile email remains visible to members." : "You don't need to own an aircraft."}</p>
            {save.isError && <p role="alert" className="text-destructive text-base">{save.error instanceof Error ? save.error.message : "Couldn't save your details. Please try again."}</p>}
            <div className="flex flex-wrap gap-2"><Button type="submit" className="min-h-11 text-base" disabled={save.isPending || visibilityPending}>{save.isPending ? "Saving…" : step === "contact" && missing.aviation ? "Save and continue" : "Save and finish"}</Button><Button type="button" variant="outline" className="min-h-11 text-base" disabled={save.isPending || visibilityPending} onClick={skip}>Skip for now</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}