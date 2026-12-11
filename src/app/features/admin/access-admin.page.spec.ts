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
    http
      .expectOne('/api/v1/admin/roles')
      .flush([{ id: 'r1', name: 'TEACHER', description: 'Professor(a)' }]);
    http.expectOne('/api/v1/organizations').flush([{ id: 'o1', name: 'Escola A' }]);
    http.expectOne('/api/v1/creator-applications').flush([
      {
        id: 'app-1',
        userId: 'user-9',
        role: 'TEACHER',
        justification: 'Dou aulas.',
        status: 'PENDING',
        createdAt: '2026-12-11T00:00:00Z',
        decidedAt: null,
        decisionReason: null,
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
    expect(text).toContain('Dou aulas.');
    expect(text).toContain('Aprovar');
  });

  it('mostra estados vazios de papéis, organizações e pedidos', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/roles').flush([]);
    http.expectOne('/api/v1/organizations').flush([]);
    http.expectOne('/api/v1/creator-applications').flush([]);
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
    http.expectOne('/api/v1/creator-applications').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Serviço indisponível');
  });

  it('mostra erro honesto quando a lista de papéis falha e tenta de novo', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/roles').error(new ProgressEvent('error'));
    http.expectOne('/api/v1/organizations').flush([]);
    http.expectOne('/api/v1/creator-applications').flush([]);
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

  it('mostra erro honesto quando a lista de organizações falha e tenta de novo', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/roles').flush([]);
    http.expectOne('/api/v1/organizations').error(new ProgressEvent('error'));
    http.expectOne('/api/v1/creator-applications').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Serviço indisponível');
    const retry = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Tentar novamente',
    ) as HTMLButtonElement;
    retry.click();
    http.expectOne('/api/v1/organizations').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhuma organização cadastrada.',
    );
  });

  it('mostra erro honesto quando a lista de pedidos falha e tenta de novo', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/roles').flush([]);
    http.expectOne('/api/v1/organizations').flush([]);
    http.expectOne('/api/v1/creator-applications').error(new ProgressEvent('error'));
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
    http.expectOne('/api/v1/creator-applications').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhum pedido pendente.');
  });

  it('cria papel e o inclui na lista', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.roleName = 'REVIEWER';
    const forms = fixture.nativeElement.querySelectorAll('form');
    (forms[0] as HTMLFormElement).dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne('/api/v1/admin/roles');
    expect(request.request.method).toBe('POST');
    request.flush({ id: 'r2', name: 'REVIEWER', description: null });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('REVIEWER');
  });

  it('valida nome vazio ao criar papel e organização', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.roleName = '   ';
    await component.onCreateRole(new SubmitEvent('submit', { cancelable: true }));
    component.organizationName = '   ';
    await component.onCreateOrganization(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Informe o nome do papel.');
    expect(text).toContain('Informe o nome da organização.');
    http.expectNone('/api/v1/admin/roles');
  });

  it('cria organização e a inclui na lista', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.organizationName = 'Escola B';
    const forms = fixture.nativeElement.querySelectorAll('form');
    (forms[3] as HTMLFormElement).dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne('/api/v1/organizations');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ name: 'Escola B' });
    request.flush({ id: 'o2', name: 'Escola B' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Escola B');
  });

  it('concede acesso e mostra o ID para revogação; revoga em seguida', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.grantSubjectId = 'user-1';
    component.grantRoleId = 'r1';
    component.grantScopeType = 'GLOBAL';
    const forms = fixture.nativeElement.querySelectorAll('form');
    (forms[1] as HTMLFormElement).dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const createRequest = http.expectOne('/api/v1/admin/grants');
    expect(createRequest.request.method).toBe('POST');
    createRequest.flush({ id: 'g1', subjectId: 'user-1', roleId: 'r1', scopeType: 'GLOBAL' });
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
    component.grantSubjectId = '   ';
    await component.onCreateGrant(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Informe usuário, papel e tipo de escopo.',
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
    expect(request.request.body).toEqual({ approved: true, reason: 'Aprovado pela revisão.' });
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
    expect(request.request.body).toEqual({ approved: false, reason: 'Rejeitado pela revisão.' });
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
