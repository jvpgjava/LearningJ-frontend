import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AiAuthoringPageComponent } from './ai-authoring.page';

const JOB = {
  id: 'job-1',
  kind: 'QUIZ',
  status: 'PENDING_REVIEW',
  topic: 'Frações',
  difficulty: 'EASY',
  language: null,
  promptVersion: 'generation-v1',
  provider: 'offline-structured',
  model: 'none',
  fallback: true,
  createdAt: '2026-12-12T00:00:00Z',
  updatedAt: '2026-12-12T00:00:00Z',
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('AiAuthoringPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [AiAuthoringPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AiAuthoringPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  it('lista jobs, mostra detalhe com fallback e gabarito, aprova e importa', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/ai/generations?limit=50').flush([JOB]);
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('fallback offline');

    const component = fixture.componentInstance;
    const selecting = component.select('job-1');
    http.expectOne('/api/v1/ai/generations/job-1').flush({
      ...JOB,
      content: { title: 'Frações <script>alert(1)</script>' },
      answerKey: [{ index: 0, correctIndex: 1, explanation: 'Metade de 2.' }],
    });
    await selecting;
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('gerador offline determinístico');
    expect(text).toContain('Gabarito (visível só para você');
    expect(text).toContain('alternativa 2');
    expect((fixture.nativeElement as HTMLElement).querySelector('script')).toBeNull();

    const reviewing = component.review(component.selected()!, true);
    const reviewRequest = http.expectOne('/api/v1/ai/generations/job-1/review');
    expect(reviewRequest.request.body).toEqual({ approve: true, note: null });
    reviewRequest.flush({ ...JOB, status: 'APPROVED' });
    await tick();
    http.expectOne('/api/v1/ai/generations?limit=50').flush([{ ...JOB, status: 'APPROVED' }]);
    await reviewing;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Importar como rascunho');

    const importing = component.importJob(component.selected()!);
    http
      .expectOne('/api/v1/ai/generations/job-1/import')
      .flush({ ...JOB, status: 'IMPORTED', importedId: 'draft-1' });
    await tick();
    http.expectOne('/api/v1/ai/generations?limit=50').flush([{ ...JOB, status: 'IMPORTED' }]);
    await importing;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Importado como rascunho');
  });

  it('cria job e trata 429 quota_exceeded com honestidade', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/ai/generations?limit=50').flush([]);
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhuma geração ainda');

    const component = fixture.componentInstance;
    component.kind = 'FLASHCARDS';
    component.topic = 'Verbos';
    const creating = component.create();
    const createRequest = http.expectOne('/api/v1/ai/generations');
    expect(createRequest.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(createRequest.request.body).toEqual({
      kind: 'FLASHCARDS',
      topic: 'Verbos',
      difficulty: null,
      language: null,
    });
    createRequest.flush(
      { title: 'Quota', status: 429, code: 'quota_exceeded' },
      { status: 429, statusText: 'Too Many Requests' },
    );
    await creating;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Limite diário de IA excedido',
    );
  });

  it('cancela job em andamento e exibe erro de listagem (404 do gateway)', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/ai/generations?limit=50')
      .flush({ title: 'Not Found', status: 404 }, { status: 404, statusText: 'Not Found' });
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('gateway');

    const component = fixture.componentInstance;
    component.selected.set({ ...JOB, status: 'QUEUED' } as never);
    const cancelling = component.cancel(component.selected()!);
    http.expectOne('/api/v1/ai/generations/job-1/cancel').flush({ ...JOB, status: 'CANCELLED' });
    await tick();
    http.expectOne('/api/v1/ai/generations?limit=50').flush([{ ...JOB, status: 'CANCELLED' }]);
    await cancelling;
    expect(component.selected()?.status).toBe('CANCELLED');
  });
});
