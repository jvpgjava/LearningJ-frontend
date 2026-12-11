import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from './identity-api.service';

const PROFILE = {
  id: 'user-1',
  issuer: 'http://localhost:18080/realms/learningj',
  subject: 'subject-1',
  displayName: 'João',
  status: 'ACTIVE',
  accessRevision: 3,
  email: 'joao@example.com',
  roles: ['STUDENT'],
};

describe('IdentityApiService', () => {
  let service: IdentityApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(IdentityApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('busca e atualiza o perfil só com displayName', async () => {
    const get = firstValueFrom(service.getMe());
    http.expectOne('/api/v1/me').flush(PROFILE);
    await expect(get).resolves.toEqual(PROFILE);

    const patch = firstValueFrom(service.updateMe({ displayName: 'João V.' }));
    const request = http.expectOne('/api/v1/me');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ displayName: 'João V.' });
    request.flush({ ...PROFILE, displayName: 'João V.' });
    await expect(patch).resolves.toMatchObject({ displayName: 'João V.' });
  });

  it('lê permissões globais e de escopo e reutiliza o valor em memória', async () => {
    const first = firstValueFrom(service.getMyPermissions());
    http.expectOne('/api/v1/me/permissions').flush({
      global: ['course:create'],
      scoped: [
        { scopeType: 'COURSE', scopeId: 'course-1', permissions: ['course:review'] },
        { scopeType: 'GLOBAL', scopeId: null, permissions: ['course:create'] },
      ],
    });
    await expect(first).resolves.toEqual(['course:create', 'course:review']);
    expect(service.hasPermission('course:review')).toBe(true);
    expect(service.hasPermission('role:assign')).toBe(false);
    expect(service.hasAnyPermission('role:assign', 'course:review')).toBe(true);
    expect(service.hasAnyPermission('role:assign', 'audit:read')).toBe(false);
    expect(service.scopedPermissions()).toHaveLength(2);

    await expect(firstValueFrom(service.getMyPermissions())).resolves.toEqual([
      'course:create',
      'course:review',
    ]);
    http.expectNone('/api/v1/me/permissions');
  });

  it('retorna lista vazia quando a resposta não traz permissões', async () => {
    const result = firstValueFrom(service.getMyPermissions());
    http.expectOne('/api/v1/me/permissions').flush({ global: [], scoped: [] });
    await expect(result).resolves.toEqual([]);
  });

  it('cria e decide pedidos de criador com os payloads reais', async () => {
    const created = firstValueFrom(
      service.createApplication({
        requestedRole: 'TEACHER',
        justification: 'Dou aulas.',
        scopeType: 'GLOBAL',
        scopeId: null,
      }),
    );
    const createRequest = http.expectOne('/api/v1/creator-applications');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual({
      requestedRole: 'TEACHER',
      justification: 'Dou aulas.',
      scopeType: 'GLOBAL',
      scopeId: null,
    });
    createRequest.flush({
      id: 'app-1',
      userId: 'user-1',
      requestedRole: 'TEACHER',
      justification: 'Dou aulas.',
      scopeType: 'GLOBAL',
      scopeId: null,
      status: 'PENDING',
      decidedBy: null,
      decidedAt: null,
      createdAt: '2026-12-11T00:00:00Z',
    });
    await expect(created).resolves.toMatchObject({ id: 'app-1', status: 'PENDING' });

    const decided = firstValueFrom(service.decideApplication('app-1', { decision: 'APPROVED' }));
    const decideRequest = http.expectOne('/api/v1/creator-applications/app-1/decision');
    expect(decideRequest.request.method).toBe('POST');
    expect(decideRequest.request.body).toEqual({ decision: 'APPROVED' });
    decideRequest.flush({ status: 'APPROVED' });
    await expect(decided).resolves.toMatchObject({ status: 'APPROVED' });
  });

  it('lista a fila de revisão com ?queue=review', async () => {
    const list = firstValueFrom(service.listApplicationsForReview());
    const request = http.expectOne(
      (req) => req.url === '/api/v1/creator-applications' && req.params.get('queue') === 'review',
    );
    expect(request.request.method).toBe('GET');
    request.flush([]);
    await expect(list).resolves.toEqual([]);
  });

  it('gerencia papéis, concessões e organizações com os payloads reais', async () => {
    const roles = firstValueFrom(service.listRoles());
    http
      .expectOne('/api/v1/admin/roles')
      .flush([
        { code: 'TEACHER', description: 'Professor(a)', rank: 40, permissions: ['course:create'] },
      ]);
    await expect(roles).resolves.toHaveLength(1);

    const role = firstValueFrom(
      service.createRole({
        code: 'REVIEWER',
        description: 'Revisor',
        rank: 30,
        permissions: ['course:review'],
      }),
    );
    const createRoleRequest = http.expectOne('/api/v1/admin/roles');
    expect(createRoleRequest.request.body).toEqual({
      code: 'REVIEWER',
      description: 'Revisor',
      rank: 30,
      permissions: ['course:review'],
    });
    createRoleRequest.flush({
      code: 'REVIEWER',
      description: 'Revisor',
      rank: 30,
      permissions: ['course:review'],
    });
    await expect(role).resolves.toMatchObject({ code: 'REVIEWER' });

    const updated = firstValueFrom(
      service.updateRole('REVIEWER', {
        description: 'Revisor de cursos',
        rank: 35,
        permissions: ['course:review'],
      }),
    );
    const updateRequest = http.expectOne('/api/v1/admin/roles/REVIEWER');
    expect(updateRequest.request.method).toBe('PATCH');
    expect(updateRequest.request.body).toEqual({
      description: 'Revisor de cursos',
      rank: 35,
      permissions: ['course:review'],
    });
    updateRequest.flush({
      code: 'REVIEWER',
      description: 'Revisor de cursos',
      rank: 35,
      permissions: ['course:review'],
    });
    await expect(updated).resolves.toMatchObject({ description: 'Revisor de cursos' });

    const grant = firstValueFrom(
      service.createGrant({
        userId: 'user-1',
        roleCode: 'TEACHER',
        scopeType: 'GLOBAL',
        scopeId: null,
        startsAt: null,
        expiresAt: null,
      }),
    );
    const grantRequest = http.expectOne('/api/v1/admin/grants');
    expect(grantRequest.request.body).toEqual({
      userId: 'user-1',
      roleCode: 'TEACHER',
      scopeType: 'GLOBAL',
      scopeId: null,
      startsAt: null,
      expiresAt: null,
    });
    grantRequest.flush({ id: 'g1' });
    await expect(grant).resolves.toMatchObject({ id: 'g1' });

    const revoked = firstValueFrom(service.revokeGrant('g1'));
    const revokeRequest = http.expectOne('/api/v1/admin/grants/g1');
    expect(revokeRequest.request.method).toBe('DELETE');
    revokeRequest.flush(null);
    await expect(revoked).resolves.toBeNull();

    const orgs = firstValueFrom(service.listOrganizations());
    http
      .expectOne('/api/v1/organizations')
      .flush([{ id: 'o1', name: 'Escola A', slug: 'escola-a', status: 'ACTIVE' }]);
    await expect(orgs).resolves.toHaveLength(1);

    const org = firstValueFrom(service.createOrganization({ name: 'Escola B', slug: 'escola-b' }));
    const orgRequest = http.expectOne('/api/v1/organizations');
    expect(orgRequest.request.body).toEqual({ name: 'Escola B', slug: 'escola-b' });
    orgRequest.flush({ id: 'o2', name: 'Escola B', slug: 'escola-b', status: 'ACTIVE' });
    await expect(org).resolves.toMatchObject({ name: 'Escola B', slug: 'escola-b' });
  });
});
