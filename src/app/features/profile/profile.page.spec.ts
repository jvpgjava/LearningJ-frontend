import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProfilePageComponent } from './profile.page';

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

describe('ProfilePageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [ProfilePageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ProfilePageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  function flushInitial() {
    http.expectOne('/api/v1/me').flush(PROFILE);
    http.expectOne('/api/v1/me/permissions').flush({ global: ['courses.read'], scoped: [] });
    http.expectOne('/api/v1/creator-applications').flush([]);
  }

  it('exibe Estudante quando não há papéis e não exibe bio', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me').flush({ ...PROFILE, roles: [] });
    http.expectOne('/api/v1/me/permissions').flush({ global: [], scoped: [] });
    http.expectOne('/api/v1/creator-applications').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Estudante');
    const terms = [...fixture.nativeElement.querySelectorAll('dt')].map(
      (element: HTMLElement) => element.textContent,
    );
    expect(terms).not.toContain('Sobre mim');
    expect(fixture.nativeElement.querySelector('#perfil-bio')).toBeNull();
    expect(text).toContain('Nenhuma permissão especial.');
  });

  it('exibe o perfil, as permissões e o estado vazio de pedidos', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('João');
    expect(text).toContain('joao@example.com');
    expect(text).toContain('courses.read');
    expect(text).toContain('Você ainda não fez nenhum pedido.');
  });

  it('mostra erro honesto e permite tentar de novo quando o perfil falha', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/me')
      .flush({ title: 'Indisponível' }, { status: 503, statusText: 'Service Unavailable' });
    http.expectOne('/api/v1/me/permissions').flush({ global: [], scoped: [] });
    http.expectOne('/api/v1/creator-applications').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Indisponível');
    expect(text).toContain('Tentar novamente');
    const retry = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Tentar novamente',
    ) as HTMLButtonElement;
    retry.click();
    http.expectOne('/api/v1/me').flush(PROFILE);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('João');
  });

  it('mostra erro honesto quando os pedidos falham e tenta de novo', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me').flush(PROFILE);
    http.expectOne('/api/v1/me/permissions').flush({ global: [], scoped: [] });
    http.expectOne('/api/v1/creator-applications').error(new ProgressEvent('error'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Serviço indisponível');
    const retry = [...fixture.nativeElement.querySelectorAll('button')].find(
      (element: HTMLButtonElement) => element.textContent?.trim() === 'Tentar novamente',
    ) as HTMLButtonElement;
    retry.click();
    http.expectOne('/api/v1/creator-applications').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você ainda não fez nenhum pedido.',
    );
  });

  it('lista pedido decidido sem motivo (o backend não devolve decisionReason)', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me').flush(PROFILE);
    http.expectOne('/api/v1/me/permissions').flush({ global: [], scoped: [] });
    http.expectOne('/api/v1/creator-applications').flush([
      {
        id: 'app-2',
        userId: 'user-1',
        requestedRole: 'AUTHOR',
        justification: 'Escrevo livros.',
        scopeType: 'GLOBAL',
        scopeId: null,
        status: 'APPROVED',
        decidedBy: 'admin-1',
        decidedAt: '2026-12-11T01:00:00Z',
        createdAt: '2026-12-11T00:00:00Z',
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Autor(a)');
    expect(text).toContain('Aprovado');
  });

  it('valida o nome vazio antes de salvar', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.displayName = '   ';
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Informe seu nome de exibição.',
    );
    http.expectNone('/api/v1/me');
  });

  it('salva o perfil e atualiza a exibição', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.displayName = 'João Vitor';
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne('/api/v1/me');
    expect(request.request.method).toBe('PATCH');
    request.flush({ ...PROFILE, displayName: 'João Vitor' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('João Vitor');
  });

  it('mostra erro honesto quando as permissões falham', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me').flush(PROFILE);
    http.expectOne('/api/v1/me/permissions').error(new ProgressEvent('error'));
    http.expectOne('/api/v1/creator-applications').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Minhas permissões');
    expect(text).toContain('Serviço indisponível');
  });

  it('mostra erro honesto quando salvar o perfil falha', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.displayName = 'João Vitor';
    const save = component.onSaveProfile(new SubmitEvent('submit', { cancelable: true }));
    http
      .expectOne('/api/v1/me')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await save;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('João');
  });

  it('valida justificativa vazia no pedido de criador', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.justification = '   ';
    await component.onCreateApplication(new SubmitEvent('submit', { cancelable: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Informe uma justificativa para o pedido.',
    );
    http.expectNone('/api/v1/creator-applications');
  });

  it('envia pedido de criador e lista o novo pedido', async () => {
    const fixture = await setup();
    flushInitial();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.requestedRole = 'TEACHER';
    component.justification = 'Dou aulas de programação.';
    const forms = fixture.nativeElement.querySelectorAll('form');
    const applicationForm = forms[forms.length - 1] as HTMLFormElement;
    applicationForm.dispatchEvent(new SubmitEvent('submit', { cancelable: true }));
    const request = http.expectOne('/api/v1/creator-applications');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      requestedRole: 'TEACHER',
      justification: 'Dou aulas de programação.',
      scopeType: 'GLOBAL',
      scopeId: null,
    });
    request.flush({
      id: 'app-1',
      userId: 'user-1',
      requestedRole: 'TEACHER',
      justification: 'Dou aulas de programação.',
      scopeType: 'GLOBAL',
      scopeId: null,
      status: 'PENDING',
      decidedBy: null,
      decidedAt: null,
      createdAt: '2026-12-11T00:00:00Z',
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Em análise');
  });
});
