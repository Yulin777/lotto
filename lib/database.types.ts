/**
 * The subset of the Supabase schema this app uses, written as the `Database` type
 * `createClient` accepts (#57).
 *
 * It is maintained by hand from `supabase/migrations` rather than generated, because
 * the generator needs a live database connection that this project does not keep in
 * the app's toolchain. Keep it in step with any migration that adds or changes a
 * column: `npm run typecheck` fails on a column that is not here.
 *
 * Rows are `Row`, what `insert`/`update` accept is `Insert`/`Update`, so an insert
 * that forgets a required column is a type error rather than a runtime 400.
 */
export interface Database {
  public: {
    Tables: {
      draws: {
        Row: {
          draw_number: number;
          date: string;
          time: string | null;
          numbers: number[];
          strong_number: number;
          total_prizes: number | null;
          created_at: string;
          extra_numbers: number[] | null;
          max_number: number;
        };
        Insert: {
          draw_number: number;
          date: string;
          time?: string | null;
          numbers: number[];
          strong_number: number;
          total_prizes?: number | null;
          created_at?: string;
          extra_numbers?: number[] | null;
          max_number?: number;
        };
        Update: Partial<Database['public']['Tables']['draws']['Insert']>;
        Relationships: [];
      };
      next_draw: {
        Row: {
          id: number;
          draw_number: number;
          jackpot: number;
          double_jackpot: number | null;
          sales_close: string | null;
          sales_close_at: string | null;
          updated_at: string;
        };
        Insert: {
          id?: number;
          draw_number: number;
          jackpot: number;
          double_jackpot?: number | null;
          sales_close?: string | null;
          sales_close_at?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['next_draw']['Insert']>;
        Relationships: [];
      };
      sets: {
        Row: {
          id: string;
          user_id: string;
          numbers: number[];
          strong_number: number;
          set_size: number;
          is_double_lotto: boolean;
          is_pinned: boolean;
          source: string;
          filter_config: unknown | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          numbers: number[];
          strong_number: number;
          set_size?: number;
          is_double_lotto?: boolean;
          is_pinned?: boolean;
          source: string;
          filter_config?: unknown | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['sets']['Insert']>;
        Relationships: [];
      };
      matches: {
        Row: {
          id: string;
          set_id: string;
          draw_number: number;
          matched_numbers: number[];
          strong_matched: boolean;
          best_match_count: number;
          best_combination: number[] | null;
          percentile: number;
          revealed: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          set_id: string;
          draw_number: number;
          matched_numbers: number[];
          strong_matched: boolean;
          best_match_count: number;
          best_combination?: number[] | null;
          percentile: number;
          revealed?: boolean;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['matches']['Insert']>;
        Relationships: [];
      };
      analytics_cache: {
        Row: {
          id: string;
          stat_type: string;
          time_range: string;
          data: unknown;
          computed_at: string;
        };
        Insert: {
          id?: string;
          stat_type: string;
          time_range: string;
          data: unknown;
          computed_at?: string;
        };
        Update: Partial<Database['public']['Tables']['analytics_cache']['Insert']>;
        Relationships: [];
      };
      usage_limits: {
        Row: {
          id: string;
          user_id: string;
          week_start: string;
          smart_picks_used: number;
        };
        Insert: {
          id?: string;
          user_id: string;
          week_start: string;
          smart_picks_used?: number;
        };
        Update: Partial<Database['public']['Tables']['usage_limits']['Insert']>;
        Relationships: [];
      };
      subscriptions: {
        Row: {
          user_id: string;
          status: string;
          expires_at: string | null;
          platform: string | null;
          receipt_id: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          status?: string;
          expires_at?: string | null;
          platform?: string | null;
          receipt_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['subscriptions']['Insert']>;
        Relationships: [];
      };
      push_tokens: {
        Row: {
          id: string;
          user_id: string;
          token: string;
          platform: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          token: string;
          platform: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['push_tokens']['Insert']>;
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          user_id: string;
          event_name: string;
          payload: unknown;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          event_name: string;
          payload?: unknown;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['events']['Insert']>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      increment_smart_picks: {
        Args: Record<string, never>;
        Returns: number;
      };
      smart_picks_used: {
        Args: Record<string, never>;
        Returns: number;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
