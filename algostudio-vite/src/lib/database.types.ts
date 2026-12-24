export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      brands: {
        Row: {
          billing_address: string | null
          contact_person: string | null
          country: string | null
          created_at: string
          email: string | null
          gstin: string | null
          id: string
          instagram: string | null
          legal_name: string | null
          name: string
          phone: string | null
          state: string | null
          tax_form: string | null
          tax_form_signed_on: string | null
          updated_at: string
          upi_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_address?: string | null
          contact_person?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          gstin?: string | null
          id?: string
          instagram?: string | null
          legal_name?: string | null
          name: string
          phone?: string | null
          state?: string | null
          tax_form?: string | null
          tax_form_signed_on?: string | null
          updated_at?: string
          upi_id?: string | null
          user_id?: string
        }
        Update: {
          billing_address?: string | null
          contact_person?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          gstin?: string | null
          id?: string
          instagram?: string | null
          legal_name?: string | null
          name?: string
          phone?: string | null
          state?: string | null
          tax_form?: string | null
          tax_form_signed_on?: string | null
          updated_at?: string
          upi_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      deals: {
        Row: {
          agency_commission_pct: number | null
          brand_id: string
          cancelled_on: string | null
          content_required: boolean
          created_at: string
          currency: string
          deal_type: string
          declined_on: string | null
          delivered_on: string | null
          disclosure_default: boolean
          evidence_link: string | null
          exclusivity_category: string | null
          exclusivity_ends_on: string | null
          gifted_value: number | null
          hook_variants: number
          id: string
          invoiced_on: string | null
          kill_fee: number | null
          notes: string | null
          offer_amount: number | null
          offer_reminded_on: string | null
          offer_sent_on: string | null
          payment_terms: string | null
          po_number: string | null
          product_description: string | null
          product_kept: boolean
          product_value: number | null
          project_name: string
          raw_footage_fee: number | null
          raw_footage_included: boolean
          received_on: string | null
          revisions: number
          shipped_on: string | null
          terms_agreed_on: string | null
          updated_at: string
          usage_ends_on: string | null
          usage_rights: string | null
          usage_starts_on: string | null
          usage_type: string | null
          user_id: string
          value_basis: string | null
        }
        ComputedFields: never
        Insert: {
          agency_commission_pct?: number | null
          brand_id: string
          cancelled_on?: string | null
          content_required?: boolean
          created_at?: string
          currency?: string
          deal_type?: string
          declined_on?: string | null
          delivered_on?: string | null
          disclosure_default?: boolean
          evidence_link?: string | null
          exclusivity_category?: string | null
          exclusivity_ends_on?: string | null
          gifted_value?: number | null
          hook_variants?: number
          id?: string
          invoiced_on?: string | null
          kill_fee?: number | null
          notes?: string | null
          offer_amount?: number | null
          offer_reminded_on?: string | null
          offer_sent_on?: string | null
          payment_terms?: string | null
          po_number?: string | null
          product_description?: string | null
          product_kept?: boolean
          product_value?: number | null
          project_name: string
          raw_footage_fee?: number | null
          raw_footage_included?: boolean
          received_on?: string | null
          revisions?: number
          shipped_on?: string | null
          terms_agreed_on?: string | null
          updated_at?: string
          usage_ends_on?: string | null
          usage_rights?: string | null
          usage_starts_on?: string | null
          usage_type?: string | null
          user_id?: string
          value_basis?: string | null
        }
        Update: {
          agency_commission_pct?: number | null
          brand_id?: string
          cancelled_on?: string | null
          content_required?: boolean
          created_at?: string
          currency?: string
          deal_type?: string
          declined_on?: string | null
          delivered_on?: string | null
          disclosure_default?: boolean
          evidence_link?: string | null
          exclusivity_category?: string | null
          exclusivity_ends_on?: string | null
          gifted_value?: number | null
          hook_variants?: number
          id?: string
          invoiced_on?: string | null
          kill_fee?: number | null
          notes?: string | null
          offer_amount?: number | null
          offer_reminded_on?: string | null
          offer_sent_on?: string | null
          payment_terms?: string | null
          po_number?: string | null
          product_description?: string | null
          product_kept?: boolean
          product_value?: number | null
          project_name?: string
          raw_footage_fee?: number | null
          raw_footage_included?: boolean
          received_on?: string | null
          revisions?: number
          shipped_on?: string | null
          terms_agreed_on?: string | null
          updated_at?: string
          usage_ends_on?: string | null
          usage_rights?: string | null
          usage_starts_on?: string | null
          usage_type?: string | null
          user_id?: string
          value_basis?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deals_brand_fkey"
            columns: ["brand_id", "user_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      gst_luts: {
        Row: {
          arn: string | null
          created_at: string
          filed_on: string | null
          fy_start: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          arn?: string | null
          created_at?: string
          filed_on?: string | null
          fy_start: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          arn?: string | null
          created_at?: string
          filed_on?: string | null
          fy_start?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      igst_skips: {
        Row: {
          billed_to: string | null
          created_at: string
          deal_id: string | null
          fy_start: number | null
          id: string
          invoice_number: string
          issued_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billed_to?: string | null
          created_at?: string
          deal_id?: string | null
          fy_start?: never
          id?: string
          invoice_number: string
          issued_on: string
          user_id?: string
        }
        Update: {
          billed_to?: string | null
          created_at?: string
          deal_id?: string | null
          fy_start?: never
          id?: string
          invoice_number?: string
          issued_on?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "igst_skips_deal_fkey"
            columns: ["deal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "igst_skips_deal_fkey"
            columns: ["deal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "deals_with_status"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      invoice_counters: {
        Row: {
          fy_start: number
          last_no: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          fy_start: number
          last_no: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          fy_start?: number
          last_no?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      invoice_counters_cy: {
        Row: {
          last_no: number
          updated_at: string
          user_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          last_no: number
          updated_at?: string
          user_id?: string
          year: number
        }
        Update: {
          last_no?: number
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      payment_receipts: {
        Row: {
          amount_received: number
          created_at: string
          credited_inr: number | null
          fees: number | null
          fees_currency: string | null
          fira_received_on: string | null
          id: string
          method: string | null
          payment_id: string
          received_on: string
          screenshot_path: string | null
          updated_at: string
          user_id: string
          utr: string | null
        }
        ComputedFields: never
        Insert: {
          amount_received: number
          created_at?: string
          credited_inr?: number | null
          fees?: number | null
          fees_currency?: string | null
          fira_received_on?: string | null
          id?: string
          method?: string | null
          payment_id: string
          received_on?: string
          screenshot_path?: string | null
          updated_at?: string
          user_id?: string
          utr?: string | null
        }
        Update: {
          amount_received?: number
          created_at?: string
          credited_inr?: number | null
          fees?: number | null
          fees_currency?: string | null
          fira_received_on?: string | null
          id?: string
          method?: string | null
          payment_id?: string
          received_on?: string
          screenshot_path?: string | null
          updated_at?: string
          user_id?: string
          utr?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_receipts_payment_fkey"
            columns: ["payment_id", "user_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "payment_receipts_payment_fkey"
            columns: ["payment_id", "user_id"]
            isOneToOne: false
            referencedRelation: "payments_with_balance"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          deal_id: string
          disputed_on: string | null
          due_date: string | null
          id: string
          invoice_number: string | null
          invoice_sent_on: string | null
          label: string
          updated_at: string
          user_id: string
          written_off_on: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          deal_id: string
          disputed_on?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          invoice_sent_on?: string | null
          label: string
          updated_at?: string
          user_id?: string
          written_off_on?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          deal_id?: string
          disputed_on?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          invoice_sent_on?: string | null
          label?: string
          updated_at?: string
          user_id?: string
          written_off_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_deal_fkey"
            columns: ["deal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "payments_deal_fkey"
            columns: ["deal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "deals_with_status"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          billing_saved_at: string | null
          created_at: string
          full_name: string | null
          gst_rate: number
          gst_registered: boolean
          gstin: string | null
          id: string
          invoice_prefix: string
          pan: string | null
          payout_account_name: string | null
          payout_account_number: string | null
          payout_bank_name: string | null
          payout_ifsc: string | null
          payout_swift: string | null
          payout_upi: string | null
          region: string
          region_confirmed: boolean
          sac_code: string | null
          signature_png: string | null
          state: string | null
          tax_set_aside_pct: number
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          billing_saved_at?: string | null
          created_at?: string
          full_name?: string | null
          gst_rate?: number
          gst_registered?: boolean
          gstin?: string | null
          id: string
          invoice_prefix?: string
          pan?: string | null
          payout_account_name?: string | null
          payout_account_number?: string | null
          payout_bank_name?: string | null
          payout_ifsc?: string | null
          payout_swift?: string | null
          payout_upi?: string | null
          region?: string
          region_confirmed?: boolean
          sac_code?: string | null
          signature_png?: string | null
          state?: string | null
          tax_set_aside_pct?: number
          timezone?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          billing_saved_at?: string | null
          created_at?: string
          full_name?: string | null
          gst_rate?: number
          gst_registered?: boolean
          gstin?: string | null
          id?: string
          invoice_prefix?: string
          pan?: string | null
          payout_account_name?: string | null
          payout_account_number?: string | null
          payout_bank_name?: string | null
          payout_ifsc?: string | null
          payout_swift?: string | null
          payout_upi?: string | null
          region?: string
          region_confirmed?: boolean
          sac_code?: string | null
          signature_png?: string | null
          state?: string | null
          tax_set_aside_pct?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      scheduled_posts: {
        Row: {
          approval_due_on: string | null
          caption: string | null
          created_at: string
          deal_id: string | null
          disclosure_required: boolean
          format: string
          id: string
          is_draft: boolean
          missed_nudge_sent_at: string | null
          platform: string
          post_at: string | null
          post_on: string
          post_url: string | null
          posted_at: string | null
          remind_minutes_before: number | null
          reminder_sent_at: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approval_due_on?: string | null
          caption?: string | null
          created_at?: string
          deal_id?: string | null
          disclosure_required?: boolean
          format?: string
          id?: string
          is_draft?: boolean
          missed_nudge_sent_at?: string | null
          platform?: string
          post_at?: string | null
          post_on: string
          post_url?: string | null
          posted_at?: string | null
          remind_minutes_before?: number | null
          reminder_sent_at?: string | null
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          approval_due_on?: string | null
          caption?: string | null
          created_at?: string
          deal_id?: string | null
          disclosure_required?: boolean
          format?: string
          id?: string
          is_draft?: boolean
          missed_nudge_sent_at?: string | null
          platform?: string
          post_at?: string | null
          post_on?: string
          post_url?: string | null
          posted_at?: string | null
          remind_minutes_before?: number | null
          reminder_sent_at?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_posts_deal_fkey"
            columns: ["deal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "scheduled_posts_deal_fkey"
            columns: ["deal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "deals_with_status"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      signup_settings: {
        Row: {
          id: boolean
          max_users: number | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          max_users?: number | null
        }
        Update: {
          id?: boolean
          max_users?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      deals_with_status: {
        Row: {
          agency_commission_pct: number | null
          blocker: string | null
          brand_id: string | null
          brand_name: string | null
          cancelled_on: string | null
          content_required: boolean | null
          created_at: string | null
          currency: string | null
          deal_type: string | null
          declined_on: string | null
          delivered_on: string | null
          disclosure_default: boolean | null
          evidence_link: string | null
          exclusivity_category: string | null
          exclusivity_ends_on: string | null
          gifted_value: number | null
          hook_variants: number | null
          id: string | null
          invoiced_on: string | null
          kill_fee: number | null
          next_action: string | null
          notes: string | null
          offer_amount: number | null
          offer_reminded_on: string | null
          offer_sent_on: string | null
          open_payment_count: number | null
          payment_count: number | null
          payment_terms: string | null
          po_number: string | null
          product_description: string | null
          product_kept: boolean | null
          product_value: number | null
          project_name: string | null
          raw_footage_fee: number | null
          raw_footage_included: boolean | null
          received_on: string | null
          revisions: number | null
          shipped_on: string | null
          status: string | null
          terms_agreed_on: string | null
          updated_at: string | null
          usage_ends_on: string | null
          usage_rights: string | null
          usage_starts_on: string | null
          usage_type: string | null
          user_id: string | null
          value_basis: string | null
          waiting_for_reply: boolean | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "deals_brand_fkey"
            columns: ["brand_id", "user_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      payments_with_balance: {
        Row: {
          amount: number | null
          created_at: string | null
          currency: string | null
          deal_id: string | null
          disputed_on: string | null
          due_date: string | null
          id: string | null
          invoice_number: string | null
          invoice_sent_on: string | null
          is_fully_paid: boolean | null
          label: string | null
          outstanding_amount: number | null
          receipt_count: number | null
          received_amount: number | null
          updated_at: string | null
          user_id: string | null
          written_off_on: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "payments_deal_fkey"
            columns: ["deal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "payments_deal_fkey"
            columns: ["deal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "deals_with_status"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
    }
    Functions: {
      calc_claim_signup: {
        Args: { p_session: string | null; p_ref: string | null }
        Returns: undefined
      }
      claim_invoice_number: { Args: { p_issue_on: string }; Returns: string }
      claim_invoice_number_cy: { Args: { p_issue_on: string }; Returns: string }
      compute_deal_status: {
        Args: {
          p_cancelled_on: string
          p_declined_on: string
          p_delivered_on?: string
          p_invoiced_on?: string
          p_offer_reminded_on: string
          p_offer_sent_on: string
          p_open_payment_count: number
          p_payment_count: number
          p_received_payment_count?: number
          p_terms_agreed_on: string
        }
        Returns: {
          blocker: string
          next_action: string
          status: string
        }[]
      }
      deal_status: {
        Args: { p_deal_id: string }
        Returns: {
          blocker: string
          next_action: string
          status: string
        }[]
      }
      financial_year_start: { Args: { p_on: string }; Returns: number }
      format_invoice_number: {
        Args: { p_fy_start: number; p_no: number; p_prefix: string }
        Returns: string
      }
      format_invoice_number_cy: {
        Args: { p_no: number; p_prefix: string; p_year: number }
        Returns: string
      }
      insights_summary: {
        Args: { p_today?: string }
        Returns: {
          currency: string
          oldest_overdue_brand: string
          oldest_overdue_due_date: string
          oldest_overdue_label: string
          on_time_count: number
          on_time_percent: number
          overdue_amount: number
          overdue_count: number
          paid_count: number
          top_brand_deal_count: number
          top_brand_id: string
          top_brand_name: string
          top_brand_received: number
        }[]
      }
      money_summary: {
        Args: { p_today?: string }
        Returns: {
          currency: string
          disputed: number
          overdue: number
          received: number
          total_owed: number
          waiting_to_be_paid: number
        }[]
      }
      peek_invoice_number: { Args: { p_issue_on: string }; Returns: string }
      peek_invoice_number_cy: { Args: { p_issue_on: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
