import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppUpdateService } from './core/services/app-update.service';
import { SeoService } from './core/services/seo.service';
import { LanguageService } from './core/i18n/language.service';
import { SunuDialogComponent } from './shared/components/sunu-dialog/sunu-dialog.component';
import { AppUpdateBannerComponent } from './shared/components/app-update-banner/app-update-banner.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SunuDialogComponent, AppUpdateBannerComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  title = 'frontend';

  /** Initialise la détection des mises à jour PWA en production. */
  private readonly _appUpdate = inject(AppUpdateService);
  private readonly _seo = inject(SeoService);
  private readonly _lang = inject(LanguageService);

  constructor() {
    this._lang.init();
    this._seo.init();
  }
}


