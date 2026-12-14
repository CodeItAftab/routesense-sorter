export type UserRole = 'operator' | 'manager';

export interface AuthSession {
  username: string;
  role: UserRole;
  idToken: string;
}

export interface BinStatus {
  bin: string;
  count: number;
  capacity: number;
  last_emptied?: string;
}

export interface ParcelRecord {
  station_id: string;
  event_id: string;
  seq?: number;
  awb?: string;
  pin?: string;
  city?: string;
  locality?: string;
  state?: string;
  zone?: string;
  company?: string;
  seller?: string;
  sku?: string;
  product_name?: string;
  product_category?: string;
  qty?: number;
  order_value?: number;
  payment_type?: string;
  fragile_flag?: boolean;
  vision_method?: 'qr' | 'ocr' | 'none' | string;
  ocr_confidence?: number;
  vision_lines?: string[];
  vision_steps?: string[];
  image_url?: string | null;
  decided_bin?: string;
  confirmed_bin?: string;
  reason_code?: string;
  matched_rule?: string;
  ml_recovered?: boolean;
  ml_details?: { method?: string; confidence?: number; matched_tokens?: string[] } | null;
  decision_ms?: number;
  est_travel_s?: number;
  belt_speed_mps?: number;
  belt_gap_s?: number;
  outcome?: string;
  status?: string;
  cloud_rx_ts?: string;
  resolved_by?: string;
  resolved_at?: string;
}

export interface AlertRecord {
  station_id: string;
  alert_key: string;
  code: string;
  part: string;
  severity: 'critical' | 'warning' | 'info' | string;
  status: 'open' | 'acknowledged' | 'cleared' | string;
  message: string;
  first_seen?: string;
  last_seen?: string;
  count?: number;
}

export interface StationState {
  station_id: string;
  online: boolean;
  state: string;
  last_heartbeat?: string;
  belt?: { running?: boolean; speed_pct?: number };
  estop?: boolean;
  wifi_rssi?: number;
  supply_v?: number;
  ir?: Record<string, { level?: number; blocked_s?: number }>;
  bin_distances_m?: Record<string, number>;
  thresholds?: Record<string, any>;
}

export interface PinZoneEntry {
  pin: string;
  zone: string;
  bin: string;
  city?: string;
  state?: string;
  locality?: string;
  lat?: number;
  lng?: number;
  shared?: boolean;
  valid_localities?: string[];
}

export interface SummaryResponse {
  station: StationState;
  bins: BinStatus[];
  pin_map?: PinZoneEntry[];
  kpis: {
    parcels_today: number;
    sorted_correctly_pct: number;
    exception_rate_pct: number;
    open_exceptions: number;
    mean_decision_ms: number;
    open_alerts: number;
    qr_count: number;
    ocr_count: number;
  };
  recent_parcels: ParcelRecord[];
  open_exceptions_list?: ParcelRecord[];
  open_alerts: AlertRecord[];
}

export interface SettingsResponse {
  thresholds: Record<string, any>;
  pin_map: PinZoneEntry[];
}

export interface InsightsResponse {
  total_parcels: number;
  total_revenue: number;
  ml_recovered_total: number;
  regions: Array<{
    pin: string;
    city: string;
    locality: string;
    state: string;
    zone: string;
    bin: string;
    lat: number;
    lng: number;
    count: number;
    revenue: number;
    fragile_count: number;
    exception_count: number;
    top_category: string;
    top_company: string;
    categories: Record<string, number>;
    companies: Record<string, number>;
  }>;
  categories: Array<{ category: string; count: number; revenue: number; fragile_count: number }>;
  companies: Array<{ company: string; count: number; revenue: number }>;
  top_skus: Array<{ sku: string; product_name: string; category: string; count: number; revenue: number }>;
  payment_split: { PREPAID: number; COD: number; PREPAID_VAL: number; COD_VAL: number };
  inferences: string[];
}

export interface MlStatusResponse {
  model_key: string;
  total_samples: number;
  human_samples: number;
  teacher_samples: number;
  auto_recovered_count: number;
  classes: number;
  vocab_size: number;
  confusion_pairs: Record<string, number>;
  top_tokens: Array<{ pin: string; token: string; weight: number }>;
  recent_feedback: Array<{
    event_id: string;
    raw_pin?: string;
    raw_reason?: string;
    corrected_pin: string;
    corrected_locality?: string;
    corrected_bin: string;
    resolved_by: string;
    ts: string;
  }>;
  updated_at?: string;
}
