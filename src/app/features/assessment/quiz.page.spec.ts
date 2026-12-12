import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { QuizPageComponent } from './quiz.page';

const SUMMARY = {
  id: 'quiz-1',
  courseId: 'course-1',
  title: 'Quiz 1',
  description: 'Revise o básico.',
  passingScore: 60,
  durationMinutes: 30,
  maxAttempts: 3,
  feedbackPolicy: 'FULL',
  status: 'PUBLISHED',
  questionCount: 5,
};

describe('QuizPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [QuizPageComponent],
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
    const fixture = TestBed.createComponent(QuizPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  async function tick(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  it('exibe o resumo do quiz sem questões e sem gabarito', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/quizzes/quiz-1').flush(SUMMARY);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Quiz 1');
    expect(content).toContain('Revise o básico.');
    expect(content).toContain('5');
    expect(content).toContain('30 minutos');
    expect(content).toContain('Completo (nota, acertos e comentários)');
    expect(content).not.toContain('Um framework');
  });

  it('inicia a tentativa pelo botão e navega para ela', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/quizzes/quiz-1').flush(SUMMARY);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const button = fixture.nativeElement.querySelector('button.btn-primary') as HTMLButtonElement;
    button.click();
    const request = http.expectOne('/api/v1/quizzes/quiz-1/attempts');
    expect(request.request.method).toBe('POST');
    request.flush({ id: 'att-1', quizId: 'quiz-1' });
    await tick();
    expect(navigate).toHaveBeenCalledWith(['/app/tentativas', 'att-1']);
  });

  it('exibe sem limite de tempo e sem limite de tentativas', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/quizzes/quiz-1').flush({
      ...SUMMARY,
      durationMinutes: null,
      maxAttempts: null,
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Sem limite de tempo');
    expect(content).toContain('Ilimitado');
  });

  it('exibe o erro do servidor quando o limite de tentativas esgotou (409)', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/quizzes/quiz-1').flush(SUMMARY);
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance;
    const started = component.startAttempt();
    http
      .expectOne('/api/v1/quizzes/quiz-1/attempts')
      .flush(
        { title: 'Conflito', detail: 'Limite de tentativas atingido.', status: 409 },
        { status: 409, statusText: 'Conflict' },
      );
    await started;
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Limite de tentativas atingido.');
  });

  it('exibe erro quando o quiz não existe', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/quizzes/quiz-1').flush('não encontrado', {
      status: 404,
      statusText: 'Not Found',
    });
    await tick();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const content = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(content).toContain('Recurso não encontrado.');
  });
});
