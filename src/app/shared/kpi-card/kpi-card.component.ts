import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export type KpiTone = 'blue' | 'green' | 'amber' | 'purple' | 'red';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="kpi" [class]="'tone-' + tone()">
      <div class="icon"><mat-icon>{{ icon() }}</mat-icon></div>
      <div class="body">
        <div class="label">{{ label() }}</div>
        <div class="value">{{ value() }}</div>
        <div class="hint">{{ hint() }}</div>
      </div>
    </div>
  `,
  styleUrl: './kpi-card.component.scss',
})
export class KpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input.required<string>();
  readonly hint = input('');
  readonly tone = input<KpiTone>('blue');
}
