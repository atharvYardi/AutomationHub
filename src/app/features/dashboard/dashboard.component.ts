import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import { SettingsService } from '../../core/services/settings.service';
import { UserService } from '../../core/services/user.service';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { ToolCardComponent } from '../../tools/components/tool-card/tool-card.component';
import { ToolFilterBarComponent } from '../../tools/components/tool-filter-bar/tool-filter-bar.component';
import { ToolService } from '../../tools/tool.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    EmptyStateComponent,
    ToolCardComponent,
    ToolFilterBarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  protected readonly tools = inject(ToolService);
  protected readonly settings = inject(SettingsService);
  private readonly user = inject(UserService).profile;

  protected readonly firstName = computed(() => this.user().name.split(' ')[0]);
  protected readonly greeting = this.greetingFor(new Date().getHours());
  protected readonly skeletons = Array.from({ length: 4 }, (_, i) => i);

  /** While searching or filtering, the curated sections give way to the results. */
  protected readonly filtering = computed(() => !!this.tools.search().trim() || this.tools.category() !== 'All');
  /** Web tools that run on their own (HOME / RD): always shown, one click to open. */
  protected readonly integrated = computed(() => this.tools.tools().filter((t) => !!t.externalUrl));
  protected readonly recent = computed(() => this.tools.recent().slice(0, 4));
  protected readonly favorites = computed(() => this.tools.favorites().slice(0, 4));

  private greetingFor(hour: number): string {
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  }
}
