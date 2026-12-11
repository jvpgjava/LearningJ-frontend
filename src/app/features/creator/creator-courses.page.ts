import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { FormFieldComponent } from '../../shared/ui/form-field/form-field.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CreatorApiService } from '../education/data-access/creator-api.service';
import type { CourseLevel, CourseSummary } from '../education/data-access/education.models';
import { STATUS_LABELS } from '../education/data-access/education.models';

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

@Component({
  selector: 'app-creator-courses-page',
  imports: [FormFieldComponent, FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Meus cursos</h1>
    <p>
      <a class="btn btn-secondary" routerLink="/creator">Voltar ao Creator Studio</a>
    </p>

    @if (canCreate()) {
      <section aria-labelledby="titulo-novo">
        <h2 id="titulo-novo">Criar curso</h2>
        <form (submit)="onCreate($event)" novalidate>
          <app-form-field
            controlId="novo-slug"
            label="Slug"
            hint="Identificador único na URL, só letras minúsculas, números e hífens."
            [error]="slugError()"
            [required]="true"
          >
            <input
              id="novo-slug"
              class="field-input"
              type="text"
              name="slug"
              [(ngModel)]="slug"
              [attr.aria-invalid]="slugError() ? true : null"
              autocomplete="off"
            />
          </app-form-field>
          <app-form-field
            controlId="novo-titulo"
            label="Título"
            [error]="titleError()"
            [required]="true"
          >
            <input
              id="novo-titulo"
              class="field-input"
              type="text"
              name="title"
              [(ngModel)]="title"
              [attr.aria-invalid]="titleError() ? true : null"
              maxlength="200"
              autocomplete="off"
            />
          </app-form-field>
          <app-form-field controlId="novo-descricao" label="Descrição">
            <textarea
              id="novo-descricao"
              class="field-textarea"
              name="description"
              rows="3"
              [(ngModel)]="description"
              maxlength="2000"
            ></textarea>
          </app-form-field>
          <app-form-field controlId="novo-nivel" label="Nível">
            <select id="novo-nivel" class="field-select" name="level" [(ngModel)]="level">
              <option value="">Sem nível definido</option>
              <option value="BEGINNER">Iniciante</option>
              <option value="INTERMEDIATE">Intermediário</option>
              <option value="ADVANCED">Avançado</option>
              <option value="ALL">Todos os níveis</option>
            </select>
          </app-form-field>
          <app-form-field controlId="novo-carga" label="Carga horária (horas)">
            <input
              id="novo-carga"
              class="field-input"
              type="number"
              name="workloadHours"
              [(ngModel)]="workloadHours"
              min="1"
              max="10000"
              inputmode="numeric"
            />
          </app-form-field>
          <p>
            <button type="submit" class="btn btn-primary" [disabled]="creating()">
              {{ creating() ? 'Criando…' : 'Criar curso' }}
            </button>
          </p>
        </form>
      </section>
    } @else {
      <p>
        Você não tem a permissão para criar cursos. Peça o papel de professor, pesquisador ou autor
        em seu perfil; cursos em que você colabora aparecem abaixo.
      </p>
    }

    <section aria-labelledby="titulo-lista">
      <h2 id="titulo-lista">Seus cursos</h2>
      @if (loading()) {
        <app-skeleton [lines]="4" />
      } @else if (error()) {
        <p class="notice notice-error" role="alert">{{ error() }}</p>
        <p>
          <button type="button" class="btn btn-secondary" (click)="loadCourses()">
            Tentar novamente
          </button>
        </p>
      } @else if (courses().length === 0) {
        <p>Você ainda não tem cursos próprios nem colaborativos.</p>
      } @else {
        <ul class="course-list">
          @for (course of courses(); track course.id) {
            <li>
              <a [routerLink]="['/creator/cursos', course.id]">{{ course.title }}</a>
              — {{ statusLabel(course.status) }} (versão {{ course.version }})
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    section {
      margin-top: 2rem;
    }

    form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      max-width: 32rem;
    }

    .course-list {
      display: grid;
      gap: 0.5rem;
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
export class CreatorCoursesPageComponent implements OnInit {
  private readonly creator = inject(CreatorApiService);
  private readonly identity = inject(IdentityApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly courses = signal<readonly CourseSummary[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly creating = signal(false);
  readonly slugError = signal<string | undefined>(undefined);
  readonly titleError = signal<string | undefined>(undefined);

  slug = '';
  title = '';
  description = '';
  level = '';
  workloadHours: number | null = null;

  ngOnInit(): void {
    this.loadCourses();
  }

  canCreate(): boolean {
    return this.identity.hasPermission('course:create');
  }

  statusLabel(status: CourseSummary['status']): string {
    return STATUS_LABELS[status];
  }

  async loadCourses(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.courses.set(await firstValueFrom(this.creator.listMyCourses()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async onCreate(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const slug = this.slug.trim();
    const title = this.title.trim();
    this.slugError.set(undefined);
    this.titleError.set(undefined);
    if (!SLUG_PATTERN.test(slug)) {
      this.slugError.set('Slug inválido: use só letras minúsculas, números e hífens.');
      return;
    }
    if (!title) {
      this.titleError.set('Informe o título do curso.');
      return;
    }
    if (title.length > 200) {
      this.titleError.set('O título tem no máximo 200 caracteres.');
      return;
    }
    const workloadHours = this.workloadHours;
    if (workloadHours !== null && (workloadHours < 1 || workloadHours > 10000)) {
      this.toast.error('A carga horária deve estar entre 1 e 10000 horas.');
      return;
    }
    this.creating.set(true);
    try {
      const created = await firstValueFrom(
        this.creator.createCourse({
          slug,
          title,
          description: this.description.trim() || undefined,
          level: (this.level || undefined) as CourseLevel | undefined,
          workloadHours: workloadHours ?? undefined,
        }),
      );
      this.toast.success('Curso criado como rascunho.');
      await this.router.navigate(['/creator/cursos', created.id]);
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.creating.set(false);
    }
  }
}
