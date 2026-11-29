import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class OnboardingService {
  private router = inject(Router);

  isOpen = signal<boolean>(false);
  currentStep = signal<number>(1);
  readonly totalSteps = 3;
  private currentUserId = signal<string | number | null>(null);

  /**
   * Vérifie si l'utilisateur a déjà vu l'onboarding.
   * Si non, ouvre automatiquement la modale de bienvenue.
   */
  checkAndOpenForUser(userId: string | number | null | undefined): void {
    if (!userId) return;
    this.currentUserId.set(userId);

    const storageKey = `sunuvet_onboarding_shown_${userId}`;
    const alreadySeen = localStorage.getItem(storageKey);

    if (!alreadySeen) {
      // Petite temporisation pour laisser le layout se charger fluidement
      setTimeout(() => {
        this.openGuide();
      }, 600);
    }
  }

  /**
   * Ouvre la modale du guide à la première étape.
   */
  openGuide(step: number = 1): void {
    this.currentStep.set(step);
    this.isOpen.set(true);
  }

  /**
   * Ferme la modale et marque l'onboarding comme vu.
   */
  closeAndComplete(): void {
    const uid = this.currentUserId();
    if (uid) {
      localStorage.setItem(`sunuvet_onboarding_shown_${uid}`, 'true');
    }
    this.isOpen.set(false);
  }

  /**
   * Passe à l'étape suivante.
   */
  nextStep(): void {
    if (this.currentStep() < this.totalSteps) {
      this.currentStep.update(s => s + 1);
    } else {
      this.closeAndComplete();
    }
  }

  /**
   * Revient à l'étape précédente.
   */
  prevStep(): void {
    if (this.currentStep() > 1) {
      this.currentStep.update(s => s - 1);
    }
  }

  /**
   * Redirige l'utilisateur vers la gestion des médicaments et ouvre le catalogue.
   */
  goToProductsAndOpenCatalogue(): void {
    this.closeAndComplete();
    this.router.navigate(['/business', 'products'], {
      queryParams: { openCatalogue: 'true' }
    });
  }

  /**
   * Redirige vers la caisse (POS).
   */
  goToPos(): void {
    this.closeAndComplete();
    this.router.navigate(['/business', 'pos']);
  }

  /**
   * Redirige vers les consultations.
   */
  goToConsultations(): void {
    this.closeAndComplete();
    this.router.navigate(['/business', 'consultations']);
  }
}
