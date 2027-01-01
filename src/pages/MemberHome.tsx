import { renewalFeeKind, resolveRenewalFee } from "@/lib/studentMembership";
import { useState } from "react"; // refreshed
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { StatusDashboard } from "@/components/member/StatusDashboard";
import { ReadOnlySection } from "@/components/member/ReadOnlySection";
import { EditableSection } from "@/components/member/EditableSection";
import type { EditableFieldDef } from "@/components/member/EditableSection";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  LogOut, Shield, Upload, Download, FileText, Users,
  Plane, Phone, Award, ChevronRight, Bug, X, Settings, AlertTriangle, BarChart3, CircleDollarSign,
  UserCog, BadgeCheck, HandHelping, UserPlus, Mail, Heart, Activity, Newspaper,
  ClipboardList, Vote, Tag, MessageSquare, Archive, BookMarked,
} from "lucide-react";

import { useIsOfficer } from "@/hooks/useIsOfficer";
import { useTrackEngagement } from "@/hooks/useTrackEngagement";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MemberImageGallery } from "@/components/member/MemberImageGallery";
import { ProfileCompletionCard } from "@/components/member/ProfileCompletionCard";
import { AircraftSettings } from "@/components/flyboard/AircraftSettings";
import { useUnseenBriefingCount } from "@/lib/briefingRoom/api";

import { CheckForUpdatesButton } from "@/components/CheckForUpdatesButton";
import chapterLogo from "@/assets/chapter-logo.jpg";
import { Navigate, Link } from "react-router-dom";
import { exportProxyVoteResults } from "@/lib/exportProxyVotes";
import { Squawk } from "@/components/squawk/Squawk";
import { version as appVersion } from "../../package.json";
import { isLifetimeMember, membershipRenewalYear } from "@/lib/membershipRenewal";


export default function MemberHome() {
  useTrackEngagement("page_view:home");
  const { user, loading: authLoading, isAdmin, isOfficerOrAbove, signOut } = useAuth();
  const queryClient = useQueryClient();
  const [impersonateKeyId, setImpersonateKeyId] = useState<string | null>(null);
  const [debugOpen, setDebugOpen] = useState(false);

  // Fetch all members for admin impersonation dropdown
  const { data: allMembers } = useQuery({
    queryKey: ["all-members-list"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("roster_members")
        .select("key_id, first_name, last_name, email, eaa_number")
        .order("last_name");
      if (error) throw error;
      return data;
    },
  });

  // Fetch the logged-in user's own member record
  const { data: myMember, isLoading: myLoading } = useQuery({
    queryKey: ["my-member", user?.email],
    enabled: !!user?.email,
    queryFn: async () => {
      const authEmail = user?.email?.trim();
      if (!authEmail) return null;

      const { data, error } = await supabase
        .from("roster_members")
        .select("*")
        .ilike("email", authEmail)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // Fetch impersonated member record
  const { data: impersonatedMember, isLoading: impLoading } = useQuery({
    queryKey: ["impersonate-member", impersonateKeyId],
    enabled: !!impersonateKeyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("roster_members")
        .select("*")
        .eq("key_id", Number(impersonateKeyId))
        .single();
      if (error) throw error;
      return data;
    },
  });

  // Fetch site links
  const { data: siteLinks = [] } = useQuery({
    queryKey: ["site-links"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_links")
        .select("*")
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });

  // Fetch chapter fees for renewal payment URL
  const { data: chapterFees = [] } = useQuery({
    queryKey: ["chapter-fees"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chapter_fees")
        .select("*")
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });

  // Fetch the prospect's original new-member application (for quarter-based fee selection)
  const { data: prospectApplication } = useQuery({
    queryKey: ["my-application", user?.email],
    enabled: !!user?.email,
    queryFn: async () => {
      const authEmail = user?.email?.trim();
      if (!authEmail) return null;
      const { data, error } = await (supabase as any)
        .from("new_member_applications")
        .select("quarter_applied, fee_amount, created_at")
        .ilike("email", authEmail)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as { quarter_applied: string | null; fee_amount: number | null; created_at: string } | null;
    },
  });

  const { data: activeVolCount = 0 } = useQuery({
    queryKey: ["active-vol-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("volunteering_opportunities")
        .select("*", { count: "exact", head: true })
        .eq("status", "Active");
      if (error) throw error;
      return count ?? 0;
    },
  });


  const { data: activeClassifiedsCount = 0 } = useQuery({
    queryKey: ["active-classifieds-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("classifieds")
        .select("*", { count: "exact", head: true })
        .eq("status", "active")
        .gt("expires_at", new Date().toISOString());
      if (error) throw error;
      return count ?? 0;
    },
  });

  const { data: activeHangarTalkCount = 0 } = useQuery({
    queryKey: ["active-hangar-talk-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("hangar_talk_posts")
        .select("*", { count: "exact", head: true })
        .is("resolved_at", null);
      if (error) throw error;
      return count ?? 0;
    },
  });

  const { data: directoryCount = 0 } = useQuery({
    queryKey: ["directory-member-count"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_directory_members");
      if (error) throw error;
      return (data ?? []).length;
    },
  });

  const { data: newsletterCount = 0 } = useQuery({
    queryKey: ["newsletter-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("newsletters")
        .select("*", { count: "exact", head: true });
      if (error) throw error;
      return count ?? 0;
    },
  });

  const { data: unseenBriefingCount = 0 } = useUnseenBriefingCount();

  // Fetch pending new member applications count
  const { data: pendingAppCount = 0 } = useQuery({
    queryKey: ["pending-app-count"],
    enabled: isOfficerOrAbove || isAdmin,
    staleTime: 0,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("new_member_applications")
        .select("*", { count: "exact", head: true })
        .eq("processed", false)
        .is("archived_at", null);
      if (error) throw error;
      return count ?? 0;
    },
  });

  // Fetch unexported dues payments count
  const { data: unexportedDuesCount = 0 } = useQuery({
    queryKey: ["unexported-dues-count"],
    enabled: isOfficerOrAbove || isAdmin,
    staleTime: 0,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("dues_payments")
        .select("*", { count: "exact", head: true })
        .eq("exported", false);
      if (error) throw error;
      return count ?? 0;
    },
  });

  // Survey response count (table arrives with the survey feature; fail quietly until then)
  const { data: surveyResponseCount = 0 } = useQuery({
    queryKey: ["survey-response-count"],
    enabled: isOfficerOrAbove || isAdmin,
    staleTime: 0,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("survey_responses" as any)
        .select("*", { count: "exact", head: true })
        .eq("survey_key", "new-member-2026");
      if (error) return 0;
      return count ?? 0;
    },
  });

  // Fetch member chapter data (for directory visibility)
  const activeKeyId = impersonateKeyId ? Number(impersonateKeyId) : myMember?.key_id;
  const { data: chapterData } = useQuery({
    queryKey: ["member-chapter-data", activeKeyId],
    enabled: !!activeKeyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("member_chapter_data")
        .select("*")
        .eq("key_id", activeKeyId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const toggleVisibility = useMutation({
    mutationFn: async ({ field, visible }: { field: "contact_visible_in_directory" | "aviation_visible_in_directory" | "volunteering_visible_in_directory"; visible: boolean }) => {
      if (chapterData) {
        const { error } = await supabase
          .from("member_chapter_data")
          .update({ [field]: visible } as any)
          .eq("key_id", activeKeyId!);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("member_chapter_data")
          .insert({ key_id: activeKeyId!, application_status: null, pending_roster_update: null, [field]: visible } as any);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["member-chapter-data", activeKeyId] });
      queryClient.invalidateQueries({ queryKey: ["directory-chapter-data"] });
      queryClient.invalidateQueries({ queryKey: ["members-chapter-visibility"] });
      queryClient.invalidateQueries({ queryKey: ["members"] });
    },
  });

  const { isOfficer, role: officerRole } = useIsOfficer(activeKeyId);
  useTrackEngagement("login");

  // Look up the impersonated member's app role (from user_roles via their email)
  const impersonatedEmail = impersonatedMember?.email;
  const { data: impersonatedUserId } = useQuery({
    queryKey: ["impersonate-user-id", impersonatedEmail],
    enabled: !!impersonatedEmail && !!impersonateKeyId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_user_id_by_email", {
        _email: impersonatedEmail!,
      });
      if (error) throw error;
      return data as string | null;
    },
  });
  const { data: impersonatedRoles = [] } = useQuery({
    queryKey: ["impersonate-roles", impersonatedUserId],
    enabled: !!impersonatedUserId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", impersonatedUserId!);
      if (error) throw error;
      return data;
    },
  });

  // Proxy vote status for the active viewing member (banner gating)
  const viewKeyIdForProxy = impersonateKeyId ? Number(impersonateKeyId) : myMember?.key_id;
  const { data: myProxyVotes } = useQuery({
    queryKey: ["my-proxy-votes-banner", viewKeyIdForProxy],
    enabled: !!viewKeyIdForProxy,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("proxy_votes_2026")
        .select("action, created_at")
        .eq("key_id", viewKeyIdForProxy!)
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data;
    },
  });
  const proxySigned = myProxyVotes?.[0]?.action === "signed";
  const proxyWindowOpen = new Date() < new Date("2026-07-01T00:00:00");

  // Compute effective view permissions (real admin's role when not impersonating, impersonated member's role when impersonating)
  const isImpersonating = !!impersonateKeyId && !!impersonatedMember;
  const viewRoles = isImpersonating
    ? (impersonatedRoles ?? []).map((r) => r.role)
    : null;
  const viewIsAdmin = isImpersonating ? (viewRoles?.includes("admin") ?? false) : isAdmin;
  const viewIsOfficerOrAbove = isImpersonating
    ? (viewRoles?.includes("admin") || viewRoles?.includes("officer") || isOfficer)
    : isOfficerOrAbove;

  const { data: proxyVoteSignCount = 0 } = useQuery({
    queryKey: ["proxy-vote-sign-count"],
    enabled: viewIsOfficerOrAbove,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("proxy_votes_2026")
        .select("key_id, action, created_at")
        .order("created_at", { ascending: true });
      if (error) throw error;
      const byMember = new Map<number, string>();
      (data || []).forEach((r: any) => {
        byMember.set(r.key_id, r.action);
      });
      return Array.from(byMember.values()).filter((a) => a === "signed").length;
    },
  });

  const isLoading = authLoading || myLoading || (impersonateKeyId && impLoading);

  if (authLoading || myLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  const member = impersonateKeyId ? impersonatedMember : myMember;

  // Inactive = standing is not Active (expiration date no longer factors in)
  const isInactive = !!member && member.current_standing !== "Active";
  const isProspect = !!member && (member.member_type || "").toLowerCase() === "prospect";

  const isLifetime = isLifetimeMember(member?.member_type);
  const renewalYear = membershipRenewalYear(member);
  const needsDuesReminder = renewalYear !== null;
  const duesExpired = !!member?.expiration_date && new Date(member.expiration_date) < new Date();
  // Active but overdue = active standing with expired dues (prospects excluded)
  const isOverdue = !!member && !isInactive && !isProspect && duesExpired;
  const isRestricted = isInactive || isOverdue || isProspect;

  // Find renewal/payment link from chapter fees.
  // For Prospects, prefer the fee matching their original application quarter (e.g., "Q2").
  // Otherwise fall back to the annual/renewal fee or a configured site link.
  const renewalFee = (() => {
    if (isProspect && prospectApplication?.quarter_applied) {
      const q = prospectApplication.quarter_applied.toUpperCase();
      const match = chapterFees.find((f) => f.name.toUpperCase().includes(q));
      if (match) return match;
    }
    return resolveRenewalFee(chapterFees, member as any);
  })();
  const renewalUrl = renewalFee?.payment_url || siteLinks.find(
    (l) => l.name.toLowerCase().includes("renewal") || l.name.toLowerCase().includes("renew")
  )?.url;

  const contactFieldDefs: EditableFieldDef[] = [
    { label: "Nickname", key: "nickname" },
    { label: "Email", key: "email" },
    { label: "Cell Phone", key: "cell_phone" },
    { label: "Home Phone", key: "home_phone" },
    { label: "Street Address 1", key: "street_address_1" },
    { label: "Street Address 2", key: "street_address_2" },
    { label: "City", key: "preferred_city" },
    { label: "State", key: "preferred_state" },
    { label: "Zip", key: "zip_code" },
    { label: "Country", key: "country" },
  ];

  const aviationFieldDefs: EditableFieldDef[] = [
    { label: "Ratings", key: "ratings", type: "ratings" },
    { label: "Aircraft Owned", key: "aircraft_owned" },
    { label: "Aircraft Project", key: "aircraft_project" },
    { label: "Aircraft Built", key: "aircraft_built" },
    { label: "Renting", key: "renting", type: "boolean" },
  ];

  const volunteerFieldDefs: EditableFieldDef[] = [
    { label: "Young Eagle Pilot", key: "young_eagle_pilot", type: "boolean" },
    { label: "Young Eagle Volunteer", key: "young_eagle_volunteer", type: "boolean" },
    { label: "Eagle Pilot", key: "eagle_pilot", type: "boolean" },
    { label: "Eagle Flight Volunteer", key: "eagle_flight_volunteer", type: "boolean" },
  ];


  const handleSave = async (updates: Record<string, any>) => {
    // Renting belongs to chapter data, never to the authoritative EAA roster.
    const { renting, ...rosterUpdates } = updates;
    if (typeof renting === "boolean") {
      // An existing row must be updated directly: an upsert's proposed INSERT
      // would apply protected column defaults before the conflict is resolved.
      const { error } = chapterData
        ? await supabase
          .from("member_chapter_data")
          .update({ renting })
          .eq("key_id", member!.key_id)
        : await supabase
          .from("member_chapter_data")
          .insert({ key_id: member!.key_id, renting, application_status: null, pending_roster_update: null });
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ["member-chapter-data"] });
      queryClient.invalidateQueries({ queryKey: ["directory-chapter-data"] });
      queryClient.invalidateQueries({ queryKey: ["chapter-backup"] });
    }
    if (!Object.keys(rosterUpdates).length) return;
    if (isAdmin) {
      // Admins use direct update (allowed by admin RLS policy)
      const { error } = await supabase
        .from("roster_members")
        .update(rosterUpdates as any)
        .eq("key_id", member!.key_id);
      if (error) throw error;
    } else {
      // Members use the restricted RPC function
      const rpcParams: Record<string, any> = { _key_id: member!.key_id };
      const allowedFields = [
        'email', 'cell_phone', 'home_phone', 'street_address_1', 'street_address_2',
        'preferred_city', 'preferred_state', 'zip_code', 'country', 'nickname', 'spouse',
        'ratings', 'aircraft_owned', 'aircraft_project', 'aircraft_built', 'other_info',
        'cell_phone_private', 'home_phone_private', 'address_private', 'email_private',
        'young_eagle_pilot', 'young_eagle_volunteer', 'eagle_pilot', 'eagle_flight_volunteer',
      ];
      for (const [key, value] of Object.entries(rosterUpdates)) {
        if (allowedFields.includes(key)) {
          rpcParams[`_${key}`] = value;
        }
      }
      const { error } = await supabase.rpc('member_update_own_record', rpcParams as any);
      if (error) throw error;
    }
    queryClient.invalidateQueries({ queryKey: ["my-member"] });
    queryClient.invalidateQueries({ queryKey: ["impersonate-member"] });
    queryClient.invalidateQueries({ queryKey: ["directory-member"] });
    queryClient.invalidateQueries({ queryKey: ["members"] });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero header */}
      <div className="bg-primary text-primary-foreground">
        <div className="max-w-2xl mx-auto px-4 pt-6 pb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <img
                src={chapterLogo}
                alt="EAA Chapter 84"
                className="h-10 w-10 rounded-full ring-2 ring-primary-foreground/20"
              />
              <span className="font-semibold text-sm opacity-90 hidden sm:inline">Chapter 84 Connect</span>
            </div>
            <div className="flex items-center gap-1">
              <a
                href="mailto:membership@eaa84.org"
                className="text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/10 inline-flex items-center rounded-md px-3 text-sm font-medium h-9 min-h-[44px]"
                title="Contact Us"
              >
                <Mail className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Contact Us</span>
              </a>
              <CheckForUpdatesButton className="text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/10 min-h-[44px]" />
              <Button
                variant="ghost"
                size="sm"
                onClick={signOut}
                className="text-primary-foreground/80 hover:text-primary-foreground hover:bg-primary-foreground/10 min-h-[44px]"
                title="Sign Out"
              >
                <LogOut className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            </div>
          </div>

          {member ? (
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                Welcome, {member.first_name}{member.nickname?.trim() ? ` (${member.nickname.trim()})` : ""}
              </h1>
              <p className="text-primary-foreground/70 text-sm mt-1">
                EAA #{member.eaa_number} · {member.chapter_name}
              </p>
            </div>
          ) : (
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                Welcome
              </h1>
              <p className="text-primary-foreground/70 text-sm mt-1">
                {user.email}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-2xl mx-auto px-4 -mt-4 pb-8 space-y-4">
        {/* Impersonation indicator */}
        {isImpersonating && (
          <div className="rounded-md bg-accent/10 border border-accent/30 px-3 py-2 text-xs text-accent font-medium">
            Viewing as: {impersonatedMember.first_name} {impersonatedMember.last_name} (EAA #{impersonatedMember.eaa_number})
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setImpersonateKeyId(null)}
              className="ml-2 h-6 px-2 text-xs text-accent hover:text-foreground"
            >
              <X className="h-3 w-3 mr-1" /> Reset
            </Button>
          </div>
        )}

        {/* Status Dashboard */}
        {member ? (
          <StatusDashboard
            currentStanding={member.current_standing}
            expirationDate={member.expiration_date}
            eaaExpiration={member.eaa_expiration}
            memberType={member.member_type}
            eaaNumber={member.eaa_number}
            officerRole={officerRole}
          />
        ) : (
          <Card className="border-amber-200">
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">
                We couldn't find a membership record linked to <strong>{user.email}</strong>.
                Please contact your chapter coordinator if this is unexpected.
              </p>
            </CardContent>
          </Card>
        )}



        {member && chapterData !== undefined && !isImpersonating && !isRestricted && (
          <ProfileCompletionCard
            key={member.key_id}
            member={{ ...member, renting: chapterData?.renting ?? false }}
            contactVisible={chapterData?.contact_visible_in_directory ?? true}
            aviationVisible={chapterData?.aviation_visible_in_directory ?? true}
            visibilityPending={toggleVisibility.isPending}
            onVisibilityChange={(field, visible) => toggleVisibility.mutate({ field, visible })}
            onSave={handleSave}
          />
        )}
        {toggleVisibility.isError && <p role="alert" className="text-destructive text-base">Couldn't save your visibility choice. Please try again.</p>}

        {/* Prospect (application pending) CTA */}
        {member && isProspect && (
          <Card className="border-2 border-amber-300/60 bg-amber-50/50 dark:bg-amber-900/10 dark:border-amber-700/40 shadow-md">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-amber-100 dark:bg-amber-900/30 p-2 shrink-0">
                  <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-foreground leading-relaxed">
                    Welcome! Your Chapter 84 membership application is being processed.
                    Please log back in in a few days to access full member features.
                  </p>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    If you haven't yet paid your dues, please use the link below to complete your payment.
                    If you have already paid, thank you — we may not have processed it yet.
                  </p>
                  {renewalUrl && (
                    <a href={renewalUrl} target="_blank" rel="noopener noreferrer">
                      <Button className="mt-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold">
                        Pay Membership Dues
                      </Button>
                    </a>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Renewal CTA for inactive (lapsed, non-prospect) members */}
        {member && isInactive && !isProspect && !isLifetime && (
          <Card className="border-2 border-destructive/40 bg-destructive/5 shadow-md">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-destructive/10 p-2 shrink-0">
                  <AlertTriangle className="h-5 w-5 text-destructive" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-foreground leading-relaxed">
                    Your Chapter 84 membership appears to be inactive. We'd love to have you back
                    — please renew your subscription using the link below to continue participating
                    in chapter programs and events.
                  </p>
                  {renewalUrl ? (
                    <a href={renewalUrl} target="_blank" rel="noopener noreferrer">
                      <Button className="mt-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground font-semibold">
                        Renew Membership
                      </Button>
                    </a>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Please contact your chapter coordinator for renewal information.
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Dues reminder for active members with expired/expiring dues */}
        {member && !isInactive && needsDuesReminder && (
          <Card className="border-2 border-amber-300/60 bg-amber-50/50 dark:bg-amber-900/10 dark:border-amber-700/40 shadow-md">
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-full bg-amber-100 dark:bg-amber-900/30 p-2 shrink-0">
                  <CircleDollarSign className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-foreground leading-relaxed">
                    {duesExpired
                      ? "Your chapter dues have expired. Please renew to keep enjoying all chapter programs and events!"
                      : `Renew your Chapter 84 membership for ${renewalYear}. Membership starts January 1, with a grace period until the second Tuesday of March.`}
                  </p>
                  {renewalFeeKind(member as any) === "aged-out" && (
                    <p className="text-sm text-muted-foreground">
                      You've turned 19, so you now renew as a Regular member.
                    </p>
                  )}
                  {renewalUrl ? (
                    <a href={renewalUrl} target="_blank" rel="noopener noreferrer">
                      <Button className="mt-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold">
                        Renew Membership
                      </Button>
                    </a>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Please contact your chapter coordinator for renewal information.
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Editable & read-only sections */}
        {member && (
          <div className="space-y-2">
            <EditableSection
              title="Contact Information"
              icon={Phone}
              fields={contactFieldDefs}
              data={member}
              onSave={handleSave}
              disabled={false}
              directoryVisible={chapterData?.contact_visible_in_directory ?? true}
              onDirectoryVisibleChange={(checked) =>
                toggleVisibility.mutate({ field: "contact_visible_in_directory", visible: checked })
              }
              directoryToggleDisabled={toggleVisibility.isPending}
            />
            <EditableSection
              title="Aviation & Aircraft"
              id="flyboard-aircraft-settings"
              defaultOpen={window.location.hash === "#flyboard-aircraft-settings"}
              icon={Plane}
              fields={aviationFieldDefs}
              data={{ ...member, renting: chapterData?.renting ?? false }}
              onSave={handleSave}
              disabled={chapterData === undefined}
              directoryVisible={chapterData?.aviation_visible_in_directory ?? true}
              onDirectoryVisibleChange={(checked) =>
                toggleVisibility.mutate({ field: "aviation_visible_in_directory", visible: checked })
              }
              directoryToggleDisabled={toggleVisibility.isPending}
            >
              {viewIsOfficerOrAbove && !isRestricted && (
                <AircraftSettings keyId={member.key_id} readOnly={!!impersonateKeyId} />
              )}
            </EditableSection>
            <EditableSection
              title="EAA Volunteering"
              icon={Award}
              fields={volunteerFieldDefs}
              data={member}
              onSave={handleSave}
              disabled={false}
              directoryVisible={chapterData?.volunteering_visible_in_directory ?? true}
              onDirectoryVisibleChange={(checked) =>
                toggleVisibility.mutate({ field: "volunteering_visible_in_directory", visible: checked })
              }
              directoryToggleDisabled={toggleVisibility.isPending}
            />
            <MemberImageGallery keyId={member.key_id} editable={!isImpersonating || isAdmin} />


            {/* Squawk carousel — below member photos */}
            <Squawk />


            
          </div>
        )}

        {/* 2026 Bylaws Proxy Vote banner */}
        {proxyWindowOpen && member && !isInactive && !isProspect && (() => {
          const inGoodStanding = member.current_standing === "Active" && !duesExpired;
          return (
            <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="shrink-0"><Vote className="h-8 w-8 text-amber-600" /></div>
              <div className="flex-1 space-y-1">
                <h3 className="text-base font-bold text-amber-950 dark:text-amber-100">
                  EAA Chapter 84 — Changes to Bylaws: Voting Proxy Form
                </h3>
                <p className="text-sm text-amber-900 dark:text-amber-200">
                  If you will not be available in person to vote on the bylaw change at the June 2026 chapter meeting, please consider signing the proxy vote form.
                </p>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                  Proxy form available through July 1, 2026.{proxySigned ? " ✅ Proxy signed." : ""}
                </p>
                {!inGoodStanding && (
                  <p className="text-xs font-medium text-amber-900 dark:text-amber-200 pt-1">
                    Your 2026 chapter dues must be paid to participate in the Bylaws Vote.
                  </p>
                )}
              </div>
              {inGoodStanding ? (
                <Link to="/proxy-vote">
                  <Button className="bg-amber-600 hover:bg-amber-700 text-white min-h-[44px] whitespace-nowrap">
                    {proxySigned ? "View / Manage Proxy" : "Open Proxy Form →"}
                  </Button>
                </Link>
              ) : (
                <Button disabled className="bg-amber-600 text-white min-h-[44px] whitespace-nowrap opacity-50 cursor-not-allowed">
                  Open Proxy Form →
                </Button>
              )}
            </div>
          );
        })()}

        {/* Member Services */}
        <Card className={isRestricted ? "opacity-60 relative" : ""}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Member Services</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {isRestricted ? (
              <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-3 text-sm text-muted-foreground">
                <Shield className="h-4 w-4 shrink-0" />
                <span>Renew your membership to access chapter services and resources.</span>
              </div>
            ) : (
              <>
                <AdminLink to="/members" icon={Users} label={`Member Directory${directoryCount > 0 ? ` (${directoryCount})` : ""}`} />
                <AdminLink to="/resources" icon={BookMarked} label="Resources" badge="New" />
                <AdminLink 
                  to={impersonateKeyId ? `/member-volunteering?viewAs=${impersonateKeyId}` : "/member-volunteering"} 
                  icon={HandHelping} 
                  label={`Chapter Volunteering Opportunities${activeVolCount > 0 ? ` (${activeVolCount})` : ""}`} 
                />
                <AdminLink to="/classifieds" icon={Tag} label={`Classifieds${activeClassifiedsCount > 0 ? ` (${activeClassifiedsCount})` : ""}`} />
                <AdminLink to="/hangar-talk" icon={MessageSquare} label={`Hangar Talk${activeHangarTalkCount > 0 ? ` (${activeHangarTalkCount})` : ""}`} />
                <AdminLink to="/briefing-room" icon={Newspaper} label={`Briefing Room${unseenBriefingCount > 0 ? ` (${unseenBriefingCount})` : ""}`} />
                <AdminLink to="/newsletters" icon={FileText} label={`Newsletter Archive${newsletterCount > 0 ? ` (${newsletterCount})` : ""}`} />

                
              </>
            )}
          </CardContent>
        </Card>

        {/* Officer Services */}
        {viewIsOfficerOrAbove && !isRestricted && (
          <Card className="border-accent/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-accent" />
                Officer Services
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground px-1">Chapter Operations</p>
                <AdminLink to="/dues-payment" icon={CircleDollarSign} label={`Membership Dues${unexportedDuesCount > 0 ? ` (${unexportedDuesCount})` : ""}`} />
                <AdminLink to="/volunteering-opportunities" icon={HandHelping} label="Chapter Volunteering" />
                <AdminLink to="/newsletters-admin" icon={Newspaper} label="Newsletters" />
                <AdminLink to="/email-lists" icon={Mail} label="Email List Builder" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground px-1">New Members</p>
                <AdminLink to="/new-member-applications" icon={UserPlus} label={`Applications${pendingAppCount > 0 ? ` (${pendingAppCount})` : ""}`} />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground px-1">Insights</p>
                <AdminLink to="/membership-stats" icon={BarChart3} label="Membership Statistics" />
                <AdminLink to="/member-engagement" icon={Activity} label="Member Engagement" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground px-1">Labs</p>
                <AdminLink to="/flyboard" icon={Plane} label="Flyboard" badge="Officer preview" />
              </div>
              <Collapsible defaultOpen={false} className="space-y-1">
                <CollapsibleTrigger asChild>
                  <Button variant="outline" className="group w-full justify-between border-[0.5px] bg-muted/50 px-[11px] min-h-[44px] text-sm font-semibold text-foreground hover:bg-muted hover:text-foreground">
                    <span className="flex items-center gap-2.5">
                      <Archive aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                      Archive
                    </span>
                    <ChevronRight aria-hidden="true" className="h-4 w-4 text-muted-foreground group-data-[state=open]:rotate-90" />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-1">
                <button
                  type="button"
                  onClick={() => exportProxyVoteResults().catch(() => {})}
                  className="flex items-center gap-2 w-full text-left px-3 py-2.5 rounded-md hover:bg-muted/60 transition-colors min-h-[44px] text-sm"
                >
                  <ClipboardList className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="flex-1">2026 Bylaws Proxy Vote Results{proxyVoteSignCount > 0 ? ` (${proxyVoteSignCount})` : ""}</span>
                  <Download className="h-4 w-4 text-muted-foreground" />
                </button>
                <AdminLink to="/survey-results" icon={ClipboardList} label={`2026 New Member Survey${surveyResponseCount > 0 ? ` (${surveyResponseCount})` : ""}`} />
                <AdminLink to="/membership-badges" icon={BadgeCheck} label="2026 Membership Badges" />
                <AdminLink to="/buddy-program" icon={Heart} label="Buddy Program (Retired)" />
                </CollapsibleContent>
              </Collapsible>
            </CardContent>
          </Card>
        )}

        {/* Admin tools */}
        {viewIsAdmin && !isRestricted && (
          <Card className="border-secondary/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Shield className="h-4 w-4 text-secondary" />
                Admin Tools
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <AdminLink to="/import" icon={Upload} label="Import Roster" />
              <AdminLink to="/imports" icon={FileText} label="Import History" />
              <AdminLink to="/export" icon={Download} label="Export Data" />
              <AdminLink to="/site-config" icon={Settings} label="Website Configuration" />
              <AdminLink to="/user-roles" icon={UserCog} label="User Roles" />
            </CardContent>
          </Card>
        )}

        <p className="text-center text-xs text-muted-foreground pt-4">v{appVersion}</p>
      </div>

      {/* Floating debug button */}
      {isAdmin && (
        <Dialog open={debugOpen} onOpenChange={setDebugOpen}>
          <Button
            onClick={() => setDebugOpen(true)}
            size="icon"
            className="fixed bottom-6 right-6 h-12 w-12 rounded-full shadow-lg bg-accent text-accent-foreground hover:bg-accent/90 z-50"
          >
            <Bug className="h-5 w-5" />
          </Button>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Bug className="h-4 w-4" />
                View as Member
              </DialogTitle>
            </DialogHeader>
            <Select
              value={impersonateKeyId ?? ""}
              onValueChange={(val) => {
                setImpersonateKeyId(val || null);
                setDebugOpen(false);
              }}
            >
              <SelectTrigger className="h-10 text-sm">
                <SelectValue placeholder="Select a member..." />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {allMembers?.map((m) => (
                  <SelectItem key={m.key_id} value={String(m.key_id)}>
                    {m.last_name}, {m.first_name} — EAA #{m.eaa_number}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isImpersonating && (
              <Button
                variant="outline"
                onClick={() => {
                  setImpersonateKeyId(null);
                  setDebugOpen(false);
                }}
                className="w-full"
              >
                <X className="h-4 w-4 mr-2" /> Reset to My View
              </Button>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}


function AdminLink({ to, icon: Icon, label, badge }: { to: string; icon: typeof Users; label: string; badge?: string }) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-muted min-h-[44px]"
    >
      <span className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 text-muted-foreground" />
        {label}
        {badge && (
          <Badge className="ml-1.5 h-5 px-1.5 text-[10px] font-semibold uppercase tracking-wide bg-accent text-accent-foreground hover:bg-accent">
            {badge}
          </Badge>
        )}
      </span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}
