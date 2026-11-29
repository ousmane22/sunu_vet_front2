import { EnvironmentProviders, Provider } from '@angular/core';
import { provideTransloco, Translation, TranslocoLoader } from '@jsverse/transloco';
import { of } from 'rxjs';
import fr from '../../public/i18n/fr.json';
import clinicFr from '../../public/i18n/clinic/fr.json';
import opsFr from '../../public/i18n/ops/fr.json';
import shellFr from '../../public/i18n/shell/fr.json';
import stockFr from '../../public/i18n/stock/fr.json';
import authFr from '../../public/i18n/auth/fr.json';
import landingFr from '../../public/i18n/landing/fr.json';
import adminFr from '../../public/i18n/admin/fr.json';

/** Les vrais fichiers français, avec les portées préfixées comme le fait Transloco à l'exécution. */
const FR: Translation = {
  ...(fr as Translation),
  clinic: clinicFr, ops: opsFr, shell: shellFr, stock: stockFr, auth: authFr, landing: landingFr, admin: adminFr,
};

class InMemoryLoader implements TranslocoLoader {
  getTranslation() {
    return of(FR);
  }
}

/** À ajouter aux `providers` d'un TestBed : les composants traduits s'affichent en français, comme avant. */
export function provideI18nTesting(): (Provider | EnvironmentProviders)[] {
  return [
    provideTransloco({
      config: { availableLangs: ['fr', 'en'], defaultLang: 'fr', prodMode: true },
      loader: InMemoryLoader,
    }),
  ];
}
