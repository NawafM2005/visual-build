// Auto-generated from supabase/migrations schema.
// Regenerate with: pnpm --filter web run db:types (writes back here).

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      businesses: {
        Row: {
          id: string;
          name: string;
          plan: string;
          monthly_generation_cap: number;
          subscription_status: string;
          trial_ends_at: string;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          plan?: string;
          monthly_generation_cap?: number;
          subscription_status?: string;
          trial_ends_at?: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          plan?: string;
          monthly_generation_cap?: number;
          subscription_status?: string;
          trial_ends_at?: string;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          created_at?: string;
        };
      };
      business_users: {
        Row: {
          user_id: string;
          business_id: string;
          role: "owner" | "member";
          created_at: string;
        };
        Insert: {
          user_id: string;
          business_id: string;
          role?: "owner" | "member";
          created_at?: string;
        };
        Update: {
          user_id?: string;
          business_id?: string;
          role?: "owner" | "member";
          created_at?: string;
        };
      };
      projects: {
        Row: {
          id: string;
          business_id: string;
          created_by: string | null;
          name: string;
          original_image_path: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          created_by?: string | null;
          name: string;
          original_image_path: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          created_by?: string | null;
          name?: string;
          original_image_path?: string;
          created_at?: string;
        };
      };
      generations: {
        Row: {
          id: string;
          project_id: string;
          business_id: string;
          created_by: string | null;
          category_id: string | null;
          custom_category_id: string | null;
          option_id: string | null;
          custom_option_id: string | null;
          custom_prompt_text: string | null;
          output_image_path: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          business_id: string;
          created_by?: string | null;
          category_id?: string | null;
          custom_category_id?: string | null;
          option_id?: string | null;
          custom_option_id?: string | null;
          custom_prompt_text?: string | null;
          output_image_path: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          business_id?: string;
          created_by?: string | null;
          category_id?: string | null;
          custom_category_id?: string | null;
          option_id?: string | null;
          custom_option_id?: string | null;
          custom_prompt_text?: string | null;
          output_image_path?: string;
          created_at?: string;
        };
      };
      hidden_categories: {
        Row: {
          business_id: string;
          category_id: string;
        };
        Insert: {
          business_id: string;
          category_id: string;
        };
        Update: {
          business_id?: string;
          category_id?: string;
        };
      };
      hidden_options: {
        Row: {
          business_id: string;
          category_id: string;
          option_id: string;
        };
        Insert: {
          business_id: string;
          category_id: string;
          option_id: string;
        };
        Update: {
          business_id?: string;
          category_id?: string;
          option_id?: string;
        };
      };
      custom_options: {
        Row: {
          id: string;
          business_id: string;
          category_id: string | null;
          custom_category_id: string | null;
          label: string;
          description: string | null;
          reference_image_path: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          category_id?: string | null;
          custom_category_id?: string | null;
          label: string;
          description?: string | null;
          reference_image_path: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          category_id?: string | null;
          custom_category_id?: string | null;
          label?: string;
          description?: string | null;
          reference_image_path?: string;
          is_active?: boolean;
          created_at?: string;
        };
      };
      custom_categories: {
        Row: {
          id: string;
          business_id: string;
          label: string;
          target_description: string;
          preserve_hints: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          label: string;
          target_description: string;
          preserve_hints: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          label?: string;
          target_description?: string;
          preserve_hints?: string;
          is_active?: boolean;
          created_at?: string;
        };
      };
      shares: {
        Row: {
          id: string;
          generation_id: string;
          business_id: string;
          is_public: boolean;
          view_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          generation_id: string;
          business_id: string;
          is_public?: boolean;
          view_count?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          generation_id?: string;
          business_id?: string;
          is_public?: boolean;
          view_count?: number;
          created_at?: string;
        };
      };
    };
    Functions: {
      auth_business_id: {
        Args: Record<string, never>;
        Returns: string;
      };
    };
  };
}

// Convenience row types
export type Business = Database["public"]["Tables"]["businesses"]["Row"];
export type BusinessUser = Database["public"]["Tables"]["business_users"]["Row"];
export type Project = Database["public"]["Tables"]["projects"]["Row"];
export type Generation = Database["public"]["Tables"]["generations"]["Row"];
export type HiddenCategory = Database["public"]["Tables"]["hidden_categories"]["Row"];
export type HiddenOption = Database["public"]["Tables"]["hidden_options"]["Row"];
export type CustomOption = Database["public"]["Tables"]["custom_options"]["Row"];
export type CustomCategoryRow = Database["public"]["Tables"]["custom_categories"]["Row"];
export type Share = Database["public"]["Tables"]["shares"]["Row"];
