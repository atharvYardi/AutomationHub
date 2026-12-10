export type ActivityType =
  | 'launch'
  | 'run-success'
  | 'run-failed'
  | 'favorite'
  | 'system'
  | 'login'
  | 'logout'
  | 'tool-access'
  | 'permission-denied'
  | 'error';

export interface ActivityEntry {
  id: string;
  type: ActivityType;
  message: string;
  user: string;
  /** Entra object id of the user who caused the entry (absent on the mock seed history). */
  userId?: string;
  /** ISO timestamp. */
  at: string;
  toolId?: number;
}

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface NotificationSeed {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  minutesAgo: number;
  read: boolean;
  toolId?: number;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  at: Date;
  read: boolean;
  toolId?: number;
}

export interface UserProfile {
  name: string;
  email: string;
  /** Job title (falls back to the application role). */
  role: string;
  initials: string;
  department: string | null;
  jobTitle: string | null;
  /** Application role granted by Entra group membership, e.g. "Admin". */
  appRole: string | null;
  /** data: URL of the Microsoft 365 profile photo. */
  photoUrl: string | null;
  /** Entra object id. */
  objectId: string | null;
}
