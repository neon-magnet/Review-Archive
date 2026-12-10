"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Reply, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CommentWithAuthor } from "@/lib/data/types";
import { formatRelativeTime } from "@/lib/utils";
import { commentFormSchema, type CommentFormValues } from "@/lib/validations/review";
import { addComment, deleteComment, updateComment } from "@/app/actions/reviews";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/users/user-avatar";
import { ReportButton } from "./report-button";

function CommentForm({
  onSubmit,
  defaultValue = "",
  submitLabel,
  label,
  onCancel,
  autoFocus,
}: {
  onSubmit: (values: CommentFormValues) => Promise<boolean>;
  defaultValue?: string;
  submitLabel: string;
  label: string;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CommentFormValues>({ resolver: zodResolver(commentFormSchema), defaultValues: { body: defaultValue } });

  return (
    <form
      onSubmit={handleSubmit(async (values) => {
        if (await onSubmit(values)) reset({ body: "" });
      })}
      className="space-y-2"
      noValidate
    >
      <Textarea placeholder={label} aria-label={label} rows={3} aria-invalid={!!errors.body} autoFocus={autoFocus} {...register("body")} />
      {errors.body && <p className="text-xs text-destructive">{errors.body.message}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isSubmitting}>
          {isSubmitting ? "送信中…" : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            キャンセル
          </Button>
        )}
      </div>
    </form>
  );
}

function CommentItem({
  comment,
  reviewId,
  reviewAuthorId,
  viewerId,
  isReply,
}: {
  comment: CommentWithAuthor;
  reviewId: string;
  reviewAuthorId: string;
  viewerId: string | null;
  isReply?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"view" | "edit" | "reply">("view");
  const [deleting, startDelete] = useTransition();
  const isAuthor = viewerId === comment.user_id;
  const canDelete = isAuthor || viewerId === reviewAuthorId;
  const edited = new Date(comment.updated_at).getTime() - new Date(comment.created_at).getTime() > 60_000;

  return (
    <li id={`comment-${comment.id}`} className="space-y-3" data-testid="comment">
      <div className="flex gap-3 rounded-lg border bg-card p-3">
        <Link href={`/users/${comment.author.username}`} className="shrink-0">
          <UserAvatar user={comment.author} className="size-8" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Link href={`/users/${comment.author.username}`} className="font-medium hover:text-primary">
              {comment.author.display_name}
            </Link>
            <time dateTime={comment.created_at} className="text-xs text-muted-foreground">
              {formatRelativeTime(comment.created_at)}
              {edited && "（編集済み）"}
            </time>
            <div className="ml-auto flex items-center">
              {viewerId && !isReply && (
                <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="返信" onClick={() => setMode("reply")}>
                  <Reply />
                </Button>
              )}
              {isAuthor && (
                <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="コメントを編集" onClick={() => setMode("edit")}>
                  <Pencil />
                </Button>
              )}
              {canDelete && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label="コメントを削除"
                  disabled={deleting}
                  onClick={() =>
                    startDelete(async () => {
                      if (!window.confirm("このコメントを削除しますか？（返信も削除されます）")) return;
                      const res = await deleteComment(comment.id);
                      if (!res.ok) toast.error(res.error);
                      else router.refresh();
                    })
                  }
                >
                  <Trash2 />
                </Button>
              )}
              {viewerId && !isAuthor && <ReportButton targetType="comment" targetId={comment.id} iconOnly />}
            </div>
          </div>
          {mode === "edit" ? (
            <div className="mt-2">
              <CommentForm
                label="コメントを編集"
                submitLabel="更新する"
                defaultValue={comment.body}
                autoFocus
                onCancel={() => setMode("view")}
                onSubmit={async (values) => {
                  const res = await updateComment(comment.id, values);
                  if (!res.ok) {
                    toast.error(res.error);
                    return false;
                  }
                  setMode("view");
                  router.refresh();
                  return true;
                }}
              />
            </div>
          ) : (
            <p className="mt-1 text-sm whitespace-pre-wrap break-words">{comment.body}</p>
          )}
        </div>
      </div>
      {(comment.replies.length > 0 || mode === "reply") && (
        <ul className="ml-8 space-y-3 border-l pl-4">
          {comment.replies.map((r) => (
            <CommentItem key={r.id} comment={r} reviewId={reviewId} reviewAuthorId={reviewAuthorId} viewerId={viewerId} isReply />
          ))}
          {mode === "reply" && (
            <li>
              <CommentForm
                label={`${comment.author.display_name} さんに返信`}
                submitLabel="返信する"
                autoFocus
                onCancel={() => setMode("view")}
                onSubmit={async (values) => {
                  const res = await addComment(reviewId, values, comment.id);
                  if (!res.ok) {
                    toast.error(res.error);
                    return false;
                  }
                  setMode("view");
                  router.refresh();
                  return true;
                }}
              />
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

export function CommentSection({
  reviewId,
  reviewAuthorId,
  comments,
  viewerId,
  commentCount,
}: {
  reviewId: string;
  reviewAuthorId: string;
  comments: CommentWithAuthor[];
  viewerId: string | null;
  commentCount: number;
}) {
  const router = useRouter();
  return (
    <section id="comments" className="space-y-4" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="text-lg font-semibold">
        コメント <span className="text-muted-foreground">{commentCount}</span>
      </h2>

      {comments.length === 0 && <p className="text-sm text-muted-foreground">まだコメントはありません。</p>}
      <ul className="space-y-3">
        {comments.map((c) => (
          <CommentItem key={c.id} comment={c} reviewId={reviewId} reviewAuthorId={reviewAuthorId} viewerId={viewerId} />
        ))}
      </ul>

      {viewerId ? (
        <CommentForm
          label="コメント"
          submitLabel="コメントする"
          onSubmit={async (values) => {
            const res = await addComment(reviewId, values);
            if (!res.ok) {
              toast.error(res.error);
              return false;
            }
            router.refresh();
            return true;
          }}
        />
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
