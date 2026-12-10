import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { SettingsService } from '../../core/services/settings.service';
import { UserService } from '../../core/services/user.service';
import { ToolService } from '../../tools/tool.service';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  badge?: 'favorites';
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatSlideToggleModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.collapsed]': 'collapsed()',
    '[class.mobile]': 'mobile()',
    '[class.open]': 'open()',
  },
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent {
  protected readonly settings = inject(SettingsService);
  protected readonly user = inject(UserService).profile;
  protected readonly tools = inject(ToolService);
  private readonly auth = inject(AuthService);

  readonly collapsed = input(false);
  readonly mobile = input(false);
  readonly open = input(false);
  readonly closeRequested = output<void>();

  protected readonly nav: NavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', link: '/dashboard' },
    { label: 'My Tools', icon: 'apps', link: '/tools' },
    { label: 'Favorites', icon: 'star', link: '/favorites', badge: 'favorites' },
    { label: 'Recent', icon: 'history', link: '/recent' },
    { label: 'Reports', icon: 'bar_chart', link: '/reports' },
    { label: 'Settings', icon: 'settings', link: '/settings' },
    { label: 'Activity Log', icon: 'receipt_long', link: '/activity' },
  ];

  protected signOut(): void {
    void this.auth.logout();
  }
}
