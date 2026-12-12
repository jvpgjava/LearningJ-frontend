import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { ChallengeDetailPageComponent } from './challenge-detail.page';
import { ChallengesPageComponent } from './challenges.page';
import { CodeEditorComponent } from './code-editor.component';

const CHALLENGE = {
  id: 'ch-1',
  status: 'PUBLISHED',
  version: 1,
  title: 'Soma de dois números',
  difficulty: 'EASY',
  tags: ['aritmética'],
  objectives: ['Ler entrada'],
  statement: 'Leia dois inteiros e imprima a soma.',
  constraints: ['Inteiros de 32 bits'],
  inputContract: 'Dois inteiros separados por espaço',
  outputContract: 'A soma',
  examples: [{ input: '1 2', output: '3', explanation: '1 + 2 = 3' }],
  starterCode: { JAVA: 'class Main {\n}\n' },
  publicTests: [{ name: 'exemplo', input: '1 2', expectedOutput: '3' }],
  expectedComplexity: 'O(1)',
  hintsCount: 2,
  timeLimitMs: 2000,
  memoryLimitMb: 256,
  maxCodeBytes: 65536,
  executionEnabled: false,
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('CodeEditorComponent', () => {
  it('Tab insere espaços e contador de bytes funciona', async () => {
    await TestBed.configureTestingModule({ imports: [CodeEditorComponent] }).compileComponents();
    const fixture = TestBed.createComponent(CodeEditorComponent);
    fixture.componentRef.setInput('label', 'Código');
    fixture.detectChanges();
    const textarea = (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
    textarea.value = 'ab';
    textarea.selectionStart = 1;
    textarea.selectionEnd = 1;
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(fixture.componentInstance.code()).toBe('a  b');
    expect(fixture.componentInstance.byteCount()).toBe(4);
  });
});

describe('ChallengesPageComponent', () => {
  let http: HttpTestingController;

  afterEach(() => http.verify());

  it('catálogo vazio explica o gate R04 sem inventar desafios', async () => {
    await TestBed.configureTestingModule({
      imports: [ChallengesPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ChallengesPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/challenges?limit=50').flush([]);
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('gate R04');
  });

  it('lista desafios publicados com selo de execução desativada', async () => {
    await TestBed.configureTestingModule({
      imports: [ChallengesPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ChallengesPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/challenges?limit=50').flush([CHALLENGE]);
    await tick();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Soma de dois números');
    expect(text).toContain('execução desativada');
  });
});

describe('ChallengeDetailPageComponent', () => {
  let http: HttpTestingController;

  async function setup(permissions: string[] = []) {
    await TestBed.configureTestingModule({
      imports: [ChallengeDetailPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ challengeId: 'ch-1' }) } },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ChallengeDetailPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/challenges/ch-1').flush(CHALLENGE);
    await tick();
    http.expectOne('/api/v1/submissions?limit=50').flush([
      {
        id: 'sub-1',
        challengeId: 'ch-1',
        challengeVersion: 1,
        language: 'JAVA',
        status: 'COMPLETED',
        verdict: 'WRONG_ANSWER',
        publicTestResults: [{ name: 'exemplo', passed: false, hidden: false }],
        hiddenTestsPassed: 0,
        hiddenTestsTotal: 2,
      },
      {
        id: 'sub-2',
        challengeId: 'outro',
        challengeVersion: 1,
        language: 'JAVA',
        status: 'COMPLETED',
        verdict: 'ACCEPTED',
      },
    ]);
    http.expectOne('/api/v1/me/permissions').flush({ global: permissions, scoped: [] });
    await tick();
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  it('mostra enunciado/exemplos/testes públicos, sem ocultos, e submeter desabilitado', async () => {
    const fixture = await setup();
    const element = fixture.nativeElement as HTMLElement;
    const text = element.textContent ?? '';
    expect(text).toContain('Leia dois inteiros');
    expect(text).toContain('Testes públicos');
    expect(text).toContain('Execução desativada');
    expect(text).toContain('Testes ocultos: 0/2');
    expect(text).not.toContain('hiddenTests');
    const submit = [...element.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Submeter solução'),
    );
    expect(submit?.disabled).toBe(true);
    expect(fixture.componentInstance.code()).toContain('class Main');
    expect(fixture.componentInstance.submissions()).toHaveLength(1);
  });

  it('revela dicas progressivas e pede dica da IA com fallback rotulado', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    const revealing = component.revealNextHint(component.challenge()!);
    http
      .expectOne('/api/v1/challenges/ch-1/hints/1')
      .flush({ challengeId: 'ch-1', level: 1, hint: 'Use Scanner.' });
    await revealing;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Use Scanner.');

    component.aiHintLevel = 2;
    const asking = component.requestAiHint(component.challenge()!);
    const request = http.expectOne('/api/v1/ai/code-arena/hints');
    expect(request.request.body.level).toBe(2);
    request.flush({
      provider: 'offline-structured',
      model: 'none',
      fallback: true,
      content: { hint: 'Pense na leitura da entrada.', level: 2 },
    });
    await asking;
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Pense na leitura da entrada.');
    expect(text).toContain('fallback offline');
  });

  it('revisão de código com IA só com ai:generate', async () => {
    const fixture = await setup(['ai:generate']);
    const component = fixture.componentInstance;
    expect(component.canReviewWithAi()).toBe(true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Revisão de código com IA',
    );

    const reviewing = component.requestAiReview(component.challenge()!);
    const request = http.expectOne('/api/v1/ai/code-arena/reviews');
    expect(request.request.body.language).toBe('JAVA');
    request.flush({
      provider: 'offline-structured',
      model: 'none',
      fallback: true,
      content: {
        summary: 'Estrutura ok.',
        issues: ['Sem leitura de entrada'],
        suggestions: ['Use Scanner'],
        complexity: 'O(1)',
      },
    });
    await reviewing;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sem leitura de entrada');
  });

  it('com execução habilitada submete e trata 503 honestamente', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    const enabled = { ...component.challenge()!, executionEnabled: true };
    component.challenge.set(enabled);
    const submitting = component.submit(enabled);
    const request = http.expectOne('/api/v1/challenges/ch-1/submissions');
    expect(request.request.headers.get('Idempotency-Key')).toBeTruthy();
    request.flush(
      { title: 'Disabled', status: 503, code: 'challenge_execution_disabled' },
      { status: 503, statusText: 'Service Unavailable' },
    );
    await submitting;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Execução de código desativada',
    );
  });
});
