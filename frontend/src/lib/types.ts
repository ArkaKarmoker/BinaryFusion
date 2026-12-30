export interface Profile {
  uid: string;
  telegram: string;
  phone: string;
  avatar_url: string | null;
  initial: string;
  balance: string;
  subscription: "free" | "premium";
  subscription_start_date: string | null;
  subscription_end_date: string | null;
  tokens: number;
  max_tokens: number;
  timezone: string;
  theme_preference: "system" | "light" | "dark";
  auto_renew_subscription: boolean;
  auto_refill_tokens: boolean;
  email_notifications: boolean;
  push_notifications: boolean;
}

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_superuser: boolean;
  is_active: boolean;
  role: "ADMIN" | "TRADER";
  is_demo?: boolean;
  demo_next_reset_at?: string | null;
  date_joined: string;
  last_login: string | null;
  profile: Profile;
}

export interface WeeklySignalPoint {
  day: string;
  date: string;
  count: number;
}

export interface DashboardStats {
  balance: string;
  subscription: "free" | "premium";
  subscription_end_date: string | null;
  tokens: number;
  max_tokens: number;
  total_signals: number;
  total_platform_signals: number;
  liked_signals: number;
  disliked_signals: number;
  user_rank: number;
  total_users: number;
  top_percentile: number;
  total_deposited: string;
  open_tickets: number;
  profile_completion: number;
  weekly_signals: WeeklySignalPoint[];
}

export interface CandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface LinePoint {
  time: number;
  value: number;
}

export interface ChartPayload {
  candles: CandlePoint[];
  ema_fast: LinePoint[];
  ema_slow: LinePoint[];
  rsi?: LinePoint[];
  last_price: number;
  change_percent: number;
  period_high: number;
  period_low: number;
}

export interface MarketChartResponse extends ChartPayload {
  symbol: string;
  asset_class: string;
  timeframe: string;
  data_source: string;
}

export interface IndicatorResult {
  key: string;
  name: string;
  sentiment: "BULLISH" | "BEARISH" | "NEUTRAL";
  confidence: number;
  summary: string;
  values: Record<string, number>;
}

export interface SignalConsensus {
  bullish: number;
  bearish: number;
  neutral: number;
  total: number;
}

export interface Prediction {
  id: number;
  signal_id: string;
  user: number;
  username: string;
  asset: string;
  asset_class: string;
  timeframe: "5m" | "15m" | "1h";
  direction: "UP" | "DOWN" | "NEUTRAL";
  confidence: number;
  entry_price: string | null;
  stop_loss: string | null;
  take_profit: string | null;
  risk_reward: string | null;
  consensus: SignalConsensus;
  indicators: IndicatorResult[];
  ai_reasoning: string;
  data_source: string;
  feedback: "LIKE" | "DISLIKE" | null;
  status: "Active" | "Expired";
  impact_time: string;
  created_at: string;
}

export interface PredictSignalResponse {
  signal_saved: boolean;
  token_deducted: boolean;
  remaining_tokens: number;
  max_tokens: number;
  detail?: string;
  prediction?: Prediction;
  chart?: ChartPayload;
  analysis?: {
    symbol: string;
    asset_class: string;
    timeframe: string;
    data_source: string;
    direction: "UP" | "DOWN" | "NEUTRAL";
    confidence: number;
    consensus: SignalConsensus;
    entry_price: string;
    stop_loss: string | null;
    take_profit: string | null;
    risk_reward: string | null;
    indicators: IndicatorResult[];
    ai_reasoning: string;
    chart: ChartPayload;
  };
}

export interface SymbolSuggestion {
  symbol: string;
  name: string;
  asset_class: string;
}

export interface EconomicEvent {
  title: string;
  country: string;
  currency: string;
  impact: string;
  forecast: string;
  previous: string;
  actual: string;
  utc_timestamp: number;
  utc_datetime: string;
}

export interface EconomicCalendarResponse {
  count: number;
  timezone_info: string;
  last_updated: string | null;
  events: EconomicEvent[];
}

export interface PaymentHistory {
  payment_id: number;
  user: number;
  username: string;
  user_email: string;
  user_uid: string;
  payment_type: "deposit" | "subscription" | "withdraw" | "bonus" | "refill";
  currency: string;
  amount: string | null;
  payment_method: string;
  transaction_id: string;
  status: "pending" | "successful" | "cancelled" | "partially_paid";
  payment_note: string;
  remark: string;
  nowpayments_invoice_id: string;
  nowpayments_payment_id: string;
  invoice_url: string;
  pay_currency: string;
  actually_paid: string | null;
  created_at: string;
  last_updated: string;
}

export interface SubscriptionSettings {
  price: string;
  discounted_price: string | null;
  is_discounted: boolean;
  effective_price: string;
  free_tier_tokens: number;
  premium_tier_tokens: number;
  duration_days: number;
  updated_at: string;
}

export interface SiteContent {
  binance_pay_id: string;
  deposit_instructions: string;
  updated_at: string;
}

export interface BillingConfigResponse {
  subscription: SubscriptionSettings;
  site_content: SiteContent;
}

export interface SupportTicket {
  id: number;
  ticket_number: string;
  user: number;
  username: string;
  user_email: string;
  subject: string;
  issue_type: "billing" | "technical" | "general";
  description: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  admin_response: string;
  created_at: string;
  last_updated: string;
}

export interface NewsletterSubscriber {
  id: number;
  email: string;
  is_active: boolean;
  subscribed_at: string;
}

export interface AdminOverview {
  total_users: number;
  premium_users: number;
  suspended_users: number;
  total_signals: number;
  liked_signals: number;
  disliked_signals: number;
  pending_deposits: number;
  open_tickets: number;
  newsletter_count: number;
  total_revenue: string;
  total_deposits_confirmed: string;
  calendar_last_updated: string | null;
  calendar_event_count: number;
  weekly_signals: Array<{ day: string; date: string; count: number }>;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
