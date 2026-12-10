import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { ToolView } from '../../tool.model';
import { FileCheck, TemplateService } from '../../template.service';

type Notice =
  | { kind: 'success'; title: string; message: string }
  | { kind: 'error'; title: string; message: string }
  | null;

/**
 * "Standard template" strip shown above a tool that works from an Excel file:
 * download the template, fill it in offline, check the finished file, then upload it in the tool below.
 */
@Component({
  selector: 'app-template-panel',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './template-panel.component.html',
  styleUrl: './template-panel.component.scss',
})
export class TemplatePanelComponent {
  readonly tool = input.required<ToolView>();

  private readonly templates = inject(TemplateService);

  protected readonly busy = signal(false);
  protected readonly dragging = signal(false);
  protected readonly notice = signal<Notice>(null);

  protected async download(): Promise<void> {
    const t = this.tool();
    if (!t.template || this.busy()) return;
    this.busy.set(true);
    const ok = await this.templates.download(t, t.template);
    this.notice.set(
      ok
        ? { kind: 'success', title: 'Template downloaded', message: `Fill in ${t.template.fileName} offline, save it, then upload it in ${t.name}.` }
        : { kind: 'error', title: 'Download failed', message: 'The template file could not be downloaded. Please try again.' },
    );
    this.busy.set(false);
  }

  protected onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void this.check(file);
    input.value = ''; // allow choosing the same file again after fixing it
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) void this.check(file);
  }

  protected accept(): string {
    return (this.tool().template?.extensions ?? []).join(',');
  }

  protected acceptLabel(): string {
    return (this.tool().template?.extensions ?? []).join(', ');
  }

  private async check(file: File): Promise<void> {
    const t = this.tool();
    if (!t.template) return;
    this.busy.set(true);
    this.notice.set(null);
    const result: FileCheck = await this.templates.check(file, t.template);
    this.notice.set(
      result.ok
        ? {
            kind: 'success',
            title: 'File accepted',
            message: `"${file.name}" (${result.sizeLabel}) is in the approved format. Now open ${t.name} and upload it there: drop it on the upload area or click "browse".`,
          }
        : { kind: 'error', title: result.title, message: result.message },
    );
    this.busy.set(false);
  }
}
