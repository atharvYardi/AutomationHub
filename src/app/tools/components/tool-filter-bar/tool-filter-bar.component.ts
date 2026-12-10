import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { SettingsService } from '../../../core/services/settings.service';
import { ToolService } from '../../tool.service';

/** Category chips, result count and grid/tile switch. Shared by the dashboard and the catalog pages. */
@Component({
  selector: 'app-tool-filter-bar',
  standalone: true,
  imports: [MatButtonModule, MatButtonToggleModule, MatChipsModule, MatIconModule, MatTooltipModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar">
      <mat-chip-listbox
        class="chips"
        aria-label="Filter by category"
        [value]="tools.category()"
        (change)="tools.category.set($event.value ?? 'All')"
      >
        @for (c of tools.categories(); track c) {
          <mat-chip-option [value]="c">{{ c }}</mat-chip-option>
        }
      </mat-chip-listbox>

      <div class="right">
        <span class="count">{{ count() }} of {{ total() }} tools</span>
        @if (tools.search() || tools.category() !== 'All') {
          <button mat-button (click)="tools.clearFilters()"><mat-icon>filter_alt_off</mat-icon>Clear</button>
        }
        <mat-button-toggle-group
          class="view"
          hideSingleSelectionIndicator
          aria-label="View mode"
          [value]="settings.view()"
          (change)="settings.update({ view: $event.value })"
        >
          <mat-button-toggle value="cards" matTooltip="Card view" aria-label="Card view"><mat-icon>view_agenda</mat-icon></mat-button-toggle>
          <mat-button-toggle value="tiles" matTooltip="Tile view" aria-label="Tile view"><mat-icon>apps</mat-icon></mat-button-toggle>
        </mat-button-toggle-group>
      </div>
    </div>
  `,
  styles: `
    .bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .chips { flex: 1 1 380px; min-width: 0; }
    .right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .count { font-size: 12.5px; color: var(--ah-muted); }
    .view {
      --mat-standard-button-toggle-height: 36px;
      border-radius: 10px;
      border-color: var(--ah-border);
      background: var(--ah-surface);
    }
  `,
})
export class ToolFilterBarComponent {
  protected readonly tools = inject(ToolService);
  protected readonly settings = inject(SettingsService);

  readonly count = input.required<number>();
  readonly total = input.required<number>();
}
