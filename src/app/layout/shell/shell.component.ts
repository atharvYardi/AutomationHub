import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { SettingsService } from '../../core/services/settings.service';
import { HeaderComponent } from '../header/header.component';
import { SidebarComponent } from '../sidebar/sidebar.component';

const MOBILE_QUERY = '(max-width: 991.98px)';

/** Application frame: fixed collapsible sidebar (off-canvas on small screens), sticky header and routed content. */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, SidebarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  private readonly settings = inject(SettingsService);
  private readonly breakpoints = inject(BreakpointObserver);

  protected readonly isMobile = toSignal(this.breakpoints.observe(MOBILE_QUERY).pipe(map((s) => s.matches)), {
    initialValue: this.breakpoints.isMatched(MOBILE_QUERY),
  });
  protected readonly mobileOpen = signal(false);
  protected readonly collapsed = computed(() => !this.isMobile() && this.settings.sidebarCollapsed());

  constructor() {
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.mobileOpen.set(false));
  }

  protected onMenu(): void {
    if (this.isMobile()) this.mobileOpen.update((v) => !v);
    else this.settings.toggleSidebar();
  }
}
