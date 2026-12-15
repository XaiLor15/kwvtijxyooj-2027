// Portal-style section: a plain card header (blue title over a thin rule),
// with an optional "ທັງໝົດ →" link on the right. Used across the pages so
// every block of content reads the same way.
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PortalSection({
  title,
  to,
  search,
  linkLabel = "ທັງໝົດ",
  actions,
  children,
  className,
  bodyClassName,
  flush = false,
}: {
  title: ReactNode;
  /** Route for the "ທັງໝົດ →" link. */
  to?: string;
  search?: Record<string, unknown>;
  linkLabel?: string;
  /** Extra controls next to (or instead of) the link. */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** No card around the body — for sections that hold their own cards. */
  flush?: boolean;
}) {
  return (
    <section
      className={cn(flush ? "" : "overflow-hidden rounded-lg border bg-card shadow-xs", className)}
    >
      <PortalHeading
        title={title}
        to={to}
        search={search}
        linkLabel={linkLabel}
        actions={actions}
        flush={flush}
      />
      <div className={cn(flush ? "pt-4" : "p-5 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  );
}

export function PortalHeading({
  title,
  to,
  search,
  linkLabel = "ທັງໝົດ",
  actions,
  flush = false,
}: {
  title: ReactNode;
  to?: string;
  search?: Record<string, unknown>;
  linkLabel?: string;
  actions?: ReactNode;
  flush?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-b",
        flush ? "pb-3" : "bg-card px-5 py-4 sm:px-6",
      )}
    >
      <h2 className="text-base font-bold text-primary sm:text-lg">{title}</h2>
      <div className="flex min-w-0 items-center gap-3">
        {actions}
        {to && (
          <Link
            to={to as never}
            search={search as never}
            className="inline-flex shrink-0 items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-primary"
          >
            {linkLabel} <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
