export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// Satisfies the GenericRelationship[] constraint required by @supabase/supabase-js
type NoRelationships = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
}[];

export interface Database {
  public: {
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Tables: {
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          plan: "free" | "starter" | "pro";
          status: "active" | "canceled" | "past_due" | "trialing";
          primers_used_this_period: number;
          primers_limit: number;
          current_period_end: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          plan?: "free" | "starter" | "pro";
          status?: "active" | "canceled" | "past_due" | "trialing";
          primers_used_this_period?: number;
          primers_limit?: number;
          current_period_end?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          plan?: "free" | "starter" | "pro";
          status?: "active" | "canceled" | "past_due" | "trialing";
          primers_used_this_period?: number;
          primers_limit?: number;
          current_period_end?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: NoRelationships;
      };
      primers: {
        Row: {
          id: string;
          user_id: string;
          status:
            | "draft"
            | "scope_confirmed"
            | "generating"
            | "complete"
            | "failed";
          title: string | null;
          industry: string;
          geography: string;
          scope_notes: string | null;
          naics_codes: string[] | null;
          sub_segments: string[] | null;
          html_url: string | null;
          pdf_url: string | null;
          created_at: string;
          completed_at: string | null;
          generation_duration_ms: number | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          status?:
            | "draft"
            | "scope_confirmed"
            | "generating"
            | "complete"
            | "failed";
          title?: string | null;
          industry: string;
          geography?: string;
          scope_notes?: string | null;
          naics_codes?: string[] | null;
          sub_segments?: string[] | null;
          html_url?: string | null;
          pdf_url?: string | null;
          created_at?: string;
          completed_at?: string | null;
          generation_duration_ms?: number | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          status?:
            | "draft"
            | "scope_confirmed"
            | "generating"
            | "complete"
            | "failed";
          title?: string | null;
          industry?: string;
          geography?: string;
          scope_notes?: string | null;
          naics_codes?: string[] | null;
          sub_segments?: string[] | null;
          html_url?: string | null;
          pdf_url?: string | null;
          created_at?: string;
          completed_at?: string | null;
          generation_duration_ms?: number | null;
        };
        Relationships: NoRelationships;
      };
      primer_sections: {
        Row: {
          id: string;
          primer_id: string;
          section_number: number;
          section_type: string;
          title: string;
          content: string;
          draft_version: number;
          citation_count: number;
          quality_score: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          primer_id: string;
          section_number: number;
          section_type: string;
          title: string;
          content?: string;
          draft_version?: number;
          citation_count?: number;
          quality_score?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          primer_id?: string;
          section_number?: number;
          section_type?: string;
          title?: string;
          content?: string;
          draft_version?: number;
          citation_count?: number;
          quality_score?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: NoRelationships;
      };
      sources: {
        Row: {
          id: string;
          url: string | null;
          title: string;
          publisher: string | null;
          published_date: string | null;
          tier: number;
          content_extract: string | null;
          fetch_method: "tavily" | "perplexity" | "user_upload";
          created_at: string;
        };
        Insert: {
          id?: string;
          url?: string | null;
          title: string;
          publisher?: string | null;
          published_date?: string | null;
          tier: number;
          content_extract?: string | null;
          fetch_method: "tavily" | "perplexity" | "user_upload";
          created_at?: string;
        };
        Update: {
          id?: string;
          url?: string | null;
          title?: string;
          publisher?: string | null;
          published_date?: string | null;
          tier?: number;
          content_extract?: string | null;
          fetch_method?: "tavily" | "perplexity" | "user_upload";
          created_at?: string;
        };
        Relationships: NoRelationships;
      };
      primer_sources: {
        Row: {
          id: string;
          primer_id: string;
          source_id: string;
          section_number: number;
          claim_text: string | null;
          footnote_number: number;
        };
        Insert: {
          id?: string;
          primer_id: string;
          source_id: string;
          section_number: number;
          claim_text?: string | null;
          footnote_number: number;
        };
        Update: {
          id?: string;
          primer_id?: string;
          source_id?: string;
          section_number?: number;
          claim_text?: string | null;
          footnote_number?: number;
        };
        Relationships: NoRelationships;
      };
      generations: {
        Row: {
          id: string;
          primer_id: string;
          inngest_run_id: string | null;
          current_stage: number;
          stage_statuses: Json;
          started_at: string;
          completed_at: string | null;
          error_log: string | null;
          cost_breakdown: Json;
        };
        Insert: {
          id?: string;
          primer_id: string;
          inngest_run_id?: string | null;
          current_stage?: number;
          stage_statuses?: Json;
          started_at?: string;
          completed_at?: string | null;
          error_log?: string | null;
          cost_breakdown?: Json;
        };
        Update: {
          id?: string;
          primer_id?: string;
          inngest_run_id?: string | null;
          current_stage?: number;
          stage_statuses?: Json;
          started_at?: string;
          completed_at?: string | null;
          error_log?: string | null;
          cost_breakdown?: Json;
        };
        Relationships: NoRelationships;
      };
    };
  };
}
