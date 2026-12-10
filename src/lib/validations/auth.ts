import { z } from "zod";
import { usernameSchema } from "./profile";

export const loginSchema = z.object({
  email: z.email("メールアドレスの形式が正しくありません"),
  password: z.string().min(1, "パスワードを入力してください"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const signupSchema = z
  .object({
    email: z.email("メールアドレスの形式が正しくありません"),
    username: usernameSchema,
    display_name: z.string().trim().min(1, "表示名を入力してください").max(50, "50文字以内で入力してください"),
    password: z.string().min(8, "8文字以上で入力してください").max(72, "72文字以内で入力してください"),
    password_confirm: z.string(),
  })
  .refine((v) => v.password === v.password_confirm, {
    path: ["password_confirm"],
    message: "パスワードが一致しません",
  });
export type SignupValues = z.infer<typeof signupSchema>;

export const forgotPasswordSchema = z.object({
  email: z.email("メールアドレスの形式が正しくありません"),
});
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "8文字以上で入力してください").max(72, "72文字以内で入力してください"),
    password_confirm: z.string(),
  })
  .refine((v) => v.password === v.password_confirm, {
    path: ["password_confirm"],
    message: "パスワードが一致しません",
  });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
