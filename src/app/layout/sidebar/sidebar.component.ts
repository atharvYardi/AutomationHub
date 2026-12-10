import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { HUB_APP_VERSION } from '../../core/hub-version';
import { SettingsService } from '../../core/services/settings.service';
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
    MatIconModule,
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
  protected readonly hubVersion = HUB_APP_VERSION;
  protected readonly settings = inject(SettingsService);
  protected readonly tools = inject(ToolService);

  readonly collapsed = input(false);
  readonly mobile = input(false);
  readonly open = input(false);
  readonly closeRequested = output<void>();

  protected readonly nav: NavItem[] = [
    { label: 'My Tools', icon: 'apps', link: '/tools' },
    { label: 'Favorites', icon: 'star', link: '/favorites', badge: 'favorites' },
    { label: 'Recent', icon: 'history', link: '/recent' },
    { label: 'Settings', icon: 'settings', link: '/settings' },
    { label: 'Activity Log', icon: 'receipt_long', link: '/activity' },
  ];
}