import { ALL_QUALIFICATION_TOKENS, matchesQualifications } from "@/lib/qualifications";
import { AIRCRAFT_FILTERS, matchesAircraftFilters, type AircraftFilter } from "@/lib/aircraftFilters";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { Search, ChevronRight, ChevronDown, Filter, Check } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useTrackEngagement } from "@/hooks/useTrackEngagement";

export default function Members() {
  useTrackEngagement("page_view:directory");
  const [search, setSearch] = useState("");
  const [showQuals, setShowQuals] = useState(false);
  const [selectedQuals, setSelectedQuals] = useState<string[]>([]);
  const [showAircraft, setShowAircraft] = useState(false);
  const [selectedAircraft, setSelectedAircraft] = useState<AircraftFilter[]>([]);
  const [roleOnly, setRoleOnly] = useState(false);
  const isMobile = useIsMobile();
  useTrackEngagement("directory_view");

  const { data: members = [], isLoading } = useQuery({
    queryKey: ["members"],
    networkMode: "always",
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_directory_members");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: chapterDataList = [] } = useQuery({
    queryKey: ["members-chapter-visibility"],
    networkMode: "always",
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("member_chapter_data")
        .select("key_id, contact_visible_in_directory, aviation_visible_in_directory");
      if (error) throw error;
      return data;
    },
  });

  // Build visibility map: key_id -> { contact, aviation }
  const visibilityMap = new Map<number, { contact: boolean; aviation: boolean }>();
  for (const cd of chapterDataList) {
    visibilityMap.set(cd.key_id, {
      contact: cd.contact_visible_in_directory,
      aviation: cd.aviation_visible_in_directory,
    });
  }

  const { data: leadership = [] } = useQuery({
    queryKey: ["chapter-leadership"],
    networkMode: "always",
    retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chapter_leadership")
        .select("key_id, role");
      if (error) throw error;
      return data;
    },
  });

  // Build a map of key_id -> roles[]
  const roleMap = new Map<number, string[]>();
  for (const l of leadership) {
    const list = roleMap.get(l.key_id) || [];
    list.push(l.role);
    roleMap.set(l.key_id, list);
  }

  const toggleQual = (t: string) =>
    setSelectedQuals((cur) =>
      cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t],
    );

  const toggleAircraft = (filter: AircraftFilter) =>
    setSelectedAircraft((current) =>
      current.includes(filter)
        ? current.filter((item) => item !== filter)
        : [...current, filter],
    );

  const filtered = members.filter((m) => {
    // Exclude prospects from the directory even if they slip through the RPC
    if (m.member_type === "Prospect") return false;

    const q = search.toLowerCase();
    const vis = visibilityMap.get(m.key_id);
    const contactVisible = vis?.contact ?? false;
    const aviationVisible = vis?.aviation ?? true;

    const baseFields = [m.first_name, m.last_name, m.nickname, m.eaa_number];
    const contactFields = contactVisible
      ? [m.email, m.cell_phone, m.home_phone, m.preferred_city, m.preferred_state]
      : [];
    const aviationFields = aviationVisible
      ? [m.aircraft_owned, m.aircraft_project, m.aircraft_built]
      : [];
    const searchableFields = [...baseFields, ...contactFields, ...aviationFields];

    const textMatch = !q || searchableFields.some((f) => f?.toLowerCase().includes(q));
    const roleMatch = !roleOnly || roleMap.has(m.key_id);
    const qualMatch =
      selectedQuals.length === 0 ||
      (aviationVisible && matchesQualifications(m.ratings, selectedQuals));
    const aircraftMatch =
      selectedAircraft.length === 0 ||
      (aviationVisible && matchesAircraftFilters(m, selectedAircraft));
    return textMatch && roleMatch && qualMatch && aircraftMatch;
  });

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl md:text-2xl font-bold">Members</h1>
        <span className="text-sm text-muted-foreground">
          {filtered.length === members.length
            ? `${filtered.length} members`
            : `${filtered.length} of ${members.length} members`}
        </span>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input id="member-search" placeholder="Search by name, city, aircraft..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex items-center gap-2">
          <Switch id="role-filter" checked={roleOnly} onCheckedChange={setRoleOnly} />
          <Label htmlFor="role-filter" className="text-sm cursor-pointer whitespace-nowrap">Officers</Label>
        </div>
      </div>

      <div
        className={`rounded-md border bg-background ${
          selectedQuals.length ? "border-primary" : "border-border"
        }`}
      >
        <button
          type="button"
          aria-expanded={showQuals}
          aria-controls="qual-filter-panel"
          onClick={() => setShowQuals((v) => !v)}
          className="flex min-h-[44px] w-full items-center gap-2 px-3 text-left"
        >
          <Filter className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-sm font-medium">Filter by rating</span>
          {selectedQuals.length > 0 && (
            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
              {selectedQuals.length} selected
            </span>
          )}
          <ChevronDown
            className={`ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
              showQuals ? "rotate-180" : ""
            }`}
          />
        </button>
        {showQuals && (
          <div id="qual-filter-panel" className="border-t border-border px-3 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <p className="text-sm text-muted-foreground">
                Tap one or more. Shows members who hold every rating you pick.
              </p>
              {selectedQuals.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedQuals([])}
                  className="min-h-[44px] px-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {ALL_QUALIFICATION_TOKENS.map((t) => {
                const on = selectedQuals.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleQual(t)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 text-sm transition-colors ${
                      on
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    {on && <Check className="h-3.5 w-3.5 shrink-0" />}
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div
        className={`rounded-md border bg-background ${
          selectedAircraft.length ? "border-primary" : "border-border"
        }`}
      >
        <button
          type="button"
          aria-expanded={showAircraft}
          aria-controls="aircraft-filter-panel"
          onClick={() => setShowAircraft((visible) => !visible)}
          className="flex min-h-[44px] w-full items-center gap-2 px-3 text-left"
        >
          <Filter className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="text-sm font-medium">Filter by aircraft</span>
          {selectedAircraft.length > 0 && (
            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-primary">
              {selectedAircraft.length} selected
            </span>
          )}
          <ChevronDown
            className={`ml-auto h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
              showAircraft ? "rotate-180" : ""
            }`}
          />
        </button>
        {showAircraft && (
          <div id="aircraft-filter-panel" className="border-t border-border px-3 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <p className="text-sm text-muted-foreground">
                Tap one or more. Shows members who match any aircraft choice you pick.
              </p>
              {selectedAircraft.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedAircraft([])}
                  className="min-h-[44px] px-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {AIRCRAFT_FILTERS.map((filter) => {
                const on = selectedAircraft.includes(filter.id);
                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleAircraft(filter.id)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 text-sm transition-colors ${
                      on
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    {on && <Check className="h-3.5 w-3.5 shrink-0" />}
                    {filter.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading members...</p>
      ) : isMobile ? (
        /* Mobile: stacked cards */
        <div className="space-y-3">
          {filtered.map((m) => (
            <Link key={m.key_id} to={`/directory/${m.key_id}`} className="block min-h-0 min-w-0">
              <Card className="hover:border-primary/30 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1 min-w-0 flex-1">
                       <p className="font-medium text-base truncate">{m.first_name}{m.nickname?.trim() ? ` (${m.nickname})` : ""} {m.last_name}</p>
                       <div className="flex items-center gap-2 flex-wrap">
                         <span className="text-sm text-muted-foreground">EAA #{m.eaa_number || "—"}</span>
                         <Badge variant="secondary" className="text-xs">{m.member_type || "—"}</Badge>
                         {(roleMap.get(m.key_id) || []).map((role) => (
                           <Badge key={role} className="text-xs bg-primary/15 text-primary border-primary/30">{role}</Badge>
                         ))}
                       </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0 ml-2" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
          {filtered.length === 0 && (
            <p className="text-center text-muted-foreground py-8">
              {search || selectedQuals.length || selectedAircraft.length
                ? "No members match your search."
                : "No members yet. Import a roster to get started."}
            </p>
          )}
        </div>
      ) : (
        /* Desktop: table */
        <div className="rounded-md border">
          <Table>
             <TableHeader>
              <TableRow>
                 <TableHead>Name</TableHead>
                  <TableHead>EAA #</TableHead>
                  <TableHead>Membership</TableHead>
                  <TableHead>Officer</TableHead>
               </TableRow>
             </TableHeader>
             <TableBody>
               {filtered.map((m) => (
                 <TableRow key={m.key_id}>
                   <TableCell>
                     <Link to={`/directory/${m.key_id}`} className="font-medium text-secondary hover:underline min-h-0 min-w-0">
                       {m.first_name}{m.nickname?.trim() ? ` (${m.nickname})` : ""} {m.last_name}
                     </Link>
                    </TableCell>
                     <TableCell>{m.eaa_number || "—"}</TableCell>
                     <TableCell><Badge variant="secondary">{m.member_type || "—"}</Badge></TableCell>
                   <TableCell>
                     <div className="flex flex-wrap gap-1">
                       {(roleMap.get(m.key_id) || []).map((role) => (
                         <Badge key={role} className="text-xs bg-primary/15 text-primary border-primary/30">{role}</Badge>
                       ))}
                     </div>
                   </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                    {search || selectedQuals.length || selectedAircraft.length
                      ? "No members match your search."
                      : "No members yet. Import a roster to get started."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
