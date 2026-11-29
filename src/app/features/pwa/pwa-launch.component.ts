import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Point d'entrée PWA (manifest start_url).
 * Redirection client légère pour éviter une navigation document profonde
 * interceptée par le service worker au cold start.
 */
@Component({
  selector: 'app-pwa-launch',
  standalone: true,
  template: `
    <div
      class="flex min-h-screen items-center justify-center bg-gray-50"
      role="status"
      aria-live="polite"
      aria-label="Ouverture de SunuVet"
    >
      <div class="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent"></div>
    </div>
  `,
})
export class PwaLaunchComponent implements OnInit {
  private readonly router = inject(Router);

  ngOnInit(): void {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      void this.router.navigate(['/login'], {
        queryParams: { redirect: '/business/dashboard' },
      });
      return;
    }

    const userStr = localStorage.getItem('auth_user');
    if (!userStr) {
      void this.router.navigate(['/login'], {
        queryParams: { redirect: '/business/dashboard' },
      });
      return;
    }

    try {
      const user = JSON.parse(userStr) as { business_id?: number | null; roles?: string[] };
      if (user?.business_id != null) {
        void this.router.navigateByUrl('/business/dashboard');
        return;
      }

      const isSuperAdmin =
        Array.isArray(user?.roles) &&
        user.roles.some((r: string) => r === 'super-admin' || r === 'super_admin');
      if (isSuperAdmin) {
        void this.router.navigateByUrl('/super-admin');
        return;
      }

      void this.router.navigateByUrl('/');
    } catch {
      void this.router.navigate(['/login'], {
        queryParams: { redirect: '/business/dashboard' },
      });
    }
  }
}
