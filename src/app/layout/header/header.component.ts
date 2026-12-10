import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { AppNotification, NotificationType } from '../../core/models/core.models';
import { TimeAgoPipe } from '../../core/pipes/time.pipes';
import { ClockService } from '../../core/services/clock.service';
import { NotificationService } from '../../core/services/notification.service';
import { SettingsService } from '../../core/services/settings.service';
import { UserService } from '../../core/services/user.service';
import { YardiLogoComponent } from '../../shared/yardi-logo/yardi-logo.component';
import { ToolService } from '../../tools/tool.service';

/** Pages where the header search filters what is on screen. Anywhere else it jumps to /tools. */
const SEARCHABLE_PATHS = ['/tools', '/favorites', '/recent'];

const NOTIFICATION_ICONS: Record<NotificationType, string> = {
  info: 'info',
  success: 'check_circle',
  warning: 'warning',
  error: 'error',
};

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    RouterLink,
    YardiLogoComponent,
    MatBadgeModule,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    DatePipe,
    TimeAgoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKeydown($event)' },
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  protected readonly tools = inject(ToolService);
  protected readonly clock = inject(ClockService);
  protected readonly settings = inject(SettingsService);
  protected readonly notifications = inject(NotificationService);
  protected readonly user = inject(UserService).profile;

  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly showMenu = input(false);
  readonly menuClick = output<void>();

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  protected iconFor(type: NotificationType): string {
    return NOTIFICATION_ICONS[type];
  }

  protected onSearch(value: string): void {
    this.tools.search.set(value);
    if (value.trim()) this.ensureSearchable();
  }

  protected clearSearch(): void {
    this.tools.search.set('');
    this.searchInput()?.nativeElement.focus();
  }

  protected openNotification(n: AppNotification): void {
    this.notifications.markRead(n.id);
    const tool = n.toolId ? this.tools.getById(n.toolId) : undefined;
    if (tool?.launchable) this.tools.launch(tool); // opens the tool in a new tab
  }

  protected signOut(): void {
    void this.auth.logout();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const typing = !!target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable);
    if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      this.searchInput()?.nativeElement.focus();
    } else if (event.key === 'Escape' && target === this.searchInput()?.nativeElement) {
      this.clearSearch();
    }
  }

  private ensureSearchable(): void {
    const path = this.router.url.split(/[?#]/)[0];
    if (!SEARCHABLE_PATHS.includes(path)) void this.router.navigateByUrl('/tools');
  }
}
