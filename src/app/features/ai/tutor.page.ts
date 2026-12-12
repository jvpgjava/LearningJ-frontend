import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TutorComponent } from './tutor.component';

@Component({
  selector: 'app-tutor-page',
  imports: [RouterLink, TutorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p><a class="btn btn-secondary" routerLink="/app/meus-cursos">Meus cursos</a></p>
    <h1>Tutor</h1>
    @if (courseId) {
      <app-tutor [courseId]="courseId" [lessonId]="lessonId" />
    } @else {
      <p class="notice notice-error" role="alert">Curso não informado.</p>
    }
  `,
  styles: `
    .notice {
      padding: 0.75rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
    }

    .notice-error {
      background: var(--color-danger-bg);
      color: var(--color-danger);
    }
  `,
})
export class TutorPageComponent {
  private readonly route = inject(ActivatedRoute);

  readonly courseId = this.route.snapshot.paramMap.get('courseId');
  readonly lessonId = this.route.snapshot.queryParamMap.get('aula');
}
