import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { AssessmentApiService } from './assessment-api.service';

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
  feedbackPolicy: 'FULL',
  status: 'DRAFT',
  questions: [],
};

const ATTEMPT = {
  id: 'att-1',
  quizId: 'quiz-1',
  attemptNumber: 1,
  status: 'IN_PROGRESS',
  startedAt: '2026-12-11T10:00:00Z',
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
  ],
  answers: [],
};

describe('AssessmentApiService', () => {
  let service: AssessmentApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AssessmentApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('cria e lista questões do criador com o payload real', async () => {
    const created = firstValueFrom(
      service.createQuestion('course-1', {
        title: 'O que é Angular?',
        statement: 'O que é Angular?',
        type: 'SINGLE_CHOICE',
        options: [
          { text: 'Um framework', correct: true, position: 0 },
          { text: 'Um banco de dados', correct: false, position: 1 },
        ],
      }),
    );
    const request = http.expectOne('/api/v1/creator/courses/course-1/questions');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      title: 'O que é Angular?',
      statement: 'O que é Angular?',
      type: 'SINGLE_CHOICE',
      options: [
        { text: 'Um framework', correct: true, position: 0 },
        { text: 'Um banco de dados', correct: false, position: 1 },
      ],
    });
    request.flush(QUESTION);
    await expect(created).resolves.toEqual(QUESTION);

    const list = firstValueFrom(service.listQuestions('course-1'));
    http.expectOne('/api/v1/creator/courses/course-1/questions').flush([QUESTION]);
    await expect(list).resolves.toEqual([QUESTION]);
  });

  it('edita questão (nova versão) e gerencia quizzes do criador', async () => {
    const updated = firstValueFrom(service.updateQuestion('q-1', { title: 'O que é Angular 22?' }));
    const patch = http.expectOne('/api/v1/creator/questions/q-1');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ title: 'O que é Angular 22?' });
    patch.flush({ ...QUESTION, title: 'O que é Angular 22?', currentVersion: 2 });
    await expect(updated).resolves.toMatchObject({ currentVersion: 2 });

    const createdQuiz = firstValueFrom(
      service.createQuiz('course-1', { title: 'Quiz 1', passingScore: 60 }),
    );
    const createQuiz = http.expectOne('/api/v1/creator/courses/course-1/quizzes');
    expect(createQuiz.request.method).toBe('POST');
    expect(createQuiz.request.body).toEqual({ title: 'Quiz 1', passingScore: 60 });
    createQuiz.flush(QUIZ);
    await expect(createdQuiz).resolves.toEqual(QUIZ);

    const withQuestion = firstValueFrom(
      service.addQuizQuestion('quiz-1', { questionId: 'q-1', points: 2 }),
    );
    const add = http.expectOne('/api/v1/creator/quizzes/quiz-1/questions');
    expect(add.request.method).toBe('POST');
    expect(add.request.body).toEqual({ questionId: 'q-1', points: 2 });
    add.flush({ ...QUIZ, questions: [{ questionId: 'q-1', points: 2 }] });
    await expect(withQuestion).resolves.toMatchObject({
      questions: [{ questionId: 'q-1', points: 2 }],
    });

    const published = firstValueFrom(service.publishQuiz('quiz-1'));
    const publish = http.expectOne('/api/v1/creator/quizzes/quiz-1/publish');
    expect(publish.request.method).toBe('POST');
    publish.flush({ ...QUIZ, status: 'PUBLISHED' });
    await expect(published).resolves.toMatchObject({ status: 'PUBLISHED' });
  });

  it('cria e lista rubricas do quiz', async () => {
    const rubric = firstValueFrom(
      service.createRubric('quiz-1', {
        title: 'Clareza',
        criteria: [{ title: 'Argumentação', maxScore: 5 }],
      }),
    );
    const request = http.expectOne('/api/v1/creator/quizzes/quiz-1/rubrics');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      title: 'Clareza',
      criteria: [{ title: 'Argumentação', maxScore: 5 }],
    });
    request.flush({ id: 'r-1', quizId: 'quiz-1', title: 'Clareza', criteria: [] });
    await expect(rubric).resolves.toMatchObject({ id: 'r-1' });

    const list = firstValueFrom(service.listRubrics('quiz-1'));
    http.expectOne('/api/v1/creator/quizzes/quiz-1/rubrics').flush([]);
    await expect(list).resolves.toEqual([]);
  });

  it('inicia, carrega e envia tentativa do aluno; envio idempotente é do servidor', async () => {
    const started = firstValueFrom(service.startAttempt('quiz-1'));
    const start = http.expectOne('/api/v1/quizzes/quiz-1/attempts');
    expect(start.request.method).toBe('POST');
    expect(start.request.body).toBeNull();
    start.flush(ATTEMPT);
    await expect(started).resolves.toEqual(ATTEMPT);

    const summary = firstValueFrom(service.getQuizSummary('quiz-1'));
    http.expectOne('/api/v1/quizzes/quiz-1').flush({ ...QUIZ, questionCount: 1 });
    await expect(summary).resolves.toMatchObject({ questionCount: 1 });

    const submitted = firstValueFrom(
      service.submitAttempt('att-1', {
        answers: [{ questionId: 'q-1', selectedOptionIds: ['o-1'] }],
      }),
    );
    const submit = http.expectOne('/api/v1/attempts/att-1/submit');
    expect(submit.request.method).toBe('POST');
    expect(submit.request.body).toEqual({
      answers: [{ questionId: 'q-1', selectedOptionIds: ['o-1'] }],
    });
    submit.flush({ ...ATTEMPT, status: 'GRADED', score: 100, passed: true });
    await expect(submitted).resolves.toMatchObject({ status: 'GRADED', score: 100 });
  });

  it('loadAttempt lê o relógio do servidor no header Date', async () => {
    const loaded = firstValueFrom(service.loadAttempt('att-1'));
    const request = http.expectOne('/api/v1/attempts/att-1');
    request.flush(ATTEMPT, {
      headers: { Date: 'Fri, 11 Dec 2026 10:05:00 GMT' },
    });
    await expect(loaded).resolves.toEqual({
      attempt: ATTEMPT,
      serverNowMs: Date.parse('Fri, 11 Dec 2026 10:05:00 GMT'),
    });
  });

  it('loadAttempt tolera ausência do header Date', async () => {
    const loaded = firstValueFrom(service.loadAttempt('att-1'));
    http.expectOne('/api/v1/attempts/att-1').flush(ATTEMPT);
    await expect(loaded).resolves.toEqual({ attempt: ATTEMPT, serverNowMs: null });
  });

  it('corrige tentativa do criador e lê a correção registrada', async () => {
    const graded = firstValueFrom(
      service.gradeAttempt('att-1', {
        scores: [{ questionId: 'q-1', score: 0.5, feedback: 'Parcial.' }],
        feedback: 'Bom trabalho.',
      }),
    );
    const grade = http.expectOne('/api/v1/creator/attempts/att-1/grade');
    expect(grade.request.method).toBe('POST');
    expect(grade.request.body).toEqual({
      scores: [{ questionId: 'q-1', score: 0.5, feedback: 'Parcial.' }],
      feedback: 'Bom trabalho.',
    });
    grade.flush({ ...ATTEMPT, status: 'GRADED', score: 50, passed: false });
    await expect(graded).resolves.toMatchObject({ status: 'GRADED', score: 50 });

    const attempts = firstValueFrom(service.listQuizAttempts('quiz-1'));
    http.expectOne('/api/v1/creator/quizzes/quiz-1/attempts').flush([ATTEMPT]);
    await expect(attempts).resolves.toEqual([ATTEMPT]);

    const existing = firstValueFrom(service.getGrade('att-1'));
    http.expectOne('/api/v1/creator/attempts/att-1/grade').flush({
      attemptId: 'att-1',
      graderId: 'user-2',
      score: 50,
      passed: false,
      feedback: 'Bom trabalho.',
      rubricScores: {},
      gradedAt: '2026-12-11T11:00:00Z',
    });
    await expect(existing).resolves.toMatchObject({ score: 50, passed: false });
  });
});
