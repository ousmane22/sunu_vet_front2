import { Injectable, signal } from '@angular/core';

/** Événement natif Chrome / Edge pour proposer l'installation PWA. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Détecte l'éligibilité PWA et déclenche l'installation native. */
@Injectable({ providedIn: 'root' })
export class PwaInstallService {
  private static readonly AUTO_PROMPT_DISMISSED_KEY = 'sunuvet_pwa_auto_prompt_dismissed_at';
  /** Après un refus, on ne redemande pas avant ce délai. */
  private static readonly AUTO_PROMPT_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private prompting = false;

  /** Le navigateur a capturé l'événement d'installation. */
  readonly installReady = signal(false);

  /** L'app tourne déjà en mode standalone (installée). */
  readonly isStandalone = signal(this.detectStandalone());

  constructor() {
    if (typeof window === 'undefined') return;

    window.addEventListener('beforeinstallprompt', (event: Event) => {
      event.preventDefault();
      this.deferredPrompt = event as BeforeInstallPromptEvent;
      this.installReady.set(true);
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.installReady.set(false);
      this.isStandalone.set(true);
    });
  }

  /** Safari iOS — pas de prompt natif, instructions manuelles. */
  isIosSafari(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome/.test(ua);
    return isIos && isSafari;
  }

  isChromeDesktop(): boolean {
    if (typeof navigator === 'undefined') return false;
    return this.isDesktop() && /Chrome/.test(navigator.userAgent) && !/Edg/.test(navigator.userAgent);
  }

  /** Peut afficher la bannière (pas déjà installée). */
  canShowBanner(): boolean {
    return !this.isStandalone();
  }

  isMobileDevice(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 768px)').matches
      || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }

  isDesktop(): boolean {
    return !this.isMobileDevice();
  }

  /** Attend que le navigateur signale que l'installation est possible. */
  waitForInstallReady(timeoutMs = 5000): Promise<boolean> {
    if (this.installReady()) return Promise.resolve(true);

    return new Promise((resolve) => {
      const started = Date.now();
      const timer = window.setInterval(() => {
        if (this.installReady()) {
          window.clearInterval(timer);
          resolve(true);
          return;
        }
        if (Date.now() - started >= timeoutMs) {
          window.clearInterval(timer);
          resolve(false);
        }
      }, 250);
    });
  }

  /** Lance le prompt natif d'installation (doit être appelé depuis un geste de l'utilisateur). */
  async promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    const event = this.deferredPrompt;
    if (!event || this.prompting) return 'unavailable';

    this.prompting = true;
    // L'événement n'est utilisable qu'une fois : on le libère avant d'attendre la réponse.
    this.deferredPrompt = null;
    this.installReady.set(false);

    try {
      await event.prompt();
      const { outcome } = await event.userChoice;

      if (outcome === 'accepted') {
        this.isStandalone.set(true);
      }

      return outcome;
    } finally {
      this.prompting = false;
    }
  }

  /**
   * Ouvre la fenêtre d'installation native dès le premier geste de l'utilisateur sur la page
   * (clic, toucher ou touche) : Chrome et Edge interdisent de l'ouvrir sans geste.
   * Pas de redemande pendant 7 jours après un refus, et rien si l'app est déjà installée.
   * Retourne la fonction de nettoyage.
   */
  enableAutoPrompt(): () => void {
    if (typeof window === 'undefined' || this.isStandalone() || this.recentlyDismissed()) {
      return () => undefined;
    }

    const onGesture = (): void => {
      if (!this.installReady()) return; // l'événement natif n'est pas encore arrivé : on attend le geste suivant
      cleanup();
      void this.promptInstall().then((outcome) => {
        if (outcome === 'dismissed') this.rememberDismissal();
      });
    };

    const cleanup = (): void => {
      document.removeEventListener('pointerup', onGesture, true);
      document.removeEventListener('keydown', onGesture, true);
    };

    document.addEventListener('pointerup', onGesture, true);
    document.addEventListener('keydown', onGesture, true);

    return cleanup;
  }

  private recentlyDismissed(): boolean {
    try {
      const at = Number(localStorage.getItem(PwaInstallService.AUTO_PROMPT_DISMISSED_KEY) ?? 0);
      return at > 0 && Date.now() - at < PwaInstallService.AUTO_PROMPT_COOLDOWN_MS;
    } catch {
      return false;
    }
  }

  private rememberDismissal(): void {
    try {
      localStorage.setItem(PwaInstallService.AUTO_PROMPT_DISMISSED_KEY, String(Date.now()));
    } catch {
      // Stockage indisponible : on pourra redemander, sans gravité
    }
  }

  private detectStandalone(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  }
}
