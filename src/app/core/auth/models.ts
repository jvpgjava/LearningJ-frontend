export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  roles: readonly string[];
}

export interface SessionResponse {
  authenticated: boolean;
  user: SessionUser | null;
  expiresAt: string | null;
}

export interface CsrfResponse {
  csrfToken: string;
}

export interface LogoutResponse {
  loggedOut: string;
  logoutUrl?: string;
}

/**
 * Perfil devolvido por GET /api/v1/me. O backend não tem campo `bio`:
 * PATCH /api/v1/me aceita só {displayName}.
 */
export interface Profile {
  id: string;
  issuer: string;
  subject: string;
  displayName: string;
  status: string;
  accessRevision: number;
  email: string;
  roles: readonly string[];
}

export interface ProfileUpdate {
  displayName: string;
}

export interface ScopedPermissions {
  scopeType: string;
  scopeId: string | null;
  permissions: readonly string[];
}

export interface PermissionsResponse {
  global: readonly string[];
  scoped: readonly ScopedPermissions[];
}

export type CreatorRole = 'TEACHER' | 'RESEARCHER' | 'AUTHOR';

export type CreatorApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED';

export type ScopeType = 'GLOBAL' | 'ORGANIZATION' | 'COURSE' | 'TEAM';

export interface CreatorApplication {
  id: string;
  userId: string;
  requestedRole: CreatorRole;
  justification: string;
  scopeType: ScopeType;
  scopeId: string | null;
  status: CreatorApplicationStatus;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface CreatorApplicationCreate {
  requestedRole: CreatorRole;
  justification: string;
  scopeType: ScopeType;
  scopeId: string | null;
}

export type CreatorDecision = 'APPROVED' | 'REJECTED';

export interface CreatorApplicationDecision {
  decision: CreatorDecision;
}

export interface Role {
  code: string;
  description: string;
  rank: number;
  permissions: readonly string[];
}

export interface RoleCreate {
  code: string;
  description: string;
  rank: number;
  permissions: readonly string[];
}

export interface RoleUpdate {
  description: string;
  rank: number;
  permissions: readonly string[];
}

export interface GrantCreate {
  userId: string;
  roleCode: string;
  scopeType: ScopeType;
  scopeId: string | null;
  startsAt: string | null;
  expiresAt: string | null;
}

export interface Grant {
  id: string;
  userId: string;
  roleCode: string;
  scopeType: string;
  scopeId: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export interface OrganizationCreate {
  name: string;
  slug: string;
}

/**
 * Permissões reais do catálogo do backend que liberam o painel de acessos
 * (UX apenas; a autorização real é do backend em cada requisição). Não
 * existe `admin.access` no backend. ADMIN/SUPER_ADMIN têm todas via seed.
 */
export const ADMIN_PANEL_PERMISSIONS: readonly string[] = [
  'role:assign',
  'creator:review',
  'user:manage',
  'audit:read',
];

/** Permissão real do catálogo que libera as políticas de IA (F04). */
export const AI_MANAGE_PERMISSION = 'ai:manage';

/** Permissão real que libera geração/revisão IA e revisão de código (F05). */
export const AI_GENERATE_PERMISSION = 'ai:generate';

/** Permissão real que libera a gestão de desafios (F05). */
export const CHALLENGE_MANAGE_PERMISSION = 'challenge:manage';

/** Permissão real de moderação humana e revisão editorial (F06). */
export const CONTENT_MODERATE_PERMISSION = 'content:moderate';

/** Permissões reais de temas (F07): gerenciar e publicar/rollback. */
export const THEME_MANAGE_PERMISSION = 'theme:manage';
export const THEME_PUBLISH_PERMISSION = 'theme:publish';
