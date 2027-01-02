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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      advisor_monthly: {
        Row: {
          aum: number | null
          created_at: string
          household_id: string
          id: string
          month: string
          nna: number | null
          production: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aum?: number | null
          created_at?: string
          household_id: string
          id?: string
          month: string
          nna?: number | null
          production?: number | null
          updated_at?: string
        }
        Update: {
          aum?: number | null
          created_at?: string
          household_id?: string
          id?: string
          month?: string
          nna?: number | null
          production?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_insights_cache: {
        Row: {
          created_at: string
          generated_at: string
          household_id: string
          id: string
          insights: NonNullable<Json>
          kind: string
          month: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          generated_at?: string
          household_id: string
          id?: string
          insights?: NonNullable<Json>
          kind: string
          month?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          generated_at?: string
          household_id?: string
          id?: string
          insights?: NonNullable<Json>
          kind?: string
          month?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_insights_cache_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      app_config: {
        Row: {
          id: number
          signup_mode: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          signup_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          signup_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      budget_amount_overrides: {
        Row: {
          amount: number
          created_at: string
          household_id: string
          id: string
          kind: string
          month: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          household_id: string
          id?: string
          kind: string
          month: string
          slug: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          household_id?: string
          id?: string
          kind?: string
          month?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      budget_categories: {
        Row: {
          budgeted: number
          created_at: string
          end_month: string | null
          group: string
          household_id: string
          id: string
          name: string
          notes_required: boolean
          slug: string
          sort_order: number
          start_month: string | null
        }
        ComputedFields: never
        Insert: {
          budgeted?: number
          created_at?: string
          end_month?: string | null
          group: string
          household_id: string
          id?: string
          name: string
          notes_required?: boolean
          slug: string
          sort_order?: number
          start_month?: string | null
        }
        Update: {
          budgeted?: number
          created_at?: string
          end_month?: string | null
          group?: string
          household_id?: string
          id?: string
          name?: string
          notes_required?: boolean
          slug?: string
          sort_order?: number
          start_month?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "budget_categories_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_month_funding: {
        Row: {
          bank_sources: NonNullable<Json>
          checking_balance: number | null
          created_at: string
          credit_card_due: number | null
          excluded_deposits: NonNullable<Json>
          household_id: string
          id: string
          month: string
          net_income: NonNullable<Json>
          one_offs: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bank_sources?: NonNullable<Json>
          checking_balance?: number | null
          created_at?: string
          credit_card_due?: number | null
          excluded_deposits?: NonNullable<Json>
          household_id: string
          id?: string
          month: string
          net_income?: NonNullable<Json>
          one_offs?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          bank_sources?: NonNullable<Json>
          checking_balance?: number | null
          created_at?: string
          credit_card_due?: number | null
          excluded_deposits?: NonNullable<Json>
          household_id?: string
          id?: string
          month?: string
          net_income?: NonNullable<Json>
          one_offs?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_month_funding_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_month_snapshots: {
        Row: {
          categories: NonNullable<Json>
          created_at: string
          fixed_expenses: NonNullable<Json>
          household_id: string
          id: string
          month: string
          transactions_summary: NonNullable<Json>
          transfers: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          categories?: NonNullable<Json>
          created_at?: string
          fixed_expenses?: NonNullable<Json>
          household_id: string
          id?: string
          month: string
          transactions_summary?: NonNullable<Json>
          transfers?: NonNullable<Json>
        }
        Update: {
          categories?: NonNullable<Json>
          created_at?: string
          fixed_expenses?: NonNullable<Json>
          household_id?: string
          id?: string
          month?: string
          transactions_summary?: NonNullable<Json>
          transfers?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "budget_month_snapshots_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_transfers: {
        Row: {
          amount: number
          created_at: string
          date: string
          from_category_slug: string
          household_id: string
          id: string
          to_category_slug: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          date?: string
          from_category_slug: string
          household_id: string
          id?: string
          to_category_slug: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          from_category_slug?: string
          household_id?: string
          id?: string
          to_category_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_transfers_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      category_bucket_map: {
        Row: {
          bucket_key: string
          category_kind: string
          category_slug: string
          created_at: string
          household_id: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          category_kind?: string
          category_slug: string
          created_at?: string
          household_id: string
          id?: string
          updated_at?: string
        }
        Update: {
          bucket_key?: string
          category_kind?: string
          category_slug?: string
          created_at?: string
          household_id?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      claude_connections: {
        Row: {
          created_at: string
          enabled: boolean
          household_id: string
          last_used_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          household_id: string
          last_used_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          household_id?: string
          last_used_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "claude_connections_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      claude_tool_calls: {
        Row: {
          created_at: string
          id: string
          tool_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tool_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          tool_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "claude_tool_calls_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "claude_connections"
            referencedColumns: ["user_id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      financial_profiles: {
        Row: {
          annual_gross_income: number
          created_at: string
          debts: NonNullable<Json>
          dependents: NonNullable<Json>
          emergency_fund_balance: number | null
          estimated_home_value: number | null
          filing_status: string
          has_life_insurance: boolean | null
          household_id: string
          housing_type: string
          id: string
          income_type: string
          lease_end_date: string | null
          life_insurance_coverage: number | null
          life_insurance_coverages: NonNullable<Json>
          member_incomes: NonNullable<Json>
          monthly_additions_per_key: Json | null
          monthly_rent: number | null
          mortgage_balance: number | null
          mortgage_breakdown_enabled: boolean | null
          mortgage_escrow: number | null
          mortgage_extra: number | null
          mortgage_loan_type: string | null
          mortgage_payment: number | null
          mortgage_pi: number | null
          mortgage_rate: number | null
          mortgage_statement_month: string | null
          non_retirement_intent: NonNullable<Json>
          non_retirement_investments: number | null
          non_retirement_per_member: NonNullable<Json>
          renters_insurance: boolean | null
          renters_insurance_premium: number | null
          retirement_balance: number | null
          retirement_balance_per_member: NonNullable<Json>
          roth_balance_per_member: NonNullable<Json>
          roth_retirement_balance: number | null
          state: string | null
          total_investment_balance: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_gross_income?: number
          created_at?: string
          debts?: NonNullable<Json>
          dependents?: NonNullable<Json>
          emergency_fund_balance?: number | null
          estimated_home_value?: number | null
          filing_status?: string
          has_life_insurance?: boolean | null
          household_id: string
          housing_type?: string
          id?: string
          income_type?: string
          lease_end_date?: string | null
          life_insurance_coverage?: number | null
          life_insurance_coverages?: NonNullable<Json>
          member_incomes?: NonNullable<Json>
          monthly_additions_per_key?: Json | null
          monthly_rent?: number | null
          mortgage_balance?: number | null
          mortgage_breakdown_enabled?: boolean | null
          mortgage_escrow?: number | null
          mortgage_extra?: number | null
          mortgage_loan_type?: string | null
          mortgage_payment?: number | null
          mortgage_pi?: number | null
          mortgage_rate?: number | null
          mortgage_statement_month?: string | null
          non_retirement_intent?: NonNullable<Json>
          non_retirement_investments?: number | null
          non_retirement_per_member?: NonNullable<Json>
          renters_insurance?: boolean | null
          renters_insurance_premium?: number | null
          retirement_balance?: number | null
          retirement_balance_per_member?: NonNullable<Json>
          roth_balance_per_member?: NonNullable<Json>
          roth_retirement_balance?: number | null
          state?: string | null
          total_investment_balance?: number | null
          updated_at?: string
        }
        Update: {
          annual_gross_income?: number
          created_at?: string
          debts?: NonNullable<Json>
          dependents?: NonNullable<Json>
          emergency_fund_balance?: number | null
          estimated_home_value?: number | null
          filing_status?: string
          has_life_insurance?: boolean | null
          household_id?: string
          housing_type?: string
          id?: string
          income_type?: string
          lease_end_date?: string | null
          life_insurance_coverage?: number | null
          life_insurance_coverages?: NonNullable<Json>
          member_incomes?: NonNullable<Json>
          monthly_additions_per_key?: Json | null
          monthly_rent?: number | null
          mortgage_balance?: number | null
          mortgage_breakdown_enabled?: boolean | null
          mortgage_escrow?: number | null
          mortgage_extra?: number | null
          mortgage_loan_type?: string | null
          mortgage_payment?: number | null
          mortgage_pi?: number | null
          mortgage_rate?: number | null
          mortgage_statement_month?: string | null
          non_retirement_intent?: NonNullable<Json>
          non_retirement_investments?: number | null
          non_retirement_per_member?: NonNullable<Json>
          renters_insurance?: boolean | null
          renters_insurance_premium?: number | null
          retirement_balance?: number | null
          retirement_balance_per_member?: NonNullable<Json>
          roth_balance_per_member?: NonNullable<Json>
          roth_retirement_balance?: number | null
          state?: string | null
          total_investment_balance?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      fixed_expenses: {
        Row: {
          amount: number
          created_at: string
          end_month: string | null
          group: string
          household_id: string
          id: string
          name: string
          notes_required: boolean
          slug: string
          sort_order: number
          start_month: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          end_month?: string | null
          group: string
          household_id: string
          id?: string
          name: string
          notes_required?: boolean
          slug: string
          sort_order?: number
          start_month?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          end_month?: string | null
          group?: string
          household_id?: string
          id?: string
          name?: string
          notes_required?: boolean
          slug?: string
          sort_order?: number
          start_month?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fixed_expenses_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      giving_entries: {
        Row: {
          amount: number
          created_at: string
          gift_date: string
          household_id: string
          id: string
          notes: string | null
          recipient: string
          recurring_id: string | null
          recurring_month: string | null
          skipped: boolean
          split_from: string | null
          type: string
          unassigned: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          gift_date: string
          household_id: string
          id?: string
          notes?: string | null
          recipient?: string
          recurring_id?: string | null
          recurring_month?: string | null
          skipped?: boolean
          split_from?: string | null
          type: string
          unassigned?: boolean
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          gift_date?: string
          household_id?: string
          id?: string
          notes?: string | null
          recipient?: string
          recurring_id?: string | null
          recurring_month?: string | null
          skipped?: boolean
          split_from?: string | null
          type?: string
          unassigned?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "giving_entries_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "giving_recurring"
            referencedColumns: ["id"]
          },
        ]
      }
      giving_recurring: {
        Row: {
          amount: number
          created_at: string
          end_month: string | null
          household_id: string
          id: string
          kind: string
          notes: string | null
          recipient: string
          sort_order: number
          start_month: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          end_month?: string | null
          household_id?: string
          id?: string
          kind?: string
          notes?: string | null
          recipient: string
          sort_order?: number
          start_month: string
          type: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          end_month?: string | null
          household_id?: string
          id?: string
          kind?: string
          notes?: string | null
          recipient?: string
          sort_order?: number
          start_month?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "giving_recurring_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_definitions: {
        Row: {
          active: boolean
          created_at: string
          household_id: string
          id: string
          kind: string
          name: string
          period: string
          section: string
          sort_order: number
          start_date: string
          sub_target: number | null
          target: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          household_id: string
          id?: string
          kind?: string
          name: string
          period?: string
          section?: string
          sort_order?: number
          start_date?: string
          sub_target?: number | null
          target?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          household_id?: string
          id?: string
          kind?: string
          name?: string
          period?: string
          section?: string
          sort_order?: number
          start_date?: string
          sub_target?: number | null
          target?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      habit_logs: {
        Row: {
          created_at: string
          habit_id: string
          household_id: string
          id: string
          log_date: string
          updated_at: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          habit_id: string
          household_id: string
          id?: string
          log_date: string
          updated_at?: string
          user_id: string
          value?: number
        }
        Update: {
          created_at?: string
          habit_id?: string
          household_id?: string
          id?: string
          log_date?: string
          updated_at?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habit_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_note_entries: {
        Row: {
          created_at: string
          entry_date: string
          habit_id: string
          household_id: string
          id: string
          recipient: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_date: string
          habit_id: string
          household_id: string
          id?: string
          recipient: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entry_date?: string
          habit_id?: string
          household_id?: string
          id?: string
          recipient?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_note_entries_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habit_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_workout_entries: {
        Row: {
          created_at: string
          entry_date: string
          habit_id: string
          household_id: string
          id: string
          note: string | null
          updated_at: string
          user_id: string
          workout_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_date: string
          habit_id: string
          household_id: string
          id?: string
          note?: string | null
          updated_at?: string
          user_id: string
          workout_type: string
        }
        Update: {
          created_at?: string
          entry_date?: string
          habit_id?: string
          household_id?: string
          id?: string
          note?: string | null
          updated_at?: string
          user_id?: string
          workout_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_workout_entries_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habit_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      home_list_items: {
        Row: {
          auto_due_date: string | null
          completed: boolean
          completed_at: string | null
          created_at: string
          created_by: string
          due_date: string | null
          due_time: string | null
          household_id: string
          id: string
          list_type: string
          notes: string | null
          recurrence: Json | null
          series_id: string | null
          source: string | null
          spawned_from: string | null
          text: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          auto_due_date?: string | null
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          created_by?: string
          due_date?: string | null
          due_time?: string | null
          household_id: string
          id?: string
          list_type: string
          notes?: string | null
          recurrence?: Json | null
          series_id?: string | null
          source?: string | null
          spawned_from?: string | null
          text: string
          user_id?: string | null
        }
        Update: {
          auto_due_date?: string | null
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          created_by?: string
          due_date?: string | null
          due_time?: string | null
          household_id?: string
          id?: string
          list_type?: string
          notes?: string | null
          recurrence?: Json | null
          series_id?: string | null
          source?: string | null
          spawned_from?: string | null
          text?: string
          user_id?: string | null
        }
        Relationships: []
      }
      household_calendars: {
        Row: {
          added_by: string
          color: string | null
          created_at: string
          google_calendar_id: string | null
          household_id: string
          ics_url: string
          id: string
          label: string
          owner_user_id: string | null
          read_only: boolean
        }
        ComputedFields: never
        Insert: {
          added_by?: string
          color?: string | null
          created_at?: string
          google_calendar_id?: string | null
          household_id: string
          ics_url: string
          id?: string
          label?: string
          owner_user_id?: string | null
          read_only?: boolean
        }
        Update: {
          added_by?: string
          color?: string | null
          created_at?: string
          google_calendar_id?: string | null
          household_id?: string
          ics_url?: string
          id?: string
          label?: string
          owner_user_id?: string | null
          read_only?: boolean
        }
        Relationships: []
      }
      households: {
        Row: {
          active_month: string
          created_at: string
          has_kids: boolean
          has_pets: boolean
          id: string
          name: string
          onboarding_completed: boolean
          planning_data: NonNullable<Json>
          stewardship_mode: boolean
        }
        ComputedFields: never
        Insert: {
          active_month?: string
          created_at?: string
          has_kids?: boolean
          has_pets?: boolean
          id?: string
          name?: string
          onboarding_completed?: boolean
          planning_data?: NonNullable<Json>
          stewardship_mode?: boolean
        }
        Update: {
          active_month?: string
          created_at?: string
          has_kids?: boolean
          has_pets?: boolean
          id?: string
          name?: string
          onboarding_completed?: boolean
          planning_data?: NonNullable<Json>
          stewardship_mode?: boolean
        }
        Relationships: []
      }
      income_deposits: {
        Row: {
          amount: number
          created_at: string
          entry_id: string
          household_id: string
          id: string
          label: string
          pay_date: string | null
          skipped: boolean
          sort_order: number
          source: string
          transaction_ref: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          entry_id: string
          household_id: string
          id?: string
          label?: string
          pay_date?: string | null
          skipped?: boolean
          sort_order?: number
          source?: string
          transaction_ref?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          entry_id?: string
          household_id?: string
          id?: string
          label?: string
          pay_date?: string | null
          skipped?: boolean
          sort_order?: number
          source?: string
          transaction_ref?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "income_deposits_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "income_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      income_entries: {
        Row: {
          amount: number
          created_at: string
          household_id: string
          id: string
          month: number
          source_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          household_id: string
          id?: string
          month: number
          source_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          household_id?: string
          id?: string
          month?: number
          source_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "income_entries_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "income_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      income_sources: {
        Row: {
          bank_account: string | null
          bank_match: string | null
          created_at: string
          deposits_per_month: number
          household_id: string
          id: string
          name: string
          sort_order: number
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          bank_account?: string | null
          bank_match?: string | null
          created_at?: string
          deposits_per_month?: number
          household_id: string
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          year: number
        }
        Update: {
          bank_account?: string | null
          bank_match?: string | null
          created_at?: string
          deposits_per_month?: number
          household_id?: string
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      invites: {
        Row: {
          code: string
          created_at: string
          created_by: string
          email: string | null
          expires_at: string
          household_id: string | null
          id: string
          revoked_at: string | null
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          email?: string | null
          expires_at?: string
          household_id?: string | null
          id?: string
          revoked_at?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          email?: string | null
          expires_at?: string
          household_id?: string | null
          id?: string
          revoked_at?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      mfa_attempt_log: {
        Row: {
          attempt_type: Database["public"]["Enums"]["mfa_attempt_type"]
          created_at: string
          id: string
          ip_address: string | null
          success: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_type: Database["public"]["Enums"]["mfa_attempt_type"]
          created_at?: string
          id?: string
          ip_address?: string | null
          success: boolean
          user_id: string
        }
        Update: {
          attempt_type?: Database["public"]["Enums"]["mfa_attempt_type"]
          created_at?: string
          id?: string
          ip_address?: string | null
          success?: boolean
          user_id?: string
        }
        Relationships: []
      }
      mfa_audit_log: {
        Row: {
          created_at: string
          event: Database["public"]["Enums"]["mfa_audit_event"]
          id: string
          ip_address: string | null
          metadata: NonNullable<Json>
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: Database["public"]["Enums"]["mfa_audit_event"]
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event?: Database["public"]["Enums"]["mfa_audit_event"]
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      mfa_email_codes: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          ip_address: string | null
          purpose: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          ip_address?: string | null
          purpose: string
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          ip_address?: string | null
          purpose?: string
          user_id?: string
        }
        Relationships: []
      }
      mfa_trusted_devices: {
        Row: {
          created_at: string
          device_label: string | null
          expires_at: string
          id: string
          last_used_at: string | null
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_label?: string | null
          expires_at: string
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_label?: string | null
          expires_at?: string
          id?: string
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      morning_briefs: {
        Row: {
          body: string
          brief_date: string
          created_at: string
          focus: NonNullable<Json>
          focus_done: NonNullable<Json>
          household_id: string
          id: string
          news: NonNullable<Json>
          posted_at: string
          summary: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          brief_date: string
          created_at?: string
          focus?: NonNullable<Json>
          focus_done?: NonNullable<Json>
          household_id: string
          id?: string
          news?: NonNullable<Json>
          posted_at?: string
          summary?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          brief_date?: string
          created_at?: string
          focus?: NonNullable<Json>
          focus_done?: NonNullable<Json>
          household_id?: string
          id?: string
          news?: NonNullable<Json>
          posted_at?: string
          summary?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "morning_briefs_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_prefs: {
        Row: {
          last_sent_date: string | null
          morning_enabled: boolean
          morning_time: string
          todo_reminders_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_sent_date?: string | null
          morning_enabled?: boolean
          morning_time?: string
          todo_reminders_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          last_sent_date?: string | null
          morning_enabled?: boolean
          morning_time?: string
          todo_reminders_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      nw_line_items: {
        Row: {
          active: boolean
          category: string
          created_at: string
          household_id: string
          id: string
          is_business_equity: boolean
          is_business_loan: boolean
          name: string
          section: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          created_at?: string
          household_id: string
          id?: string
          is_business_equity?: boolean
          is_business_loan?: boolean
          name: string
          section: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          household_id?: string
          id?: string
          is_business_equity?: boolean
          is_business_loan?: boolean
          name?: string
          section?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      nw_snapshots: {
        Row: {
          created_at: string
          household_id: string
          id: string
          snapshot_month: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          household_id: string
          id?: string
          snapshot_month: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          household_id?: string
          id?: string
          snapshot_month?: string
          updated_at?: string
        }
        Relationships: []
      }
      nw_values: {
        Row: {
          amount: number
          created_at: string
          household_id: string
          id: string
          line_item_id: string
          snapshot_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          household_id: string
          id?: string
          line_item_id: string
          snapshot_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          household_id?: string
          id?: string
          line_item_id?: string
          snapshot_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nw_values_line_item_id_fkey"
            columns: ["line_item_id"]
            isOneToOne: false
            referencedRelation: "nw_line_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nw_values_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "nw_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      plaid_accounts: {
        Row: {
          account_category: string
          app_account: string | null
          created_at: string
          household_id: string
          id: string
          mask: string | null
          name: string
          nickname: string | null
          official_name: string | null
          plaid_account_id: string
          plaid_item_id: string
          subtype: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          account_category?: string
          app_account?: string | null
          created_at?: string
          household_id: string
          id?: string
          mask?: string | null
          name?: string
          nickname?: string | null
          official_name?: string | null
          plaid_account_id: string
          plaid_item_id: string
          subtype?: string | null
          type?: string
        }
        Update: {
          account_category?: string
          app_account?: string | null
          created_at?: string
          household_id?: string
          id?: string
          mask?: string | null
          name?: string
          nickname?: string | null
          official_name?: string | null
          plaid_account_id?: string
          plaid_item_id?: string
          subtype?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "plaid_accounts_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plaid_accounts_plaid_item_id_fkey"
            columns: ["plaid_item_id"]
            isOneToOne: false
            referencedRelation: "plaid_items"
            referencedColumns: ["id"]
          },
        ]
      }
      plaid_cardholders: {
        Row: {
          created_at: string
          household_id: string
          id: string
          match_patterns: string[]
          name: string
          plaid_account_id: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          household_id: string
          id?: string
          match_patterns?: string[]
          name: string
          plaid_account_id: string
          slug: string
        }
        Update: {
          created_at?: string
          household_id?: string
          id?: string
          match_patterns?: string[]
          name?: string
          plaid_account_id?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "plaid_cardholders_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plaid_cardholders_plaid_account_id_fkey"
            columns: ["plaid_account_id"]
            isOneToOne: false
            referencedRelation: "plaid_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      plaid_items: {
        Row: {
          access_token: string | null
          created_at: string
          cursor: string | null
          household_id: string
          id: string
          institution_name: string
          item_id: string
          last_successful_sync_at: string | null
          last_sync_attempt_at: string | null
          last_sync_error: string | null
          last_synced_at: string | null
          requires_reconnect: boolean
          sync_failure_count: number
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          created_at?: string
          cursor?: string | null
          household_id: string
          id?: string
          institution_name?: string
          item_id: string
          last_successful_sync_at?: string | null
          last_sync_attempt_at?: string | null
          last_sync_error?: string | null
          last_synced_at?: string | null
          requires_reconnect?: boolean
          sync_failure_count?: number
        }
        Update: {
          access_token?: string | null
          created_at?: string
          cursor?: string | null
          household_id?: string
          id?: string
          institution_name?: string
          item_id?: string
          last_successful_sync_at?: string | null
          last_sync_attempt_at?: string | null
          last_sync_error?: string | null
          last_synced_at?: string | null
          requires_reconnect?: boolean
          sync_failure_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "plaid_items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      plaid_tokens: {
        Row: {
          access_token: string
          created_at: string
          id: string
          plaid_item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          id?: string
          plaid_item_id: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          created_at?: string
          id?: string
          plaid_item_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plaid_tokens_plaid_item_id_fkey"
            columns: ["plaid_item_id"]
            isOneToOne: true
            referencedRelation: "plaid_items"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_initial: string
          created_at: string
          display_name: string
          household_id: string
          id: string
          last_seen_at: string | null
          theme: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_initial?: string
          created_at?: string
          display_name: string
          household_id: string
          id?: string
          last_seen_at?: string | null
          theme?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_initial?: string
          created_at?: string
          display_name?: string
          household_id?: string
          id?: string
          last_seen_at?: string | null
          theme?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          created_at: string
          device_label: string | null
          endpoint: string
          id: string
          keys: NonNullable<Json>
          last_success_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_label?: string | null
          endpoint: string
          id?: string
          keys: NonNullable<Json>
          last_success_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_label?: string | null
          endpoint?: string
          id?: string
          keys?: NonNullable<Json>
          last_success_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      retreat_goals: {
        Row: {
          category: string
          created_at: string
          habit_id: string | null
          horizon: string
          household_id: string
          id: string
          linked_line_item_id: string | null
          linked_metric: string | null
          progress: NonNullable<Json>
          result: string | null
          result_note: string | null
          retreat_year: number
          sort_order: number
          target: number | null
          text: string
          tracking_type: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          habit_id?: string | null
          horizon: string
          household_id: string
          id?: string
          linked_line_item_id?: string | null
          linked_metric?: string | null
          progress?: NonNullable<Json>
          result?: string | null
          result_note?: string | null
          retreat_year: number
          sort_order?: number
          target?: number | null
          text: string
          tracking_type?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          habit_id?: string | null
          horizon?: string
          household_id?: string
          id?: string
          linked_line_item_id?: string | null
          linked_metric?: string | null
          progress?: NonNullable<Json>
          result?: string | null
          result_note?: string | null
          retreat_year?: number
          sort_order?: number
          target?: number | null
          text?: string
          tracking_type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retreat_goals_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habit_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retreat_goals_linked_line_item_id_fkey"
            columns: ["linked_line_item_id"]
            isOneToOne: false
            referencedRelation: "nw_line_items"
            referencedColumns: ["id"]
          },
        ]
      }
      retreat_scorecards: {
        Row: {
          created_at: string
          household_id: string
          id: string
          summary_line: string | null
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          household_id: string
          id?: string
          summary_line?: string | null
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          household_id?: string
          id?: string
          summary_line?: string | null
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      retreat_visions: {
        Row: {
          created_at: string
          household_id: string
          id: string
          label: string
          retreat_year: number
          sort_order: number
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          household_id: string
          id?: string
          label: string
          retreat_year: number
          sort_order?: number
          text: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          household_id?: string
          id?: string
          label?: string
          retreat_year?: number
          sort_order?: number
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      todo_reminders: {
        Row: {
          created_at: string
          id: string
          remind_at: string
          rule: NonNullable<Json>
          sent_at: string | null
          todo_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          remind_at: string
          rule: NonNullable<Json>
          sent_at?: string | null
          todo_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          remind_at?: string
          rule?: NonNullable<Json>
          sent_at?: string | null
          todo_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "todo_reminders_todo_id_fkey"
            columns: ["todo_id"]
            isOneToOne: false
            referencedRelation: "home_list_items"
            referencedColumns: ["id"]
          },
        ]
      }
      tool_states: {
        Row: {
          household_id: string
          id: string
          state_json: NonNullable<Json>
          tool_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          household_id: string
          id?: string
          state_json?: NonNullable<Json>
          tool_name: string
          updated_at?: string
        }
        Update: {
          household_id?: string
          id?: string
          state_json?: NonNullable<Json>
          tool_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          account: string
          amount: number
          budget_month: string
          category_slug: string
          created_at: string
          date: string
          description: string
          entered_by: string | null
          household_id: string
          id: string
          is_transfer_to_savings: boolean
          notes: string
          original_description: string | null
          plaid_transaction_id: string | null
          transaction_type: string
        }
        ComputedFields: never
        Insert: {
          account: string
          amount: number
          budget_month?: string
          category_slug: string
          created_at?: string
          date?: string
          description?: string
          entered_by?: string | null
          household_id: string
          id?: string
          is_transfer_to_savings?: boolean
          notes?: string
          original_description?: string | null
          plaid_transaction_id?: string | null
          transaction_type?: string
        }
        Update: {
          account?: string
          amount?: number
          budget_month?: string
          category_slug?: string
          created_at?: string
          date?: string
          description?: string
          entered_by?: string | null
          household_id?: string
          id?: string
          is_transfer_to_savings?: boolean
          notes?: string
          original_description?: string | null
          plaid_transaction_id?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      user_home_layouts: {
        Row: {
          budget_prefs: NonNullable<Json>
          calendar_visibility: NonNullable<Json>
          cards: NonNullable<Json>
          todo_visibility: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          budget_prefs?: NonNullable<Json>
          calendar_visibility?: NonNullable<Json>
          cards: NonNullable<Json>
          todo_visibility?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          budget_prefs?: NonNullable<Json>
          calendar_visibility?: NonNullable<Json>
          cards?: NonNullable<Json>
          todo_visibility?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_mfa_email_factors: {
        Row: {
          created_at: string
          disabled_at: string | null
          enrolled_at: string
          updated_at: string
          user_id: string
          verified_email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          disabled_at?: string | null
          enrolled_at?: string
          updated_at?: string
          user_id: string
          verified_email: string
        }
        Update: {
          created_at?: string
          disabled_at?: string | null
          enrolled_at?: string
          updated_at?: string
          user_id?: string
          verified_email?: string
        }
        Relationships: []
      }
      user_mfa_method_pref: {
        Row: {
          last_used_method: string | null
          preferred_method: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_used_method?: string | null
          preferred_method?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          last_used_method?: string | null
          preferred_method?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_mfa_recovery_codes: {
        Row: {
          code_hash: string
          consumed_at: string | null
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          household_id: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          household_id?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          household_id?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_giving_bucket: {
        Args: { _entry_id: string; _gifts: Json }
        Returns: undefined
      }
      change_recurring_amount: {
        Args: { _amount: number; _effective: string; _id: string }
        Returns: string
      }
      claude_begin_call: { Args: { _tool: string }; Returns: boolean }
      compute_remind_at: {
        Args: { _due_date: string; _due_time: string; _rule: Json }
        Returns: string
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      generate_recurring_giving: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_household_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_member_display_prefs: { Args: { _user_id: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_current_household_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_household_admin: {
        Args: { _household_id: string; _user_id: string }
        Returns: boolean
      }
      is_system_admin: { Args: { _user_id: string }; Returns: boolean }
      morning_summary_due: { Args: { _at?: string }; Returns: boolean }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      recent_failed_mfa_attempts: {
        Args: {
          _attempt_type?: Database["public"]["Enums"]["mfa_attempt_type"]
          _user_id: string
          _window_minutes?: number
        }
        Returns: number
      }
      revoke_all_trusted_devices: {
        Args: { _user_id: string }
        Returns: number
      }
      set_brief_focus_done: {
        Args: { _brief_date: string; _done: boolean; _title: string }
        Returns: boolean
      }
      set_budget_pref: {
        Args: { pref_key: string; pref_value: boolean }
        Returns: undefined
      }
      set_home_calendar_visibility: {
        Args: { calendar_id: string; visible: boolean }
        Returns: undefined
      }
      set_home_todo_visibility: {
        Args: { owner_key: string; visible: boolean }
        Returns: undefined
      }
      snooze_todo_reminder: {
        Args: { _action: string; _todo_id: string }
        Returns: string
      }
      sync_bank_income: { Args: Record<PropertyKey, never>; Returns: number }
      todo_reminders_due: { Args: { _at?: string }; Returns: boolean }
      todo_step: { Args: { _d: string; _rule: Json }; Returns: string }
      validate_invite_code: {
        Args: { _code: string; _email?: string }
        Returns: Json
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "member"
        | "system_admin"
        | "household_admin"
        | "household_member"
      mfa_attempt_type: "totp" | "recovery_code" | "email_code" | "password"
      mfa_audit_event:
        | "enroll_started"
        | "enroll_verified"
        | "enroll_failed"
        | "verify_success"
        | "verify_failed"
        | "disabled"
        | "recovery_code_used"
        | "recovery_codes_regenerated"
        | "email_enroll_started"
        | "email_enroll_verified"
        | "email_enroll_failed"
        | "email_disabled"
        | "method_pref_changed"
        | "trusted_devices_revoked"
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
    Enums: {
      app_role: [
        "admin",
        "member",
        "system_admin",
        "household_admin",
        "household_member",
      ],
      mfa_attempt_type: ["totp", "recovery_code", "email_code", "password"],
      mfa_audit_event: [
        "enroll_started",
        "enroll_verified",
        "enroll_failed",
        "verify_success",
        "verify_failed",
        "disabled",
        "recovery_code_used",
        "recovery_codes_regenerated",
        "email_enroll_started",
        "email_enroll_verified",
        "email_enroll_failed",
        "email_disabled",
        "method_pref_changed",
        "trusted_devices_revoked",
      ],
    },
  },
} as const
