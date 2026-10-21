export const STUDIO_ROLES = [
  "Administrateur",
  "Éditeur",
  "Journaliste",
  "Modérateur",
] as const;

export type StudioRole = (typeof STUDIO_ROLES)[number];

const studioRoleSet = new Set<string>(STUDIO_ROLES);

export function isStudioRole(value: string): value is StudioRole {
  return studioRoleSet.has(value);
}

const rolePermissions: Record<string, readonly string[]> = {
  "article:read": STUDIO_ROLES,
  "video:read": STUDIO_ROLES,
  "show:read": STUDIO_ROLES,
  "dashboard:read": STUDIO_ROLES,
  "article:write": ["Administrateur", "Éditeur", "Journaliste"],
  "video:write": ["Administrateur", "Éditeur", "Journaliste"],
  "show:write": ["Administrateur", "Éditeur"],
  "article:delete": ["Administrateur", "Éditeur"],
  "video:delete": ["Administrateur", "Éditeur"],
  "show:delete": ["Administrateur", "Éditeur"],
  "comment:read": ["Administrateur", "Éditeur", "Modérateur"],
  "comment:moderate": ["Administrateur", "Modérateur"],
  "report:read": ["Administrateur", "Modérateur"],
  "report:moderate": ["Administrateur", "Modérateur"],
  "analytics:read": ["Administrateur", "Éditeur"],
  "live:read": ["Administrateur", "Éditeur"],
  "live:manage": ["Administrateur", "Éditeur"],
  "monetization:read": ["Administrateur"],
  "settings:read": ["Administrateur"],
  "settings:write": ["Administrateur"],
  "users:read": ["Administrateur"],
  "users:manage": ["Administrateur"],
};

export function roleCanPerform(role: string, action: string): boolean {
  return rolePermissions[action]?.includes(role) ?? false;
}
