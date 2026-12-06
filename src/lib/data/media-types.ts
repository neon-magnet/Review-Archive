import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_MEDIA_TYPES, type MediaTypeInfo } from "@/lib/constants";

/** 有効なジャンル一覧（DB が正。取得できない場合は既定値） */
export const getMediaTypes = cache(async (): Promise<MediaTypeInfo[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("media_types")
    .select("code, name, name_en, progress_unit")
    .eq("is_active", true)
    .order("sort_order");
  if (error || !data?.length) return [...DEFAULT_MEDIA_TYPES];
  return data;
});
