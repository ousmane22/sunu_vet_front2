import { Injectable, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { refreshNumberFormat } from '../utils/format.util';
import {
  AppLang,
  AVAILABLE_LANGS,
  DEFAULT_LANG,
  getActiveLang,
  getActiveLocale,
  setActiveLang,
} from './locale';

export type { AppLang };
export { AVAILABLE_LANGS, DEFAULT_LANG, getActiveLang, getActiveLocale };

const STORAGE_KEY = 'sv.lang';

function read(): AppLang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'en' || saved === 'fr' ? saved : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

/**
 * Langue de l'interface. Choix manuel uniquement (français par défaut) : mémorisé dans le navigateur,
 * appliqué à l'attribut <html lang>, aux formats de date/nombre et à l'en-tête Accept-Language de l'API.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private transloco = inject(TranslocoService);

  readonly lang = signal<AppLang>(DEFAULT_LANG);
  readonly langs = AVAILABLE_LANGS;

  /** Appelé au démarrage de l'application. */
  init(): void {
    this.apply(read());
  }

  set(lang: AppLang): void {
    if (lang === this.lang()) return;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* stockage indisponible : le choix vaut pour la session */
    }
    this.apply(lang);
  }

  private apply(lang: AppLang): void {
    setActiveLang(lang);
    this.lang.set(lang);
    this.transloco.setActiveLang(lang);
    document.documentElement.lang = lang;
    refreshNumberFormat();
  }
}
