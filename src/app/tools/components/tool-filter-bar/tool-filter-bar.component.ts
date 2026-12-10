import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';

import { ToolService } from '../../tool.service';

/** Category chips and clear filters (card/tile layout lives in Settings). */
@Component({
  selector: 'app-tool-filter-bar',
  standalone: true,
  imports: [MatButtonModule, MatChipsModule, MatIconModule],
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

      @if (tools.search() || tools.category() !== 'All') {
        <button mat-button class="clear" type="button" (click)="tools.clearFilters()">
          <mat-icon>filter_alt_off</mat-icon>
          Clear
        </button>
      }
    </div>
  `,
  styles: `
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .chips {
      flex: 1 1 380px;
      min-width: 0;
    }

    .clear {
      flex-shrink: 0;
    }
  `,
})
export class ToolFilterBarComponent {
  protected readonly tools = inject(ToolService);
}
