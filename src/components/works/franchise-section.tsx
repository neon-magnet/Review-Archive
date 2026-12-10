import Link from "next/link";
import { BookOpenText, GitFork } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/layout/page-header";
import { WorkCard, WorkGrid } from "@/components/works/work-card";
import type { Franchise } from "@/lib/data/franchise";
import { relationLabelFor, sortFranchiseWorks } from "@/lib/franchise";
import { categoryLabel, type CategoryInfo } from "@/lib/constants";

/**
 * 作品ページの「シリーズ・メディアミックス」セクション。
 * 直接つながる作品には「原作」「アニメ化」などの関係名を、離れた作品には「シリーズ作品」を表示する。
 */
export function FranchiseSection({ workId, franchise, categories }: { workId: string; franchise: Franchise; categories: CategoryInfo[] }) {
  const others = sortFranchiseWorks(
    franchise.works.filter((w) => w.id !== workId),
    categories.map((c) => c.code),
  );
  if (others.length === 0) return null;
  const byId = new Map(franchise.works.map((w) => [w.id, w]));
  const direct = new Map(
    franchise.relations
      .filter((r) => r.from_work_id === workId || r.to_work_id === workId)
      .map((r) => [r.from_work_id === workId ? r.to_work_id : r.from_work_id, r]),
  );

  // 「この作品の続きはどこから」「この作品は原作のどこまで」の案内（メディア化の関係に限る）
  const guides = [...direct.values()]
    .filter((r) => r.type === "adaptation" && (r.coverage || r.continuation))
    .map((r) => {
      const isAdaptation = r.from_work_id === workId;
      const adaptation = byId.get(r.from_work_id);
      const source = byId.get(r.to_work_id);
      return { r, isAdaptation, adaptation, source };
    });

  return (
    <section data-testid="franchise-section">
      <SectionHeader
        title="シリーズ・メディアミックス"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href={`/works/${workId}/franchise`}>
              <GitFork />
              関係図と評価の比較
            </Link>
          </Button>
        }
      />
      {guides.length > 0 && (
        <ul className="mb-4 space-y-2" aria-label="原作との対応">
          {guides.map(({ r, isAdaptation, adaptation, source }) => (
            <li key={r.id} className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm" data-testid="continuation-guide">
              <BookOpenText className="mt-0.5 size-4 shrink-0 text-primary" />
              <p>
                {isAdaptation ? (
                  <>
                    この作品は
                    <Link href={`/works/${source?.id}`} className="mx-1 font-medium text-primary hover:underline">
                      {source?.title}
                    </Link>
                    （{categoryLabel(source?.category ?? "", categories)}）が原作です。
                  </>
                ) : (
                  <>
                    <Link href={`/works/${adaptation?.id}`} className="mr-1 font-medium text-primary hover:underline">
                      {adaptation?.title}
                    </Link>
                    （{categoryLabel(adaptation?.category ?? "", categories)}）:
                  </>
                )}
                {r.coverage && <span className="ml-1">{r.coverage}。</span>}
                {r.continuation && <strong className="ml-1 font-semibold">{r.continuation}</strong>}
              </p>
            </li>
          ))}
        </ul>
      )}
      <WorkGrid>
        {others.map((w) => {
          const rel = direct.get(w.id);
          return (
            <WorkCard
              key={w.id}
              work={w}
              footer={
                <Badge variant={rel ? "secondary" : "outline"} className="w-fit">
                  {rel ? relationLabelFor(rel, workId, w.category) : "シリーズ作品"}
                </Badge>
              }
            />
          );
        })}
      </WorkGrid>
    </section>
  );
}
