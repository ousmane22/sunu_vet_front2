import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { OnboardingService } from '../../../core/services/onboarding.service';

@Component({
  selector: 'app-welcome-onboarding-modal',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  templateUrl: './welcome-onboarding-modal.component.html',
})
export class WelcomeOnboardingModalComponent {
  onboarding = inject(OnboardingService);

  get step(): number {
    return this.onboarding.currentStep();
  }

  get isOpen(): boolean {
    return this.onboarding.isOpen();
  }

  setStep(s: number): void {
    this.onboarding.currentStep.set(s);
  }

  next(): void {
    this.onboarding.nextStep();
  }

  prev(): void {
    this.onboarding.prevStep();
  }

  close(): void {
    this.onboarding.closeAndComplete();
  }

  goToProducts(): void {
    this.onboarding.goToProductsAndOpenCatalogue();
  }
}
