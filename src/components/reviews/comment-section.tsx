"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CommentWithAuthor } from "@/lib/data/types";
import { formatRelativeTime } from "@/lib/utils";
import { commentFormSchema, type CommentFormValues } from "@/lib/validations/review";
import { addComment, deleteComment } from "@/app/actions/reviews";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/users/user-avatar";

export function CommentSection({
  reviewId,
  reviewAuthorId,
  comments,
  viewerId,
}: {
  reviewId: string;
  reviewAuthorId: string;
  comments: CommentWithAuthor[];
  viewerId: string | null;
}) {
  const router = useRouter();
  const [deleting, startDelete] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CommentFormValues>({ resolver: zodResolver(commentFormSchema), defaultValues: { body: "" } });

  const onSubmit = handleSubmit(async (values) => {
    const res = await addComment(reviewId, values);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    reset();
    router.refresh();
  });

  return (
    <section id="comments" className="space-y-4" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="text-lg font-semibold">
        コメント <span className="text-muted-foreground">{comments.length}</span>
      </h2>

      {comments.length === 0 && <p className="text-sm text-muted-foreground">まだコメントはありません。</p>}
      <ul className="space-y-3">
        {comments.map((c) => (
          <li key={c.id} className="flex gap-3 rounded-lg border bg-card p-3" data-testid="comment">
            <Link href={`/users/${c.author.username}`} className="shrink-0">
              <UserAvatar user={c.author} className="size-8" />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm">
                <Link href={`/users/${c.author.username}`} className="font-medium hover:text-primary">
                  {c.author.display_name}
                </Link>
                <time dateTime={c.created_at} className="text-xs text-muted-foreground">
                  {formatRelativeTime(c.created_at)}
                </time>
                {(viewerId === c.user_id || viewerId === reviewAuthorId) && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="ml-auto text-muted-foreground"
                    aria-label="コメントを削除"
                    disabled={deleting}
                    onClick={() =>
                      startDelete(async () => {
                        if (!window.confirm("このコメントを削除しますか？")) return;
                        const res = await deleteComment(c.id);
                        if (!res.ok) toast.error(res.error);
                        else router.refresh();
                      })
                    }
                  >
                    <Trash2 />
                  </Button>
                )}
              </div>
              <p className="mt-1 text-sm whitespace-pre-wrap">{c.body}</p>
            </div>
          </li>
        ))}
      </ul>

      {viewerId ? (
        <form onSubmit={onSubmit} className="space-y-2" noValidate>
          <Textarea
            placeholder="コメントを書く"
            aria-label="コメント"
            rows={3}
            aria-invalid={!!errors.body}
            {...register("body")}
          />
          {errors.body && <p className="text-xs text-destructive">{errors.body.message}</p>}
          <Button type="submit" size="sm" disabled={isSubmitting}>
            {isSubmitting ? "送信中…" : "コメントする"}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">
          <Link href={`/login?next=/reviews/${reviewId}`} className="text-primary hover:underline">
            ログイン
          </Link>
          するとコメントできます。
        </p>
      )}
    </section>
  );
}
