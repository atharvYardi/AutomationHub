import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';

import { AppRole } from './auth.models';
import { AuthService } from './auth.service';

/** `<div *appHasRole="['Admin']">` renders only for users holding one of the roles. */
@Directive({ selector: '[appHasRole]', standalone: true })
export class HasRoleDirective {
  private readonly auth = inject(AuthService);
  private readonly template = inject(TemplateRef<unknown>);
  private readonly container = inject(ViewContainerRef);

  readonly appHasRole = input.required<readonly AppRole[]>();

  private shown = false;

  constructor() {
    effect(() => {
      const allowed = this.auth.hasAnyRole(this.appHasRole());
      if (allowed && !this.shown) {
        this.container.createEmbeddedView(this.template);
        this.shown = true;
      } else if (!allowed && this.shown) {
        this.container.clear();
        this.shown = false;
      }
    });
  }
}
