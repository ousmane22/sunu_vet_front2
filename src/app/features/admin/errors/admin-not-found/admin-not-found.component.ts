import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-admin-not-found',
  standalone: true,
  imports: [RouterLink, TranslocoPipe],
  template: `
    <div class="min-h-[50vh] flex flex-col items-center justify-center px-4 text-center">
      <p class="text-sm font-semibold text-primary-600">404</p>
      <h1 class="mt-2 text-2xl font-bold text-black">{{ 'admin.not_found.title' | transloco }}</h1>
      <p class="mt-2 max-w-md text-black">
        {{ 'admin.not_found.text' | transloco }}
      </p>
      <a
        routerLink="/super-admin"
        class="mt-6 inline-flex items-center rounded-xl bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
      >
        {{ 'admin.not_found.back' | transloco }}
      </a>
    </div>
  `,
})
export class AdminNotFoundComponent {}
