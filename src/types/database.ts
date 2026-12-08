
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
            "activity_logs": {
                  Row: {
                    "created_at": string,"from_status": Database["public"]['Enums']["library_status"] | null,"id": string,"progress": number | null,"to_status": Database["public"]['Enums']["library_status"] | null,"type": Database["public"]['Enums']["activity_type"],"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"from_status"?: Database["public"]['Enums']["library_status"] | null,"id"?: string,"progress"?: number | null,"to_status"?: Database["public"]['Enums']["library_status"] | null,"type": Database["public"]['Enums']["activity_type"],"user_id": string,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"from_status"?: Database["public"]['Enums']["library_status"] | null,"id"?: string,"progress"?: number | null,"to_status"?: Database["public"]['Enums']["library_status"] | null,"type"?: Database["public"]['Enums']["activity_type"],"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_logs_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "code": string,"is_active": boolean,"name": string,"name_en": string,"progress_unit": string | null,"sort_order": number,"status_labels": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"is_active"?: boolean,"name": string,"name_en": string,"progress_unit"?: string | null,"sort_order"?: number,"status_labels"?: NonNullable<Json>
                  }
                  Update: {
                    "code"?: string,"is_active"?: boolean,"name"?: string,"name_en"?: string,"progress_unit"?: string | null,"sort_order"?: number,"status_labels"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"comments": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"parent_id": string | null,"review_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"parent_id"?: string | null,"review_id": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"parent_id"?: string | null,"review_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"creators": {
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
                },"favorites": {
                  Row: {
                    "created_at": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string,"work_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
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
                },"genres": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"library_items": {
                  Row: {
                    "completed_at": string | null,"consumption_count": number,"created_at": string,"id": string,"personal_note": string | null,"progress_current": number | null,"progress_detail": NonNullable<Json>,"progress_percent": number | null,"progress_total": number | null,"started_at": string | null,"status": Database["public"]['Enums']["library_status"],"updated_at": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"consumption_count"?: number,"created_at"?: string,"id"?: string,"personal_note"?: string | null,"progress_current"?: number | null,"progress_detail"?: NonNullable<Json>,"progress_percent"?: number | null,"progress_total"?: number | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["library_status"],"updated_at"?: string,"user_id": string,"work_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"consumption_count"?: number,"created_at"?: string,"id"?: string,"personal_note"?: string | null,"progress_current"?: number | null,"progress_detail"?: NonNullable<Json>,"progress_percent"?: number | null,"progress_total"?: number | null,"started_at"?: string | null,"status"?: Database["public"]['Enums']["library_status"],"updated_at"?: string,"user_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "library_items_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "library_items_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string | null,"body": string | null,"comment_id": string | null,"created_at": string,"id": string,"link": string | null,"read_at": string | null,"review_id": string | null,"target_id": string | null,"title": string | null,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"body"?: string | null,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"review_id"?: string | null,"target_id"?: string | null,"title"?: string | null,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"body"?: string | null,"comment_id"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"review_id"?: string | null,"target_id"?: string | null,"title"?: string | null,"type"?: Database["public"]['Enums']["notification_type"],"user_id"?: string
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
      referencedRelation: "comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"bio": string | null,"created_at": string,"display_name": string,"id": string,"is_public": boolean,"role": Database["public"]['Enums']["user_role"],"suspended_at": string | null,"suspended_reason": string | null,"updated_at": string,"username": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name": string,"id": string,"is_public"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"suspended_at"?: string | null,"suspended_reason"?: string | null,"updated_at"?: string,"username": string,"website"?: string | null
                  }
                  Update: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"is_public"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"suspended_at"?: string | null,"suspended_reason"?: string | null,"updated_at"?: string,"username"?: string,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"ranking_settings": {
                  Row: {
                    "bayes_weight": number,"high_rated_min_reviews": number,"id": number,"min_reviews": number,"new_release_days": number,"trending_days": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bayes_weight"?: number,"high_rated_min_reviews"?: number,"id"?: number,"min_reviews"?: number,"new_release_days"?: number,"trending_days"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "bayes_weight"?: number,"high_rated_min_reviews"?: number,"id"?: number,"min_reviews"?: number,"new_release_days"?: number,"trending_days"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ranking_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"id": string,"reason": string,"reporter_id": string,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"reason": string,"reporter_id": string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"reason"?: string,"reporter_id"?: string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id"?: string,"target_type"?: Database["public"]['Enums']["report_target"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_aspects": {
                  Row: {
                    "code": string,"name": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"name": string,"sort_order"?: number
                  }
                  Update: {
                    "code"?: string,"name"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"review_images": {
                  Row: {
                    "alt": string | null,"created_at": string,"id": string,"review_id": string,"sort_order": number,"storage_path": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string | null,"created_at"?: string,"id"?: string,"review_id": string,"sort_order"?: number,"storage_path": string,"user_id": string
                  }
                  Update: {
                    "alt"?: string | null,"created_at"?: string,"id"?: string,"review_id"?: string,"sort_order"?: number,"storage_path"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_images_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_images_user_id_fkey"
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
                },"review_revisions": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"is_spoiler": boolean,"overall_score": number | null,"review_id": string,"scores": NonNullable<Json>,"status": Database["public"]['Enums']["review_status"],"title": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"is_spoiler": boolean,"overall_score"?: number | null,"review_id": string,"scores"?: NonNullable<Json>,"status": Database["public"]['Enums']["review_status"],"title"?: string | null,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"is_spoiler"?: boolean,"overall_score"?: number | null,"review_id"?: string,"scores"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["review_status"],"title"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_revisions_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_revisions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_scores": {
                  Row: {
                    "aspect": string,"review_id": string,"score": number
                  }
                  ComputedFields: never
                  Insert: {
                    "aspect": string,"review_id": string,"score": number
                  }
                  Update: {
                    "aspect"?: string,"review_id"?: string,"score"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_scores_aspect_fkey"
      columns: ["aspect"]
isOneToOne: false
      referencedRelation: "review_aspects"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "review_scores_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"review_tags": {
                  Row: {
                    "review_id": string,"tag_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "review_id": string,"tag_id": string
                  }
                  Update: {
                    "review_id"?: string,"tag_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_tags_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_tags_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "body": string,"comment_count": number,"created_at": string,"id": string,"is_spoiler": boolean,"like_count": number,"overall_score": number | null,"progress_point": number | null,"published_at": string | null,"status": Database["public"]['Enums']["review_status"],"title": string | null,"updated_at": string,"user_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"comment_count"?: number,"created_at"?: string,"id"?: string,"is_spoiler"?: boolean,"like_count"?: number,"overall_score"?: number | null,"progress_point"?: number | null,"published_at"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"title"?: string | null,"updated_at"?: string,"user_id": string,"work_id": string
                  }
                  Update: {
                    "body"?: string,"comment_count"?: number,"created_at"?: string,"id"?: string,"is_spoiler"?: boolean,"like_count"?: number,"overall_score"?: number | null,"progress_point"?: number | null,"published_at"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"title"?: string | null,"updated_at"?: string,"user_id"?: string,"work_id"?: string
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
    }
                  ]
                },"tags": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"slug": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_mutes": {
                  Row: {
                    "created_at": string,"muted_id": string,"muter_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"muted_id": string,"muter_id": string
                  }
                  Update: {
                    "created_at"?: string,"muted_id"?: string,"muter_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_mutes_muted_id_fkey"
      columns: ["muted_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_mutes_muter_id_fkey"
      columns: ["muter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
    }
                  ]
                },"work_genres": {
                  Row: {
                    "genre_id": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "genre_id": string,"work_id": string
                  }
                  Update: {
                    "genre_id"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_genres_genre_id_fkey"
      columns: ["genre_id"]
isOneToOne: false
      referencedRelation: "genres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_genres_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"work_redirects": {
                  Row: {
                    "merged_at": string,"merged_by": string | null,"source_id": string,"source_title": string,"target_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "merged_at"?: string,"merged_by"?: string | null,"source_id": string,"source_title": string,"target_id": string
                  }
                  Update: {
                    "merged_at"?: string,"merged_by"?: string | null,"source_id"?: string,"source_title"?: string,"target_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_redirects_merged_by_fkey"
      columns: ["merged_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_redirects_target_id_fkey"
      columns: ["target_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"work_relations": {
                  Row: {
                    "continuation": string | null,"coverage": string | null,"created_at": string,"created_by": string | null,"from_work_id": string,"id": string,"to_work_id": string,"type": Database["public"]['Enums']["work_relation_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "continuation"?: string | null,"coverage"?: string | null,"created_at"?: string,"created_by"?: string | null,"from_work_id": string,"id"?: string,"to_work_id": string,"type": Database["public"]['Enums']["work_relation_type"],"updated_at"?: string
                  }
                  Update: {
                    "continuation"?: string | null,"coverage"?: string | null,"created_at"?: string,"created_by"?: string | null,"from_work_id"?: string,"id"?: string,"to_work_id"?: string,"type"?: Database["public"]['Enums']["work_relation_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_relations_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_relations_from_work_id_fkey"
      columns: ["from_work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_relations_to_work_id_fkey"
      columns: ["to_work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"work_revisions": {
                  Row: {
                    "action": string,"created_at": string,"editor_id": string | null,"id": string,"note": string | null,"snapshot": NonNullable<Json>,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"editor_id"?: string | null,"id"?: string,"note"?: string | null,"snapshot": NonNullable<Json>,"work_id": string
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"editor_id"?: string | null,"id"?: string,"note"?: string | null,"snapshot"?: NonNullable<Json>,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_revisions_editor_id_fkey"
      columns: ["editor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "work_revisions_work_id_fkey"
      columns: ["work_id"]
isOneToOne: false
      referencedRelation: "works"
      referencedColumns: ["id"]
    }
                  ]
                },"work_stats": {
                  Row: {
                    "completed_count": number,"favorite_count": number,"library_count": number,"review_count": number,"score_avg": number | null,"score_sum": number,"updated_at": string,"work_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_count"?: number,"favorite_count"?: number,"library_count"?: number,"review_count"?: number,"score_avg"?: number | null,"score_sum"?: number,"updated_at"?: string,"work_id": string
                  }
                  Update: {
                    "completed_count"?: number,"favorite_count"?: number,"library_count"?: number,"review_count"?: number,"score_avg"?: number | null,"score_sum"?: number,"updated_at"?: string,"work_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "work_stats_work_id_fkey"
      columns: ["work_id"]
isOneToOne: true
      referencedRelation: "works"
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
    }
                  ]
                },"works": {
                  Row: {
                    "aliases": (string)[],"category": string,"cover_image_url": string | null,"created_at": string,"created_by": string | null,"description": string | null,"external_data": Json | null,"external_id": string | null,"external_source": string | null,"external_url": string | null,"id": string,"imported_at": string | null,"is_sample": boolean,"metadata": NonNullable<Json>,"original_title": string | null,"release_date": string | null,"search_text": string,"status": Database["public"]['Enums']["work_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aliases"?: (string)[],"category": string,"cover_image_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"external_data"?: Json | null,"external_id"?: string | null,"external_source"?: string | null,"external_url"?: string | null,"id"?: string,"imported_at"?: string | null,"is_sample"?: boolean,"metadata"?: NonNullable<Json>,"original_title"?: string | null,"release_date"?: string | null,"search_text"?: string,"status"?: Database["public"]['Enums']["work_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "aliases"?: (string)[],"category"?: string,"cover_image_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"external_data"?: Json | null,"external_id"?: string | null,"external_source"?: string | null,"external_url"?: string | null,"id"?: string,"imported_at"?: string | null,"is_sample"?: boolean,"metadata"?: NonNullable<Json>,"original_title"?: string | null,"release_date"?: string | null,"search_text"?: string,"status"?: Database["public"]['Enums']["work_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "works_category_fkey"
      columns: ["category"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "works_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_duplicate_candidates":
{ Args: { "p_limit"?: number }; Returns: {
              "a_id": string,"a_title": string,"b_id": string,"b_title": string,"category": string,"similarity": number
            }[]
                           },
"admin_list_reports":
{ Args: { "p_limit"?: number,"p_status"?: Database["public"]['Enums']["report_status"] }; Returns: {
              "created_at": string,"details": string,"id": string,"reason": string,"reporter_username": string,"status": Database["public"]['Enums']["report_status"],"target_id": string,"target_link": string,"target_owner_id": string,"target_preview": string,"target_type": Database["public"]['Enums']["report_target"]
            }[]
                           },
"admin_list_users":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_q"?: string }; Returns: {
              "created_at": string,"display_name": string,"email": string,"id": string,"last_sign_in_at": string,"report_count": number,"review_count": number,"role": Database["public"]['Enums']["user_role"],"suspended_at": string,"suspended_reason": string,"total_count": number,"username": string
            }[]
                           },
"admin_merge_works":
{ Args: { "p_source": string,"p_target": string }; Returns: Json
                           },
"admin_set_suspension":
{ Args: { "p_reason"?: string,"p_suspend": boolean,"p_user": string }; Returns: undefined
                           },
"admin_usage_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"broadcast_announcement":
{ Args: { "p_body": string,"p_link"?: string,"p_title": string }; Returns: number
                           },
"can_edit_work":
{ Args: { "p_work_id": string }; Returns: boolean
                           },
"can_view_review":
{ Args: { "p_review_id": string }; Returns: boolean
                           },
"can_view_user_content":
{ Args: { "p_owner": string }; Returns: boolean
                           },
"create_notification":
{ Args: { "p_actor": string,"p_comment"?: string,"p_review"?: string,"p_type": Database["public"]['Enums']["notification_type"],"p_user": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: { "p_confirm_username": string,"p_dry_run"?: boolean }; Returns: undefined
                           },
"enforce_rate_limit":
{ Args: { "p_limit": number,"p_table": string,"p_user_column": string,"p_window": string }; Returns: undefined
                           },
"ensure_tag":
{ Args: { "p_name": string }; Returns: string
                           },
"find_similar_works":
{ Args: { "p_category"?: string,"p_limit"?: number,"p_title": string }; Returns: {
              "category": string,"id": string,"release_date": string,"similarity": number,"title": string
            }[]
                           },
"franchise_rating_comparison":
{ Args: { "p_work_id": string }; Returns: {
              "both_count": number,"both_from_avg": number,"both_to_avg": number,"from_only_avg": number,"from_only_count": number,"from_work_id": string,"relation_id": string,"to_only_avg": number,"to_only_count": number,"to_work_id": string
            }[]
                           },
"get_community_stats":
{ Args: { "p_from"?: string }; Returns: Json
                           },
"get_profile_counts":
{ Args: { "p_id": string }; Returns: {
              "avg_score": number,"completed": number,"followers": number,"following": number,"library": number,"reviews": number
            }[]
                           },
"get_profile_details":
{ Args: { "p_id": string }; Returns: {
              "bio": string,"can_view": boolean,"suspended_reason": string,"website": string
            }[]
                           },
"get_rankings":
{ Args: { "p_category"?: string,"p_kind"?: string,"p_limit"?: number,"p_offset"?: number,"p_period"?: string,"p_year"?: number }; Returns: {
              "activity": number,"avg_score": number,"category": string,"cover_image_url": string,"is_sample": boolean,"previous_activity": number,"rank": number,"release_date": string,"review_count": number,"title": string,"weighted_score": number,"work_id": string
            }[]
                           },
"get_user_stats":
{ Args: { "p_from"?: string,"p_user": string }; Returns: Json
                           },
"get_user_year_summary":
{ Args: { "p_user": string,"p_year": number }; Returns: Json
                           },
"get_work_franchise":
{ Args: { "p_max_depth"?: number,"p_work_id": string }; Returns: {
              "depth": number,"path": (string)[],"work_id": string
            }[]
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_blocked_between":
{ Args: { "p_a": string,"p_b": string }; Returns: boolean
                           },
"jst_date":
{ Args: { "p_ts": string }; Returns: string
                           },
"jst_year_range":
{ Args: { "p_year": number }; Returns: Record<string, unknown>
                           },
"my_library_notes":
{ Args: { "p_work_ids"?: (string)[] }; Returns: {
              "personal_note": string,"work_id": string
            }[]
                           },
"period_range":
{ Args: { "p_period": string,"p_year"?: number }; Returns: Record<string, unknown>
                           },
"record_work_revision":
{ Args: { "p_action": string,"p_work_id": string }; Returns: undefined
                           },
"refresh_work_search_text":
{ Args: { "p_work_id": string }; Returns: undefined
                           },
"refresh_work_stats":
{ Args: { "p_work_id": string }; Returns: undefined
                           },
"restore_work_revision":
{ Args: { "p_revision_id": string }; Returns: undefined
                           },
"save_review":
{ Args: { "p_review": Json,"p_scores"?: Json,"p_tags"?: (string)[],"p_work_id": string }; Returns: string
                           },
"save_work":
{ Args: { "p_creators"?: Json,"p_external"?: Json,"p_genre_ids"?: (string)[],"p_tags"?: (string)[],"p_work": Json,"p_work_id": string }; Returns: string
                           },
"search_normalize":
{ Args: { "p_text": string }; Returns: string
                           },
"search_work_ids_fulltext":
{ Args: { "p_q": string }; Returns: string[]
                           },
"search_works":
{ Args: { "p_category"?: string,"p_creator"?: string,"p_genre"?: string,"p_limit"?: number,"p_offset"?: number,"p_q"?: string,"p_sort"?: string,"p_tag"?: string,"p_year"?: number }; Returns: {
              "category": string,"cover_image_url": string,"id": string,"is_sample": boolean,"library_count": number,"original_title": string,"release_date": string,"review_count": number,"score_avg": number,"title": string,"total_count": number
            }[]
                           },
"set_work_external":
{ Args: { "p_external": Json,"p_work_id": string }; Returns: undefined
                           },
"tag_slug":
{ Args: { "p_name": string }; Returns: string
                           },
"work_snapshot":
{ Args: { "p_work_id": string }; Returns: Json
                           }
          }
          Enums: {
            "activity_type": "added"|"started"|"progress"|"completed"|"on_hold"|"replanned"|"dropped"|"note","library_status": "planned"|"in_progress"|"completed"|"on_hold"|"replanned"|"dropped","notification_type": "follow"|"review_like"|"review_comment"|"comment_reply"|"system","report_status": "open"|"resolved"|"dismissed","report_target": "review"|"comment"|"user"|"work","review_status": "draft"|"published"|"private","user_role": "user"|"admin","work_relation_type": "adaptation"|"sequel"|"spin_off"|"remake"|"related","work_status": "completed"|"ongoing"|"unknown"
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
            "activity_type": ["added", "started", "progress", "completed", "on_hold", "replanned", "dropped", "note"],"library_status": ["planned", "in_progress", "completed", "on_hold", "replanned", "dropped"],"notification_type": ["follow", "review_like", "review_comment", "comment_reply", "system"],"report_status": ["open", "resolved", "dismissed"],"report_target": ["review", "comment", "user", "work"],"review_status": ["draft", "published", "private"],"user_role": ["user", "admin"],"work_relation_type": ["adaptation", "sequel", "spin_off", "remake", "related"],"work_status": ["completed", "ongoing", "unknown"]
          }
        }
} as const
