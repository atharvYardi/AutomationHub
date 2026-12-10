import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty">
      <mat-icon>{{ icon() }}</mat-icon>
      <h3>{{ title() }}</h3>
      @if (message()) {
        <p>{{ message() }}</p>
      }
      <ng-content />
    </div>
  `,
  styles: `
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 6px;
      padding: 36px 16px;
      color: var(--ah-muted);
      border: 1px dashed var(--ah-border);
      border-radius: 16px;
      background: color-mix(in srgb, var(--ah-surface) 55%, transparent);
    }
    mat-icon { font-size: 40px; width: 40px; height: 40px; opacity: 0.7; }
    h3 { margin: 4px 0 0; font-size: 16px; font-weight: 600; color: var(--ah-text); }
    p { margin: 0 0 8px; font-size: 13.5px; max-width: 420px; }
  `,
})
export class EmptyStateComponent {
  readonly icon = input('search_off');
  readonly title = input.required<string>();
  readonly message = input('');
}
