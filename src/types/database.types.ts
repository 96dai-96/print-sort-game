// Supabase スキーマから生成・同期した TypeScript 型定義
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      scores: {
        Row: {
          correct_count: number;
          created_at: string;
          ending_id: string | null;
          id: number;
          max_combo: number;
          player_name: string;
          score: number;
          total_sorted: number;
          user_id: string;
        };
        Insert: {
          correct_count?: number;
          created_at?: string;
          ending_id?: string | null;
          id?: never;
          max_combo?: number;
          player_name: string;
          score: number;
          total_sorted?: number;
          user_id?: string;
        };
        Update: {
          correct_count?: number;
          created_at?: string;
          ending_id?: string | null;
          id?: never;
          max_combo?: number;
          player_name?: string;
          score?: number;
          total_sorted?: number;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_leaderboard_top: {
        Args: {
          p_limit?: number;
        };
        Returns: {
          id: number;
          user_id: string;
          player_name: string;
          score: number;
          total_sorted: number;
          correct_count: number;
          max_combo: number;
          ending_id: string | null;
          created_at: string;
          rank_num: number;
          total_players: number;
        }[];
      };
      get_user_rank_summary: {
        Args: {
          p_user_id: string;
        };
        Returns: {
          id: number;
          user_id: string;
          player_name: string;
          score: number;
          total_sorted: number;
          correct_count: number;
          max_combo: number;
          ending_id: string | null;
          created_at: string;
          rank_num: number;
          total_players: number;
          top10_threshold: number | null;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
