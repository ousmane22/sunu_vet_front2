import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { UserProfileService, type UserProfile, type UserProfileResponse } from '../../../core/services/user-profile.service';
import { AuthService, type User } from '../../auth/services/auth.service';

type TabId = 'info' | 'password';

@Component({
  selector: 'app-user-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, TranslocoPipe],
  templateUrl: './user-profile.component.html',
})
export class UserProfileComponent implements OnInit {
  private fb = inject(FormBuilder);
  private profileService = inject(UserProfileService);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private t = inject(TranslocoService);

  profile = signal<UserProfile | null>(null);
  activeTab = signal<TabId>('info');
  /** Aperçu de la saisie : un champ mot de passe affiché en clair quand sa clé est à vrai. */
  revealed = signal<Record<'current' | 'new' | 'confirm', boolean>>({ current: false, new: false, confirm: false });
  isLoading = signal(true);
  isSaving = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  /** Vrai quand la page est affichée dans le layout business ou super-admin (sidebar déjà là). */
  hasLayout = computed(() => {
    const u = this.authService.currentUser();
    if (!u) return false;
    const roles = u.roles ?? [];
    return (u.business_id != null && u.business_id !== 0)
      || roles.some((r) => r === 'super-admin' || r === 'super_admin');
  });

  /** Retour contextualisé (hors layout business / admin). */
  homeLink = computed(() => {
    const u = this.authService.currentUser();
    if (!u) {
      return '/';
    }
    if (u.business_id != null && u.business_id !== 0) {
      return '/business/dashboard';
    }
    const roles = u.roles ?? [];
    if (roles.some((r) => r === 'super-admin' || r === 'super_admin')) {
      return '/super-admin';
    }
    return '/';
  });

  infoForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
  });

  passwordForm = this.fb.group({
    current_password: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    password_confirmation: ['', [Validators.required]],
  });

  toggleReveal(field: 'current' | 'new' | 'confirm'): void {
    this.revealed.update((r) => ({ ...r, [field]: !r[field] }));
  }

  ngOnInit(): void {
    // L'onglet vient de l'adresse (?tab=password) : on le retrouve après rechargement ou retour arrière.
    this.route.queryParams.subscribe((params) => {
      const requested = params['tab'];
      if (requested === 'info' || requested === 'password') {
        this.activeTab.set(requested);
      }
    });
    this.loadProfile();
  }

  loadProfile(): void {
    this.isLoading.set(true);
    this.profileService.getProfile().subscribe({
      next: (res) => {
        this.profile.set(res.data);
        this.infoForm.patchValue({ name: res.data.name, email: res.data.email });
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set(this.t.translate('shared.profile.load_error'));
        this.isLoading.set(false);
      },
    });
  }

  setTab(tab: TabId): void {
    this.activeTab.set(tab);
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab }, queryParamsHandling: 'merge', replaceUrl: true });
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  onSubmitInfo(): void {
    if (this.infoForm.invalid || this.isSaving()) return;
    const val = this.infoForm.getRawValue();
    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.profileService.updateProfile({ name: val.name!, email: val.email! }).subscribe({
      next: (res: UserProfileResponse) => {
        this.profile.set(res.data);
        this.authService.updateCurrentUser(res.data as User);
        this.successMessage.set(res.message ?? this.t.translate('shared.profile.updated'));
        this.isSaving.set(false);
      },
      error: (err) => {
        this.errorMessage.set(
          err.error?.message ?? (err.error?.errors ? Object.values(err.error.errors).flat().join(' ') : this.t.translate('shared.profile.error'))
        );
        this.isSaving.set(false);
      },
    });
  }

  onSubmitPassword(): void {
    if (this.passwordForm.invalid || this.isSaving()) return;
    const val = this.passwordForm.getRawValue();
    if (val.password !== val.password_confirmation) {
      this.errorMessage.set(this.t.translate('shared.profile.mismatch'));
      return;
    }
    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.profileService
      .updatePassword({
        current_password: val.current_password!,
        password: val.password!,
        password_confirmation: val.password_confirmation!,
      })
      .subscribe({
        next: (res) => {
          this.successMessage.set(res.message ?? this.t.translate('shared.profile.password_changed'));
          this.passwordForm.reset({ current_password: '', password: '', password_confirmation: '' });
          this.isSaving.set(false);
        },
        error: (err) => {
          this.errorMessage.set(
            err.error?.message ?? (err.error?.errors ? Object.values(err.error.errors).flat().join(' ') : this.t.translate('shared.profile.error'))
          );
          this.isSaving.set(false);
        },
      });
  }
}



