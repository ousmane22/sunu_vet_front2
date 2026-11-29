import { Injectable, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { filter } from 'rxjs';
import { LanguageService } from '../i18n/language.service';

/**
 * Traduit les titres de routes (déclarés en français dans les routes) via la section
 * `seo.titles` des fichiers i18n racine, et met à jour le titre à chaque changement de langue.
 */
@Injectable({ providedIn: 'root' })
export class TranslatedTitleStrategy extends TitleStrategy {
  private readonly docTitle = inject(Title);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  private sourceTitle: string | null = null;

  constructor() {
    super();
    effect(() => {
      this.language.lang();
      this.apply();
    });
    // Au premier chargement la langue est connue avant que son fichier ne soit arrivé : on réapplique à l'arrivée.
    this.transloco.events$.pipe(filter((e) => e.type === 'translationLoadSuccess')).subscribe(() => this.apply());
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.sourceTitle = this.buildTitle(snapshot) ?? null;
    this.apply();
  }

  private apply(): void {
    if (!this.sourceTitle) {
      return;
    }

    const key = `seo.titles.${this.sourceTitle}`;
    const translated = this.transloco.translate(key, {}, this.language.lang());
    const label = translated && translated !== key ? translated : this.sourceTitle;
    this.docTitle.setTitle(`${label} — SunuVet`);
  }
}
