export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  roles: readonly string[];
}

export interface SessionResponse {
  authenticated: boolean;
  user: SessionUser | null;
}

export interface CsrfResponse {
  token: string;
}

export interface Profile {
  id: string;
  email: string;
  displayName: string;
  bio: string | null;
  roles: readonly string[];
}

export interface ProfileUpdate {
  displayName: string;
  bio: string | null;
}

export interface PermissionsResponse {
  permissions: readonly string[];
}

export type CreatorRole = 'TEACHER' | 'RESEARCHER' | 'AUTHOR';

export type CreatorApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED';

export interface CreatorApplication {
  id: string;
  userId: string;
  role: CreatorRole;
  justification: string;
  status: CreatorApplicationStatus;
  createdAt: string;
  decidedAt: string | null;
  decisionReason: string | null;
}

export interface CreatorApplicationCreate {
  role: CreatorRole;
  justification: string;
}

export interface CreatorApplicationDecision {
  approved: boolean;
  reason: string;
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
}

export interface RoleCreate {
  name: string;
  description: string | null;
}

export interface GrantCreate {
  subjectId: string;
  roleId: string;
  scopeType: string;
  scopeId: string | null;
  expiresAt: string | null;
}

export interface Grant {
  id: string;
  subjectId: string;
  roleId: string;
  scopeType: string;
  scopeId: string | null;
  expiresAt: string | null;
}

export interface Organization {
  id: string;
  name: string;
}

export interface OrganizationCreate {
  name: string;
}

/**
 * Permissão de UX para o painel de acessos. Guards Angular são apenas UX: a
 * autorização real é do backend em cada requisição. O nome exato das
 * permissões depende do Identity (ID03) e deve ser confirmado quando o
 * backend estiver disponível.
 */
export const ADMIN_ACCESS_PERMISSION = 'admin.access';
