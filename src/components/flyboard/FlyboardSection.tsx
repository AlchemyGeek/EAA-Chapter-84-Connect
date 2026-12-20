import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FlyboardSection({ label, heading, actions, children, accent = false, bodyClassName }: {
  label: string;
  heading: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  accent?: boolean;
  bodyClassName?: string;
}) {
  return <section aria-label={label} className={cn("min-w-0 rounded-lg border-[0.5px] bg-card text-card-foreground", accent && "border-secondary/50")}>
    <header className={cn("flex flex-wrap items-center justify-between gap-3 rounded-t-lg border-b-[0.5px] bg-muted/60 px-4 py-3 sm:px-5", accent && "border-secondary/30 bg-secondary/10")}>
      <div className="min-w-0 flex-1 basis-48">{heading}</div>
      {actions && <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </header>
    <div className={cn("space-y-4 px-4 py-5 sm:px-5", bodyClassName)}>{children}</div>
  </section>;
}