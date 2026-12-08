export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AuditStatus = "pending" | "complete" | "failed";
export type SubscriptionStatus =
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete";
export type Tier = "free" | "pro";

// null = Lighthouse couldn't measure that category for this audit
export interface AuditScores {
  performance: number | null;
  seo: number | null;
  accessibility: number | null;
  best_practices: number | null;
}

export interface AuditIssue {
  category: "performance" | "seo" | "accessibility" | "best_practices" | "meta";
  title: string;
  description: string;
  impact: "high" | "medium" | "low";
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          stripe_customer_id: string | null;
          tier: Tier;
          billing_period_end: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          stripe_customer_id?: string | null;
          tier?: Tier;
          billing_period_end?: string | null;
          created_at?: string;
        };
        Update: {
          stripe_customer_id?: string | null;
          tier?: Tier;
          billing_period_end?: string | null;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          status: SubscriptionStatus;
          current_period_end: string;
          cancel_at_period_end: boolean;
        };
        Insert: {
          id: string;
          user_id: string;
          status: SubscriptionStatus;
          current_period_end: string;
          cancel_at_period_end?: boolean;
        };
        Update: {
          status?: SubscriptionStatus;
          current_period_end?: string;
          cancel_at_period_end?: boolean;
        };
        Relationships: [];
      };
      audits: {
        Row: {
          id: string;
          user_id: string;
          url: string;
          status: AuditStatus;
          scores: AuditScores | null;
          issues: AuditIssue[] | null;
          raw_response: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          url: string;
          status?: AuditStatus;
          scores?: AuditScores | null;
          issues?: AuditIssue[] | null;
          raw_response?: Json | null;
          created_at?: string;
        };
        Update: {
          status?: AuditStatus;
          scores?: AuditScores | null;
          issues?: AuditIssue[] | null;
          raw_response?: Json | null;
        };
        Relationships: [];
      };
      stripe_events: {
        Row: {
          event_id: string;
          processed_at: string;
        };
        Insert: {
          event_id: string;
          processed_at?: string;
        };
        Update: {
          processed_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
