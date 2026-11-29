export const SETTINGS_TABS = {
    GENERAL: 'general',
    ROLES: 'roles',
    BILLING: 'billing',
    PAYMENTS: 'payments',
    CURRENCY: 'currency',
    SUBSCRIPTION: 'subscription',
    INVOICES: 'invoices',
} as const;

export type SettingsTab = typeof SETTINGS_TABS[keyof typeof SETTINGS_TABS];




