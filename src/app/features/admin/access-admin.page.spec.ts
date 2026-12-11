import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AccessAdminPageComponent } from './access-admin.page';

describe('AccessAdminPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [AccessAdminPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AccessAdminPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  function flushInitial() {
    http.expectOne('/api/v1/admin/roles').flush([
      {
        code: 'TEACHER',
        description: 'Professor(a)',
        rank: 40,
        permissions: ['course:create'],
      },
    ]);
    http
      .expectOne('/api/v1/organizations')
      .flush([{ id: 'o1', name: 'Escola A', slug: 'escola-a', status: 'ACTIVE' }]);
    http
      .expectOne((req) => req.url === '/api/v1/creator-applications')
      .flush([
        {
          id: 'app-1',
          userId: 'user-9',
          requestedRole: 'TEACHER',
          justification: 'Dou aulas.',
          scopeType: 'GLOBAL',
          scopeId: null,
          status: 'PENDING',
          decidedBy: null,
          decidedAt: null,
          createdAt: '2026-12-11T00:00:00Z',
        },
      ]);
  }

  it('lista papéis, organizações e pedidos pendentes', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('TEACHER');
    expect(text).toContain('Escola A');
    expect(text).toContain('escola-a');
    expect(text).toContain('Dou aulas.');
    expect(text).toContain('Aprovar');
  });

  it('pede a fila de revisão com ?queue=review', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/roles').flush([]);
    http.expectOne('/api/v1/organizations').flush([]);
    const request = http.expectOne(
      (req) => req.url === '/api/v1/creator-applications' && req.params.get('queue') === 'review',
    );
    request.flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhum pedido pendente.');
  });

  it('mostra estados vazios de papéis, organizações e pedidos', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/roles').flush([]);
    http.expectOne('/api/v1/organizations').flush([]);
    http.expectOne((req) => req.url === '/api/v1/creator-applications').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Nenhum papel cadastrado.');
    expect(text).toContain('Nenhuma organização cadastrada.');
    expect(text).toContain('Nenhum pedido pendente.');
  });

  it('mostra erro honesto quando a lista de organizações falha', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/roles').flush([]);
    http.expectOne('/api/v1/organizations').error(new ProgressEvent('error'));
    http.expectOne((req) => req.url === '/api/v1/creator-applications').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Serviço indisponível');
  });

  it('mostra erro honesto quando a lista de papéis falha e tenta de novo', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/roles').error(new ProgressEvent('error'));
    http.expectOne('/api/v1/organizations').flush([]);
    http.expectOne((req) => req.url === '/api/v1/creator-applications').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Serviço indisponível');
    const retry = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Tentar novamente',
    ) as HTMLButtonElement;
    retry.click();
    http.expectOne('/api/v1/admin/roles').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhum papel cadastrado.',
    );
  });

  it('mostra erro honesto quando a lista de pedidos falha e tenta de novo', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/roles').flush([]);
    http.expectOne('/api/v1/organizations').flush([]);
    http
      .expectOne((req) => req.url === '/api/v1/creator-applications')
      .error(new ProgressEvent('error'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Serviço indisponível');
    expect(text).toContain('Pedidos de criador em análise');
    const retry = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Tentar novamente',
    ) as HTMLButtonElement;
    retry.click();
    http.expectOne((req) => req.url === '/api/v1/creator-applications').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhum pedido pendente.');
  });

  it('cria papel com código, descrição, nível e permissões', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.roleCode = 'reviewer';
    component.roleDescription = 'Revisor de cursos';
    component.roleRank = 30;
    component.rolePermissions = 'course:review, course:read';
    const forms = fixture.nativeElement.querySelectorAll('form');
    (forms[0] as HTMLFormElement).dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne('/api/v1/admin/roles');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      code: 'REVIEWER',
      description: 'Revisor de cursos',
      rank: 30,
      permissions: ['course:review', 'course:read'],
    });
    request.flush({
      code: 'REVIEWER',
      description: 'Revisor de cursos',
      rank: 30,
      permissions: ['course:review', 'course:read'],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('REVIEWER');
  });

  it('valida campos vazios ao criar papel e organização', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.roleCode = '   ';
    await component.onCreateRole(new SubmitEvent('submit', { cancelable: true }));
    component.organizationName = '   ';
    await component.onCreateOrganization(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Informe o código do papel.');
    expect(text).toContain('Informe o nome da organização.');
    http.expectNone('/api/v1/admin/roles');
  });

  it('cria organização com nome e slug sugerido a partir do nome', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.organizationName = 'Escola B';
    component.onOrganizationNameChange('Escola B');
    expect(component.organizationSlug).toBe('escola-b');
    const forms = fixture.nativeElement.querySelectorAll('form');
    (forms[3] as HTMLFormElement).dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne('/api/v1/organizations');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Escola B', slug: 'escola-b' });
    request.flush({ id: 'o2', name: 'Escola B', slug: 'escola-b', status: 'ACTIVE' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Escola B');
  });

  it('rejeita slug inválido ao criar organização', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.organizationName = 'Escola B';
    component.organizationSlug = 'Escola_B!';
    await component.onCreateOrganization(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Slug inválido');
    http.expectNone('/api/v1/organizations');
  });

  it('concede acesso com userId e roleCode e mostra o ID para revogação; revoga em seguida', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.grantUserId = 'user-1';
    component.grantRoleCode = 'teacher';
    component.grantScopeType = 'GLOBAL';
    const forms = fixture.nativeElement.querySelectorAll('form');
    (forms[1] as HTMLFormElement).dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const createRequest = http.expectOne('/api/v1/admin/grants');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual({
      userId: 'user-1',
      roleCode: 'TEACHER',
      scopeType: 'GLOBAL',
      scopeId: null,
      startsAt: null,
      expiresAt: null,
    });
    createRequest.flush({
      id: 'g1',
      userId: 'user-1',
      roleCode: 'TEACHER',
      scopeType: 'GLOBAL',
      scopeId: null,
      startsAt: null,
      expiresAt: null,
      revokedAt: null,
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('g1');

    component.revokeGrantId = 'g1';
    (forms[2] as HTMLFormElement).dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const revokeRequest = http.expectOne('/api/v1/admin/grants/g1');
    expect(revokeRequest.request.method).toBe('DELETE');
    revokeRequest.flush(null);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('ID: g1');
  });

  it('valida campos vazios ao conceder acesso', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.grantUserId = '   ';
    await component.onCreateGrant(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Informe usuário e código do papel.',
    );
    component.revokeGrantId = '   ';
    await component.onRevokeGrant(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Informe o ID da concessão.',
    );
    http.expectNone('/api/v1/admin/grants');
  });

  it('aprova um pedido pendente e o remove da fila', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const approve = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Aprovar',
    ) as HTMLButtonElement;
    approve.click();
    const request = http.expectOne('/api/v1/creator-applications/app-1/decision');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ decision: 'APPROVED' });
    request.flush({ status: 'APPROVED' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhum pedido pendente.');
  });

  it('rejeita um pedido pendente e o remove da fila', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const reject = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Rejeitar',
    ) as HTMLButtonElement;
    reject.click();
    const request = http.expectOne('/api/v1/creator-applications/app-1/decision');
    expect(request.request.body).toEqual({ decision: 'REJECTED' });
    request.flush({ status: 'REJECTED' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhum pedido pendente.');
  });

  it('mostra erro honesto quando a decisão falha', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const approve = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Aprovar',
    ) as HTMLButtonElement;
    approve.click();
    http
      .expectOne('/api/v1/creator-applications/app-1/decision')
      .flush({ title: 'Negado' }, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Dou aulas.');
  });
});
