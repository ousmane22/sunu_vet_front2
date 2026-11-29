import { ApplicationRef, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { SunuDialogService } from '../../shared/services/sunu-dialog.service';
import { concat, filter, first, interval } from 'rxjs';
import { TranslocoService } from '@jsverse/transloco';

/**
 * Détecte les nouvelles versions PWA de manière non-intrusive.
 * N'actualise JAMAIS la page automatiquement et n'affiche pas de popup bloquante.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly appRef = inject(ApplicationRef);
  private readonly swUpdate = inject(SwUpdate, { optional: true });
  private readonly dialog = inject(SunuDialogService);
  private readonly router = inject(Router);
  private readonly t = inject(TranslocoService);

  readonly isUpdateAvailable = signal(false);
  readonly isUpdating = signal(false);
  readonly dismissed = signal(false);

  constructor() {
    if (!this.swUpdate?.isEnabled) {
      return;
    }

    const swUpdate = this.swUpdate;

    swUpdate.versionUpdates
      .pipe(filter((evt): evt is VersionReadyEvent => evt.type === 'VERSION_READY'))
      .subscribe(() => {
        // Nouvelle version téléchargée et prête dans le cache : on avertit gentiment sans jamais recharger
        this.isUpdateAvailable.set(true);
      });

    const appIsStable$ = this.appRef.isStable.pipe(first((stable) => stable));
    concat(appIsStable$, interval(10 * 60 * 1000)).subscribe(() => {
      void swUpdate.checkForUpdate();
    });
  }

  dismiss(): void {
    this.dismissed.set(true);
  }

  async applyUpdate(): Promise<void> {
    if (!this.swUpdate || this.isUpdating()) {
      return;
    }

    // Protection des opérations sensibles en cours (ex: caisse POS)
    if (this.router.url.includes('/business/pos')) {
      const ok = await this.dialog.confirm(
        this.t.translate('shared.update.pos_confirm'),
        {
          title: this.t.translate('shared.update.title'),
          confirmText: this.t.translate('shared.update.confirm'),
          cancelText: this.t.translate('shared.update.wait'),
          type: 'warning',
        }
      );
      if (!ok) {
        return;
      }
    }

    this.isUpdating.set(true);
    try {
      await this.swUpdate.activateUpdate();
      document.location.reload();
    } catch {
      this.isUpdating.set(false);
      document.location.reload();
    }
  }
}
