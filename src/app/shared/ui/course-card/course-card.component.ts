import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CourseSummary } from '../../../features/education/data-access/education.models';
import { LEVEL_LABELS } from '../../../features/education/data-access/education.models';
import { CourseCoverComponent } from './course-cover.component';

/**
 * Card de curso reutilizável (home, catálogo). Só exibe campos reais do
 * CourseSummary: título, descrição, nível, carga horária e capa. O backend
 * não tem autor, avaliação nem alunos no resumo — nada disso é inventado.
 */
@Component({
  selector: 'app-course-card',
  imports: [RouterLink, CourseCoverComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="course-card">
      <app-course-cover
        [title]="course().title"
        [slug]="course().slug"
        [coverUrl]="course().coverUrl"
        badge="Gratuito"
      />
      <div class="body">
        @if (categoryLabel()) {
          <p class="category">{{ categoryLabel() }}</p>
        }
        <h3>
          <a class="stretched" [routerLink]="['/cursos', course().slug]">{{ course().title }}</a>
        </h3>
        @if (course().description) {
          <p class="description">{{ course().description }}</p>
        }
        <p class="meta">
          @if (course().level) {
            <span>{{ levelLabel() }}</span>
          }
          @if (course().workloadHours !== null) {
            <span aria-hidden="true">·</span>
            <span>{{ course().workloadHours }}h de conteúdo</span>
          }
        </p>
        <p class="footer">
          <span class="free">Gratuito</span>
          <span class="cert">Certificado ao concluir</span>
        </p>
      </div>
    </article>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .course-card {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      transition:
        transform var(--motion-duration) var(--motion-easing),
        box-shadow var(--motion-duration) var(--motion-easing),
        border-color var(--motion-duration) var(--motion-easing);
    }
    .course-card:hover,
    .course-card:focus-within {
      transform: translateY(-4px);
      border-color: var(--color-border-strong);
      box-shadow: var(--shadow-lg);
    }
    .body {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 0.35rem;
      padding: 0.9rem 1rem 1rem;
    }
    .category {
      margin: 0;
      color: var(--color-primary);
      font-size: 0.74rem;
      font-weight: 800;
      letter-spacing: 0.09em;
      text-transform: uppercase;
    }
    h3 {
      margin: 0;
      font-size: 1.04rem;
      line-height: 1.35;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    h3 a {
      color: var(--color-text);
      text-decoration: none;
    }
    .stretched::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    .description {
      margin: 0;
      color: var(--color-text-muted);
      font-size: 0.9rem;
      line-height: 1.5;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin: auto 0 0;
      padding-top: 0.55rem;
      color: var(--color-text-muted);
      font-size: 0.84rem;
    }
    .footer {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.5rem;
      margin: 0;
      padding-top: 0.55rem;
      border-top: 1px solid var(--color-border);
    }
    .free {
      font-size: 1.05rem;
      font-weight: 800;
      color: var(--color-text);
    }
    .cert {
      color: var(--color-text-muted);
      font-size: 0.78rem;
      text-align: right;
    }
  `,
})
export class CourseCardComponent {
  readonly course = input.required<CourseSummary>();
  readonly categoryLabel = input<string | null>(null);

  levelLabel(): string {
    const level = this.course().level;
    return level ? LEVEL_LABELS[level] : '';
  }
}
