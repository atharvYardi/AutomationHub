import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

import { AuditService } from '../core/auth/audit.service';
import { ToolConfig, ToolTemplate } from './tool.model';

export type FileCheck = { ok: true; sizeLabel: string } | { ok: false; title: string; message: string };

/**
 * Standard-template support for tools that work from an Excel file (Market Rent Tool):
 *  - download() saves the template stored in public/downloads with one click and tells the user what happened
 *  - check() is the hub-side gate for a completed template: only the approved format passes
 *
 * The tool itself (a separate application) still parses and processes the file; the check here just catches wrong,
 * empty, oversized or corrupted files early and explains the problem in plain language.
 */
@Injectable({ providedIn: 'root' })
export class TemplateService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly audit = inject(AuditService);

  /** Saves the template. Returns true when the browser received a valid file. */
  async download(tool: Pick<ToolConfig, 'name' | 'id'>, template: ToolTemplate): Promise<boolean> {
    try {
      const response = await fetch(template.url, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      // A dev/web server answers a missing file with its index page: make sure this really is a workbook.
      if (!(await this.looksLikeWorkbook(blob))) throw new Error('not a workbook');

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = template.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.audit.templateDownload(tool.name, template.fileName, tool.id);

      this.snackBar.open(`${template.fileName} downloaded. Fill it in, then upload it in ${tool.name}.`, 'OK', {
        duration: 5000,
      });
      return true;
    } catch {
      this.snackBar.open(
        `The template could not be downloaded. Try again, or ask an administrator to check the file in public/downloads.`,
        'OK',
        { duration: 7000 },
      );
      this.audit.error(`Template download failed: ${template.fileName}`);
      return false;
    }
  }

  /** Checks a completed template before it is uploaded to the tool. */
  async check(file: File, template: ToolTemplate): Promise<FileCheck> {
    const allowed = template.extensions.map((e) => e.toLowerCase());
    const label = allowed.join(', ');
    const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase() : '';

    if (file.name.startsWith('~$')) {
      return fail('This is a temporary Excel file', 'Close the workbook in Excel and choose the saved template itself, not the "~$" lock file next to it.');
    }
    if (!allowed.includes(ext)) {
      return fail(
        'Wrong file type',
        `"${file.name}" is not accepted. Please upload the Standard Template as an ${label} file. ` +
          'Older .xls, macro-enabled .xlsm and .csv files are not supported.',
      );
    }
    if (file.size === 0) {
      return fail('The file is empty', `"${file.name}" has no content. Save the filled-in template in Excel and try again.`);
    }
    const maxBytes = template.maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      return fail('The file is too large', `"${file.name}" is ${formatSize(file.size)}. The limit is ${template.maxSizeMb} MB.`);
    }
    if (!(await this.looksLikeWorkbook(file))) {
      return fail(
        'The file is not a valid Excel workbook',
        `"${file.name}" has the right extension but cannot be opened as an Excel workbook (it may be damaged or renamed from another format). Open it in Excel and save it as .xlsx again.`,
      );
    }
    return { ok: true, sizeLabel: formatSize(file.size) };
  }

  /** An .xlsx is a ZIP ("PK" header) that contains xl/workbook.xml (names inside a ZIP are stored uncompressed). */
  private async looksLikeWorkbook(blob: Blob): Promise<boolean> {
    const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
    if (!(head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04)) return false;
    const text = new TextDecoder('latin1').decode(await blob.arrayBuffer());
    return text.includes('xl/workbook.xml');
  }
}

function fail(title: string, message: string): FileCheck {
  return { ok: false, title, message };
}

function formatSize(bytes: number): string {
  return bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
