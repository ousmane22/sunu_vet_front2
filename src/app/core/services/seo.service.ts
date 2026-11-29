import { Injectable, effect, inject } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { Router, NavigationEnd, ActivatedRoute } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { filter } from 'rxjs/operators';
import { LanguageService } from '../i18n/language.service';

export interface SeoPageConfig {
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  canonical?: string;
  noIndex?: boolean;
}

interface SeoRouteState {
  path: string;
  title?: string;
  description?: string;
  keywords?: string;
  noIndex?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class SeoService {
  private readonly _title = inject(Title);
  private readonly _meta = inject(Meta);
  private readonly _router = inject(Router);
  private readonly _activatedRoute = inject(ActivatedRoute);
  private readonly _transloco = inject(TranslocoService);
  private readonly _lang = inject(LanguageService);

  private readonly _baseDomain = 'https://www.sunuvet.com';
  private readonly _defaultImage = 'https://www.sunuvet.com/assets/images/hero_image.png';
  private _lastRoute: SeoRouteState | null = null;

  constructor() {
    // Les balises SEO suivent la langue active (y compris après un changement manuel).
    effect(() => {
      this._lang.lang();
      this._applyCurrentRoute();
    });
  }

  /**
   * Initialise l'écoute des changements de route pour adapter les métadonnées SEO.
   */
  public init(): void {
    this._router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => {
        let currentRoute = this._activatedRoute;
        while (currentRoute.firstChild) {
          currentRoute = currentRoute.firstChild;
        }

        const data = currentRoute.snapshot.data ?? {};
        const path = this._router.url.split('?')[0];

        // Routes privées (espace business, super-admin, profil) -> noindex
        const isPrivate =
          path.startsWith('/business') ||
          path.startsWith('/super-admin') ||
          path.startsWith('/profile') ||
          path.startsWith('/launch');

        this._lastRoute = {
          path,
          title: currentRoute.snapshot.title ?? undefined,
          description: data['description'],
          keywords: data['keywords'],
          noIndex: isPrivate || data['noIndex'] === true,
        };
        this._applyCurrentRoute();
      });
  }

  private _applyCurrentRoute(): void {
    const route = this._lastRoute;
    if (!route) {
      return;
    }

    const title = route.title
      ? this._translate(`seo.titles.${route.title}`, route.title)
      : this._translate('seo.default_title', 'SunuVet');
    const description = route.description
      ? this._translate(`seo.descriptions.${route.path}`, route.description)
      : this._translate('seo.default_description', '');

    this.updateTags({
      title: `${title} — SunuVet`,
      description,
      keywords: route.keywords,
      canonical: `${this._baseDomain}${route.path === '/' ? '' : route.path}`,
      noIndex: route.noIndex,
    });
  }

  private _translate(key: string, fallback: string): string {
    const value = this._transloco.translate(key, {}, this._lang.lang());
    return value && value !== key ? value : fallback;
  }

  /**
   * Met à jour manuellement les balises SEO pour une page spécifique.
   */
  public updateTags(config: SeoPageConfig): void {
    const title = config.title || this._translate('seo.default_title', 'SunuVet');
    const description = config.description || this._translate('seo.default_description', '');
    const image = config.image || this._defaultImage;
    const canonical = config.canonical || this._baseDomain;

    // Titre
    this._title.setTitle(title);

    // Meta standards
    this._meta.updateTag({ name: 'description', content: description });
    if (config.keywords) {
      this._meta.updateTag({ name: 'keywords', content: config.keywords });
    }

    // Robots
    if (config.noIndex) {
      this._meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    } else {
      this._meta.updateTag({
        name: 'robots',
        content: 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
      });
    }

    // Open Graph
    this._meta.updateTag({ property: 'og:title', content: title });
    this._meta.updateTag({ property: 'og:description', content: description });
    this._meta.updateTag({ property: 'og:image', content: image });
    this._meta.updateTag({ property: 'og:url', content: canonical });

    // Twitter
    this._meta.updateTag({ name: 'twitter:title', content: title });
    this._meta.updateTag({ name: 'twitter:description', content: description });
    this._meta.updateTag({ name: 'twitter:image', content: image });
    this._meta.updateTag({ name: 'twitter:url', content: canonical });

    // Canonical link
    this._updateCanonicalLink(canonical);
  }

  private _updateCanonicalLink(url: string): void {
    if (typeof document === 'undefined') return;

    let link: HTMLLinkElement | null = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }
}
