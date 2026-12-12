import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { GradingPageComponent } from './grading.page';
import { QuizAttemptsPageComponent } from './quiz-attempts.page';

const ATTEMPT = {
  id: 'att-1',
  quizId: 'quiz-1',
  attemptNumber: 1,
  status: 'SUBMITTED',
  startedAt: '2026-12-11T10:00:00Z',
  submittedAt: '2026-12-11T10:20:00Z',
  score: null,
  passed: null,
  late: false,
  manualPending: true,
  questions: [
    {
      questionId: 'q-1',
      position: 0,
      points: 2,
      statement: 'O que é Angular?',
      type: 'SINGLE_CHOICE',
      options: [
        { id: 'o-1', text: 'Um framework', correct: true, position: 0 },
        { id: 'o-2', text: 'Um banco de dados', correct: false, position: 1 },
      ],
    },
    {
      questionId: 'q-2',
      position: 1,
      points: 3,
      statement: 'Explique o change detection.',
      type: 'ESSAY',
      options: [],
    },
  ],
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
      answerText: 'Atualiza a tela.',
      correct: null,
      score: null,
      feedback: null,
    },
  ],
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('QuizAttemptsPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [QuizAttemptsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ quizId: 'quiz-1' }) } },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(QuizAttemptsPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('lista as tentativas do quiz com estado e nota', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/quizzes/quiz-1/attempts').flush([ATTEMPT]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Tentativa 1');
    expect(content).toContain('Enviada — aguardando correção');
    expect(content).toContain('Corrigir / ver detalhe');
  });

  it('exibe estado vazio sem tentativas', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/quizzes/quiz-1/attempts').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhuma tentativa neste quiz.',
    );
  });

  it('exibe nota, aprovação, atraso e erro de carregamento', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/creator/quizzes/quiz-1/attempts')
      .flush([{ ...ATTEMPT, status: 'GRADED', score: 80, passed: true, late: true }]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('nota 80');
    expect(content).toContain('aprovado');
    expect(content).toContain('atrasada');
    expect(fixture.componentInstance.statusLabel('GRADED')).toBe('Corrigida');
  });

  it('exibe erro quando as tentativas não carregam', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/quizzes/quiz-1/attempts').flush('erro', {
      status: 500,
      statusText: 'Server Error',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Falha na requisição (HTTP 500).',
    );
  });
});

describe('GradingPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [GradingPageComponent],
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
    const fixture = TestBed.createComponent(GradingPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  async function flushLoad(fixture: Awaited<ReturnType<typeof setup>>) {
    http.expectOne('/api/v1/creator/attempts/att-1').flush(ATTEMPT);
    await tick();
    http.expectOne('/api/v1/creator/attempts/att-1/grade').flush('sem correção', {
      status: 404,
      statusText: 'Not Found',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('exibe a resposta do aluno com a correção automática do criador', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('O que é Angular?');
    expect(content).toContain('Um framework');
    expect(content).toContain('Atualiza a tela.');
    expect(content).toContain('correta');
    expect(content).toContain('Salvar correção');
  });

  it('salva a correção manual com nota 0–1 por questão', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const component = fixture.componentInstance;
    component.setManualScore('q-2', 0.5);
    component.setManualFeedback('q-2', 'Parcial.');
    component.generalFeedback = 'Bom trabalho.';
    const saved = component.saveGrade();
    const request = http.expectOne('/api/v1/creator/attempts/att-1/grade');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      scores: [{ questionId: 'q-2', score: 0.5, feedback: 'Parcial.' }],
      feedback: 'Bom trabalho.',
    });
    request.flush({ ...ATTEMPT, status: 'GRADED', score: 75, passed: true });
    await tick();
    http.expectOne('/api/v1/creator/attempts/att-1/grade').flush({
      attemptId: 'att-1',
      graderId: 'user-2',
      score: 75,
      passed: true,
      feedback: 'Bom trabalho.',
      rubricScores: {},
      gradedAt: '2026-12-11T11:00:00Z',
    });
    await saved;
    expect(component.attempt()?.status).toBe('GRADED');
    expect(component.attempt()?.score).toBe(75);
  });

  it('rejeita nota manual fora de 0–1 sem chamar o backend', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const component = fixture.componentInstance;
    component.setManualScore('q-2', 2);
    await component.saveGrade();
    expect(component.gradeError()).toBe('Cada nota manual fica entre 0 e 1.');
    http.expectNone('/api/v1/creator/attempts/att-1/grade');
  });

  it('exibe a correção registrada quando já existe', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/attempts/att-1').flush({
      ...ATTEMPT,
      status: 'GRADED',
      score: 75,
      passed: true,
    });
    await tick();
    http.expectOne('/api/v1/creator/attempts/att-1/grade').flush({
      attemptId: 'att-1',
      graderId: 'user-2',
      score: 75,
      passed: true,
      feedback: 'Bom trabalho.',
      rubricScores: {},
      gradedAt: '2026-12-11T11:00:00Z',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Correção registrada');
    expect(content).toContain('Bom trabalho.');
  });

  it('exige ao menos uma nota manual e mostra erro do servidor', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const component = fixture.componentInstance;
    await component.saveGrade();
    expect(component.gradeError()).toBe('Informe ao menos uma nota manual por questão.');
    http.expectNone('/api/v1/creator/attempts/att-1/grade');

    component.setManualScore('q-2', 0.5);
    const saved = component.saveGrade();
    http
      .expectOne('/api/v1/creator/attempts/att-1/grade')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await saved;
    expect(component.gradeError()).toBe('Falha');
  });

  it('exibe erro quando a tentativa não carrega', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/attempts/att-1').flush('erro', {
      status: 404,
      statusText: 'Not Found',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Recurso não encontrado.');
  });

  it('marca tentativa atrasada e bloqueia correção em andamento', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/attempts/att-1').flush({
      ...ATTEMPT,
      status: 'IN_PROGRESS',
      late: true,
      submittedAt: null,
    });
    await tick();
    http.expectOne('/api/v1/creator/attempts/att-1/grade').flush('sem correção', {
      status: 404,
      statusText: 'Not Found',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Enviada após o prazo');
    expect(content).toContain('a correção só abre após o envio');
    const button = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(fixture.componentInstance.studentAnswer('q-1')).toBe('Um framework');
    expect(fixture.componentInstance.studentAnswer('q-9')).toBe('Sem resposta.');
  });

  it('digita a nota manual pelo formulário', async () => {
    const fixture = await setup();
    await flushLoad(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('input[id="score-q-2"]') as HTMLInputElement;
    input.value = '0.5';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.manualScore('q-2')).toBe(0.5);
    const feedback = el.querySelector('input[id="fb-q-2"]') as HTMLInputElement;
    feedback.value = 'Parcial.';
    feedback.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.manualFeedback('q-2')).toBe('Parcial.');
  });
});
