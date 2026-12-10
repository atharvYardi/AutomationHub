import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { ToolView } from '../../tool.model';
import { TemplateService } from '../../template.service';
import { ToolLauncherService } from '../../tool-launcher.service';
import { ToolService } from '../../tool.service';

/**
 * ToolCard: launchpad-style application card (icon, category, maintainer, "Open app").
 * `variant="tile"` uses the same layout with slightly tighter spacing for denser grids.
 */
@Component({
  selector: 'app-tool-card',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tool-card.component.html',
  styleUrl: './tool-card.component.scss',
})
export class ToolCardComponent {
  readonly tool = input.required<ToolView>();
  readonly variant = input<'card' | 'tile'>('card');

  private readonly tools = inject(ToolService);
  private readonly templates = inject(TemplateService);
  private readonly launcher = inject(ToolLauncherService);

  protected readonly href = computed(() => this.launcher.href(this.tool()));

  protected readonly categoryBadge = computed(() => {
    const t = this.tool();
    if (t.badge) {
      return t.badge;
    }
    if (t.tags?.length) {
      return t.tags[0].replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
    const word = t.category.split(/\s+/)[0] ?? t.category;
    return word;
  });

  protected readonly maintainerName = computed(() => this.tool().maintainer?.name ?? 'Implementation team');
  protected readonly maintainerEmail = computed(() => this.tool().maintainer?.email);
  protected readonly maintainerInitials = computed(() => initialsFromName(this.tool().maintainer?.name ?? 'Implementation Team'));

  protected onLaunchLink(event: Event): void {
    event.stopPropagation();
    this.tools.track(this.tool());
  }

  protected downloadTemplate(event: Event): void {
    event.stopPropagation();
    const tool = this.tool();
    if (tool.template) void this.templates.download(tool, tool.template);
  }

  protected toggleFavorite(event: Event): void {
    event.stopPropagation();
    this.tools.toggleFavorite(this.tool());
  }
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}