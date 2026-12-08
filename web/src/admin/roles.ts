import type { Role } from './api';

/* الأقسام التي يفتحها كل دور: الدور يحدد ما يُرى، فلا دور واحد يرى كل شيء.
   المالك وحده يفتح الإعدادات (وفيها الأدوار والأمان)، والمدير يدير كل الأقسام ما عداها،
   ومحرر المحتوى يرى المحتوى والتقارير، والمشرف يرى المجتمع والرسائل والدعم. */
export type AdminSection =
  | 'home'
  | 'users'
  | 'content'
  | 'community'
  | 'billing'
  | 'reports'
  | 'messages'
  | 'support'
  | 'settings';

export const ROLE_SECTIONS: Record<Role, AdminSection[]> = {
  owner: ['home', 'users', 'content', 'community', 'billing', 'reports', 'messages', 'support', 'settings'],
  admin: ['home', 'users', 'content', 'community', 'billing', 'reports', 'messages', 'support'],
  editor: ['home', 'content', 'reports'],
  moderator: ['home', 'community', 'messages', 'support'],
};

export function canSee(role: Role | null | undefined, section: AdminSection): boolean {
  if (!role) return false;
  return (ROLE_SECTIONS[role] ?? []).includes(section);
}
