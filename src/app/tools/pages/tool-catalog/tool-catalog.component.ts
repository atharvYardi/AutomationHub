import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { SettingsService } from '../../../core/services/settings.service';
import { EmptyStateComponent } from '../../../shared/empty-state/empty-state.component';
import { ToolCardComponent } from '../../components/tool-card/tool-card.component';
import { ToolFilterBarComponent } from '../../components/tool-filter-bar/tool-filter-bar.component';
import { ToolService } from '../../tool.service';

export type CatalogMode = 'all' | 'favorites' | 'recent';

const COPY: Record<CatalogMode, { icon: string; title: string; subtitle: string; emptyTitle: string; emptyText: string }> = {
  all: {
    icon: 'apps',
    title: 'My Tools',
    subtitle: 'Every automation available in the hub. Search, filter and launch.',
    emptyTitle: 'No tools match your filters',
    emptyText: 'Try a different search term or clear the category filter.',
  },
  favorites: {
    icon: 'star',
    title: 'Favorites',
    subtitle: 'Your pinned tools, one click away.',
    emptyTitle: 'No favorites yet',
    emptyText: 'Click the star on any tool to pin it here.',
  },
  recent: {
    icon: 'history',
    title: 'Recent',
    subtitle: 'Tools you opened or ran most recently.',
    emptyTitle: 'Nothing used recently',
    emptyText: 'Launch a tool and it will show up here.',
  },
};

/** One page, three modes (all / favorites / recent) selected by route data. */
@Component({
  selector: 'app-tool-catalog',
  standalone: true,
  imports: [MatIconModule, EmptyStateComponent, ToolCardComponent, ToolFilterBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tool-catalog.component.html',
})
export class ToolCatalogComponent {
  protected readonly tools = inject(ToolService);
  protected readonly settings = inject(SettingsService);

  /** Bound from route data via withComponentInputBinding(). */
  readonly mode = input<CatalogMode>('all');

  protected readonly copy = computed(() => COPY[this.mode()]);
  protected readonly skeletons = Array.from({ length: 8 }, (_, i) => i);

  private readonly source = computed(() => {
    switch (this.mode()) {
      case 'favorites':
        return this.tools.favorites();
      case 'recent':
        return this.tools.recent().slice(0, 12);
      default:
        return this.tools.tools();
    }
  });

  protected readonly items = computed(() => this.source().filter(this.tools.matcher()));
}
