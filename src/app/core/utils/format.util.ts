/**
 * Formatage centralisé (DRY) — utilisé par les pipes et le code TS.
 * Les dates et nombres suivent la langue de l'interface (voir core/i18n/language.service).
 */
import { getActiveLocale } from '../i18n/language.service';

export { getActiveLocale };

/** Devise d'une clinique : symbole affiché après le montant et nombre de décimales des montants. */
export interface Currency {
    code: string;
    name: string;
    symbol: string;
    decimals: number;
}

/** XOF (franc CFA) : devise par défaut tant que celle de la clinique n'est pas chargée. */
export const DEFAULT_CURRENCY: Currency = { code: 'XOF', name: 'Franc CFA (UEMOA)', symbol: 'CFA', decimals: 0 };

let activeCurrency: Currency = DEFAULT_CURRENCY;
let priceFormatter = buildFormatter(DEFAULT_CURRENCY);

function buildFormatter(currency: Currency): Intl.NumberFormat {
    return new Intl.NumberFormat(getActiveLocale(), {
        style: 'decimal',
        minimumFractionDigits: currency.decimals,
        maximumFractionDigits: currency.decimals,
    });
}

/** Définit la devise utilisée par tous les formats et calculs (appelé par CurrencyService). */
export function setActiveCurrency(currency: Currency): void {
    activeCurrency = currency;
    priceFormatter = buildFormatter(currency);
}

/** À appeler quand la langue change : les séparateurs de milliers et décimales suivent la locale. */
export function refreshNumberFormat(): void {
    priceFormatter = buildFormatter(activeCurrency);
}

export function getActiveCurrency(): Currency {
    return activeCurrency;
}

/** Arrondit un montant au nombre de décimales de la devise (entier pour le FCFA, 2 décimales pour l'euro…). */
export function roundMoney(value: number): number {
    const factor = 10 ** activeCurrency.decimals;
    return Math.round((Number(value) || 0) * factor) / factor;
}

/** Montant dans la devise de la clinique (ex. « 12 500 CFA », « 12 500,50 € »). */
export function formatPrice(value: number | null | undefined): string {
    // U+202F (fine insécable de fr-FR) est absente de plusieurs polices : on la remplace par l'espace insécable.
    return priceFormatter.format(Number(value) || 0).replace(/\u202f/g, '\u00a0') + '\u00a0' + activeCurrency.symbol;
}

/** Montant dans une devise précise (ex. prix d'un plan en XOF affiché dans une clinique en USD). */
export function formatAmountIn(value: number | null | undefined, currency: string | null | undefined): string {
  const code = (currency || 'XOF').toUpperCase();
  try {
    return new Intl.NumberFormat(getActiveLocale(), { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
      .format(Number(value) || 0)
      .replace(/[\u202f\u00a0]/g, '\u00a0')
      .replace('F\u00a0CFA', 'FCFA');
  } catch {
    return `${Number(value) || 0}\u00a0${code}`;
  }
}

/** Remise arrondie à la devise de la clinique — même règle que PaymentProcessor::calculateDiscountAndStatus. */
export function calculateDiscountAmount(
    subtotal: number,
    discountType: 'amount' | 'percent' | null | undefined,
    discountValue: number,
): number {
    const total = roundMoney(subtotal);
    const value = Number(discountValue) || 0;
    if (!discountType || value <= 0) return 0;
    if (discountType === 'percent') return roundMoney(total * (value / 100));
    return Math.min(roundMoney(value), total);
}

/** Net à payer après remise (arrondi à la devise). */
export function calculateNetAmount(subtotal: number, discountAmount: number): number {
    return roundMoney(Math.max(0, roundMoney(subtotal) - discountAmount));
}

/** Date/heure dans la langue de l'interface. */
export function formatDate(value: string | null | undefined, showTime: boolean = true): string {
    if (value == null || value === '') return '—';

    const options: Intl.DateTimeFormatOptions = {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    };

    if (showTime) {
        options.hour = '2-digit';
        options.minute = '2-digit';
    }

    return new Date(value).toLocaleDateString(getActiveLocale(), options);
}

function parseDateOnly(value: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
}

/** Âge lisible à partir d'une date de naissance (YYYY-MM-DD). */
export function formatAgeFromBirthDate(
    dateOfBirth: string | null | undefined,
    referenceDate: Date = new Date(),
): string | null {
    if (!dateOfBirth) return null;

    const birth = parseDateOnly(dateOfBirth);
    if (!birth) return null;

    const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
    if (birth > today) return null;

    let years = today.getFullYear() - birth.getFullYear();
    let months = today.getMonth() - birth.getMonth();
    let days = today.getDate() - birth.getDate();

    if (days < 0) {
        months--;
    }
    if (months < 0) {
        years--;
        months += 12;
    }

    const totalMonths = years * 12 + months;

    if (totalMonths < 1) {
        const diffDays = Math.floor((today.getTime() - birth.getTime()) / 86_400_000);
        if (diffDays <= 0) return null;
        if (diffDays === 1) return '1 jour';
        if (diffDays < 14) return `${diffDays} jours`;
        const weeks = Math.floor(diffDays / 7);
        return weeks === 1 ? '1 semaine' : `${weeks} semaines`;
    }

    if (years < 1) {
        return totalMonths === 1 ? '1 mois' : `${totalMonths} mois`;
    }

    if (months === 0) {
        return years === 1 ? '1 an' : `${years} ans`;
    }

    const yearPart = years === 1 ? '1 an' : `${years} ans`;
    const monthPart = months === 1 ? '1 mois' : `${months} mois`;
    return `${yearPart} ${monthPart}`;
}

