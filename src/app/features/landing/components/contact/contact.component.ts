import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ContactService } from '../../services/contact.service';
import { PhoneCountryInputComponent } from '../../../../shared/components/phone-country-input/phone-country-input.component';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslocoPipe, PhoneCountryInputComponent],
  templateUrl: './contact.component.html',
})
export class ContactComponent {
  private readonly fb = inject(FormBuilder);
  private readonly contact = inject(ContactService);
  private readonly t = inject(TranslocoService);

  form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    phone: [''],
    clinic: ['', [Validators.maxLength(160)]],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(3000)]],
    website: [''],
  });

  /** Message prérempli pour ouvrir la conversation WhatsApp. */
  get whatsappUrl(): string {
    return `https://wa.me/221706446143?text=${encodeURIComponent(this.t.translate('landing.contact.whatsapp_text'))}`;
  }

  isSending = signal(false);
  sent = signal(false);
  error = signal<string | null>(null);

  invalid(name: 'name' | 'email' | 'message'): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSending.set(true);
    this.error.set(null);

    const v = this.form.getRawValue();
    try {
      await this.contact.send({
        name: v.name!.trim(),
        email: v.email!.trim(),
        phone: v.phone?.trim() || undefined,
        clinic: v.clinic?.trim() || undefined,
        message: v.message!.trim(),
        website: v.website ?? '',
      });
      this.sent.set(true);
      this.form.reset({ website: '' });
    } catch (err: unknown) {
      this.error.set(this.extractError(err));
    } finally {
      this.isSending.set(false);
    }
  }

  writeAgain(): void {
    this.sent.set(false);
  }

  private extractError(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const first = err.error?.errors ? Object.values<string[]>(err.error.errors)[0]?.[0] : null;
      if (first) return first;
      if (err.status === 429) return this.t.translate('landing.contact.error_rate_limit');
      if (err.error?.message) return err.error.message;
    }
    return this.t.translate('landing.contact.error_generic');
  }
}
