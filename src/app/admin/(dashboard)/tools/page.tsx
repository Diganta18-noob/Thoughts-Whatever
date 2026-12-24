import Link from "next/link";
import { ADMIN_TOOL_GROUPS } from "@/lib/admin-nav";
import { NavIcon } from "@/components/admin/nav-icon";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "All tools" };

/** Every admin page in one place — the sidebar only shows the everyday ones. */
export default function ToolsPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="All tools" subtitle="Everything in the Editor's Room. Press Ctrl K to jump to any of these." />
      {ADMIN_TOOL_GROUPS.filter((g) => g.items.length).map((group) => (
        <section key={group.name} aria-labelledby={`tools-${group.name}`} className="space-y-3">
          <h2 id={`tools-${group.name}`} className="font-ui text-sm font-semibold text-content-soft">{group.name}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex items-center gap-3 rounded-card border border-rule bg-surface-raised px-4 py-3 font-ui text-sm text-content transition-colors hover:border-accent/40 hover:text-accent"
                >
                  <NavIcon name={item.icon} className="h-4 w-4 text-content-faint" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
