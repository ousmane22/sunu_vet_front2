/** Libellés lisibles des modes de paiement d'abonnement (en ligne via Paxity ou saisis à la main). */
const LABELS: Record<string, string> = {
  wave: 'Wave',
  orange_money: 'Orange Money',
  mtn_momo: 'MTN MoMo',
  moov_money: 'Moov Money',
  t_money: 'T-Money',
  airtel_tigo: 'AirtelTigo',
  at: 'AirtelTigo Money',
  telecel: 'Telecel Cash',
  opay: 'OPay',
  mpesa: 'M-Pesa',
  card: 'Carte bancaire',
  mobile_money: 'Mobile Money',
  cash: 'Espèces',
  bank_transfer: 'Virement',
};

export function subscriptionPaymentLabel(
  code: string | null | undefined,
  translate?: (key: string) => string,
): string {
  if (!code) return '—';
  const key = code.toLowerCase();
  const i18nKey = `reference.subscription_payment_methods.${key}`;
  if (translate) {
    const translated = translate(i18nKey);
    if (translated && translated !== i18nKey) return translated;
  }
  return LABELS[key] ?? code.replace(/_/g, ' ');
}
