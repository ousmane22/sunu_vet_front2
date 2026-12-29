import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Translation, TranslocoLoader } from '@jsverse/transloco';

/**
 * Charge les textes depuis /i18n/{langue}.json (socle commun) et /i18n/{portée}/{langue}.json
 * (landing, auth, business…). Les textes ne sont jamais dans le code : uniquement dans ces fichiers.
 */
@Injectable({ providedIn: 'root' })
export class TranslocoHttpLoader implements TranslocoLoader {
  private http = inject(HttpClient);

  getTranslation(path: string) {
    // `path` vaut « fr », « en » ou, pour une portée, « landing/fr ».
    return this.http.get<Translation>(`/i18n/${path}.json?v=20261229-2`);
  }
}
