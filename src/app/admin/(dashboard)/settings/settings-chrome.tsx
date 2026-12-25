"use client";

import { useTranslation } from "@/components/providers/language-provider";

export function SettingsChrome() {
  const t = useTranslation();

  return (
    <div className="border-b border-rule pb-4">
      <span className="label" lang="en">
        System Management
      </span>
      <h1 className="admin-page-title text-content mt-1">
        {t("admin.settingsPage.heading")}
      </h1>
    </div>
  );
}
