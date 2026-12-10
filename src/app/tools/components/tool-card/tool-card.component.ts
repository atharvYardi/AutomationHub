import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';

import { TimeAgoPipe } from '../../../core/pipes/time.pipes';
import { StatusChipComponent } from '../../../shared/status-chip/status-chip.component';
import { ToolView } from '../../tool.model';
import { TemplateService } from '../../template.service';
import { ToolLauncherService } from '../../tool-launcher.service';
import { ToolService } from '../../tool.service';

/**
 * ToolCard: renders any ToolView as a full card or a compact launcher tile.
 * Used by the dashboard, My Tools, Favorites and Recent pages.
 */
@Component({
  selector: 'app-tool-card',
  standalone: true,
  imports: [DecimalPipe, MatButtonModule, MatIconModule, MatTooltipModule, StatusChipComponent, TimeAgoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tool-card.component.html',
  styleUrl: './tool-card.component.scss',
})
export class ToolCardComponent {
  readonly tool = input.required<ToolView>();
  readonly variant = input<'card' | 'tile'>('card');

  private readonly tools = inject(ToolService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly templates = inject(TemplateService);
  private readonly launcher = inject(ToolLauncherService);

  /** Where the tool opens (a new tab). Used as the href of the Launch link. */
  protected readonly href = computed(() => this.launcher.href(this.tool()));

  /** Click on the real `target="_blank"` Launch link: the browser opens the tab, we only record the launch. */
  protected onLaunchLink(event: Event): void {
    event.stopPropagation(); // do not also trigger the card's own click (that would open a second tab)
    this.tools.track(this.tool());
  }

  protected launch(event?: Event): void {
    event?.stopPropagation();
    const tool = this.tool();
    if (!tool.launchable) {
      this.snackBar.open(
        tool.status === 'maintenance' ? `${tool.name} is under maintenance right now.` : `${tool.name} has not been released yet.`,
        'OK',
        { duration: 3500 },
      );
      return;
    }
    this.tools.launch(tool);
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

  /** Feeds the cursor-following glow (CSS vars --mx / --my). */
  protected onMove(event: MouseEvent): void {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    el.style.setProperty('--my', `${event.clientY - rect.top}px`);
  }
}
