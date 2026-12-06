import Link from "next/link";
import type { ProfileListItem } from "@/lib/data/profiles";
import { UserAvatar } from "./user-avatar";

export function UserList({ users, action }: { users: ProfileListItem[]; action?: (user: ProfileListItem) => React.ReactNode }) {
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {users.map((u) => (
        <li key={u.id} className="flex items-center gap-3 p-3">
          <Link href={`/users/${u.username}`} className="flex min-w-0 flex-1 items-center gap-3">
            <UserAvatar user={u} className="size-10" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{u.display_name}</p>
              <p className="truncate text-xs text-muted-foreground">@{u.username}</p>
              {u.bio && <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{u.bio}</p>}
            </div>
          </Link>
          {action?.(u)}
        </li>
      ))}
    </ul>
  );
}
