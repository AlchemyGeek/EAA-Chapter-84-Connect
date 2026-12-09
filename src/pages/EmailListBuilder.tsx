import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Mail, Copy, Users } from "lucide-react";
import { toast } from "@/hooks/use-toast";

type AudienceKey =
  | "all_officers"
  | "active_all"
  | "active_good"
  | "active_overdue"
  | "inactive"
  | "joined_this_year"
  | "active_good_unsigned_proxy_2026";

const AUDIENCES: { value: AudienceKey; label: string; description: string }[] = [
  {
    value: "all_officers",
    label: "All officers",
    description: "Everyone listed in Chapter Leadership, regardless of dues status. Each email address appears once.",
  },
  {
    value: "active_all",
    label: "All active members",
    description: "Every member whose roster standing is Active, regardless of dues status.",
  },
  {
    value: "active_good",
    label: "Active members in good standing",
    description: "Active members whose chapter dues are current (expiration date is today or later).",
  },
  {
    value: "active_overdue",
    label: "Active members not in good standing",
    description: "Active members whose chapter dues have expired.",
  },
  {
    value: "inactive",
    label: "Inactive members",
    description: "Members whose roster standing is anything other than Active.",
  },
  {
    value: "joined_this_year",
    label: "Members who joined this year",
    description:
      "Active members whose join date falls in the current calendar year. Matches the \"New This Year\" count on the statistics page (prospects excluded).",
  },
  {
    value: "active_good_unsigned_proxy_2026",
    label: "Active + in good standing, proxy NOT signed (June 9, 2026)",
    description:
      "Active members in good standing whose latest 2026 Bylaws proxy action is not 'signed'.",
  },
];



export default function EmailListBuilder() {
  const { user, loading: authLoading, isOfficerOrAbove } = useAuth();
  const [audience, setAudience] = useState<AudienceKey>("active_all");
  const [separator, setSeparator] = useState<"comma" | "semicolon">("semicolon");

  const { data: emails = [], isLoading } = useQuery({
    queryKey: ["email-audience", audience],
    enabled: !!user && isOfficerOrAbove,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("officer_email_audience", {
        _audience: audience,
      });
      if (error) throw error;
      return (data ?? []).map((r: { email: string }) => r.email).filter(Boolean);
    },
  });

  const { data: missingCount = 0 } = useQuery({
    queryKey: ["email-audience-missing", audience],
    enabled: !!user && isOfficerOrAbove,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("officer_email_audience_missing_count", {
        _audience: audience,
      });
      if (error) throw error;
      return (data as number) ?? 0;
    },
  });

  const joined = useMemo(() => {
    const sep = separator === "comma" ? ", " : "; ";
    return emails.join(sep);
  }, [emails, separator]);


  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (!isOfficerOrAbove) return <Navigate to="/home" replace />;

  async function handleCopy() {
    const ok = await copyToClipboard(joined);
    if (ok) {
      toast({ title: "Copied", description: `${emails.length} email address${emails.length === 1 ? "" : "es"} copied.` });
    } else {
      toast({ title: "Copy failed", description: "Select the text and copy manually.", variant: "destructive" });
    }
  }

  async function copyToClipboard(text: string): Promise<boolean> {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through to legacy
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.setAttribute("readonly", "");
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <Mail className="h-6 w-6 text-accent" />
        <div>
          <h1 className="text-2xl font-semibold">Email List Builder</h1>
          <p className="text-sm text-muted-foreground">
            Generate a list of member email addresses to copy or BCC from your mail client.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">Choose an audience</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Select value={audience} onValueChange={(v) => setAudience(v as AudienceKey)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AUDIENCES.map((a) => (
                <SelectItem key={a.value} value={a.value}>
                  {a.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {AUDIENCES.find((a) => a.value === audience)?.description}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2 flex-wrap">
            <Users className="h-4 w-4 text-muted-foreground" />
            {isLoading ? "Loading…" : `${emails.length} recipient${emails.length === 1 ? "" : "s"}`}
            {missingCount > 0 && (
              <span className="text-xs font-normal text-muted-foreground">
                ({missingCount} member{missingCount === 1 ? "" : "s"} in this cohort {missingCount === 1 ? "has" : "have"} no email on file)
              </span>
            )}
          </CardTitle>
          <Tabs value={separator} onValueChange={(v) => setSeparator(v as "comma" | "semicolon")}>
            <TabsList>
              <TabsTrigger value="semicolon">Semicolon (Outlook)</TabsTrigger>
              <TabsTrigger value="comma">Comma</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="email-list" className="text-xs text-muted-foreground">
              Email addresses
            </Label>
            <Textarea
              id="email-list"
              value={joined}
              readOnly
              rows={10}
              className="font-mono text-xs"
              placeholder={isLoading ? "Loading…" : "No matching members."}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={handleCopy}
              disabled={emails.length === 0}
              className="min-h-[44px]"
            >
              <Copy className="h-4 w-4 mr-2" />
              Copy {separator === "comma" ? "comma" : "semicolon"} list
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
