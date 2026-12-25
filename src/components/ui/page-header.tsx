import * as React from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("flex flex-wrap items-center justify-between gap-3 pb-5", className)}
    >
      <div className="min-w-0">
        <h1 className="admin-page-title">{title}</h1>
        {subtitle ? (
          <p className="mt-1 font-ui text-sm text-content-soft">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}
