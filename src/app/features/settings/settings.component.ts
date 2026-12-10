import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';

import { AUTH_CONFIG } from '../../core/auth/auth.config';
import { AppRole } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { HasRoleDirective } from '../../core/auth/has-role.directive';
import { ADMIN_ONLY, ROLE_GROUPS, ROLE_PRECEDENCE } from '../../core/auth/rbac.config';
import { ActivityService } from '../../core/services/activity.service';
import { SettingsService } from '../../core/services/settings.service';
import { UserService } from '../../core/services/user.service';
import { ToolService } from '../../tools/tool.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [DatePipe, HasRoleDirective, MatButtonModule, MatButtonToggleModule, MatIconModule, MatSlideToggleModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent {
  protected readonly settings = inject(SettingsService);
  protected readonly user = inject(UserService).profile;
  private readonly auth = inject(AuthService);
  private readonly tools = inject(ToolService);
  private readonly activity = inject(ActivityService);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly session = this.auth.session;
  protected readonly adminOnly = ADMIN_ONLY;
  protected readonly config = AUTH_CONFIG;
  protected readonly tenantDomain = computed(() => this.session()?.username.split('@')[1] ?? '—');
  protected readonly roleMap = ROLE_PRECEDENCE.map((role: AppRole) => ({
    role,
    names: ROLE_GROUPS[role].names.join(', '),
    idCount: ROLE_GROUPS[role].objectIds.length,
  }));

  protected resetPreferences(): void {
    this.settings.reset();
    this.snackBar.open('Preferences restored to defaults', 'OK', { duration: 3000 });
  }

  protected resetUserData(): void {
    if (!confirm('Reset favorites and delete the activity (including recent tools) recorded in this browser?')) return;
    this.tools.resetUserData();
    this.activity.clearLocal();
    this.snackBar.open('Your local data was reset', 'OK', { duration: 3000 });
  }
}
