export type UserRole = 'keeper' | 'manager';

export type StockKind = 'liquid' | 'standard';

export type ItemUnit = 'adet' | 'paket' | 'koli' | 'bidon';

export type MovementType = 'in' | 'out' | 'adjust';

export type IncomingStatus = 'none' | 'ordered' | 'procured';

export type StockStatus = 'red' | 'yellow' | 'green';

export interface Profile {
  user_id: string;
  name: string;
  role: UserRole;
  created_at: string;
}

export interface Item {
  id: string;
  name: string;
  stock_kind: StockKind;
  unit: ItemUnit;
  yellow_threshold: number;
  red_threshold: number;
  is_active: boolean;
  incoming_status: IncomingStatus;
  incoming_qty: number | null;
  incoming_expected_date: string | null;
  incoming_note: string | null;
  created_at: string;
}

export interface Movement {
  id: string;
  item_id: string;
  qty: number;
  type: MovementType;
  note: string | null;
  created_by: string;
  created_at: string;
  batch_id: string;
}

export interface StockLevel {
  item_id: string;
  current_stock: number;
  avg_daily_usage: number;
  days_left: number | null;
}

export interface ItemWithStock extends Item {
  current_stock: number;
  avg_daily_usage: number;
  days_left: number | null;
  status: StockStatus;
}

export interface NotificationSettings {
  yellow_alert_times: string[];
  red_alert_times: string[];
  activity_digest_enabled: boolean;
  activity_digest_time: string;
  instant_yellow_enabled: boolean;
  instant_red_enabled: boolean;
  notify_managers: boolean;
  notify_keepers: boolean;
}
