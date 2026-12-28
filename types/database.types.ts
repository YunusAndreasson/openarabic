export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.5';
  };
  public: {
    Tables: {
      article_sentences: {
        Row: {
          arabic: string;
          arabic_repeat: boolean | null;
          article_id: number;
          audio_url: string;
          audio_url_bilingual: string;
          audio_url_english: string;
          english: string;
          english_repeat: boolean | null;
          id: number;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          arabic: string;
          arabic_repeat?: boolean | null;
          article_id: number;
          audio_url: string;
          audio_url_bilingual: string;
          audio_url_english: string;
          english: string;
          english_repeat?: boolean | null;
          id?: number;
          position: number;
        };
        Update: {
          arabic?: string;
          arabic_repeat?: boolean | null;
          article_id?: number;
          audio_url?: string;
          audio_url_bilingual?: string;
          audio_url_english?: string;
          english?: string;
          english_repeat?: boolean | null;
          id?: number;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'article_sentences_article_id_fkey';
            columns: ['article_id'];
            isOneToOne: false;
            referencedRelation: 'articles';
            referencedColumns: ['id'];
          },
        ];
      };
      articles: {
        Row: {
          audio_url: string;
          audio_url_bilingual: string | null;
          author_id: number;
          book: string | null;
          category_id: number;
          content_hash: string;
          created_at: string;
          difficulty_level: number;
          id: number;
          image_url: string;
          published: boolean;
          summary: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          audio_url: string;
          audio_url_bilingual?: string | null;
          author_id: number;
          book?: string | null;
          category_id: number;
          content_hash: string;
          created_at?: string;
          difficulty_level: number;
          id?: number;
          image_url: string;
          published?: boolean;
          summary: string;
          title: string;
        };
        Update: {
          audio_url?: string;
          audio_url_bilingual?: string | null;
          author_id?: number;
          book?: string | null;
          category_id?: number;
          content_hash?: string;
          created_at?: string;
          difficulty_level?: number;
          id?: number;
          image_url?: string;
          published?: boolean;
          summary?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'articles_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'authors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'articles_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      authors: {
        Row: {
          id: number;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          id?: number;
          name: string;
        };
        Update: {
          id?: number;
          name?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: number;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          id?: number;
          name: string;
        };
        Update: {
          id?: number;
          name?: string;
        };
        Relationships: [];
      };
      first_review_attempts: {
        Row: {
          attempt_id: string;
          receipt: NonNullable<Json>;
          root_id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempt_id: string;
          receipt: NonNullable<Json>;
          root_id: number;
          user_id: string;
        };
        Update: {
          attempt_id?: string;
          receipt?: NonNullable<Json>;
          root_id?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      reader_save_receipts: {
        Row: {
          added: boolean;
          intent_id: string;
          root_id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          added: boolean;
          intent_id: string;
          root_id: number;
          user_id: string;
        };
        Update: {
          added?: boolean;
          intent_id?: string;
          root_id?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      reading_list: {
        Row: {
          added_at: string;
          article_id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          added_at?: string;
          article_id: number;
          user_id: string;
        };
        Update: {
          added_at?: string;
          article_id?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reading_list_article_id_fkey';
            columns: ['article_id'];
            isOneToOne: false;
            referencedRelation: 'articles';
            referencedColumns: ['id'];
          },
        ];
      };
      reading_progress: {
        Row: {
          article_id: number;
          created_at: string | null;
          last_sentence_read: number;
          total_sentences: number;
          updated_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          article_id: number;
          created_at?: string | null;
          last_sentence_read?: number;
          total_sentences: number;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          article_id?: number;
          created_at?: string | null;
          last_sentence_read?: number;
          total_sentences?: number;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reading_progress_article_id_fkey';
            columns: ['article_id'];
            isOneToOne: false;
            referencedRelation: 'articles';
            referencedColumns: ['id'];
          },
        ];
      };
      root_enrichment: {
        Row: {
          created_at: string;
          faq: NonNullable<Json>;
          headword_transliteration: string;
          part_of_speech: string;
          root_id: number;
          root_meaning: string;
          root_transliteration: string;
          senses: NonNullable<Json>;
          source: string;
          source_url: string;
          triliteral_root: string;
          updated_at: string;
          usage_note: string | null;
          word_family: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          faq?: NonNullable<Json>;
          headword_transliteration: string;
          part_of_speech: string;
          root_id: number;
          root_meaning: string;
          root_transliteration: string;
          senses?: NonNullable<Json>;
          source: string;
          source_url: string;
          triliteral_root: string;
          updated_at?: string;
          usage_note?: string | null;
          word_family?: NonNullable<Json>;
        };
        Update: {
          created_at?: string;
          faq?: NonNullable<Json>;
          headword_transliteration?: string;
          part_of_speech?: string;
          root_id?: number;
          root_meaning?: string;
          root_transliteration?: string;
          senses?: NonNullable<Json>;
          source?: string;
          source_url?: string;
          triliteral_root?: string;
          updated_at?: string;
          usage_note?: string | null;
          word_family?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'root_enrichment_root_id_fkey';
            columns: ['root_id'];
            isOneToOne: true;
            referencedRelation: 'roots';
            referencedColumns: ['id'];
          },
        ];
      };
      root_translation_improvements: {
        Row: {
          created_at: string;
          id: number;
          reviewer_notes: string | null;
          root_id: number;
          status: string;
          suggested_english: string;
          suggested_tashkeel: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: number;
          reviewer_notes?: string | null;
          root_id: number;
          status?: string;
          suggested_english: string;
          suggested_tashkeel: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: number;
          reviewer_notes?: string | null;
          root_id?: number;
          status?: string;
          suggested_english?: string;
          suggested_tashkeel?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'root_translation_improvements_root_id_fkey';
            columns: ['root_id'];
            isOneToOne: false;
            referencedRelation: 'roots';
            referencedColumns: ['id'];
          },
        ];
      };
      roots: {
        Row: {
          audio_url: string;
          audio_url_en: string;
          id: number;
          letters: string;
          meaning: string;
        };
        ComputedFields: never;
        Insert: {
          audio_url: string;
          audio_url_en: string;
          id?: number;
          letters: string;
          meaning: string;
        };
        Update: {
          audio_url?: string;
          audio_url_en?: string;
          id?: number;
          letters?: string;
          meaning?: string;
        };
        Relationships: [];
      };
      sentence_words: {
        Row: {
          audio_url: string | null;
          difficulty_level: number;
          english: string;
          grammar_note: string | null;
          id: number;
          position: number;
          root_id: number;
          sentence_id: number;
          word_form: string;
          word_type_id: number;
        };
        ComputedFields: never;
        Insert: {
          audio_url?: string | null;
          difficulty_level?: number;
          english: string;
          grammar_note?: string | null;
          id?: number;
          position: number;
          root_id: number;
          sentence_id: number;
          word_form: string;
          word_type_id: number;
        };
        Update: {
          audio_url?: string | null;
          difficulty_level?: number;
          english?: string;
          grammar_note?: string | null;
          id?: number;
          position?: number;
          root_id?: number;
          sentence_id?: number;
          word_form?: string;
          word_type_id?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'sentence_words_root_id_fkey';
            columns: ['root_id'];
            isOneToOne: false;
            referencedRelation: 'roots';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sentence_words_sentence_id_fkey';
            columns: ['sentence_id'];
            isOneToOne: false;
            referencedRelation: 'article_sentences';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sentence_words_word_type_id_fkey';
            columns: ['word_type_id'];
            isOneToOne: false;
            referencedRelation: 'word_types';
            referencedColumns: ['id'];
          },
        ];
      };
      study_words: {
        Row: {
          created_at: string;
          fsrs_difficulty: number | null;
          fsrs_due: string | null;
          fsrs_fast_reviewed_at: string | null;
          fsrs_lapses: number | null;
          fsrs_last_review: string;
          fsrs_learning_steps: number | null;
          fsrs_model: string;
          fsrs_reps: number | null;
          fsrs_scheduled_days: number | null;
          fsrs_stability: number | null;
          fsrs_stability_fast: number | null;
          fsrs_state: number | null;
          review_revision: string | null;
          root_id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          fsrs_difficulty?: number | null;
          fsrs_due?: string | null;
          fsrs_fast_reviewed_at?: string | null;
          fsrs_lapses?: number | null;
          fsrs_last_review?: string;
          fsrs_learning_steps?: number | null;
          fsrs_model?: string;
          fsrs_reps?: number | null;
          fsrs_scheduled_days?: number | null;
          fsrs_stability?: number | null;
          fsrs_stability_fast?: number | null;
          fsrs_state?: number | null;
          review_revision?: string | null;
          root_id: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          fsrs_difficulty?: number | null;
          fsrs_due?: string | null;
          fsrs_fast_reviewed_at?: string | null;
          fsrs_lapses?: number | null;
          fsrs_last_review?: string;
          fsrs_learning_steps?: number | null;
          fsrs_model?: string;
          fsrs_reps?: number | null;
          fsrs_scheduled_days?: number | null;
          fsrs_stability?: number | null;
          fsrs_stability_fast?: number | null;
          fsrs_state?: number | null;
          review_revision?: string | null;
          root_id?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'study_words_root_id_fkey';
            columns: ['root_id'];
            isOneToOne: false;
            referencedRelation: 'roots';
            referencedColumns: ['id'];
          },
        ];
      };
      translation_improvements: {
        Row: {
          created_at: string;
          id: number;
          reviewer_notes: string | null;
          sentence_word_id: number;
          status: string;
          suggested_english: string;
          suggested_grammar_note: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: number;
          reviewer_notes?: string | null;
          sentence_word_id: number;
          status?: string;
          suggested_english: string;
          suggested_grammar_note?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: number;
          reviewer_notes?: string | null;
          sentence_word_id?: number;
          status?: string;
          suggested_english?: string;
          suggested_grammar_note?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'translation_improvements_sentence_word_id_fkey';
            columns: ['sentence_word_id'];
            isOneToOne: false;
            referencedRelation: 'sentence_words';
            referencedColumns: ['id'];
          },
        ];
      };
      voice_grading_attempts: {
        Row: {
          app_version: string | null;
          attempt_index: number;
          buffer_count: number | null;
          created_at: string;
          duration_ms: number | null;
          expected: string | null;
          first_buffer_ms: number | null;
          heard_speech: boolean | null;
          id: number;
          match_method: string | null;
          matched: boolean;
          meta: NonNullable<Json>;
          model_id: string | null;
          normalized_spoken: string | null;
          peak_rms: number | null;
          platform: string | null;
          resolution: string;
          root_id: number | null;
          similarity: number | null;
          stop_decided_at_ms: number | null;
          stop_reason: string | null;
          suggestion: string | null;
          transcript: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          app_version?: string | null;
          attempt_index?: number;
          buffer_count?: number | null;
          created_at?: string;
          duration_ms?: number | null;
          expected?: string | null;
          first_buffer_ms?: number | null;
          heard_speech?: boolean | null;
          id?: number;
          match_method?: string | null;
          matched: boolean;
          meta?: NonNullable<Json>;
          model_id?: string | null;
          normalized_spoken?: string | null;
          peak_rms?: number | null;
          platform?: string | null;
          resolution: string;
          root_id?: number | null;
          similarity?: number | null;
          stop_decided_at_ms?: number | null;
          stop_reason?: string | null;
          suggestion?: string | null;
          transcript?: string | null;
          user_id: string;
        };
        Update: {
          app_version?: string | null;
          attempt_index?: number;
          buffer_count?: number | null;
          created_at?: string;
          duration_ms?: number | null;
          expected?: string | null;
          first_buffer_ms?: number | null;
          heard_speech?: boolean | null;
          id?: number;
          match_method?: string | null;
          matched?: boolean;
          meta?: NonNullable<Json>;
          model_id?: string | null;
          normalized_spoken?: string | null;
          peak_rms?: number | null;
          platform?: string | null;
          resolution?: string;
          root_id?: number | null;
          similarity?: number | null;
          stop_decided_at_ms?: number | null;
          stop_reason?: string | null;
          suggestion?: string | null;
          transcript?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'voice_grading_attempts_root_id_fkey';
            columns: ['root_id'];
            isOneToOne: false;
            referencedRelation: 'roots';
            referencedColumns: ['id'];
          },
        ];
      };
      word_types: {
        Row: {
          id: number;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          id?: number;
          name: string;
        };
        Update: {
          id?: number;
          name?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      daily_efficiency_stats: {
        Row: {
          avg_difficulty: number | null;
          avg_reps: number | null;
          avg_stability: number | null;
          date: string | null;
          user_id: string | null;
          words_reviewed: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      daily_mastery_stats: {
        Row: {
          avg_difficulty: number | null;
          avg_stability: number | null;
          daily_mastered: number | null;
          daily_reviews: number | null;
          date: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      difficulty_distribution: {
        Row: {
          easy_percentage: number | null;
          easy_words: number | null;
          hard_percentage: number | null;
          hard_words: number | null;
          medium_percentage: number | null;
          medium_words: number | null;
          total_words: number | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      retrievability_forecast: {
        Row: {
          avg_retrievability_percent: number | null;
          critical_words: number | null;
          forecast_date: string | null;
          urgent_words: number | null;
          user_id: string | null;
          word_count: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      user_study_stats: {
        Row: {
          avg_difficulty: number | null;
          avg_stability: number | null;
          due_words: number | null;
          learning_words: number | null;
          mastered_words: number | null;
          total_words: number | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      delete_user_account: { Args: { user_id: string }; Returns: undefined };
      grade_first_review: {
        Args: {
          p_attempt: string;
          p_expected?: Json;
          p_grade?: string;
          p_previous?: string;
          p_root: number;
          p_update?: Json;
        };
        Returns: Json;
      };
      save_reader_word:
        | {
            Args: { p_insert?: boolean; p_intent: string; p_root: number };
            Returns: Json;
          }
        | {
            Args: {
              p_expected_owner: string;
              p_insert: boolean;
              p_intent: string;
              p_root: number;
            };
            Returns: Json;
          };
      update_reading_progress_monotonic: {
        Args: {
          p_article_id: number;
          p_last_sentence_read: number;
          p_total_sentences: number;
          p_user_id: string;
        };
        Returns: undefined;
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
