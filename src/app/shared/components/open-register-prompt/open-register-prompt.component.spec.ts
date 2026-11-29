import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideI18nTesting } from '../../../../testing/transloco.testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OpenRegisterPromptComponent } from './open-register-prompt.component';

describe('OpenRegisterPromptComponent', () => {
  let fixture: ComponentFixture<OpenRegisterPromptComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [provideI18nTesting()],
      imports: [OpenRegisterPromptComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OpenRegisterPromptComponent);
    fixture.componentRef.setInput('open', false);
    fixture.componentRef.setInput('activityLabel', 'une vente');
    fixture.detectChanges();
  });

  it('should not render dialog when open is false', () => {
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('should render dialog when open is true', () => {
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Aucune caisse ouverte');
    expect(dialog.textContent).toContain('une vente');
  });

  it('should emit openRegister when button clicked', () => {
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const emitSpy = vi.spyOn(fixture.componentInstance.openRegister, 'emit');
    // Le bouton d'action (« Ouvrir la caisse ») est le dernier ; le premier est « Annuler ».
    const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('button');
    buttons[buttons.length - 1].click();

    expect(emitSpy).toHaveBeenCalled();
  });
});
