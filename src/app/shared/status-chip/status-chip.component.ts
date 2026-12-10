import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { STATUS_LABELS, ToolStatus } from '../../tools/tool.model';

@Component({
  selector: 'app-status-chip',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="chip" [class]="status()"><span class="dot"></span>{{ label() }}</span>`,
  styles: `
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 600;
      letter-spacing: 0.02em;
      white-space: nowrap;
      border: 1px solid transparent;
    }
    .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
    .active { color: #22c55e; background: rgba(34, 197, 94, 0.12); border-color: rgba(34, 197, 94, 0.25); }
    .beta { color: #a78bfa; background: rgba(139, 92, 246, 0.14); border-color: rgba(139, 92, 246, 0.3); }
    .maintenance { color: #f59e0b; background: rgba(245, 158, 11, 0.13); border-color: rgba(245, 158, 11, 0.3); }
    .coming-soon { color: #94a3b8; background: rgba(148, 163, 184, 0.13); border-color: rgba(148, 163, 184, 0.28); }
  `,
})
export class StatusChipComponent {
  readonly status = input.required<ToolStatus>();
  protected readonly label = computed(() => STATUS_LABELS[this.status()]);
}
