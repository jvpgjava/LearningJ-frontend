import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { QuizEditorPageComponent } from './quiz-editor.page';

const QUESTION = {
  id: 'q-1',
  courseId: 'course-1',
  title: 'O que é Angular?',
  type: 'SINGLE_CHOICE',
  currentVersion: 1,
  statement: 'O que é Angular?',
  options: [
    { id: 'o-1', text: 'Um framework', correct: true, position: 0 },
    { id: 'o-2', text: 'Um banco de dados', correct: false, position: 1 },
  ],
};

const QUIZ = {
  id: 'quiz-1',
  courseId: 'course-1',
  title: 'Quiz 1',
  description: null,
  passingScore: 60,
  durationMinutes: 30,
  maxAttempts: 3,
  feedbackPolicy: 'SCORE_ONLY',
  status: 'DRAFT',
  questions: [],
};

describe('QuizEditorPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [QuizEditorPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ courseId: 'course-1' }) } },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(QuizEditorPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  async function tick(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  async function flushLoad() {
    http.expectOne('/api/v1/creator/courses/course-1/questions').flush([QUESTION]);
    await tick();
    http.expectOne('/api/v1/creator/courses/course-1/quizzes').flush([QUIZ]);
    await tick();
    http.expectOne('/api/v1/creator/quizzes/quiz-1/rubrics').flush([]);
    await tick();
  }

  it('lista questões e quizzes do curso', async () => {
    const fixture = await setup();
    await flushLoad();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('O que é Angular?');
    expect(content).toContain('Quiz 1');
    expect(content).toContain('DRAFT');
  });

  it('valida as regras de opções antes de criar a questão', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.questionTitle = 'Nova';
    component.questionStatement = 'Enunciado.';
    component.questionType = 'SINGLE_CHOICE';
    component.options.set([
      { text: 'A', correct: true },
      { text: 'B', correct: true },
    ]);
    await component.saveQuestion();
    expect(component.questionError()).toBe('Marque exatamente uma opção correta.');
    http.expectNone('/api/v1/creator/courses/course-1/questions');
  });

  it('cria questão de múltipla escolha com o payload real', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.questionTitle = 'Quais são frameworks?';
    component.questionStatement = 'Marque os frameworks.';
    component.questionType = 'MULTIPLE_CHOICE';
    component.options.set([
      { text: 'Angular', correct: true },
      { text: 'React', correct: true },
      { text: 'PostgreSQL', correct: false },
    ]);
    const saved = component.saveQuestion();
    const request = http.expectOne('/api/v1/creator/courses/course-1/questions');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      title: 'Quais são frameworks?',
      statement: 'Marque os frameworks.',
      type: 'MULTIPLE_CHOICE',
      options: [
        { text: 'Angular', correct: true, position: 0 },
        { text: 'React', correct: true, position: 1 },
        { text: 'PostgreSQL', correct: false, position: 2 },
      ],
    });
    request.flush({ ...QUESTION, id: 'q-2', title: 'Quais são frameworks?' });
    await saved;
    expect(component.questions().length).toBe(2);
  });

  it('cria quiz e publica após adicionar questão', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.quizTitle = 'Quiz 2';
    component.quizPassingScore = 70;
    const created = component.createQuiz();
    const create = http.expectOne('/api/v1/creator/courses/course-1/quizzes');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({
      title: 'Quiz 2',
      passingScore: 70,
      feedbackPolicy: 'SCORE_ONLY',
    });
    create.flush({ ...QUIZ, id: 'quiz-2', title: 'Quiz 2', passingScore: 70 });
    await created;
    expect(component.quizzes().length).toBe(2);

    component.addQuizId = 'quiz-2';
    component.addQuestionId = 'q-1';
    component.addPoints = 2;
    const added = component.addQuestionToQuiz();
    const add = http.expectOne('/api/v1/creator/quizzes/quiz-2/questions');
    expect(add.request.body).toEqual({ questionId: 'q-1', points: 2 });
    add.flush({
      ...QUIZ,
      id: 'quiz-2',
      questions: [{ questionId: 'q-1', points: 2 }],
    });
    await added;

    const published = component.publishQuiz('quiz-2');
    const publish = http.expectOne('/api/v1/creator/quizzes/quiz-2/publish');
    expect(publish.request.method).toBe('POST');
    publish.flush({ ...QUIZ, id: 'quiz-2', status: 'PUBLISHED' });
    await published;
    expect(component.quizzes().find((q) => q.id === 'quiz-2')?.status).toBe('PUBLISHED');
  });

  it('exibe erro quando a lista não carrega', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses/course-1/questions').flush('erro', {
      status: 500,
      statusText: 'Server Error',
    });
    await tick();
    http.expectOne('/api/v1/creator/courses/course-1/quizzes').flush('erro', {
      status: 500,
      statusText: 'Server Error',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Falha na requisição (HTTP 500).');
  });

  it('ajusta as opções ao trocar o tipo da questão', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.questionType = 'TRUE_FALSE';
    component.onTypeChange();
    expect(component.options()).toEqual([
      { text: 'Verdadeiro', correct: true },
      { text: 'Falso', correct: false },
    ]);
    component.questionType = 'ESSAY';
    component.onTypeChange();
    expect(component.options()).toEqual([]);
    component.questionType = 'SINGLE_CHOICE';
    component.onTypeChange();
    expect(component.options().length).toBe(2);
  });

  it('marca só uma correta em escolha única e gerencia opções', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.options.set([
      { text: 'A', correct: true },
      { text: 'B', correct: false },
      { text: 'C', correct: false },
    ]);
    component.options()[2]!.correct = true;
    component.onCorrectChange(2);
    expect(component.options().map((o) => o.correct)).toEqual([false, false, true]);
    component.addOption();
    expect(component.options().length).toBe(4);
    component.removeOption(3);
    expect(component.options().length).toBe(3);
  });

  it('valida cada regra de opções do backend', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.questionType = 'ESSAY';
    expect(component.validateOptions()).toBeNull();
    component.questionType = 'TRUE_FALSE';
    component.options.set([{ text: 'Verdadeiro', correct: true }]);
    expect(component.validateOptions()).toBe('Verdadeiro ou falso exige exatamente 2 opções.');
    component.questionType = 'MULTIPLE_CHOICE';
    component.options.set([{ text: 'A', correct: false }]);
    expect(component.validateOptions()).toBe('Múltiplas respostas exige ao menos 2 opções.');
    component.options.set([
      { text: 'A', correct: false },
      { text: 'B', correct: false },
    ]);
    expect(component.validateOptions()).toBe('Marque ao menos uma opção correta.');
    component.questionType = 'SINGLE_CHOICE';
    component.options.set([{ text: 'A', correct: true }]);
    expect(component.validateOptions()).toBe('Múltipla escolha exige ao menos 2 opções.');
    component.options.set([
      { text: '', correct: true },
      { text: 'B', correct: false },
    ]);
    expect(component.validateOptions()).toBe('Preencha o texto de todas as opções.');
  });

  it('edita questão criando nova versão e cancela a edição', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.startEdit(QUESTION as never);
    expect(component.editingQuestionId()).toBe('q-1');
    expect(component.questionTitle).toBe('O que é Angular?');
    component.questionTitle = 'O que é Angular 22?';
    const saved = component.saveQuestion();
    const request = http.expectOne('/api/v1/creator/questions/q-1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body.title).toBe('O que é Angular 22?');
    request.flush({ ...QUESTION, title: 'O que é Angular 22?', currentVersion: 2 });
    await saved;
    expect(component.questions()[0]?.currentVersion).toBe(2);
    expect(component.editingQuestionId()).toBeNull();

    component.startEdit(QUESTION as never);
    component.cancelEdit();
    expect(component.editingQuestionId()).toBeNull();
    expect(component.questionTitle).toBe('');
  });

  it('rejeita questão sem título e quiz sem título ou com nota fora de 0–100', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.questionTitle = '';
    component.questionStatement = 'Enunciado.';
    await component.saveQuestion();
    expect(component.questionError()).toBe('Título e enunciado são obrigatórios.');
    http.expectNone('/api/v1/creator/courses/course-1/questions');

    component.quizTitle = '';
    await component.createQuiz();
    expect(component.quizError()).toBe('O título do quiz é obrigatório.');
    component.quizTitle = 'Quiz';
    component.quizPassingScore = 101;
    await component.createQuiz();
    expect(component.quizError()).toBe('A nota mínima fica entre 0 e 100.');
    http.expectNone('/api/v1/creator/courses/course-1/quizzes');
  });

  it('exibe erro do servidor ao criar quiz, adicionar questão e publicar', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.quizTitle = 'Quiz';
    const created = component.createQuiz();
    http
      .expectOne('/api/v1/creator/courses/course-1/quizzes')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await created;
    expect(component.quizError()).toBe('Falha');

    component.addQuizId = '';
    component.addQuestionId = '';
    await component.addQuestionToQuiz();
    expect(component.addError()).toBe('Escolha um quiz e uma questão.');
    component.addQuizId = 'quiz-1';
    component.addQuestionId = 'q-1';
    const added = component.addQuestionToQuiz();
    http
      .expectOne('/api/v1/creator/quizzes/quiz-1/questions')
      .flush({ title: 'Falha' }, { status: 409, statusText: 'Conflict' });
    await added;
    expect(component.addError()).toBe('Falha');

    const published = component.publishQuiz('quiz-1');
    http
      .expectOne('/api/v1/creator/quizzes/quiz-1/publish')
      .flush({ title: 'Falha' }, { status: 409, statusText: 'Conflict' });
    await published;
    expect(component.quizzes()[0]?.status).toBe('DRAFT');
  });

  it('cria rubrica e rejeita rubrica sem quiz ou título', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.rubricQuizId = '';
    component.rubricTitle = '';
    await component.createRubric();
    expect(component.rubricError()).toBe('Escolha um quiz e informe o título da rubrica.');

    component.rubricQuizId = 'quiz-1';
    component.rubricTitle = 'Clareza';
    component.rubricCriterion = 'Argumentação';
    component.rubricMaxScore = 5;
    const created = component.createRubric();
    const request = http.expectOne('/api/v1/creator/quizzes/quiz-1/rubrics');
    expect(request.request.body).toEqual({
      title: 'Clareza',
      criteria: [{ title: 'Argumentação', maxScore: 5 }],
    });
    request.flush({ id: 'r-1', quizId: 'quiz-1', title: 'Clareza', criteria: [] });
    await created;
    expect(component.rubricsByQuiz()['quiz-1']?.length).toBe(1);

    component.rubricTitle = 'Outra';
    const failed = component.createRubric();
    http
      .expectOne('/api/v1/creator/quizzes/quiz-1/rubrics')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await failed;
    expect(component.rubricError()).toBe('Falha');
  });

  it('toleram falha ao listar rubricas', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses/course-1/questions').flush([QUESTION]);
    await tick();
    http.expectOne('/api/v1/creator/courses/course-1/quizzes').flush([QUIZ]);
    await tick();
    http
      .expectOne('/api/v1/creator/quizzes/quiz-1/rubrics')
      .flush('erro', { status: 500, statusText: 'Server Error' });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Quiz 1');
  });

  it('mostra estados vazios sem questões nem quizzes', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses/course-1/questions').flush([]);
    await tick();
    http.expectOne('/api/v1/creator/courses/course-1/quizzes').flush([]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Nenhuma questão criada.');
    expect(content).toContain('Nenhum quiz criado.');
  });

  it('interage pelo DOM: opções, cancelamento de edição e publicação', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/courses/course-1/questions').flush([QUESTION]);
    await tick();
    http.expectOne('/api/v1/creator/courses/course-1/quizzes').flush([
      {
        ...QUIZ,
        questions: [{ questionId: 'q-1', questionVersionId: 'v-1', position: 0, points: 1 }],
      },
    ]);
    await tick();
    http
      .expectOne('/api/v1/creator/quizzes/quiz-1/rubrics')
      .flush([{ id: 'r-1', quizId: 'quiz-1', title: 'Clareza', criteria: [] }]);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Rubricas de “Quiz 1”');
    expect(el.textContent).toContain('Clareza');

    const byText = (label: string) =>
      [...el.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === label,
      ) as HTMLButtonElement;
    byText('Adicionar opção').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.options().length).toBe(3);
    byText('Remover').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.options().length).toBe(2);

    byText('Editar').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.editingQuestionId()).toBe('q-1');
    byText('Cancelar edição').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.editingQuestionId()).toBeNull();

    const published = byText('Publicar');
    published.click();
    const publish = http.expectOne('/api/v1/creator/quizzes/quiz-1/publish');
    expect(publish.request.method).toBe('POST');
    publish.flush({ ...QUIZ, status: 'PUBLISHED' });
    await tick();
    fixture.detectChanges();
    expect(fixture.componentInstance.quizzes()[0]?.status).toBe('PUBLISHED');
  });

  it('exibe os avisos de erro no formulário', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    const el = fixture.nativeElement as HTMLElement;
    component.questionTitle = '';
    component.questionStatement = 'Enunciado.';
    await component.saveQuestion();
    fixture.detectChanges();
    expect(el.textContent).toContain('Título e enunciado são obrigatórios.');
    component.quizTitle = '';
    await component.createQuiz();
    fixture.detectChanges();
    expect(el.textContent).toContain('O título do quiz é obrigatório.');
    component.addQuizId = '';
    component.addQuestionId = '';
    await component.addQuestionToQuiz();
    fixture.detectChanges();
    expect(el.textContent).toContain('Escolha um quiz e uma questão.');
    component.rubricQuizId = '';
    component.rubricTitle = '';
    await component.createRubric();
    fixture.detectChanges();
    expect(el.textContent).toContain('Escolha um quiz e informe o título da rubrica.');
  });

  it('envia o formulário de questão pelo DOM', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    component.questionTitle = 'Quais são frameworks?';
    component.questionStatement = 'Marque os frameworks.';
    component.questionType = 'MULTIPLE_CHOICE';
    component.options.set([
      { text: 'Angular', correct: true },
      { text: 'React', correct: true },
      { text: 'PostgreSQL', correct: false },
    ]);
    fixture.detectChanges();
    const form = fixture.nativeElement.querySelector(
      'form[aria-label="Editor de questão"]',
    ) as HTMLFormElement;
    form.requestSubmit();
    const request = http.expectOne('/api/v1/creator/courses/course-1/questions');
    expect(request.request.method).toBe('POST');
    request.flush({ ...QUESTION, id: 'q-2', title: 'Quais são frameworks?' });
    await tick();
    expect(component.questions().length).toBe(2);
  });
});
