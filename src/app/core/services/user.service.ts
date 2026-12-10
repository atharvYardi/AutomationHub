import { Injectable, computed, inject } from '@angular/core';

import { AuthService } from '../auth/auth.service';
import { UserProfile } from '../models/core.models';

const SIGNED_OUT: UserProfile = {
  name: 'Signed out',
  email: '',
  role: '',
  initials: '?',
  department: null,
  jobTitle: null,
  appRole: null,
  photoUrl: null,
  objectId: null,
};

function initialsOf(name: string): string {
  const parts = name.split(/[\s.@_-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

/** The signed-in user, as the UI sees them. Derived from the Microsoft Entra ID session (AuthService). */
@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly auth = inject(AuthService);

  readonly profile = computed<UserProfile>(() => {
    const s = this.auth.session();
    if (!s) return SIGNED_OUT;
    const label = s.email?.split('@')[0] || s.role || 'U';
    return {
      name: s.displayName,
      email: s.email,
      role: s.jobTitle ?? s.role,
      initials: initialsOf(label),
      department: s.department,
      jobTitle: s.jobTitle,
      appRole: s.role,
      photoUrl: s.photoUrl,
      objectId: s.objectId,
    };
  });
}
