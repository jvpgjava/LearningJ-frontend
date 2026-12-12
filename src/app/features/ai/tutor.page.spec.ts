import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { TutorPageComponent } from './tutor.page';

describe('TutorPageComponent', () => {
  let http: HttpTestingController;

  afterEach(() => {
    for (const pending of http.match((request) => request.url.startsWith('/api/v1/ai/'))) {
      pending.flush(pending.request.url.includes('/usage') ? {} : []);
    }
    http.verify();
  });

  it('monta o tutor com curso e aula da rota', async () => {
    await TestBed.configureTestingModule({
      imports: [TutorPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ courseId: 'course-1' }),
              queryParamMap: convertToParamMap({ aula: 'les-1' }),
            },
          },
        },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(TutorPageComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.courseId).toBe('course-1');
    expect(fixture.componentInstance.lessonId).toBe('les-1');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Tutor do curso');
  });
});
