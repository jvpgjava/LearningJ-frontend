import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { CourseSummary } from '../../../features/education/data-access/education.models';
import { CourseCardComponent } from './course-card.component';

const COURSE: CourseSummary = {
  id: 'c1',
  slug: 'angular-do-zero',
  title: 'Angular do zero',
  description: 'Componentes e signals.',
  level: 'BEGINNER',
  workloadHours: 20,
  coverUrl: null,
  ownerId: 'u1',
  status: 'PUBLISHED',
  version: 1,
};

describe('CourseCardComponent', () => {
  it('mostra título, nível, carga horária e selo gratuito sem inventar avaliação', async () => {
    await TestBed.configureTestingModule({
      imports: [CourseCardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(CourseCardComponent);
    fixture.componentRef.setInput('course', COURSE);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Angular do zero');
    expect(text).toContain('Iniciante');
    expect(text).toContain('20h de conteúdo');
    expect(text).toContain('Gratuito');
    expect(text).not.toContain('★');
    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/cursos/angular-do-zero');
  });

  it('usa a capa real quando o contrato traz coverUrl', async () => {
    await TestBed.configureTestingModule({
      imports: [CourseCardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(CourseCardComponent);
    fixture.componentRef.setInput('course', { ...COURSE, coverUrl: '/capas/angular.png' });
    fixture.detectChanges();
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('/capas/angular.png');
  });
});
