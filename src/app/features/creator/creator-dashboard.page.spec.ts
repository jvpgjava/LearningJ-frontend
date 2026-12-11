import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import { CreatorDashboardPageComponent } from './creator-dashboard.page';

const DASHBOARD = {
  draft: 1,
  inReview: 2,
  approved: 0,
  published: 3,
  archived: 0,
  pendingReviews: 2,
  totalEnrollments: 10,
  totalCompletions: 3,
  recentCourses: [
    { id: 'course-1', slug: 'angular-do-zero', title: 'Angular do zero', status: 'DRAFT' },
  ],
};

describe('CreatorDashboardPageComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [CreatorDashboardPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CreatorDashboardPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
  });

  it('exibe os contadores do dashboard e os cursos recentes', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/creator/dashboard').flush(DASHBOARD);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Creator Studio');
    expect(text).toContain('Angular do zero');
    expect(text).toContain('Rascunho');
    expect(text).toContain('Matrículas');
  });

  it('mostra erro honesto quando o dashboard falha', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/creator/dashboard')
      .flush({ title: 'Indisponível' }, { status: 503, statusText: 'Service Unavailable' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Indisponível');
  });

  it('exibe a fila de revisão para quem tem creator:review', async () => {
    const fixture = await setup();
    const component = fixture.componentInstance;
    // A permissão é lida do IdentityApiService; o teste a define direto.
    const identity = TestBed.inject(IdentityApiService);
    identity.permissions.set(['creator:review']);
    http.expectOne('/api/v1/creator/dashboard').flush(DASHBOARD);
    // A fila só é carregada no ngOnInit quando já há permissão; aqui o
    // componente foi criado sem ela, então a carga é feita explicitamente.
    // A promessa só resolve após o flush, por isso não se espera por ela antes.
    const queuePromise = component.loadQueue();
    http.expectOne('/api/v1/creator/review-queue').flush([
      {
        id: 'course-2',
        slug: 'java-basico',
        title: 'Java básico',
        description: null,
        level: null,
        workloadHours: null,
        coverUrl: null,
        ownerId: 'user-2',
        status: 'IN_REVIEW',
        version: 2,
      },
    ]);
    await queuePromise;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Fila de revisão');
    expect(text).toContain('Java básico');
  });
});
