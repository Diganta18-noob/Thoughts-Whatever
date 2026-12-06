"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { initPostHog } from "@/lib/posthog-client";
import { PostHogPageViewTracker } from "@/components/analytics/page-view-tracker";

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname === "/admin" || pathname?.startsWith("/admin/");

  useEffect(() => {
    if (!isAdmin) initPostHog();
  }, [isAdmin]);

  return (
    <>
      {!isAdmin && <PostHogPageViewTracker />}
      {children}
    </>
  );
}
