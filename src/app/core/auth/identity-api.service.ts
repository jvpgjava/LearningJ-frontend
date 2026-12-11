import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { finalize, map, Observable, of, shareReplay, tap } from 'rxjs';
import type {
  CreatorApplication,
  CreatorApplicationCreate,
  CreatorApplicationDecision,
  Grant,
  GrantCreate,
  Organization,
  OrganizationCreate,
  PermissionsResponse,
  Profile,
  ProfileUpdate,
  Role,
  RoleCreate,
  RoleUpdate,
  ScopedPermissions,
} from './models';

/**
 * Cliente tipado das APIs do Identity via gateway (same-origin). Todas as
 * chamadas usam o cookie HttpOnly do BFF; o interceptor adiciona
 * withCredentials e o header CSRF nas mutações. Sem backend, as chamadas
 * falham e a UI exibe indisponibilidade — nunca há mock de sucesso.
 *
 * Contratos consumidos (F01.1, formatos reais do backend):
 * - GET /api/v1/me/permissions → {global: [...], scoped: [{scopeType, scopeId, permissions}]}
 * - POST /api/v1/creator-applications {requestedRole, justification, scopeType, scopeId}
 * - POST /api/v1/creator-applications/{id}/decision {decision: "APPROVED" | "REJECTED"}
 * - GET /api/v1/creator-applications?queue=review → fila de revisão
 * - Papéis {code, description, rank, permissions}; update por code
 * - Grants {userId, roleCode, scopeType, scopeId, startsAt, expiresAt}
 * - Organizações {name, slug}
 */
@Injectable({ providedIn: 'root' })
export class IdentityApiService {
  private readonly http = inject(HttpClient);

  readonly permissions = signal<readonly string[]>([]);
  readonly scopedPermissions = signal<readonly ScopedPermissions[]>([]);
  readonly permissionsLoaded = signal(false);

  private permissionsRequest: Observable<readonly string[]> | null = null;

  getMe(): Observable<Profile> {
    return this.http.get<Profile>('/api/v1/me');
  }

  updateMe(update: ProfileUpdate): Observable<Profile> {
    return this.http.patch<Profile>('/api/v1/me', update);
  }

  getMyPermissions(): Observable<readonly string[]> {
    if (this.permissionsLoaded()) {
      return of(this.permissions());
    }
    if (!this.permissionsRequest) {
      this.permissionsRequest = this.http.get<PermissionsResponse>('/api/v1/me/permissions').pipe(
        map((body) => {
          const global = Array.isArray(body?.global) ? body.global : [];
          const scoped = Array.isArray(body?.scoped) ? body.scoped : [];
          const effective = new Set<string>(global);
          for (const scope of scoped) {
            for (const permission of scope.permissions ?? []) {
              effective.add(permission);
            }
          }
          this.scopedPermissions.set(scoped);
          return [...effective] as readonly string[];
        }),
        tap((permissions) => {
          this.permissions.set(permissions);
          this.permissionsLoaded.set(true);
        }),
        finalize(() => {
          this.permissionsRequest = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.permissionsRequest;
  }

  hasPermission(permission: string): boolean {
    return this.permissions().includes(permission);
  }

  hasAnyPermission(...permissions: readonly string[]): boolean {
    return permissions.some((permission) => this.permissions().includes(permission));
  }

  listMyApplications(): Observable<readonly CreatorApplication[]> {
    return this.http.get<readonly CreatorApplication[]>('/api/v1/creator-applications');
  }

  createApplication(request: CreatorApplicationCreate): Observable<CreatorApplication> {
    return this.http.post<CreatorApplication>('/api/v1/creator-applications', request);
  }

  listApplicationsForReview(): Observable<readonly CreatorApplication[]> {
    const params = new HttpParams().set('queue', 'review');
    return this.http.get<readonly CreatorApplication[]>('/api/v1/creator-applications', {
      params,
    });
  }

  decideApplication(
    id: string,
    decision: CreatorApplicationDecision,
  ): Observable<CreatorApplication> {
    return this.http.post<CreatorApplication>(
      `/api/v1/creator-applications/${encodeURIComponent(id)}/decision`,
      decision,
    );
  }

  listRoles(): Observable<readonly Role[]> {
    return this.http.get<readonly Role[]>('/api/v1/admin/roles');
  }

  createRole(request: RoleCreate): Observable<Role> {
    return this.http.post<Role>('/api/v1/admin/roles', request);
  }

  updateRole(code: string, request: RoleUpdate): Observable<Role> {
    return this.http.patch<Role>(`/api/v1/admin/roles/${encodeURIComponent(code)}`, request);
  }

  createGrant(request: GrantCreate): Observable<Grant> {
    return this.http.post<Grant>('/api/v1/admin/grants', request);
  }

  revokeGrant(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/admin/grants/${encodeURIComponent(id)}`);
  }

  listOrganizations(): Observable<readonly Organization[]> {
    return this.http.get<readonly Organization[]>('/api/v1/organizations');
  }

  createOrganization(request: OrganizationCreate): Observable<Organization> {
    return this.http.post<Organization>('/api/v1/organizations', request);
  }
}
