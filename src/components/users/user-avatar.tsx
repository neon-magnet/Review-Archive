import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export function UserAvatar({
  user,
  className,
}: {
  user: { display_name: string; avatar_url: string | null };
  className?: string;
}) {
  return (
    <Avatar className={className}>
      {user.avatar_url && <AvatarImage src={user.avatar_url} alt="" />}
      <AvatarFallback className={cn("bg-primary/20 text-xs font-semibold text-primary")}>
        {user.display_name.slice(0, 1).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}
