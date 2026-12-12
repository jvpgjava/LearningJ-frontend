import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { PathApiService } from '../education/data-access/path-api.service';
import type {
  PathCourseResponse,
  PathProgressResponse,
  PathResponse,
} from '../education/data-access/assessment.models';

/**
 * Detalhe da trilha (E07): cursos em ordem com pré-requisitos, progresso
 * do aluno e entrega de projeto. A entrega exige ao menos um curso da
 * trilha concluído (regra do servidor); a URL de portfólio é só um link
 * externo — o servidor nunca a busca e a UI nunca a embute.
 */
@Component({
  selector: 'app-path-detail-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Trilha</h1>
    <p><a routerLink="/trilhas">← Voltar para as trilhas</a></p>

    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (path()) {
      <h2>{{ path()?.title }}</h2>
      @if (path()?.description) {
        <p>{{ path()?.description }}</p>
      }

      <section aria-labelledby="titulo-cursos">
        <h3 id="titulo-cursos">Cursos da trilha</h3>
        @if (courses().length === 0) {
          <p>Esta trilha ainda não tem cursos.</p>
        } @else {
          <ol>
            @for (course of courses(); track course.courseId) {
              <li>
                {{ progressTitle(course.courseId) }}
                @if (course.prerequisiteCourseId !== null) {
                  <span>(após concluir o curso anterior)</span>
                }
                — {{ progressLabel(course.courseId) }}
              </li>
            }
          </ol>
        }
        @if (progress()) {
          <p>
            Progresso geral: <strong>{{ progress()?.overallPercent }}%</strong>
          </p>
        }
      </section>

      <section aria-labelledby="titulo-projeto">
        <h3 id="titulo-projeto">Entregar projeto</h3>
        <p>A entrega exige ao menos um curso da trilha concluído.</p>
        <form (ngSubmit)="submitProject()" aria-label="Entrega de projeto">
          <p>
            <label for="projeto-titulo">Título</label>
            <input
              id="projeto-titulo"
              name="projetoTitulo"
              class="field-input"
              type="text"
              maxlength="200"
              required
              [(ngModel)]="projectTitle"
            />
          </p>
          <p>
            <label for="projeto-descricao">Descrição</label>
            <textarea
              id="projeto-descricao"
              name="projetoDescricao"
              class="field-textarea"
              maxlength="2000"
              [(ngModel)]="projectDescription"
            ></textarea>
          </p>
          <p>
            <label for="projeto-url">URL do portfólio (https)</label>
            <input
              id="projeto-url"
              name="projetoUrl"
              class="field-input"
              type="url"
              maxlength="500"
              required
              placeholder="https://"
              [(ngModel)]="projectUrl"
            />
          </p>
          @if (projectError()) {
            <p class="notice notice-error" role="alert">{{ projectError() }}</p>
          }
          <p>
            <button type="submit" class="btn btn-primary" [disabled]="submittingProject()">
              Entregar projeto
            </button>
          </p>
        </form>
      </section>
    }
  `,
  styles: `
    section {
      margin-top: 2rem;
    }

    form {
      padding: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }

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
export class PathDetailPageComponent implements OnInit {
  private readonly api = inject(PathApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly path = signal<PathResponse | null>(null);
  readonly courses = signal<readonly PathCourseResponse[]>([]);
  readonly progress = signal<PathProgressResponse | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly submittingProject = signal(false);
  readonly projectError = signal<string | null>(null);

  projectTitle = '';
  projectDescription = '';
  projectUrl = '';

  private pathId = '';

  ngOnInit(): void {
    this.pathId = this.route.snapshot.paramMap.get('pathId') ?? '';
    void this.load();
  }

  progressTitle(courseId: string): string {
    return (
      this.progress()?.courses.find((course) => course.courseId === courseId)?.courseTitle ??
      courseId
    );
  }

  progressLabel(courseId: string): string {
    const course = this.progress()?.courses.find((c) => c.courseId === courseId);
    if (course === undefined) {
      return 'Progresso indisponível';
    }
    if (course.completed) {
      return 'Concluído';
    }
    return course.enrolled ? `Em andamento (${course.progressPercent}%)` : 'Não matriculado';
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [path, courses] = await Promise.all([
        firstValueFrom(this.api.getPath(this.pathId)),
        firstValueFrom(this.api.listPathCourses(this.pathId)),
      ]);
      this.path.set(path);
      this.courses.set(courses);
      try {
        this.progress.set(await firstValueFrom(this.api.getPathProgress(this.pathId)));
      } catch {
        this.progress.set(null);
      }
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async submitProject(): Promise<void> {
    this.projectError.set(null);
    if (this.projectTitle.trim() === '' || this.projectUrl.trim() === '') {
      this.projectError.set('Título e URL do portfólio são obrigatórios.');
      return;
    }
    if (!this.projectUrl.trim().startsWith('https://')) {
      this.projectError.set('A URL do portfólio precisa começar com https://.');
      return;
    }
    this.submittingProject.set(true);
    try {
      await firstValueFrom(
        this.api.submitProject(this.pathId, {
          title: this.projectTitle.trim(),
          description:
            this.projectDescription.trim() === '' ? undefined : this.projectDescription.trim(),
          portfolioUrl: this.projectUrl.trim(),
        }),
      );
      this.projectTitle = '';
      this.projectDescription = '';
      this.projectUrl = '';
      this.toast.success('Projeto entregue.');
    } catch (error) {
      this.projectError.set(problemMessage(error));
    } finally {
      this.submittingProject.set(false);
    }
  }
}
