import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { PathApiService } from '../education/data-access/path-api.service';
import type {
  PathCourseResponse,
  PathResponse,
  ProjectSubmissionResponse,
} from '../education/data-access/assessment.models';
import {
  PATH_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
} from '../education/data-access/assessment.models';

/**
 * Trilhas do criador (E07): criar/editar/publicar, adicionar e remover
 * cursos (só em rascunho; remover é vetado quando o curso é pré-requisito
 * de outro) e revisar entregas de projeto com feedback. Publicar exige
 * cursos publicados (regra do servidor).
 */
@Component({
  selector: 'app-creator-paths-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Minhas trilhas</h1>
    <p><a routerLink="/creator">← Voltar ao Creator Studio</a></p>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="loadPaths()">
          Tentar novamente
        </button>
      </p>
    } @else {
      @if (paths().length === 0) {
        <p>Você ainda não criou trilhas.</p>
      } @else {
        <ul>
          @for (path of paths(); track path.id) {
            <li>
              <strong>{{ path.title }}</strong> — {{ statusLabel(path.status) }}
              <button type="button" class="btn btn-secondary" (click)="selectPath(path)">
                Gerenciar
              </button>
              @if (path.status === 'DRAFT') {
                <button
                  type="button"
                  class="btn btn-primary"
                  [disabled]="publishingId() === path.id"
                  (click)="publishPath(path.id)"
                >
                  Publicar
                </button>
              }
            </li>
          }
        </ul>
      }

      <form (ngSubmit)="createPath()" aria-label="Nova trilha">
        <h2>Nova trilha</h2>
        <p>
          <label for="trilha-titulo">Título</label>
          <input
            id="trilha-titulo"
            name="trilhaTitulo"
            class="field-input"
            type="text"
            maxlength="200"
            required
            [(ngModel)]="pathTitle"
          />
        </p>
        <p>
          <label for="trilha-descricao">Descrição</label>
          <textarea
            id="trilha-descricao"
            name="trilhaDescricao"
            class="field-textarea"
            maxlength="2000"
            [(ngModel)]="pathDescription"
          ></textarea>
        </p>
        @if (createError()) {
          <p class="notice notice-error" role="alert">{{ createError() }}</p>
        }
        <p>
          <button type="submit" class="btn btn-primary" [disabled]="creating()">
            Criar trilha
          </button>
        </p>
      </form>

      @if (selectedPath()) {
        <section aria-labelledby="titulo-gerenciar">
          <h2 id="titulo-gerenciar">Gerenciar “{{ selectedPath()?.title }}”</h2>

          <h3>Cursos</h3>
          @if (selectedCourses().length === 0) {
            <p>Nenhum curso nesta trilha.</p>
          } @else {
            <ol>
              @for (course of selectedCourses(); track course.courseId) {
                <li>
                  {{ course.courseId }}
                  @if (course.prerequisiteCourseId !== null) {
                    <span>(pré-requisito: {{ course.prerequisiteCourseId }})</span>
                  }
                  @if (selectedPath()?.status === 'DRAFT') {
                    <button
                      type="button"
                      class="btn btn-secondary"
                      (click)="removeCourse(course.courseId)"
                    >
                      Remover
                    </button>
                  }
                </li>
              }
            </ol>
          }
          <form (ngSubmit)="addCourse()" aria-label="Adicionar curso à trilha">
            <p>
              <label for="curso-id">ID do curso</label>
              <input
                id="curso-id"
                name="cursoId"
                class="field-input"
                type="text"
                required
                [(ngModel)]="newCourseId"
              />
            </p>
            <p>
              <label for="curso-prereq">ID do curso pré-requisito (opcional)</label>
              <input
                id="curso-prereq"
                name="cursoPrereq"
                class="field-input"
                type="text"
                [(ngModel)]="newPrerequisiteId"
              />
            </p>
            @if (courseError()) {
              <p class="notice notice-error" role="alert">{{ courseError() }}</p>
            }
            <p>
              <button type="submit" class="btn btn-primary">Adicionar curso</button>
            </p>
          </form>

          <h3>Entregas de projeto</h3>
          @if (projectsLoading()) {
            <app-skeleton [lines]="3" />
          } @else if (projectsError()) {
            <p class="notice notice-error" role="alert">{{ projectsError() }}</p>
          } @else if (projects().length === 0) {
            <p>Nenhuma entrega de projeto nesta trilha.</p>
          } @else {
            <ul>
              @for (project of projects(); track project.id) {
                <li>
                  <strong>{{ project.title }}</strong> — {{ projectStatusLabel(project.status) }}
                  <a [href]="project.portfolioUrl" target="_blank" rel="noopener">ver portfólio</a>
                  @if (project.feedback) {
                    <p>Feedback: {{ project.feedback }}</p>
                  }
                  @if (project.status === 'SUBMITTED') {
                    <form (ngSubmit)="giveFeedback(project.id)" aria-label="Feedback do projeto">
                      <p>
                        <label [for]="'fb-' + project.id">Feedback</label>
                        <input
                          [id]="'fb-' + project.id"
                          [name]="'fb-' + project.id"
                          class="field-input"
                          type="text"
                          maxlength="2000"
                          required
                          [ngModel]="feedbackDrafts()[project.id] ?? ''"
                          (ngModelChange)="setFeedbackDraft(project.id, $event)"
                        />
                      </p>
                      <p>
                        <button type="submit" class="btn btn-primary">Enviar feedback</button>
                      </p>
                    </form>
                  }
                </li>
              }
            </ul>
          }
        </section>
      }
    }
  `,
  styles: `
    section,
    form {
      margin-top: 1.5rem;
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
export class CreatorPathsPageComponent implements OnInit {
  private readonly api = inject(PathApiService);
  private readonly toast = inject(ToastService);

  readonly paths = signal<readonly PathResponse[]>([]);
  readonly selectedPath = signal<PathResponse | null>(null);
  readonly selectedCourses = signal<readonly PathCourseResponse[]>([]);
  readonly projects = signal<readonly ProjectSubmissionResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly creating = signal(false);
  readonly createError = signal<string | null>(null);
  readonly publishingId = signal<string | null>(null);
  readonly courseError = signal<string | null>(null);
  readonly projectsLoading = signal(false);
  readonly projectsError = signal<string | null>(null);
  readonly feedbackDrafts = signal<Record<string, string>>({});

  pathTitle = '';
  pathDescription = '';
  newCourseId = '';
  newPrerequisiteId = '';

  ngOnInit(): void {
    void this.loadPaths();
  }

  statusLabel(status: PathResponse['status']): string {
    return PATH_STATUS_LABELS[status];
  }

  projectStatusLabel(status: ProjectSubmissionResponse['status']): string {
    return PROJECT_STATUS_LABELS[status];
  }

  setFeedbackDraft(projectId: string, value: string): void {
    this.feedbackDrafts.update((drafts) => ({ ...drafts, [projectId]: value }));
  }

  async loadPaths(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.paths.set(await firstValueFrom(this.api.listPaths()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async createPath(): Promise<void> {
    this.createError.set(null);
    if (this.pathTitle.trim() === '') {
      this.createError.set('O título da trilha é obrigatório.');
      return;
    }
    this.creating.set(true);
    try {
      const created = await firstValueFrom(
        this.api.createPath({
          title: this.pathTitle.trim(),
          description: this.pathDescription.trim() === '' ? undefined : this.pathDescription.trim(),
        }),
      );
      this.paths.update((paths) => [...paths, created]);
      this.pathTitle = '';
      this.pathDescription = '';
      this.toast.success('Trilha criada como rascunho.');
    } catch (error) {
      this.createError.set(problemMessage(error));
    } finally {
      this.creating.set(false);
    }
  }

  async publishPath(pathId: string): Promise<void> {
    this.publishingId.set(pathId);
    try {
      const published = await firstValueFrom(this.api.publishPath(pathId));
      this.paths.update((paths) =>
        paths.map((path) => (path.id === published.id ? published : path)),
      );
      if (this.selectedPath()?.id === published.id) {
        this.selectedPath.set(published);
      }
      this.toast.success('Trilha publicada.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.publishingId.set(null);
    }
  }

  async selectPath(path: PathResponse): Promise<void> {
    this.selectedPath.set(path);
    this.selectedCourses.set([]);
    this.projects.set([]);
    this.projectsError.set(null);
    try {
      this.selectedCourses.set(await firstValueFrom(this.api.listPathCourses(path.id)));
    } catch (error) {
      this.courseError.set(problemMessage(error));
    }
    this.projectsLoading.set(true);
    try {
      this.projects.set(await firstValueFrom(this.api.listPathProjects(path.id)));
    } catch (error) {
      this.projectsError.set(problemMessage(error));
    } finally {
      this.projectsLoading.set(false);
    }
  }

  async addCourse(): Promise<void> {
    this.courseError.set(null);
    const path = this.selectedPath();
    if (path === null || this.newCourseId.trim() === '') {
      this.courseError.set('Informe o ID do curso.');
      return;
    }
    try {
      const added = await firstValueFrom(
        this.api.addPathCourse(path.id, {
          courseId: this.newCourseId.trim(),
          prerequisiteCourseId:
            this.newPrerequisiteId.trim() === '' ? undefined : this.newPrerequisiteId.trim(),
        }),
      );
      this.selectedCourses.update((courses) => [...courses, added]);
      this.newCourseId = '';
      this.newPrerequisiteId = '';
      this.toast.success('Curso adicionado à trilha.');
    } catch (error) {
      this.courseError.set(problemMessage(error));
    }
  }

  async removeCourse(courseId: string): Promise<void> {
    const path = this.selectedPath();
    if (path === null) {
      return;
    }
    try {
      await firstValueFrom(this.api.removePathCourse(path.id, courseId));
      this.selectedCourses.update((courses) =>
        courses.filter((course) => course.courseId !== courseId),
      );
      this.toast.success('Curso removido da trilha.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async giveFeedback(projectId: string): Promise<void> {
    const path = this.selectedPath();
    const feedback = (this.feedbackDrafts()[projectId] ?? '').trim();
    if (path === null || feedback === '') {
      this.toast.error('Escreva o feedback antes de enviar.');
      return;
    }
    try {
      const updated = await firstValueFrom(
        this.api.giveProjectFeedback(path.id, projectId, { feedback }),
      );
      this.projects.update((projects) =>
        projects.map((project) => (project.id === updated.id ? updated : project)),
      );
      this.setFeedbackDraft(projectId, '');
      this.toast.success('Feedback enviado.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }
}
