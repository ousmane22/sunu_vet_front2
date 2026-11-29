import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { SettingsService, RoleDetail, PermissionDetail } from '../../services/settings.service';
import { RolePermissionsModalComponent } from '../modals/role-permissions-modal/role-permissions-modal.component';
import { SunuDialogService } from '../../../../shared/services/sunu-dialog.service';

@Component({
  selector: 'app-settings-roles',
  standalone: true,
  imports: [CommonModule, TranslocoPipe, RolePermissionsModalComponent],
  templateUrl: './settings-roles.component.html',
})
export class SettingsRolesComponent implements OnInit {
  private settingsService = inject(SettingsService);
  private dialog = inject(SunuDialogService);
  private t = inject(TranslocoService);

  roles = signal<RoleDetail[]>([]);
  permissions = signal<PermissionDetail[]>([]);
  isLoading = signal(true);
  selectedRole = signal<RoleDetail | null>(null);

  ngOnInit() {
    this.loadAll();
  }

  loadAll() {
    this.isLoading.set(true);
    this.settingsService.getRoles().subscribe((rolesRes) => {
      this.roles.set(rolesRes.data);
      this.settingsService.getPermissions().subscribe((permsRes) => {
        this.permissions.set(permsRes.data);
        this.isLoading.set(false);
      });
    });
  }

  openPermissionsModal(role: RoleDetail) {
    this.selectedRole.set(role);
  }

  closeModal() {
    this.selectedRole.set(null);
  }

  onPermissionsSaved() {
    this.closeModal();
    this.loadAll();
  }

  async deleteRole(role: RoleDetail) {
    const confirmed = await this.dialog.confirm(
      this.t.translate('admin.roles.delete_role_confirm', { name: role.name }),
      {
        title: this.t.translate('admin.roles.delete_role_title'),
        destructive: true,
        confirmText: this.t.translate('admin.roles.delete_title'),
      },
    );
    if (!confirmed) return;

    this.settingsService.deleteRole(role.id).subscribe({
      next: () => this.loadAll(),
      error: async (err: any) => {
        await this.dialog.alert(err.error?.message || this.t.translate('admin.roles.error_title'), {
          type: 'danger',
          title: this.t.translate('admin.roles.error_title'),
        });
      },
    });
  }

  async deletePermission(perm: PermissionDetail) {
    const confirmed = await this.dialog.confirm(
      this.t.translate('admin.roles.delete_permission_confirm', { name: perm.name }),
      {
        title: this.t.translate('admin.roles.delete_permission_title'),
        destructive: true,
        confirmText: this.t.translate('admin.roles.delete_title'),
      },
    );
    if (!confirmed) return;

    this.settingsService.deletePermission(perm.id).subscribe({
      next: () => this.loadAll(),
    });
  }
}




