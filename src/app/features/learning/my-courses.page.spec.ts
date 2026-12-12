import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MyCoursesPageComponent } from './my-courses.page';

const ENROLLMENT = {
  userId: 'user-1',
  courseId: 'course-1',
  courseSlug: 'angular-do-zero',
  courseTitle: 'Angular do zero',
  status: 'ACTIVE',
  enrolledAt: '2026-12-11T00:00:00Z',
  completedAt: null,
  progressPercent: 25,
  lastLessonId: 'les-1',
};

describe('MyCoursesPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [MyCoursesPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MyCoursesPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('lista as matrículas com progresso e link de retomada', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Angular do zero');
    expect(text).toContain('Em andamento');
    expect(text).toContain('25%');
    expect(text).toContain('Continuar');
  });

  it('mostra estado vazio sem matrículas', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/enrollments').flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você ainda não está matriculado em nenhum curso.',
    );
  });

  it('cancela a matrícula e remove o curso da lista', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const cancel = component.cancelEnrollment('course-1');
    http.expectOne('/api/v1/courses/course-1/enrollments').flush(null);
    await cancel;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Você ainda não está matriculado em nenhum curso.',
    );
  });

  it('mostra curso concluído com data e botão de revisão', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/enrollments').flush([
      {
        ...ENROLLMENT,
        status: 'COMPLETED',
        progressPercent: 100,
        completedAt: '2026-12-11T00:00:00Z',
      },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Concluído');
    expect(text).toContain('100%');
    expect(text).toContain('Concluído em 10 de dez. de 2026 às 21:00');
    expect(text).toContain('Revisar curso');
  });

  it('mostra começar curso quando não há última aula', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/enrollments').flush([{ ...ENROLLMENT, lastLessonId: null }]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Começar curso');
  });

  it('mantém a matrícula quando o cancelamento falha', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/me/enrollments').flush([ENROLLMENT]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const cancel = component.cancelEnrollment('course-1');
    http
      .expectOne('/api/v1/courses/course-1/enrollments')
      .flush({ title: 'Falha' }, { status: 500, statusText: 'Server Error' });
    await cancel;
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Angular do zero');
  });

  it('mostra erro honesto quando as matrículas falham', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/me/enrollments')
      .flush({ title: 'Indisponível' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Indisponível');
  });
});
