/**
 * État de langue minimal, sans dépendance Angular ni format.util.
 *
 * Ce module existe pour casser le cycle d'imports
 * `language.service` → `format.util` → `language.service` : `format.util` peut lire la locale
 * active dès son initialisation, sans attendre que le service Angular soit construit.
 */
export type AppLang = 'fr' | 'en';

export const AVAILABLE_LANGS: readonly AppLang[] = ['fr', 'en'];

export const DEFAULT_LANG: AppLang = 'fr';

/** Locale BCP-47 pour les dates, nombres et devises selon la langue de l'interface. */
const LOCALES: Record<AppLang, string> = { fr: 'fr-FR', en: 'en-GB' };

let currentLang: AppLang = DEFAULT_LANG;

export function getActiveLang(): AppLang {
  return currentLang;
}

export function getActiveLocale(): string {
  return LOCALES[currentLang] ?? LOCALES[DEFAULT_LANG];
}

/** Appelé par LanguageService à chaque changement de langue. */
export function setActiveLang(lang: AppLang): void {
  currentLang = lang;
}
