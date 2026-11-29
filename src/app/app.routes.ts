import { provideTranslocoScope } from '@jsverse/transloco';
import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth/auth.guard';
import { businessGuard } from './core/guards/business/business.guard';
import { guestGuard } from './core/guards/guest/guest.guard';
import { superAdminGuard } from './core/guards/super-admin/super-admin.guard';
import { CanMatchFn } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './features/auth/services/auth.service';

const isSuperAdminUser: CanMatchFn = () => {
  const roles = inject(AuthService).currentUser()?.roles ?? [];
  return roles.some((r: string) => r === 'super-admin' || r === 'super_admin');
};

const isBusinessUser: CanMatchFn = () => {
  const user = inject(AuthService).currentUser();
  const roles = user?.roles ?? [];
  const superAdmin = roles.some((r: string) => r === 'super-admin' || r === 'super_admin');
  return !superAdmin && !!user?.business_id;
};

/** Textes de la landing (public/i18n/landing/{fr,en}.json), chargés avec la route. */
const landingI18n = provideTranslocoScope('landing');

/** Textes de la connexion / inscription (public/i18n/auth/{fr,en}.json). */
const authI18n = provideTranslocoScope('auth');

export const routes: Routes = [
  {
    path: '',
    title: 'Logiciel clinique vétérinaire tout-en-un',
    providers: [landingI18n],
    loadComponent: () => import('./features/landing/landing.component').then((m) => m.LandingComponent),
    data: {
      description: 'SunuVet est le logiciel de gestion de référence pour cliniques vétérinaires : consultations, animaux, vaccinations, stock, caisse et assistant IA. Essai gratuit 30 jours.',
    },
  },
  {
    path: 'demo',
    providers: [landingI18n],
    title: 'Démo interactive',
    loadComponent: () =>
      import('./features/landing/pages/demo/demo-page.component').then((m) => m.DemoPageComponent),
    data: {
      description: 'Testez la démo interactive de SunuVet sans inscription. Découvrez la gestion des dossiers animaux, ordonnances, stocks et caisse.',
    },
  },
  {
    path: 'faq',
    providers: [landingI18n],
    title: 'Foire aux Questions (FAQ)',
    loadComponent: () => import('./features/landing/pages/legal-page.component').then((m) => m.LegalPageComponent),
    data: {
      legalSlug: 'faq',
      description: 'Toutes les réponses à vos questions sur le logiciel SunuVet, les abonnements, la compatibilité PWA hors-ligne et l\'assistance vétérinaire.',
    },
  },
  {
    path: 'privacy',
    providers: [landingI18n],
    title: 'Politique de Confidentialité',
    loadComponent: () => import('./features/landing/pages/legal-page.component').then((m) => m.LegalPageComponent),
    data: {
      legalSlug: 'privacy',
      description: 'Politique de protection des données personnelles et respect de la vie privée sur la plateforme SunuVet.',
    },
  },
  {
    path: 'terms',
    providers: [landingI18n],
    title: 'Conditions Générales d\'Utilisation (CGU)',
    loadComponent: () => import('./features/landing/pages/legal-page.component').then((m) => m.LegalPageComponent),
    data: {
      legalSlug: 'terms',
      description: 'Conditions générales d\'utilisation du service SaaS SunuVet pour les cliniques et cabinets vétérinaires.',
    },
  },
  {
    path: 'launch',
    title: 'Ouverture',
    loadComponent: () =>
      import('./features/pwa/pwa-launch.component').then((m) => m.PwaLaunchComponent),
    data: { noIndex: true },
  },
  {
    path: 'login',
    providers: [authI18n],
    title: 'Connexion à votre espace clinique',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/components/login/login.component').then((m) => m.LoginComponent),
    data: {
      description: 'Connectez-vous à votre clinique SunuVet pour gérer vos consultations, animaux et ventes au quotidien.',
    },
  },
  {
    path: 'register',
    providers: [authI18n],
    title: 'Créer votre compte clinique — Essai 30 jours gratuit',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/components/register/register.component').then((m) => m.RegisterComponent),
    data: {
      description: 'Inscrivez votre clinique vétérinaire sur SunuVet en 2 minutes. Bénéficiez de 30 jours d\'essai gratuit sans engagement.',
    },
  },
  // Mon profil : même adresse /profile, affiché dans le layout (sidebar) du rôle de l'utilisateur.
  {
    path: 'profile',
    title: 'Mon profil',
    canMatch: [isSuperAdminUser],
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/admin/layout/super-admin-layout/super-admin-layout.component').then(
        (m) => m.SuperAdminLayoutComponent
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/profile/user-profile/user-profile.component').then((m) => m.UserProfileComponent),
      },
    ],
  },
  {
    path: 'profile',
    title: 'Mon profil',
    canMatch: [isBusinessUser],
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/business/layout/business-layout/business-layout.component').then(
        (m) => m.BusinessLayoutComponent
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/profile/user-profile/user-profile.component').then((m) => m.UserProfileComponent),
      },
    ],
  },
  {
    path: 'profile',
    title: 'Mon profil',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/profile/user-profile/user-profile.component').then((m) => m.UserProfileComponent),
  },
  {
    path: 'super-admin',
    canActivate: [authGuard, superAdminGuard],
    canActivateChild: [authGuard, superAdminGuard],
    // Textes du super-admin : public/i18n/admin/{fr,en}.json
    providers: [provideTranslocoScope('admin', 'shell')],
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: 'business',
    canActivate: [authGuard, businessGuard],
    canActivateChild: [authGuard, businessGuard],
    loadChildren: () => import('./features/business/business.routes').then((m) => m.BUSINESS_ROUTES),
  },
  {
    path: '**',
    title: 'Page introuvable',
    loadComponent: () =>
      import('./features/errors/page-not-found/page-not-found.component').then((m) => m.PageNotFoundComponent),
  },
];
