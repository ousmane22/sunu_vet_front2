import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of, throwError } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OpenRegisterPromptService } from './open-register-prompt.service';
import { CashRegisterService } from './cash-register.service';
import { BusinessProfileService } from './business-profile.service';
import type { BusinessProfileResponse } from '../models';
import type { CashRegisterSingleResponse } from '../models/cash-register.model';

describe('OpenRegisterPromptService', () => {
  let service: OpenRegisterPromptService;
  let cashRegisterService: { getCurrent: ReturnType<typeof vi.fn> };
  let profileService: { getProfile: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };

  const profileRequireOpen = (requireOpen: boolean): BusinessProfileResponse => ({
    data: {
      id: 1,
      name: 'Clinique',
      slug: 'clinique',
      email: 'a@test.local',
      phone: null,
      address: null,
      city: null,
      postal_code: null,
      country: null,
      logo: null,
      logo_url: null,
      description: null,
      website: null,
      status: 'active',
      settings: {
        require_open_register: requireOpen,
        shared_cash_register: true,
      },
      is_active: true,
      trial_ends_at: null,
      created_at: '',
      updated_at: '',
    },
  });

  const registerResponse = (data: CashRegisterSingleResponse['data']): CashRegisterSingleResponse => ({
    data,
  });

  /** `true` = l'action peut continuer ; `false` = une caisse ouverte est requise et absente. */
  const canProceed = (): Promise<boolean> => firstValueFrom(service.canProceed());

  beforeEach(() => {
    cashRegisterService = { getCurrent: vi.fn() };
    profileService = { getProfile: vi.fn() };

    router = { navigate: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        OpenRegisterPromptService,
        { provide: CashRegisterService, useValue: cashRegisterService },
        { provide: BusinessProfileService, useValue: profileService },
        { provide: Router, useValue: router },
      ],
    });

    service = TestBed.inject(OpenRegisterPromptService);
  });

  it('blocks when require_open_register is true and no register is open', async () => {
    cashRegisterService.getCurrent.mockReturnValue(of(registerResponse(null)));
    profileService.getProfile.mockReturnValue(of(profileRequireOpen(true)));

    await expect(canProceed()).resolves.toBe(false);
  });

  it('proceeds when require_open_register is false', async () => {
    cashRegisterService.getCurrent.mockReturnValue(of(registerResponse(null)));
    profileService.getProfile.mockReturnValue(of(profileRequireOpen(false)));

    await expect(canProceed()).resolves.toBe(true);
  });

  it('proceeds when a register is already open', async () => {
    cashRegisterService.getCurrent.mockReturnValue(of(registerResponse({
      id: 9,
      date: '2026-08-16',
      opening_balance: 0,
      status: 'open',
      created_at: '',
    })));
    profileService.getProfile.mockReturnValue(of(profileRequireOpen(true)));

    await expect(canProceed()).resolves.toBe(true);
  });

  it('still blocks when the register API fails but the profile requires a register', async () => {
    cashRegisterService.getCurrent.mockReturnValue(throwError(() => new Error('network')));
    profileService.getProfile.mockReturnValue(of(profileRequireOpen(true)));

    await expect(canProceed()).resolves.toBe(false);
  });

  it('proceeds when the profile API fails (never block on a technical error)', async () => {
    cashRegisterService.getCurrent.mockReturnValue(of(registerResponse(null)));
    profileService.getProfile.mockReturnValue(throwError(() => new Error('network')));

    await expect(canProceed()).resolves.toBe(true);
  });

  it('should navigate to cash-registers with returnUrl', () => {
    service.openRegisterPage('/business/pos');
    expect(router.navigate).toHaveBeenCalledWith(
      ['/business/cash-registers'],
      { queryParams: { returnUrl: '/business/pos' } },
    );
  });
});
