import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, Type, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';

import { TimeAgoPipe } from '../../../core/pipes/time.pipes';
import { EmptyStateComponent } from '../../../shared/empty-state/empty-state.component';
import { StatusChipComponent } from '../../../shared/status-chip/status-chip.component';
import { TemplatePanelComponent } from '../../components/template-panel/template-panel.component';
import { ToolView } from '../../tool.model';
import { ToolLauncherService } from '../../tool-launcher.service';
import { ToolService } from '../../tool.service';

const STEPS = ['Validating inputs', 'Connecting to data source', 'Processing records', 'Generating output', 'Finalising'];

/**
 * Generic page for a tool (/tools/<slug> and /tool/:id).
 * If the tool config provides `loadComponent`, that component is lazy-loaded into the workspace panel.
 * Otherwise a placeholder is shown for a tool that is not connected yet. Its preview animation records nothing:
 * reports and the activity log only contain things that really happened.
 */
@Component({
  selector: 'app-tool-host',
  standalone: true,
  imports: [
    NgComponentOutlet,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    TimeAgoPipe,
    EmptyStateComponent,
    StatusChipComponent,
    TemplatePanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tool-host.component.html',
  styleUrl: './tool-host.component.scss',
})
export class ToolHostComponent {
  private readonly tools = inject(ToolService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly launcher = inject(ToolLauncherService);

  /** `/tool/:id` route param. */
  readonly id = input<string>();
  /** Route data set on the generated `/tools/<slug>` routes. */
  readonly toolId = input<number>();

  protected readonly tool = computed(() => {
    const raw = this.toolId() ?? Number(this.id());
    return Number.isFinite(raw) ? this.tools.getById(raw) : undefined;
  });

  protected readonly history = computed(() => {
    const t = this.tool();
    return t ? this.tools.launchesFor(t.id).slice(0, 8) : [];
  });

  protected readonly running = signal(false);
  /** True after the placeholder animation finished (nothing is recorded for it). */
  protected readonly previewDone = signal(false);
  protected readonly progress = signal(0);
  protected readonly step = computed(() => STEPS[Math.min(STEPS.length - 1, Math.floor((this.progress() / 100) * STEPS.length))]);
  protected readonly toolComponent = signal<Type<unknown> | null>(null);

  private readonly loader = computed(() => this.tool()?.loadComponent);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const load = this.loader();
      this.toolComponent.set(null);
      if (!load) return;
      load()
        .then((component) => this.toolComponent.set(component))
        .catch((err) => console.error('[Automation Hub] Failed to load tool component', err));
    });

    this.destroyRef.onDestroy(() => this.stopTimer());
  }

  /** The "Open" link is a real target="_blank" link; this only records the launch. */
  protected track(tool: ToolView): void {
    this.tools.track(tool);
  }

  protected toggleFavorite(): void {
    const t = this.tool();
    if (t) this.tools.toggleFavorite(t);
  }

  protected run(): void {
    const t = this.tool();
    if (!t || !t.launchable || this.running()) return;

    this.running.set(true);
    this.previewDone.set(false);
    this.progress.set(0);

    this.timer = setInterval(() => {
      const next = Math.min(100, this.progress() + 4);
      this.progress.set(next);
      if (next < 100) return;

      this.stopTimer();
      this.running.set(false);
      this.previewDone.set(true);
    }, 110);
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
