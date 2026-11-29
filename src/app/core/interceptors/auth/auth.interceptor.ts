import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SubscriptionGateService } from '../../services/subscription-gate.service';
import { getActiveLang } from '../../i18n/language.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('auth_token');
  const isOwnApi = req.url.startsWith(environment.apiUrl) || req.url.startsWith('/api/');

  let authReq = req;
  if (isOwnApi) {
    // La langue de l'interface voyage avec chaque appel : l'API répond (erreurs, notifications) dans cette langue.
    let headers = req.headers.set('Accept-Language', getActiveLang());
    if (token) headers = headers.set('Authorization', `Bearer ${token}`);
    authReq = req.clone({ headers });
  }

  const router = inject(Router);
  const subscriptionGate = inject(SubscriptionGateService);

  return next(authReq).pipe(
    catchError((error) => {
      if (error.status === 401) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        router.navigate(['/login']);
      }
      // Abonnement expiré : on garde la session. Le popup bloquant (layout business) prend le relais.
      if (error.status === 403 && error.error?.code === 'subscription_expired') {
        subscriptionGate.markExpired();
      }
      // Clinique désactivée : déconnexion et redirection avec message
      if (error.status === 403 && error.error?.code === 'business_disabled') {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        router.navigate(['/login'], { queryParams: { businessDisabled: '1' } });
      }
      return throwError(() => error);
    })
  );
};


