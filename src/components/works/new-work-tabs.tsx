"use client";

import { useState } from "react";
import { Globe, PencilLine } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CategoryInfo } from "@/lib/constants";
import type { Genre } from "@/lib/data/types";
import { ExternalImport } from "./external-import";
import { WorkForm } from "./work-form";

export function NewWorkTabs({ categories, genres, userId }: { categories: CategoryInfo[]; genres: Genre[]; userId: string }) {
  const [tab, setTab] = useState<"external" | "manual">("external");
  const tabs = [
    { key: "external" as const, label: "外部データベースから取り込む", icon: Globe },
    { key: "manual" as const, label: "手動で登録する", icon: PencilLine },
  ];
  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="登録方法" className="flex gap-1 border-b">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            type="button"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium",
              tab === t.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <t.icon className="size-4" />
            {t.label}
          </button>
        ))}
      </div>
      {tab === "external" ? (
        <ExternalImport categories={categories} onManual={() => setTab("manual")} />
      ) : (
        <WorkForm workId={null} categories={categories} genres={genres} userId={userId} />
      )}
    </div>
  );
}
