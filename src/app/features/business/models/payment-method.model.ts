export interface PaymentMethodOption {
  /** Code stocké sur chaque paiement : cash, card, mobile_money ou custom_xxx. */
  code: string;
  label: string;
  enabled: boolean;
  /** Mode par défaut : décochable et renommable, jamais supprimable. */
  builtin: boolean;
}

export interface PaymentMethodsResponse {
  data: PaymentMethodOption[];
  message?: string;
}
