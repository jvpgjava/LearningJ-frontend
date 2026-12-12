import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AiPoliciesPageComponent } from './ai-policies.page';

const POLICY = {
  dailyTokenBudget: 10000,
  dailyRequestBudget: 50,
  maxConcurrentPerUser: 2,
  maxOutputTokens: 1024,
  updatedAt: null,
  updatedBy: null,
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('AiPoliciesPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [AiPoliciesPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AiPoliciesPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('carrega e salva a política com os limites reais', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/ai/policies').flush(POLICY);
    await tick();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.dailyRequestBudget).toBe(50);
    component.dailyRequestBudget = 80;
    const saving = component.onSave(new SubmitEvent('submit'));
    const request = http.expectOne('/api/v1/admin/ai/policies');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      dailyTokenBudget: 10000,
      dailyRequestBudget: 80,
      maxConcurrentPerUser: 2,
      maxOutputTokens: 1024,
    });
    request.flush({ ...POLICY, dailyRequestBudget: 80, updatedAt: '2026-12-11T01:00:00Z' });
    await saving;
    expect(component.policy()?.dailyRequestBudget).toBe(80);
  });

  it('403 sem ai:manage aparece como erro honesto', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/admin/ai/policies')
      .flush(
        { title: 'Proibido', status: 403, detail: 'Sem permissão ai:manage.' },
        { status: 403, statusText: 'Forbidden' },
      );
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sem permissão');
  });

  it('valores fora dos limites não chamam a API', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/admin/ai/policies').flush(POLICY);
    await tick();
    const component = fixture.componentInstance;
    component.maxConcurrentPerUser = 99;
    await component.onSave(new SubmitEvent('submit'));
    http.expectNone('/api/v1/admin/ai/policies');
  });
});
