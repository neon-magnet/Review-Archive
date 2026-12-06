import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, "半角英小文字・数字・_ の3〜20文字で入力してください");

export const profileFormSchema = z.object({
  username: usernameSchema,
  display_name: z.string().trim().min(1, "表示名を入力してください").max(50, "50文字以内で入力してください"),
  bio: z.string().trim().max(500, "500文字以内で入力してください"),
  website: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || /^https?:\/\/\S+$/.test(v), "http(s) から始まる URL を入力してください"),
  avatar_url: z.string().trim().max(1000),
  is_library_public: z.boolean(),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
