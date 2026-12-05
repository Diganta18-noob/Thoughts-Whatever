"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Activity,
  FileText,
  User,
  Shield,
  Database,
  Tag,
  FolderTree,
  RefreshCw,
  Clock,
  Filter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";

export interface ActivityItem {
  id: string;
  type: string;
  summary: string;
  entityType?: string | null;
  entityId?: string | null;
  actorEmail?: string | null;
  actorName?: string | null;
  createdAt: string;
  metadata?: any;
}

export function ActivityFeedPage({ initial }: { initial?: { activities: ActivityItem[]; totalPages: number } }) {
  const [activities, setActivities] = useState<ActivityItem[]>(initial?.activities ?? []);
  const [loading, setLoading] = useState(!initial);
  const usedInitial = useRef(Boolean(initial));
  const [filterType, setFilterType] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initial?.totalPages ?? 1);

  const fetchActivities = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterType !== "all") params.set("type", filterType);
      params.set("page", page.toString());
      params.set("limit", "25");

      const res = await fetch(`/api/admin/activity?${params.toString()}`);
      const data = await res.json();
      if (data.ok) {
        setActivities(data.activities);
        setTotalPages(data.pagination.totalPages || 1);
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [filterType, page]);

  useEffect(() => {
    // First render already has page 1 from the server.
    if (usedInitial.current) {
      usedInitial.current = false;
      return;
    }
    fetchActivities();
  }, [fetchActivities]);

  const getActivityIcon = (type: string) => {
    if (type.startsWith("piece.") || type.startsWith("article.")) return FileText;
    if (type.startsWith("user.") || type.startsWith("team.")) return User;
    if (type.startsWith("security.") || type.startsWith("admin.login")) return Shield;
    if (type.startsWith("system.") || type.startsWith("backup.")) return Database;
    if (type.startsWith("series.")) return FolderTree;
    if (type.startsWith("tag.") || type.startsWith("author.")) return Tag;
    return Activity;
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="admin-page-title text-content">
              Real-Time Activity Feed
            </h1>
            <span className="flex items-center gap-1.5 rounded bg-success/10 px-2 py-0.5 font-mono text-xs font-semibold text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
              LIVE
            </span>
          </div>
          <p className="mt-1 font-sans text-xs text-content-soft">
            Chronological audit of editorial publishing, database actions, role changes, and system events.
          </p>
        </div>

        <Button variant="secondary" size="sm"
          onClick={fetchActivities}
          disabled={loading}
          className="hover:text-accent"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: "all", label: "All Activities" },
            { id: "piece", label: "Articles" },
            { id: "user", label: "Users & Team" },
            { id: "system", label: "System & Ops" },
            { id: "security", label: "Security" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilterType(tab.id);
                setPage(1);
              }}
              className={cn(
                "rounded-sm px-3 py-1 font-sans text-xs transition",
                filterType === tab.id
                  ? "bg-accent/10 font-semibold text-accent"
                  : "text-content-soft hover:text-content"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Timeline */}
      <div className="rounded-card border border-rule bg-surface-raised p-6">
        {loading ? (
          <div className="py-16 text-center font-sans text-xs text-content-faint">
            Loading activity stream...
          </div>
        ) : activities.length === 0 ? (
          <div className="py-16 text-center font-sans text-xs text-content-faint">
            No activities recorded in this category.
          </div>
        ) : (
          <div className="relative border-l border-rule/80 pl-6 ml-3 space-y-6">
            {activities.map((act) => {
              const Icon = getActivityIcon(act.type);
              return (
                <div key={act.id} className="relative group">
                  {/* Timeline bullet */}
                  <div className="absolute -left-[31px] top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-rule bg-surface-raised text-content-soft group-hover:border-accent group-hover:text-accent transition">
                    <Icon className="h-2.5 w-2.5" />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                    <div className="min-w-0">
                      <p className="font-sans text-xs font-semibold text-content leading-snug">
                        {act.summary}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 font-sans text-xs text-content-soft">
                        <span>
                          by{" "}
                          <strong className="font-medium text-content">
                            {act.actorName || act.actorEmail || "System Automation"}
                          </strong>
                        </span>
                        {act.entityType && (
                          <>
                            <span className="text-rule">•</span>
                            <span className="font-ui text-xs text-content-faint font-medium">
                              {act.entityType}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <span className="shrink-0 font-mono text-xs text-content-faint">
                      {new Date(act.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-8 flex items-center justify-between border-t border-rule pt-4 text-xs font-sans">
            <Button variant="secondary" size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              Previous
            </Button>
            <span className="font-mono text-content-faint">
              Page {page} of {totalPages}
            </span>
            <Button variant="secondary" size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
