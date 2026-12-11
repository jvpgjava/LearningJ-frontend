import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from './identity-api.service';

const PROFILE = {
  id: 'user-1',
  email: 'joao@example.com',
  displayName: 'João',
  bio: null,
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

  it('busca e atualiza o perfil', async () => {
    const get = firstValueFrom(service.getMe());
    http.expectOne('/api/v1/me').flush(PROFILE);
    await expect(get).resolves.toEqual(PROFILE);

    const patch = firstValueFrom(service.updateMe({ displayName: 'João V.', bio: 'Estudante.' }));
    const request = http.expectOne('/api/v1/me');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ displayName: 'João V.', bio: 'Estudante.' });
    request.flush({ ...PROFILE, displayName: 'João V.', bio: 'Estudante.' });
    await expect(patch).resolves.toMatchObject({ displayName: 'João V.' });
  });

  it('lê permissões em objeto e reutiliza o valor em memória', async () => {
    const first = firstValueFrom(service.getMyPermissions());
    http.expectOne('/api/v1/me/permissions').flush({ permissions: ['admin.access'] });
    await expect(first).resolves.toEqual(['admin.access']);
    expect(service.hasPermission('admin.access')).toBe(true);
    expect(service.hasPermission('outra')).toBe(false);

    await expect(firstValueFrom(service.getMyPermissions())).resolves.toEqual(['admin.access']);
    http.expectNone('/api/v1/me/permissions');
  });

  it('lê permissões quando o backend responde uma lista', async () => {
    const result = firstValueFrom(service.getMyPermissions());
    http.expectOne('/api/v1/me/permissions').flush(['courses.read']);
    await expect(result).resolves.toEqual(['courses.read']);
  });

  it('retorna lista vazia quando a resposta não traz permissões', async () => {
    const result = firstValueFrom(service.getMyPermissions());
    http.expectOne('/api/v1/me/permissions').flush({});
    await expect(result).resolves.toEqual([]);
  });

  it('cria e decide pedidos de criador', async () => {
    const created = firstValueFrom(
      service.createApplication({ role: 'TEACHER', justification: 'Dou aulas.' }),
    );
    const createRequest = http.expectOne('/api/v1/creator-applications');
    expect(createRequest.request.method).toBe('POST');
    createRequest.flush({
      id: 'app-1',
      userId: 'user-1',
      role: 'TEACHER',
      justification: 'Dou aulas.',
      status: 'PENDING',
      createdAt: '2026-12-11T00:00:00Z',
      decidedAt: null,
      decisionReason: null,
    });
    await expect(created).resolves.toMatchObject({ id: 'app-1', status: 'PENDING' });

    const decided = firstValueFrom(
      service.decideApplication('app-1', { approved: true, reason: 'Ok.' }),
    );
    const decideRequest = http.expectOne('/api/v1/creator-applications/app-1/decision');
    expect(decideRequest.request.method).toBe('POST');
    expect(decideRequest.request.body).toEqual({ approved: true, reason: 'Ok.' });
    decideRequest.flush({ status: 'APPROVED' });
    await expect(decided).resolves.toMatchObject({ status: 'APPROVED' });
  });

  it('gerencia papéis, concessões e organizações', async () => {
    const roles = firstValueFrom(service.listRoles());
    http.expectOne('/api/v1/admin/roles').flush([{ id: 'r1', name: 'TEACHER', description: null }]);
    await expect(roles).resolves.toHaveLength(1);

    const role = firstValueFrom(service.createRole({ name: 'REVIEWER', description: null }));
    http.expectOne('/api/v1/admin/roles').flush({ id: 'r2', name: 'REVIEWER', description: null });
    await expect(role).resolves.toMatchObject({ name: 'REVIEWER' });

    const grant = firstValueFrom(
      service.createGrant({
        subjectId: 'user-1',
        roleId: 'r1',
        scopeType: 'GLOBAL',
        scopeId: null,
        expiresAt: null,
      }),
    );
    http.expectOne('/api/v1/admin/grants').flush({ id: 'g1' });
    await expect(grant).resolves.toMatchObject({ id: 'g1' });

    const revoked = firstValueFrom(service.revokeGrant('g1'));
    const revokeRequest = http.expectOne('/api/v1/admin/grants/g1');
    expect(revokeRequest.request.method).toBe('DELETE');
    revokeRequest.flush(null);
    await expect(revoked).resolves.toBeNull();

    const orgs = firstValueFrom(service.listOrganizations());
    http.expectOne('/api/v1/organizations').flush([{ id: 'o1', name: 'Escola A' }]);
    await expect(orgs).resolves.toHaveLength(1);

    const org = firstValueFrom(service.createOrganization({ name: 'Escola B' }));
    http.expectOne('/api/v1/organizations').flush({ id: 'o2', name: 'Escola B' });
    await expect(org).resolves.toMatchObject({ name: 'Escola B' });
  });
});
