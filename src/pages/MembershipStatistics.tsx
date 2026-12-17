import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line } from "recharts";
import { Users, UserCheck, UserX, UserPlus, AlertTriangle, ChevronDown, RefreshCw, Info } from "lucide-react";
import { availableMembershipStatisticsYears, defaultMembershipStatisticsYear, hasStatisticsYearStarted, isDateInStatisticsYear, isHistoricalStatisticsYear, lastVisibleStatisticsMonthIndex, membershipStatisticsMonthIndex, membershipStatisticsYearAt } from "@/lib/membershipStatisticsYears";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseUdf1PaymentDate(udf1: string | null): Date | null {
  if (!udf1) return null;
  const match = udf1.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (!match) return null;
  let [, m, d, y] = match;
  let year = parseInt(y, 10);
  if (year < 100) year += 2000;
  const date = new Date(year, parseInt(m, 10) - 1, parseInt(d, 10));
  return isNaN(date.getTime()) ? null : date;
}

const chartConfig = {
  renewed: {
    label: "Members Renewed",
    color: "hsl(var(--primary))",
  },
};

const standingChartConfig = {
  total: {
    label: "Good Standing",
    color: "hsl(var(--chart-2, 142 71% 45%))",
  },
};

const newMembersChartConfig = {
  newMembers: {
    label: "New Members",
    color: "hsl(var(--chart-3, 221 83% 53%))",
  },
};

const inactiveChartConfig = {
  inactive: {
    label: "Inactive Members",
    color: "hsl(var(--destructive))",
  },
};

type StatisticsMember = {
  first_name: string | null;
  last_name: string | null;
  current_standing: string | null;
  expiration_date: string | null;
  date_added: string | null;
  created_at: string | null;
  udf1_text: string | null;
  member_type: string | null;
};

export default function MembershipStatistics() {
  const now = new Date();
  const currentStatisticsYear = membershipStatisticsYearAt(now);
  const years = availableMembershipStatisticsYears(now);
  const [selectedYear, setSelectedYear] = useState(() => defaultMembershipStatisticsYear(now));
  const isHistoricalYear = isHistoricalStatisticsYear(selectedYear, now);
  const hasYearStarted = hasStatisticsYearStarted(selectedYear, now);

  const { data: members = [], isLoading } = useQuery<StatisticsMember[]>({
    queryKey: ["membership-stats-members", selectedYear],
    queryFn: async () => {
      if (isHistoricalYear) {
        const { data, error } = await supabase.rpc("membership_statistics_snapshot", { _year: selectedYear });
        if (error) throw error;
        return data ?? [];
      }

      const { data, error } = await supabase
        .from("roster_members")
        .select("first_name, last_name, current_standing, expiration_date, date_added, created_at, udf1_text, member_type");
      if (error) throw error;
      return data;
    },
  });

  const { data: lastImport } = useQuery({
    queryKey: ["membership-stats-last-import", selectedYear],
    queryFn: async () => {
      let query = supabase
        .from("roster_imports")
        .select("imported_at")
        .eq("status", "completed");
      if (isHistoricalYear) {
        query = query
          .gte("imported_at", `${selectedYear}-01-01T00:00:00Z`)
          .lt("imported_at", `${selectedYear + 1}-01-01T00:00:00Z`);
      }
      const { data, error } = await query
        .order("imported_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: inactiveByImport = [] } = useQuery({
    queryKey: ["membership-stats-inactive-by-import"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("inactive_members_by_import");
      if (error) throw error;
      return data as { imported_at: string; total_members: number; inactive_count: number }[];
    },
  });

  const lastVisibleMonthIndex = lastVisibleStatisticsMonthIndex(selectedYear, now);
  // An upcoming year (offered from December 1) shows its starting figures from the
  // live roster; its monthly charts stay empty until January 1.
  const statisticsMembers = members;

  // Members added inside the app (e.g. approved applicants) have no date_added
  // until the next roster import, so fall back to when the record was created.
  const joinedDate = (m: { date_added?: string | null; created_at?: string | null }) => {
    const raw = m.date_added ?? m.created_at;
    if (!raw) return null;
    const d = new Date(raw);
    return isNaN(d.getTime()) ? null : d;
  };


  // KPIs
  const goodStanding = statisticsMembers.filter((m) => {
    if (m.current_standing !== "Active") return false;
    if (!m.expiration_date) return false;
    return new Date(m.expiration_date).getFullYear() > selectedYear;
  }).length;

  // Prospects were not members last year — excluded from renewal/retention stats
  const isProspect = (m: { member_type?: string | null }) => m.member_type === "Prospect";

  // Membership stats exclude Inactive members, except: the Inactive count itself,
  // Yet to Renew (lapsed members), and the retention base (beginning-of-year members).
  const isInactive = (m: { current_standing?: string | null }) => m.current_standing !== "Active";

  // Yet to Renew: any non-Prospect member whose expiration falls in the current year,
  // regardless of standing — lapsed members (now Inactive) still count as not renewed.
  const yetToRenew = statisticsMembers.filter((m) => {
    if (isProspect(m)) return false;
    if (!m.expiration_date) return false;
    return new Date(m.expiration_date).getFullYear() === selectedYear;
  }).length;

  // Prospects who never paid dues were never members — excluded from new member stats
  const newThisYear = statisticsMembers.filter((m) => {
    if (isProspect(m)) return false;
    if (isInactive(m)) return false;
    const d = joinedDate(m);
    return !!d && isDateInStatisticsYear(d, selectedYear);
  }).length;

  const inactive = statisticsMembers.filter((m) => isInactive(m)).length;

  // Last year base: members who were valid at the START of the current year —
  // expiration in selectedYear or beyond, joined before selectedYear — regardless of
  // current standing. Lapsed members (now Inactive) must still count in the base.
  const lastYearBase = statisticsMembers.filter((m) => {
    if (isProspect(m)) return false;
    if (!m.expiration_date) return false;
    if (new Date(m.expiration_date).getFullYear() < selectedYear) return false;
    const joined = joinedDate(m);
    if (joined && isDateInStatisticsYear(joined, selectedYear)) return false;
    return true;
  }).length;

  // Retained: from that base, those whose expiration extends beyond current year
  const retained = statisticsMembers.filter((m) => {
    if (isProspect(m)) return false;
    if (!m.expiration_date) return false;
    if (new Date(m.expiration_date).getFullYear() <= selectedYear) return false;
    const joined = joinedDate(m);
    if (joined && isDateInStatisticsYear(joined, selectedYear)) return false;
    return true;
  }).length;

  const retentionRate = lastYearBase > 0 ? Math.round((retained / lastYearBase) * 100) : 0;

  // Chart data — renewals by month from UDF1
  const monthCounts = new Array(12).fill(0);
  statisticsMembers.forEach((m) => {
    const date = parseUdf1PaymentDate(m.udf1_text);
    if (date && isDateInStatisticsYear(date, selectedYear)) {
      monthCounts[membershipStatisticsMonthIndex(date)]++;
    }
  });

  // Cumulative good standing over months
  // Base = members already good standing without a UDF1 payment this year
  // Each month adds renewals from that month
  const baseGoodStanding = statisticsMembers.filter((m) => {
    if (m.current_standing !== "Active") return false;
    if (!m.expiration_date) return false;
    if (new Date(m.expiration_date).getFullYear() <= selectedYear) return false;
    // Exclude those who renewed this year (they'll be added month by month)
    const payDate = parseUdf1PaymentDate(m.udf1_text);
    return !(payDate && isDateInStatisticsYear(payDate, selectedYear));
  }).length;

  const standingData = MONTHS.map((month, i) => {
    if (i > lastVisibleMonthIndex) return { month, total: null };
    const cumulative = baseGoodStanding + monthCounts.slice(0, i + 1).reduce((a, b) => a + b, 0);
    return { month, total: cumulative };
  });

  const chartData = MONTHS.map((month, i) => ({ month, renewed: i > lastVisibleMonthIndex ? null : monthCounts[i] }));

  // New members by month
  const newMemberMonthCounts = new Array(12).fill(0);
  statisticsMembers.forEach((m) => {
    if (isProspect(m)) return;
    if (isInactive(m)) return;
    const d = joinedDate(m);
    if (d && isDateInStatisticsYear(d, selectedYear)) {
      newMemberMonthCounts[membershipStatisticsMonthIndex(d)]++;
    }
  });
  const newMembersData = MONTHS.map((month, i) => ({ month, newMembers: i > lastVisibleMonthIndex ? null : newMemberMonthCounts[i] }));

  // Inactive members over time from snapshot data
  // Group by month, take the latest import per month
  const inactiveByMonth = (() => {
    const monthMap = new Map<string, { inactive: number }>();
    inactiveByImport.forEach((row) => {
      const d = new Date(row.imported_at);
      const key = `${d.getFullYear()}-${membershipStatisticsMonthIndex(d)}`;
      // Latest import per month wins (data is ordered by imported_at)
      monthMap.set(key, { inactive: Number(row.inactive_count) });
    });
    let lastKnown: number | null = null;
    return MONTHS.map((month, i) => {
      const key = `${selectedYear}-${i}`;
      const entry = monthMap.get(key);
      if (entry) lastKnown = entry.inactive;
      if (i > lastVisibleMonthIndex) return { month, inactive: null };
      return { month, inactive: entry ? entry.inactive : lastKnown };
    });
  })();

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-muted-foreground">
        Loading statistics...
      </div>
    );
  }

  const kpis = [
    { label: "Good Standing", value: goodStanding, icon: UserCheck, color: "text-green-600" },
    { label: "Yet to Renew", value: yetToRenew, icon: Users, color: "text-amber-600" },
    { label: `New in ${selectedYear}`, value: newThisYear, icon: UserPlus, color: "text-blue-600" },
    { label: "Inactive", value: inactive, icon: UserX, color: "text-destructive" },
    { label: "Retention", value: `${retentionRate}%`, icon: RefreshCw, color: "text-primary" },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Membership Statistics</h1>
        <div className="flex items-center gap-2">
          <label htmlFor="membership-statistics-year" className="text-sm font-medium">Membership year</label>
          <Select value={String(selectedYear)} onValueChange={(value) => setSelectedYear(Number(value))}>
            <SelectTrigger id="membership-statistics-year" className="w-[110px] h-11" aria-label="Membership year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((year) => (
                <SelectItem key={year} value={String(year)}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex items-center justify-between flex-wrap gap-2 -mt-3">
        <p className="text-sm text-muted-foreground">
          {!hasYearStarted
            ? `Starting figures for ${selectedYear} from the current roster. Monthly charts begin January 1, ${selectedYear}.`
            : isHistoricalYear
              ? `Frozen at the final roster import of ${selectedYear}.`
              : selectedYear < currentStatisticsYear
                ? `The ${selectedYear} statistics remain live through December 31, ${selectedYear}.`
                : `The ${selectedYear} statistics cover January 1 through December 31, ${selectedYear}.`}
        </p>
        {lastImport?.imported_at && (
          <span className="text-xs text-muted-foreground">
            Last import: {new Date(lastImport.imported_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
          </span>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4 flex flex-col items-center text-center gap-1">
              <kpi.icon className={`h-6 w-6 ${kpi.color}`} />
              <span className="text-2xl font-bold">{kpi.value}</span>
              <span className="text-xs text-muted-foreground">{kpi.label}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Retention Detail */}
      <div className="flex justify-end -mt-3">
        <Popover>
          <PopoverTrigger asChild>
            <button className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <Info className="h-3.5 w-3.5" />
              How is retention calculated?
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-80 text-sm space-y-2" side="bottom" align="end">
            <p className="font-semibold">Retention Rate: {retentionRate}%</p>
            <p className="text-muted-foreground">
              Of <span className="font-medium text-foreground">{lastYearBase}</span> members from last year,{" "}
              <span className="font-medium text-foreground">{retained}</span> have renewed beyond {selectedYear}.
            </p>
            <div className="border-t pt-2 text-muted-foreground text-xs space-y-1">
              <p><strong>Last year's base:</strong> Members whose expiration falls in {selectedYear} or beyond and who joined before {selectedYear}, regardless of current standing — members who let their membership lapse still count. Prospects and members added in {selectedYear} are excluded.</p>
              <p><strong>Retained:</strong> Members from that base whose expiration extends beyond {selectedYear}.</p>
              <p><strong>Formula:</strong> Retained ÷ Last Year Base × 100</p>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Renewals Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Members Renewed by Month — {selectedYear}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="renewed" fill="var(--color-renewed)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Good Standing Over Time Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Members in Good Standing Over Time — {selectedYear}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ChartContainer config={standingChartConfig} className="h-[300px] w-full">
            <LineChart data={standingData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line type="monotone" dataKey="total" stroke="var(--color-total)" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* New Members by Month Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            New Members by Month — {selectedYear}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ChartContainer config={newMembersChartConfig} className="h-[300px] w-full">
            <BarChart data={newMembersData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="newMembers" fill="var(--color-newMembers)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Inactive Members Over Time Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Inactive Members Over Time — {selectedYear}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ChartContainer config={inactiveChartConfig} className="h-[300px] w-full">
            <LineChart data={inactiveByMonth}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line type="monotone" dataKey="inactive" stroke="var(--color-inactive)" strokeWidth={2} dot={{ r: 4 }} connectNulls={false} />
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Flagged Payment Entries */}
      <FlaggedPaymentEntries
        members={statisticsMembers}
        asOfDate={isHistoricalYear && lastImport?.imported_at ? new Date(lastImport.imported_at) : now}
      />
    </div>
  );
}

type MemberRow = { first_name: string | null; last_name: string | null; udf1_text: string | null; current_standing: string | null; expiration_date: string | null };

function FlaggedPaymentEntries({ members, asOfDate }: { members: MemberRow[]; asOfDate: Date }) {
  const [open, setOpen] = useState(false);

  const flagged: { name: string; entry: string; reason: string }[] = [];

  members.forEach((m) => {
    // Skip inactive members
    if (m.current_standing !== "Active") return;
    if (m.expiration_date && new Date(m.expiration_date) < asOfDate) return;

    const raw = m.udf1_text;
    if (!raw || !raw.trim()) return;

    const name = [m.first_name, m.last_name].filter(Boolean).join(" ") || "Unknown";
    const parsed = parseUdf1PaymentDate(raw);

    if (!parsed) {
      flagged.push({ name, entry: raw, reason: "Malformed date — could not parse" });
    } else if (parsed > asOfDate) {
      flagged.push({ name, entry: raw, reason: "Date is in the future" });
    }
  });

  if (flagged.length === 0) return null;

  return (
    <Card>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="w-full">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Flagged Payment Entries ({flagged.length})
            </CardTitle>
            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pt-0">
            <div className="border rounded-md overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left px-3 py-2 font-medium">Member</th>
                    <th className="text-left px-3 py-2 font-medium">Payment Entry</th>
                    <th className="text-left px-3 py-2 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {flagged.map((f, i) => (
                    <tr key={i} className="border-b last:border-0">
                      <td className="px-3 py-2">{f.name}</td>
                      <td className="px-3 py-2 font-mono text-xs">{f.entry}</td>
                      <td className="px-3 py-2 text-muted-foreground">{f.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
