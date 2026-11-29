export type NotificationSeverity = 'critical' | 'warning' | 'info';

export type NotificationType =
  | 'expired'
  | 'expiring'
  | 'out_of_stock'
  | 'low_stock'
  | 'subscription_ending'
  | 'cash_register_open'
  | 'client_balances'
  | 'vaccines_overdue'
  | 'vaccines_soon'
  // Éditeur (super-admin)
  | 'payment'
  | 'subscription_expired'
  | 'subscription_expiring';

export interface AppNotification {
  key: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  /** Route front (ex. /business/products). */
  link: string;
  query_params: Record<string, string>;
  count: number;
  occurred_at: string;
  is_read: boolean;
}

export interface NotificationsResponse {
  data: AppNotification[];
  unread_count: number;
}
