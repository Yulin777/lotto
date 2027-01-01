/**
 * The subset of the Supabase schema this app uses, written as the `Database` type
 * `createClient` accepts (#57).
 *
 * GENERATED FILE - do not edit the Tables block by hand. It is produced from
 * supabase/migrations by `npm run gen:dbtypes` (#165), and CI fails when the committed
 * file differs from what the migrations produce, so a schema change has to arrive with
 * its types.
 *
 * Views, Functions, Enums and CompositeTypes below are kept by hand: the migrations do
 * not describe RPC signatures well enough to generate them. Regenerating leaves them
 * untouched.
 *
 * Rows are `Row`, what `insert`/`update` accept is `Insert`/`Update`, so an insert
 * that forgets a required column is a type error rather than a runtime 400.
 */
export interface Database {
  public: {
    Tables: {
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
          source: string | null;
          fetched_at: string | null;
          raw_hash: string | null;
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
          source?: string | null;
          fetched_at?: string | null;
          raw_hash?: string | null;
        };
        Update: Partial<Database['public']['Tables']['draws']['Insert']>;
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
      next_draw: {
        Row: {
          id: number;
          draw_number: number;
          jackpot: number;
          double_jackpot: number | null;
          sales_close: string | null;
          updated_at: string;
          sales_close_at: string | null;
        };
        Insert: {
          id?: number;
          draw_number: number;
          jackpot: number;
          double_jackpot?: number | null;
          sales_close?: string | null;
          updated_at?: string;
          sales_close_at?: string | null;
        };
        Update: Partial<Database['public']['Tables']['next_draw']['Insert']>;
        Relationships: [];
      };
      draw_prizes: {
        Row: {
          draw_number: number;
          game: string;
          tier: string;
          winners: number;
          prize_per_winner: number;
          source: string;
          created_at: string;
        };
        Insert: {
          draw_number: number;
          game: string;
          tier: string;
          winners: number;
          prize_per_winner: number;
          source: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['draw_prizes']['Insert']>;
        Relationships: [];
      };
      match_jobs: {
        Row: {
          draw_number: number;
          batch_index: number;
          notify: boolean;
          status: string;
          attempts: number;
          last_error: string | null;
          claimed_at: string | null;
          finished_at: string | null;
          created_at: string;
        };
        Insert: {
          draw_number: number;
          batch_index: number;
          notify?: boolean;
          status?: string;
          attempts?: number;
          last_error?: string | null;
          claimed_at?: string | null;
          finished_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['match_jobs']['Insert']>;
        Relationships: [];
      };
      draw_sources: {
        Row: {
          draw_number: number;
          source: string;
          draw_date: string;
          numbers: number[];
          strong_number: number;
          raw_hash: string | null;
          first_seen_at: string;
          last_seen_at: string;
        };
        Insert: {
          draw_number: number;
          source: string;
          draw_date: string;
          numbers: number[];
          strong_number: number;
          raw_hash?: string | null;
          first_seen_at?: string;
          last_seen_at?: string;
        };
        Update: Partial<Database['public']['Tables']['draw_sources']['Insert']>;
        Relationships: [];
      };
      draw_corrections: {
        Row: {
          id: number;
          draw_number: number;
          old_date: string;
          new_date: string;
          old_numbers: number[];
          new_numbers: number[];
          old_strong_number: number;
          new_strong_number: number;
          old_source: string | null;
          sources: string[];
          reason: string | null;
          corrected_at: string;
        };
        Insert: {
          id?: number;
          draw_number: number;
          old_date: string;
          new_date: string;
          old_numbers: number[];
          new_numbers: number[];
          old_strong_number: number;
          new_strong_number: number;
          old_source?: string | null;
          sources: string[];
          reason?: string | null;
          corrected_at?: string;
        };
        Update: Partial<Database['public']['Tables']['draw_corrections']['Insert']>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      // Registers this device's push token for the caller, moving it off any other account
      // (#49). Service-definer in migration 031; the app calls it instead of upserting the
      // table, because a token belongs to one account.
      lotto_register_push_token: {
        Args: { p_token: string; p_platform: string };
        Returns: undefined;
      };
      increment_smart_picks: {
        Args: Record<string, never>;
        Returns: number;
      };
      // Typical prize per tier over recent draws (#166); one row per (game, tier).
      lotto_prize_stats: {
        Args: Record<string, never>;
        Returns: { game: string; tier: string; draws_with_winners: number; median_prize: number }[];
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
