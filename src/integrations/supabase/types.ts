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
      account_snapshots: {
        Row: {
          balance: number
          closed_trades_count: number
          connection_status: boolean
          drawdown_percent: number
          equity: number
          floating_pnl: number
          free_margin: number
          id: string
          last_sync: string
          margin: number
          open_trades_count: number
          robot_status: Database["public"]["Enums"]["robot_state"]
          snapshot_at: string
          today_profit: number
          trading_account_id: string
          vps_status: boolean
        }
        ComputedFields: never
        Insert: {
          balance?: number
          closed_trades_count?: number
          connection_status?: boolean
          drawdown_percent?: number
          equity?: number
          floating_pnl?: number
          free_margin?: number
          id?: string
          last_sync?: string
          margin?: number
          open_trades_count?: number
          robot_status?: Database["public"]["Enums"]["robot_state"]
          snapshot_at?: string
          today_profit?: number
          trading_account_id: string
          vps_status?: boolean
        }
        Update: {
          balance?: number
          closed_trades_count?: number
          connection_status?: boolean
          drawdown_percent?: number
          equity?: number
          floating_pnl?: number
          free_margin?: number
          id?: string
          last_sync?: string
          margin?: number
          open_trades_count?: number
          robot_status?: Database["public"]["Enums"]["robot_state"]
          snapshot_at?: string
          today_profit?: number
          trading_account_id?: string
          vps_status?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "account_snapshots_trading_account_id_fkey"
            columns: ["trading_account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          created_at: string
          id: string
          key_hash: string
          key_prefix: string
          label: string
          last_used_at: string | null
          revoked_at: string | null
          trading_account_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_hash: string
          key_prefix: string
          label?: string
          last_used_at?: string | null
          revoked_at?: string | null
          trading_account_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_hash?: string
          key_prefix?: string
          label?: string
          last_used_at?: string | null
          revoked_at?: string | null
          trading_account_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_trading_account_id_fkey"
            columns: ["trading_account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          at: string
          id: string
          meta: NonNullable<Json>
          target_id: string | null
          target_table: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          at?: string
          id?: string
          meta?: NonNullable<Json>
          target_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          at?: string
          id?: string
          meta?: NonNullable<Json>
          target_id?: string | null
          target_table?: string | null
        }
        Relationships: []
      }
      bridge_heartbeats: {
        Row: {
          agent: string | null
          connection_ok: boolean
          ip: unknown
          last_seen: string
          trading_account_id: string
          vps_ok: boolean
        }
        ComputedFields: never
        Insert: {
          agent?: string | null
          connection_ok?: boolean
          ip?: unknown
          last_seen?: string
          trading_account_id: string
          vps_ok?: boolean
        }
        Update: {
          agent?: string | null
          connection_ok?: boolean
          ip?: unknown
          last_seen?: string
          trading_account_id?: string
          vps_ok?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "bridge_heartbeats_trading_account_id_fkey"
            columns: ["trading_account_id"]
            isOneToOne: true
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      closed_trades: {
        Row: {
          closed_at: string
          duration_seconds: number | null
          entry_price: number
          exit_price: number
          id: string
          lot_size: number
          magic_number: number | null
          opened_at: string
          order_type: Database["public"]["Enums"]["order_type"]
          profit: number
          stop_loss: number | null
          symbol: string
          take_profit: number | null
          ticket: number
          trading_account_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at: string
          duration_seconds?: never
          entry_price: number
          exit_price: number
          id?: string
          lot_size: number
          magic_number?: number | null
          opened_at: string
          order_type: Database["public"]["Enums"]["order_type"]
          profit?: number
          stop_loss?: number | null
          symbol: string
          take_profit?: number | null
          ticket: number
          trading_account_id: string
        }
        Update: {
          closed_at?: string
          duration_seconds?: never
          entry_price?: number
          exit_price?: number
          id?: string
          lot_size?: number
          magic_number?: number | null
          opened_at?: string
          order_type?: Database["public"]["Enums"]["order_type"]
          profit?: number
          stop_loss?: number | null
          symbol?: string
          take_profit?: number | null
          ticket?: number
          trading_account_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "closed_trades_trading_account_id_fkey"
            columns: ["trading_account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      command_queue: {
        Row: {
          acked_at: string | null
          command: Database["public"]["Enums"]["command_kind"]
          delivered_at: string | null
          error: string | null
          id: string
          issued_at: string
          issued_by: string | null
          payload: NonNullable<Json>
          status: Database["public"]["Enums"]["command_status"]
          trading_account_id: string
        }
        ComputedFields: never
        Insert: {
          acked_at?: string | null
          command: Database["public"]["Enums"]["command_kind"]
          delivered_at?: string | null
          error?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          payload?: NonNullable<Json>
          status?: Database["public"]["Enums"]["command_status"]
          trading_account_id: string
        }
        Update: {
          acked_at?: string | null
          command?: Database["public"]["Enums"]["command_kind"]
          delivered_at?: string | null
          error?: string | null
          id?: string
          issued_at?: string
          issued_by?: string | null
          payload?: NonNullable<Json>
          status?: Database["public"]["Enums"]["command_status"]
          trading_account_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "command_queue_trading_account_id_fkey"
            columns: ["trading_account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          read: boolean
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          read?: boolean
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      open_trades: {
        Row: {
          current_profit: number
          entry_price: number
          id: string
          lot_size: number
          magic_number: number | null
          opened_at: string
          order_type: Database["public"]["Enums"]["order_type"]
          stop_loss: number | null
          symbol: string
          take_profit: number | null
          ticket: number
          trading_account_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          current_profit?: number
          entry_price: number
          id?: string
          lot_size: number
          magic_number?: number | null
          opened_at: string
          order_type: Database["public"]["Enums"]["order_type"]
          stop_loss?: number | null
          symbol: string
          take_profit?: number | null
          ticket: number
          trading_account_id: string
          updated_at?: string
        }
        Update: {
          current_profit?: number
          entry_price?: number
          id?: string
          lot_size?: number
          magic_number?: number | null
          opened_at?: string
          order_type?: Database["public"]["Enums"]["order_type"]
          stop_loss?: number | null
          symbol?: string
          take_profit?: number | null
          ticket?: number
          trading_account_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "open_trades_trading_account_id_fkey"
            columns: ["trading_account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          suspended: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
          suspended?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          suspended?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      robot_logs: {
        Row: {
          category: Database["public"]["Enums"]["log_category"]
          id: string
          level: Database["public"]["Enums"]["log_level"]
          message: string
          meta: NonNullable<Json>
          occurred_at: string
          trading_account_id: string
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["log_category"]
          id?: string
          level?: Database["public"]["Enums"]["log_level"]
          message: string
          meta?: NonNullable<Json>
          occurred_at?: string
          trading_account_id: string
        }
        Update: {
          category?: Database["public"]["Enums"]["log_category"]
          id?: string
          level?: Database["public"]["Enums"]["log_level"]
          message?: string
          meta?: NonNullable<Json>
          occurred_at?: string
          trading_account_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "robot_logs_trading_account_id_fkey"
            columns: ["trading_account_id"]
            isOneToOne: false
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      robot_settings: {
        Row: {
          allowed_symbols: string[]
          id: string
          lot_size: number
          max_drawdown_percent: number
          max_trades: number
          risk_percent: number
          state: Database["public"]["Enums"]["robot_state"]
          trading_account_id: string
          trading_hours: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_symbols?: string[]
          id?: string
          lot_size?: number
          max_drawdown_percent?: number
          max_trades?: number
          risk_percent?: number
          state?: Database["public"]["Enums"]["robot_state"]
          trading_account_id: string
          trading_hours?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          allowed_symbols?: string[]
          id?: string
          lot_size?: number
          max_drawdown_percent?: number
          max_trades?: number
          risk_percent?: number
          state?: Database["public"]["Enums"]["robot_state"]
          trading_account_id?: string
          trading_hours?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "robot_settings_trading_account_id_fkey"
            columns: ["trading_account_id"]
            isOneToOne: true
            referencedRelation: "trading_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      trading_accounts: {
        Row: {
          account_number: string
          account_type: Database["public"]["Enums"]["account_type"]
          broker: string
          created_at: string
          currency: string
          id: string
          label: string
          mt_version: Database["public"]["Enums"]["mt_version"]
          server: string
          updated_at: string
          user_id: string
          vps_endpoint_url: string | null
        }
        ComputedFields: never
        Insert: {
          account_number: string
          account_type?: Database["public"]["Enums"]["account_type"]
          broker: string
          created_at?: string
          currency?: string
          id?: string
          label: string
          mt_version: Database["public"]["Enums"]["mt_version"]
          server: string
          updated_at?: string
          user_id: string
          vps_endpoint_url?: string | null
        }
        Update: {
          account_number?: string
          account_type?: Database["public"]["Enums"]["account_type"]
          broker?: string
          created_at?: string
          currency?: string
          id?: string
          label?: string
          mt_version?: Database["public"]["Enums"]["mt_version"]
          server?: string
          updated_at?: string
          user_id?: string
          vps_endpoint_url?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      owns_account: { Args: { _account_id: string }; Returns: boolean }
    }
    Enums: {
      account_type: "demo" | "live"
      app_role: "admin" | "user"
      command_kind:
        | "start"
        | "stop"
        | "pause"
        | "resume"
        | "update_settings"
        | "open_trade"
        | "modify_trade"
        | "close_trade"
        | "close_all_trades"
      command_status: "pending" | "delivered" | "ack" | "failed"
      log_category:
        | "robot"
        | "trade"
        | "connection"
        | "sync"
        | "heartbeat"
        | "system"
      log_level: "debug" | "info" | "warn" | "error"
      mt_version: "mt4" | "mt5"
      order_type:
        | "buy"
        | "sell"
        | "buy_limit"
        | "sell_limit"
        | "buy_stop"
        | "sell_stop"
      robot_state: "running" | "paused" | "stopped"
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
      account_type: ["demo", "live"],
      app_role: ["admin", "user"],
      command_kind: [
        "start",
        "stop",
        "pause",
        "resume",
        "update_settings",
        "open_trade",
        "modify_trade",
        "close_trade",
        "close_all_trades",
      ],
      command_status: ["pending", "delivered", "ack", "failed"],
      log_category: [
        "robot",
        "trade",
        "connection",
        "sync",
        "heartbeat",
        "system",
      ],
      log_level: ["debug", "info", "warn", "error"],
      mt_version: ["mt4", "mt5"],
      order_type: [
        "buy",
        "sell",
        "buy_limit",
        "sell_limit",
        "buy_stop",
        "sell_stop",
      ],
      robot_state: ["running", "paused", "stopped"],
    },
  },
} as const
