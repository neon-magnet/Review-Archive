import { redirect } from "next/navigation";
import { requireUser } from "@/lib/data/auth";

export default async function MyProfilePage() {
  const user = await requireUser("/profile");
  redirect(`/users/${user.profile.username}`);
}
