import { Award, CalendarCheck, CalendarDays, Compass, Feather, Flag, Globe2, Handshake, House, Layers, Leaf, Map, MapPin, Mountain, MountainSnow, PenLine, Ruler, Sailboat, Signpost, Snowflake, Sprout, Stamp, Sunrise, Tent, Users, Utensils, Waves, type LucideIcon } from "lucide-react";
import { stitching, type FlyboardPatch } from "@/lib/flyboard/patches";
import { cn } from "@/lib/utils";

const EMBLEMS: Record<string, LucideIcon> = {
  pin: MapPin, pen: PenLine, sailboat: Sailboat, mountain: Mountain, waves: Waves, signpost: Signpost, sprout: Sprout, "mountain-snow": MountainSnow, flag: Flag, sunrise: Sunrise, utensils: Utensils, ruler: Ruler, leaf: Leaf, snowflake: Snowflake, "calendar-check": CalendarCheck, handshake: Handshake, users: Users, map: Map, layers: Layers, compass: Compass, stamp: Stamp, house: House, "calendar-days": CalendarDays, tent: Tent, feather: Feather, globe: Globe2,
};
const COLORS = new Set(["sky", "forest", "sunset", "berry", "sand", "slate", "sea", "rust"]);
const THREAD = { plain: "hsl(var(--patch-thread))", silver: "hsl(var(--patch-silver))", gold: "hsl(var(--patch-gold))" };

/** The patch artwork alone: stitched and coloured once earned, a chalk outline before. */
export function PatchEmblem({ patch, className }: { patch: Pick<FlyboardPatch, "emblem" | "color" | "tier">; className?: string }) {
  const Emblem = EMBLEMS[patch.emblem] ?? Award;
  const stitch = stitching(patch.tier);
  const fill = `hsl(var(--patch-${COLORS.has(patch.color) ? patch.color : "slate"}))`;
  return <svg viewBox="0 0 96 96" aria-hidden="true" className={cn("h-20 w-20 shrink-0", className)}>
    {stitch !== "outline" ? <>
      <circle cx="48" cy="48" r="45" fill={fill} />
      <circle cx="48" cy="48" r="38.5" fill="none" stroke={THREAD[stitch]} strokeWidth={stitch === "plain" ? 2 : 3} strokeDasharray="5 4" strokeLinecap="round" />
      <Emblem x="30" y="30" width="36" height="36" stroke="hsl(var(--patch-thread))" strokeWidth={2} />
    </> : <>
      <circle cx="48" cy="48" r="44" fill="none" className="stroke-muted-foreground" strokeWidth="1.5" strokeDasharray="3 5" strokeLinecap="round" />
      <Emblem x="30" y="30" width="36" height="36" className="stroke-muted-foreground" strokeWidth={1.25} opacity={0.6} />
    </>}
  </svg>;
}
