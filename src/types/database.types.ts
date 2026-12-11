// Supabase スキーマから自動生成した TypeScript 型定義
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
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
