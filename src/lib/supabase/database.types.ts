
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
            "activity_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"brand_id": string | null,"created_at": string,"id": number,"metadata": NonNullable<Json>,"workspace_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"brand_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"workspace_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"brand_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"workspace_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_log_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"brands": {
                  Row: {
                    "color": string,"created_at": string,"default_channels": (Database["public"]['Enums']["post_channel"])[],"id": string,"is_archived": boolean,"name": string,"require_internal_approval": boolean,"updated_at": string,"voice": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"created_at"?: string,"default_channels"?: (Database["public"]['Enums']["post_channel"])[],"id"?: string,"is_archived"?: boolean,"name": string,"require_internal_approval"?: boolean,"updated_at"?: string,"voice"?: string,"workspace_id": string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"default_channels"?: (Database["public"]['Enums']["post_channel"])[],"id"?: string,"is_archived"?: boolean,"name"?: string,"require_internal_approval"?: boolean,"updated_at"?: string,"voice"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brands_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"role": Database["public"]['Enums']["member_role"],"token": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"token"?: string,"workspace_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"role"?: Database["public"]['Enums']["member_role"],"token"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "created_at": string,"role": Database["public"]['Enums']["member_role"],"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["member_role"],"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_user_id_profiles_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"metric_imports": {
                  Row: {
                    "brand_id": string,"created_at": string,"created_by": string | null,"file_name": string,"id": string,"row_count": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"created_at"?: string,"created_by"?: string | null,"file_name": string,"id"?: string,"row_count"?: number,"workspace_id": string
                  }
                  Update: {
                    "brand_id"?: string,"created_at"?: string,"created_by"?: string | null,"file_name"?: string,"id"?: string,"row_count"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "metric_imports_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "metric_imports_workspace_id_brand_id_fkey"
      columns: ["workspace_id","brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"plan_limits": {
                  Row: {
                    "ai_generations_per_month": number | null,"brands": number | null,"has_custom_branding": boolean,"has_internal_approval": boolean,"plan": Database["public"]['Enums']["plan_tier"],"price_monthly_cents": number,"scheduled_posts_per_month": number | null,"seats": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_generations_per_month"?: number | null,"brands"?: number | null,"has_custom_branding"?: boolean,"has_internal_approval"?: boolean,"plan": Database["public"]['Enums']["plan_tier"],"price_monthly_cents": number,"scheduled_posts_per_month"?: number | null,"seats"?: number | null
                  }
                  Update: {
                    "ai_generations_per_month"?: number | null,"brands"?: number | null,"has_custom_branding"?: boolean,"has_internal_approval"?: boolean,"plan"?: Database["public"]['Enums']["plan_tier"],"price_monthly_cents"?: number,"scheduled_posts_per_month"?: number | null,"seats"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"post_comments": {
                  Row: {
                    "author_id": string | null,"author_name": string,"body": string,"created_at": string,"id": string,"is_client": boolean,"is_internal": boolean,"post_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string | null,"author_name": string,"body": string,"created_at"?: string,"id"?: string,"is_client"?: boolean,"is_internal"?: boolean,"post_id": string,"workspace_id": string
                  }
                  Update: {
                    "author_id"?: string | null,"author_name"?: string,"body"?: string,"created_at"?: string,"id"?: string,"is_client"?: boolean,"is_internal"?: boolean,"post_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_comments_workspace_id_post_id_fkey"
      columns: ["workspace_id","post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"post_events": {
                  Row: {
                    "actor_id": string | null,"actor_name": string,"created_at": string,"from_status": Database["public"]['Enums']["post_status"] | null,"id": number,"note": string,"post_id": string,"to_status": Database["public"]['Enums']["post_status"],"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"actor_name"?: string,"created_at"?: string,"from_status"?: Database["public"]['Enums']["post_status"] | null,"id"?: never,"note"?: string,"post_id": string,"to_status": Database["public"]['Enums']["post_status"],"workspace_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"actor_name"?: string,"created_at"?: string,"from_status"?: Database["public"]['Enums']["post_status"] | null,"id"?: never,"note"?: string,"post_id"?: string,"to_status"?: Database["public"]['Enums']["post_status"],"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_events_workspace_id_post_id_fkey"
      columns: ["workspace_id","post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"post_metrics": {
                  Row: {
                    "brand_id": string,"channel": Database["public"]['Enums']["post_channel"],"clicks": number,"created_at": string,"date": string,"engagements": number,"id": string,"import_id": string | null,"impressions": number,"post_id": string | null,"url": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"channel": Database["public"]['Enums']["post_channel"],"clicks"?: number,"created_at"?: string,"date": string,"engagements"?: number,"id"?: string,"import_id"?: string | null,"impressions"?: number,"post_id"?: string | null,"url"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "brand_id"?: string,"channel"?: Database["public"]['Enums']["post_channel"],"clicks"?: number,"created_at"?: string,"date"?: string,"engagements"?: number,"id"?: string,"import_id"?: string | null,"impressions"?: number,"post_id"?: string | null,"url"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_metrics_import_id_fkey"
      columns: ["import_id"]
isOneToOne: false
      referencedRelation: "metric_imports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_metrics_post_id_fkey"
      columns: ["post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_metrics_workspace_id_brand_id_fkey"
      columns: ["workspace_id","brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"posts": {
                  Row: {
                    "ai_generated": boolean,"approved_at": string | null,"approved_by": string | null,"brand_id": string,"caption": string,"channels": (Database["public"]['Enums']["post_channel"])[],"created_at": string,"created_by": string | null,"id": string,"media_paths": (string)[],"publish_error": string | null,"published_at": string | null,"published_url": string | null,"revision": number,"scheduled_at": string | null,"status": Database["public"]['Enums']["post_status"],"title": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_generated"?: boolean,"approved_at"?: string | null,"approved_by"?: string | null,"brand_id": string,"caption"?: string,"channels"?: (Database["public"]['Enums']["post_channel"])[],"created_at"?: string,"created_by"?: string | null,"id"?: string,"media_paths"?: (string)[],"publish_error"?: string | null,"published_at"?: string | null,"published_url"?: string | null,"revision"?: number,"scheduled_at"?: string | null,"status"?: Database["public"]['Enums']["post_status"],"title": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "ai_generated"?: boolean,"approved_at"?: string | null,"approved_by"?: string | null,"brand_id"?: string,"caption"?: string,"channels"?: (Database["public"]['Enums']["post_channel"])[],"created_at"?: string,"created_by"?: string | null,"id"?: string,"media_paths"?: (string)[],"publish_error"?: string | null,"published_at"?: string | null,"published_url"?: string | null,"revision"?: number,"scheduled_at"?: string | null,"status"?: Database["public"]['Enums']["post_status"],"title"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "posts_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "posts_workspace_id_brand_id_fkey"
      columns: ["workspace_id","brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"is_platform_admin": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name"?: string,"id": string,"is_platform_admin"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_platform_admin"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"publish_connections": {
                  Row: {
                    "brand_id": string,"created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"last_error": string | null,"last_success_at": string | null,"provider": string,"secret_ciphertext": string,"updated_at": string,"url": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"last_error"?: string | null,"last_success_at"?: string | null,"provider"?: string,"secret_ciphertext": string,"updated_at"?: string,"url": string,"workspace_id": string
                  }
                  Update: {
                    "brand_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"last_error"?: string | null,"last_success_at"?: string | null,"provider"?: string,"secret_ciphertext"?: string,"updated_at"?: string,"url"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "publish_connections_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "publish_connections_workspace_id_brand_id_fkey"
      columns: ["workspace_id","brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"publish_jobs": {
                  Row: {
                    "attempts": number,"connection_id": string,"created_at": string,"finished_at": string | null,"id": string,"last_error": string | null,"locked_at": string | null,"max_attempts": number,"next_attempt_at": string,"post_id": string,"response_status": number | null,"revision": number,"status": Database["public"]['Enums']["publish_job_status"],"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"connection_id": string,"created_at"?: string,"finished_at"?: string | null,"id"?: string,"last_error"?: string | null,"locked_at"?: string | null,"max_attempts"?: number,"next_attempt_at"?: string,"post_id": string,"response_status"?: number | null,"revision": number,"status"?: Database["public"]['Enums']["publish_job_status"],"workspace_id": string
                  }
                  Update: {
                    "attempts"?: number,"connection_id"?: string,"created_at"?: string,"finished_at"?: string | null,"id"?: string,"last_error"?: string | null,"locked_at"?: string | null,"max_attempts"?: number,"next_attempt_at"?: string,"post_id"?: string,"response_status"?: number | null,"revision"?: number,"status"?: Database["public"]['Enums']["publish_job_status"],"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "publish_jobs_connection_id_fkey"
      columns: ["connection_id"]
isOneToOne: false
      referencedRelation: "publish_connections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "publish_jobs_workspace_id_post_id_fkey"
      columns: ["workspace_id","post_id"]
isOneToOne: false
      referencedRelation: "posts"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"review_links": {
                  Row: {
                    "brand_id": string,"created_at": string,"created_by": string | null,"expires_at": string,"id": string,"label": string,"last_used_at": string | null,"revoked_at": string | null,"token_hash": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"created_at"?: string,"created_by"?: string | null,"expires_at": string,"id"?: string,"label": string,"last_used_at"?: string | null,"revoked_at"?: string | null,"token_hash": string,"workspace_id": string
                  }
                  Update: {
                    "brand_id"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"label"?: string,"last_used_at"?: string | null,"revoked_at"?: string | null,"token_hash"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_links_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_links_workspace_id_brand_id_fkey"
      columns: ["workspace_id","brand_id"]
isOneToOne: false
      referencedRelation: "brands"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"current_period_end": string | null,"price_id": string | null,"status": string,"stripe_customer_id": string | null,"stripe_subscription_id": string | null,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"current_period_end"?: string | null,"price_id"?: string | null,"status"?: string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"current_period_end"?: string | null,"price_id"?: string | null,"status"?: string,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: true
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"usage_counters": {
                  Row: {
                    "ai_generations": number,"period": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_generations"?: number,"period": string,"workspace_id": string
                  }
                  Update: {
                    "ai_generations"?: number,"period"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "usage_counters_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"id": string,"is_demo": boolean,"name": string,"owner_id": string,"plan": Database["public"]['Enums']["plan_tier"],"portal_accent": string | null,"portal_name": string | null,"slug": string,"status": Database["public"]['Enums']["workspace_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_demo"?: boolean,"name": string,"owner_id": string,"plan"?: Database["public"]['Enums']["plan_tier"],"portal_accent"?: string | null,"portal_name"?: string | null,"slug": string,"status"?: Database["public"]['Enums']["workspace_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_demo"?: boolean,"name"?: string,"owner_id"?: string,"plan"?: Database["public"]['Enums']["plan_tier"],"portal_accent"?: string | null,"portal_name"?: string | null,"slug"?: string,"status"?: Database["public"]['Enums']["workspace_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspaces_plan_fkey"
      columns: ["plan"]
isOneToOne: false
      referencedRelation: "plan_limits"
      referencedColumns: ["plan"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_token": string }; Returns: string
                           },
"claim_publish_jobs":
{ Args: { "p_limit"?: number }; Returns: {
              "attempts": number,
"connection_id": string,
"created_at": string,
"finished_at": string | null,
"id": string,
"last_error": string | null,
"locked_at": string | null,
"max_attempts": number,
"next_attempt_at": string,
"post_id": string,
"response_status": number | null,
"revision": number,
"status": Database["public"]['Enums']["publish_job_status"],
"workspace_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "publish_jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"complete_publish_job":
{ Args: { "p_error"?: string,"p_final"?: boolean,"p_job": string,"p_ok": boolean,"p_status"?: number }; Returns: Database["public"]['Enums']["publish_job_status"]
                           },
"consume_ai_generation":
{ Args: { "ws": string }; Returns: {
              "allowed": boolean,"cap": number,"used": number
            }[]
                           },
"create_review_link":
{ Args: { "p_brand": string,"p_days"?: number,"p_label": string }; Returns: string
                           },
"create_workspace":
{ Args: { "p_name": string,"p_slug": string }; Returns: {
              "created_at": string,
"id": string,
"is_demo": boolean,
"name": string,
"owner_id": string,
"plan": Database["public"]['Enums']["plan_tier"],
"portal_accent": string | null,
"portal_name": string | null,
"slug": string,
"status": Database["public"]['Enums']["workspace_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "workspaces"
        isOneToOne: true
        isSetofReturn: false
      } },
"current_actor_name":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"enqueue_due_publish_jobs":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"enqueue_publish_now":
{ Args: { "p_post": string }; Returns: string
                           },
"get_invitation":
{ Args: { "p_token": string }; Returns: {
              "email": string,"expired": boolean,"role": Database["public"]['Enums']["member_role"],"workspace_name": string
            }[]
                           },
"has_workspace_role":
{ Args: { "roles": (Database["public"]['Enums']["member_role"])[],"ws": string }; Returns: boolean
                           },
"import_metrics":
{ Args: { "p_brand": string,"p_file_name": string,"p_rows": Json }; Returns: number
                           },
"is_platform_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_workspace_member":
{ Args: { "ws": string }; Returns: boolean
                           },
"lock_member_post":
{ Args: { "p_post": string }; Returns: {
              "ai_generated": boolean,
"approved_at": string | null,
"approved_by": string | null,
"brand_id": string,
"caption": string,
"channels": (Database["public"]['Enums']["post_channel"])[],
"created_at": string,
"created_by": string | null,
"id": string,
"media_paths": (string)[],
"publish_error": string | null,
"published_at": string | null,
"published_url": string | null,
"revision": number,
"scheduled_at": string | null,
"status": Database["public"]['Enums']["post_status"],
"title": string,
"updated_at": string,
"workspace_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "posts"
        isOneToOne: true
        isSetofReturn: false
      } },
"log_post_event":
{ Args: { "p": Omit<Database["public"]['Tables']["posts"]['Row'], Database["public"]['Tables']["posts"]['ComputedFields']>,"p_actor": string,"p_note": string,"p_to": Database["public"]['Enums']["post_status"] }; Returns: undefined
                           },
"mark_post_published":
{ Args: { "p_post": string,"p_url"?: string }; Returns: undefined
                           },
"metrics_by_channel":
{ Args: { "p_brand"?: string,"p_days"?: number,"ws": string }; Returns: {
              "channel": Database["public"]['Enums']["post_channel"],"clicks": number,"engagements": number,"impressions": number
            }[]
                           },
"metrics_daily":
{ Args: { "p_brand"?: string,"p_days"?: number,"ws": string }; Returns: {
              "clicks": number,"date": string,"engagements": number,"impressions": number
            }[]
                           },
"portal_comment":
{ Args: { "p_body": string,"p_name": string,"p_post": string,"p_token": string }; Returns: undefined
                           },
"portal_decide":
{ Args: { "p_approve": boolean,"p_comment"?: string,"p_name": string,"p_post": string,"p_revision": number,"p_token": string }; Returns: Database["public"]['Enums']["post_status"]
                           },
"portal_get":
{ Args: { "p_token": string }; Returns: Json
                           },
"portal_lock_post":
{ Args: { "l": Omit<Database["public"]['Tables']["review_links"]['Row'], Database["public"]['Tables']["review_links"]['ComputedFields']>,"p_post": string }; Returns: {
              "ai_generated": boolean,
"approved_at": string | null,
"approved_by": string | null,
"brand_id": string,
"caption": string,
"channels": (Database["public"]['Enums']["post_channel"])[],
"created_at": string,
"created_by": string | null,
"id": string,
"media_paths": (string)[],
"publish_error": string | null,
"published_at": string | null,
"published_url": string | null,
"revision": number,
"scheduled_at": string | null,
"status": Database["public"]['Enums']["post_status"],
"title": string,
"updated_at": string,
"workspace_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "posts"
        isOneToOne: true
        isSetofReturn: false
      } },
"pp_overview":
{ Args: { "p_brand"?: string,"ws": string }; Returns: Json
                           },
"pp_weekly":
{ Args: { "p_weeks"?: number,"ws": string }; Returns: {
              "approved": number,"published": number,"scheduled": number,"week": string
            }[]
                           },
"resolve_review_link":
{ Args: { "p_token": string }; Returns: {
              "brand_id": string,
"created_at": string,
"created_by": string | null,
"expires_at": string,
"id": string,
"label": string,
"last_used_at": string | null,
"revoked_at": string | null,
"token_hash": string,
"workspace_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "review_links"
        isOneToOne: true
        isSetofReturn: false
      } },
"retry_publish_job":
{ Args: { "p_job": string }; Returns: undefined
                           },
"review_post_internal":
{ Args: { "p_approve": boolean,"p_note"?: string,"p_post": string }; Returns: Database["public"]['Enums']["post_status"]
                           },
"seed_demo_workspace":
{ Args: { "p_members"?: (string)[],"p_owner": string }; Returns: string
                           },
"shares_workspace_with":
{ Args: { "other": string }; Returns: boolean
                           },
"submit_post":
{ Args: { "p_post": string }; Returns: Database["public"]['Enums']["post_status"]
                           },
"top_posts":
{ Args: { "p_brand"?: string,"p_days"?: number,"p_limit"?: number,"ws": string }; Returns: {
              "brand_id": string,"clicks": number,"engagements": number,"impressions": number,"post_id": string,"title": string
            }[]
                           },
"withdraw_post":
{ Args: { "p_post": string }; Returns: undefined
                           }
          }
          Enums: {
            "member_role": "owner"|"admin"|"member","plan_tier": "free"|"pro"|"business","post_channel": "instagram"|"facebook"|"linkedin"|"tiktok"|"x","post_status": "draft"|"internal_review"|"client_review"|"changes_requested"|"approved"|"published","publish_job_status": "queued"|"running"|"succeeded"|"failed"|"dead","workspace_status": "active"|"suspended"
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
            "member_role": ["owner", "admin", "member"],"plan_tier": ["free", "pro", "business"],"post_channel": ["instagram", "facebook", "linkedin", "tiktok", "x"],"post_status": ["draft", "internal_review", "client_review", "changes_requested", "approved", "published"],"publish_job_status": ["queued", "running", "succeeded", "failed", "dead"],"workspace_status": ["active", "suspended"]
          }
        }
} as const
