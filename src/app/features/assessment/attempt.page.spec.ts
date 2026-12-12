import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AttemptPageComponent } from './attempt.page';

const SUMMARY = {
  id: 'quiz-1',
  courseId: 'course-1',
  title: 'Quiz 1',
  description: null,
  passingScore: 60,
  durationMinutes: 30,
  maxAttempts: 3,
  feedbackPolicy: 'FULL',
  status: 'PUBLISHED',
  questionCount: 2,
};

function attempt(overrides: Record<string, unknown> = {}) {
  return {
    id: 'att-1',
    quizId: 'quiz-1',
    attemptNumber: 1,
    status: 'IN_PROGRESS',
    startedAt: new Date(Date.now() - 60_000).toISOString(),
    submittedAt: null,
    score: null,
    passed: null,
    late: false,
    manualPending: false,
    questions: [
      {
        questionId: 'q-1',
        position: 0,
        points: 1,
        statement: 'O que é Angular?',
        type: 'SINGLE_CHOICE',
        options: [
          { id: 'o-1', text: 'Um framework', correct: null, position: 0 },
          { id: 'o-2', text: 'Um banco de dados', correct: null, position: 1 },
        ],
      },
      {
        questionId: 'q-2',
        position: 1,
        points: 1,
        statement: 'Explique o change detection.',
        type: 'ESSAY',
        options: [],
      },
    ],
    answers: [],
    ...overrides,
  };
}

describe('AttemptPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [AttemptPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ attemptId: 'att-1' }) } },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AttemptPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  async function tick(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  async function flushLoad(
    fixture: ReturnType<typeof setup> extends Promise<infer T> ? T : never,
    att = attempt(),
  ) {
    http.expectOne('/api/v1/attempts/att-1').flush(att);
    await tick();
    http.expectOne('/api/v1/quizzes/quiz-1').flush(SUMMARY);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function text(fixture: { nativeElement: HTMLElement }): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('exibe as questões sem gabarito e com o timer do servidor', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const content = text(fixture);
    expect(content).toContain('O que é Angular?');
    expect(content).toContain('Um framework');
    expect(content).toContain('Explique o change detection.');
    expect(content).toContain('Tempo restante:');
    expect(content).not.toContain('Correta');
    expect(content).not.toContain('Incorreta');
    fixture.destroy();
  });

  it('envia a tentativa e mostra o feedback FULL devolvido pelo backend', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const component = fixture.componentInstance;
    component.selectSingle('q-1', 'o-1');
    component.setEssayAnswer('q-2', 'Change detection atualiza a tela.');
    const submitted = component.submit(false);
    const request = http.expectOne('/api/v1/attempts/att-1/submit');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      answers: [
        { questionId: 'q-1', selectedOptionIds: ['o-1'] },
        { questionId: 'q-2', answerText: 'Change detection atualiza a tela.' },
      ],
    });
    request.flush(
      attempt({
        status: 'GRADED',
        submittedAt: new Date().toISOString(),
        score: 100,
        passed: true,
        answers: [
          {
            questionId: 'q-1',
            selectedOptionIds: ['o-1'],
            answerText: null,
            correct: true,
            score: 1,
            feedback: null,
          },
          {
            questionId: 'q-2',
            selectedOptionIds: [],
            answerText: 'Change detection atualiza a tela.',
            correct: true,
            score: 1,
            feedback: 'Ótima explicação.',
          },
        ],
      }),
    );
    await submitted;
    fixture.detectChanges();
    const content = text(fixture);
    expect(content).toContain('Nota: 100');
    expect(content).toContain('Aprovado');
    expect(content).toContain('Correta');
    expect(content).toContain('Ótima explicação.');
    fixture.destroy();
  });

  it('não mostra nota nem acerto com política SCORE_ONLY sem detalhe por questão', async () => {
    const fixture = await setup();
    await flushLoad(
      fixture,
      attempt({
        status: 'GRADED',
        submittedAt: new Date().toISOString(),
        score: 80,
        passed: true,
        answers: [
          {
            questionId: 'q-1',
            selectedOptionIds: ['o-1'],
            answerText: null,
            correct: null,
            score: null,
            feedback: null,
          },
        ],
      }),
    );
    const content = text(fixture);
    expect(content).toContain('Nota: 80');
    expect(content).not.toContain('Correta');
    expect(content).not.toContain('Incorreta');
    fixture.destroy();
  });

  it('informa que a correção manual está pendente e não mostra nota', async () => {
    const fixture = await setup();
    await flushLoad(
      fixture,
      attempt({ status: 'SUBMITTED', submittedAt: new Date().toISOString(), manualPending: true }),
    );
    const content = text(fixture);
    expect(content).toContain('aguardando correção manual');
    expect(content).not.toContain('Nota:');
    fixture.destroy();
  });

  it('envia automaticamente quando o prazo do servidor já passou', async () => {
    const fixture = await setup();
    const expired = attempt({
      startedAt: new Date(Date.now() - 31 * 60_000).toISOString(),
    });
    http.expectOne('/api/v1/attempts/att-1').flush(expired);
    await tick();
    http.expectOne('/api/v1/quizzes/quiz-1').flush(SUMMARY);
    await tick();
    // O tick do timer dispara o envio automático ao carregar.
    const auto = http.expectOne('/api/v1/attempts/att-1/submit');
    expect(auto.request.method).toBe('POST');
    auto.flush({ ...expired, status: 'GRADED', score: 0, passed: false, late: true });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text(fixture)).toContain('Enviada após o prazo');
    fixture.destroy();
  });

  it('exibe erro quando a tentativa não carrega', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/attempts/att-1').flush('não encontrada', {
      status: 404,
      statusText: 'Not Found',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text(fixture)).toContain('Recurso não encontrado.');
    fixture.destroy();
  });

  it('mostra erro do servidor ao enviar e mantém a tentativa em andamento', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const component = fixture.componentInstance;
    const submitted = component.submit(false);
    http
      .expectOne('/api/v1/attempts/att-1/submit')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await submitted;
    fixture.detectChanges();
    expect(component.submitError()).toBe('Falha');
    expect(component.isInProgress()).toBe(true);
    fixture.destroy();
  });

  it('não mostra timer quando o quiz não tem duração', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/attempts/att-1').flush(attempt());
    await tick();
    http.expectOne('/api/v1/quizzes/quiz-1').flush({ ...SUMMARY, durationMinutes: null });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text(fixture)).toContain('Sem limite de tempo.');
    expect(text(fixture)).not.toContain('Tempo restante:');
    fixture.destroy();
  });

  it('alterna opções de múltipla escolha e resume a resposta', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const component = fixture.componentInstance;
    expect(component.isSelected('q-1', 'o-1')).toBe(false);
    component.toggleOption('q-1', 'o-1');
    expect(component.isSelected('q-1', 'o-1')).toBe(true);
    component.toggleOption('q-1', 'o-1');
    expect(component.isSelected('q-1', 'o-1')).toBe(false);
    component.selectSingle('q-1', 'o-2');
    expect(component.isSelected('q-1', 'o-2')).toBe(true);
    // answerSummary lê as respostas devolvidas pelo servidor, não a
    // seleção local ainda não enviada.
    expect(component.answerSummary('q-1')).toBe('Sem resposta.');
    expect(component.answerSummary('q-2')).toBe('Sem resposta.');
    expect(component.essayAnswer('q-2')).toBe('');
    fixture.destroy();
  });

  it('interage pelo DOM: marca múltipla escolha, digita a discursiva e envia', async () => {
    const fixture = await setup();
    const multi = attempt({
      questions: [
        {
          questionId: 'q-1',
          position: 0,
          points: 1,
          statement: 'Marque os frameworks.',
          type: 'MULTIPLE_CHOICE',
          options: [
            { id: 'o-1', text: 'Angular', correct: null, position: 0 },
            { id: 'o-2', text: 'PostgreSQL', correct: null, position: 1 },
          ],
        },
        {
          questionId: 'q-2',
          position: 1,
          points: 1,
          statement: 'Explique o change detection.',
          type: 'ESSAY',
          options: [],
        },
      ],
    });
    http.expectOne('/api/v1/attempts/att-1').flush(multi);
    await tick();
    http.expectOne('/api/v1/quizzes/quiz-1').flush(SUMMARY);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const checkbox = el.querySelector('input[type="checkbox"]') as HTMLInputElement;
    checkbox.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.isSelected('q-1', 'o-1')).toBe(true);
    const textarea = el.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'Change detection atualiza a tela.';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.essayAnswer('q-2')).toBe('Change detection atualiza a tela.');
    const form = el.querySelector('form[aria-label="Tentativa"]') as HTMLFormElement;
    form.requestSubmit();
    const request = http.expectOne('/api/v1/attempts/att-1/submit');
    expect(request.request.body).toEqual({
      answers: [
        { questionId: 'q-1', selectedOptionIds: ['o-1'] },
        { questionId: 'q-2', answerText: 'Change detection atualiza a tela.' },
      ],
    });
    request.flush({ ...multi, status: 'GRADED', score: 100, passed: true });
    await tick();
    fixture.detectChanges();
    expect(text(fixture)).toContain('Nota: 100');
    fixture.destroy();
  });

  it('não mostra nota com política NONE após correção', async () => {
    const fixture = await setup();
    await flushLoad(
      fixture,
      attempt({
        status: 'GRADED',
        submittedAt: new Date().toISOString(),
        score: null,
        passed: null,
        answers: [],
      }),
    );
    const content = text(fixture);
    expect(content).toContain('não mostra nota (política de feedback sem nota)');
    fixture.destroy();
  });
});
