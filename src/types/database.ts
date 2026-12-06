
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "creators": {
                  Row: {
                    "created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"follower_id": string,"following_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"follower_id": string,"following_id": string
                  }
                  Update: {
                    "created_at"?: string,"follower_id"?: string,"following_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_following_id_fkey"
      columns: ["following_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"library_entries": {
                  Row: {
                    "created_at": string,"finished_on": string | null,"is_favorite": boolean,"note": string | null,"progress": number | null,"started_on": string | null,"status": Database["public"]['Enums']["library_status"],"updated_at": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"finished_on"?: string | null,"is_favorite"?: boolean,"note"?: string | null,"progress"?: number | null,"started_on"?: string | null,"status"?: Database["public"]['Enums']["library_status"],"updated_at"?: string,"user_id": string,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"finished_on"?: string | null,"is_favorite"?: boolean,"note"?: string | null,"progress"?: number | null,"started_on"?: string | null,"status"?: Database["public"]['Enums']["library_status"],"updated_at"?: string,"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "library_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "library_entries_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "library_entries_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works_with_stats"
      referencedColumns: ["id"]
    }
                  ]
                },"media_types": {
                  Row: {
                    "code": string,"is_active": boolean,"name": string,"name_en": string,"progress_unit": string | null,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_active"?: boolean,"name": string,"name_en": string,"progress_unit"?: string | null,"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"is_active"?: boolean,"name"?: string,"name_en"?: string,"progress_unit"?: string | null,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string,"comment_id": string | null,"created_at": string,"id": string,"is_read": boolean,"recipient_id": string,"review_id": string | null,"type": Database["public"]['Enums']["notification_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"is_read"?: boolean,"recipient_id": string,"review_id"?: string | null,"type": Database["public"]['Enums']["notification_type"]
                  }
                  Update: {
                    "actor_id"?: string,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"is_read"?: boolean,"recipient_id"?: string,"review_id"?: string | null,"type"?: Database["public"]['Enums']["notification_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "review_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"bio": string | null,"created_at": string,"display_name": string,"id": string,"is_library_public": boolean,"role": Database["public"]['Enums']["user_role"],"updated_at": string,"username": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name": string,"id": string,"is_library_public"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username": string,"website"?: string | null
                  }
                  Update: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"is_library_public"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username"?: string,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"review_comments": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"review_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"review_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"review_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_comments_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_likes": {
                  Row: {
                    "created_at": string,"review_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"review_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"review_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_likes_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "body": string,"created_at": string,"has_spoilers": boolean,"id": string,"rating": number,"title": string | null,"updated_at": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"has_spoilers"?: boolean,"id"?: string,"rating": number,"title"?: string | null,"updated_at"?: string,"user_id": string,"work_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"has_spoilers"?: boolean,"id"?: string,"rating"?: number,"title"?: string | null,"updated_at"?: string,"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works_with_stats"
      referencedColumns: ["id"]
    }
                  ]
                },"tags": {
                  Row: {
                    "created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"work_creators": {
                  Row: {
                    "creator_id": string,"role": string,"sort_order": number,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creator_id": string,"role": string,"sort_order"?: number,"work_id": string
                  }
                  Update: {
                    "creator_id"?: string,"role"?: string,"sort_order"?: number,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_creators_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creators"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_creators_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_creators_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works_with_stats"
      referencedColumns: ["id"]
    }
                  ]
                },"work_stats": {
                  Row: {
                    "favorite_count": number,"library_count": number,"rating_avg": number | null,"rating_sum": number,"review_count": number,"updated_at": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "favorite_count"?: number,"library_count"?: number,"rating_avg"?: number | null,"rating_sum"?: number,"review_count"?: number,"updated_at"?: string,"work_id": string
                  }
                  Update: {
                    "favorite_count"?: number,"library_count"?: number,"rating_avg"?: number | null,"rating_sum"?: number,"review_count"?: number,"updated_at"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_stats_work_id_fkey"
      columns: ["work_id"]
isOneToOne: true
      referencedRelation: "works"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_stats_work_id_fkey"
      columns: ["work_id"]
isOneToOne: true
      referencedRelation: "works_with_stats"
      referencedColumns: ["id"]
    }
                  ]
                },"work_tags": {
                  Row: {
                    "tag_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "tag_id": string,"work_id": string
                  }
                  Update: {
                    "tag_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_tags_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_tags_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_tags_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works_with_stats"
      referencedColumns: ["id"]
    }
                  ]
                },"works": {
                  Row: {
                    "aliases": (string)[],"cover_url": string | null,"created_at": string,"created_by": string | null,"details": NonNullable<Json>,"external_ids": NonNullable<Json>,"id": string,"media_type": string,"release_date": string | null,"search_text": string,"status": Database["public"]['Enums']["work_status"],"synopsis": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliases"?: (string)[],"cover_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"details"?: NonNullable<Json>,"external_ids"?: NonNullable<Json>,"id"?: string,"media_type": string,"release_date"?: string | null,"search_text"?: string,"status"?: Database["public"]['Enums']["work_status"],"synopsis"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "aliases"?: (string)[],"cover_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"details"?: NonNullable<Json>,"external_ids"?: NonNullable<Json>,"id"?: string,"media_type"?: string,"release_date"?: string | null,"search_text"?: string,"status"?: Database["public"]['Enums']["work_status"],"synopsis"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "works_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "works_media_type_fkey"
      columns: ["media_type"]
isOneToOne: false
      referencedRelation: "media_types"
      referencedColumns: ["code"]
    }
                  ]
                }
          }
          Views: {
            "works_with_stats": {
                  Row: {
                    "aliases": (string)[],"cover_url": string | null,"created_at": string,"created_by": string | null,"details": NonNullable<Json>,"external_ids": NonNullable<Json>,"favorite_count": number | null,"id": string,"library_count": number | null,"media_type": string,"rating_avg": number | null,"release_date": string | null,"review_count": number | null,"search_text": string,"status": Database["public"]['Enums']["work_status"],"synopsis": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "works_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "works_media_type_fkey"
      columns: ["media_type"]
isOneToOne: false
      referencedRelation: "media_types"
      referencedColumns: ["code"]
    }
                  ]
                }
          }
          Functions: {
            "can_edit_work":
{ Args: { "p_work_id": string }; Returns: boolean
                           },
"get_popular_tags":
{ Args: { "p_limit"?: number }; Returns: {
              "id": string,"name": string,"work_count": number
            }[]
                           },
"get_rankings":
{ Args: { "p_limit"?: number,"p_media_type"?: string,"p_min_reviews"?: number,"p_since"?: string,"p_sort"?: string }; Returns: {
              "avg_rating": number,"review_count": number,"score": number,"work_id": string
            }[]
                           },
"get_rating_distribution":
{ Args: { "p_work_id": string }; Returns: {
              "count": number,"rating": number
            }[]
                           },
"get_user_stats":
{ Args: { "p_user_id": string }; Returns: Json
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"refresh_work_search_text":
{ Args: { "p_work_id": string }; Returns: undefined
                           },
"refresh_work_stats":
{ Args: { "p_work_id": string }; Returns: undefined
                           },
"save_work":
{ Args: { "p_creators"?: Json,"p_tags"?: (string)[],"p_work": Json,"p_work_id": string }; Returns: string
                           }
          }
          Enums: {
            "library_status": "planned"|"in_progress"|"completed"|"on_hold"|"dropped","notification_type": "follow"|"review_like"|"review_comment","user_role": "user"|"admin","work_status": "completed"|"ongoing"|"unknown"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "library_status": ["planned", "in_progress", "completed", "on_hold", "dropped"],"notification_type": ["follow", "review_like", "review_comment"],"user_role": ["user", "admin"],"work_status": ["completed", "ongoing", "unknown"]
          }
        }
} as const
