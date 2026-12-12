import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CatalogApiService } from '../education/data-access/catalog-api.service';
import type {
  CourseDetail,
  CourseLesson,
  Enrollment,
  LessonProgress,
  Note,
} from '../education/data-access/education.models';
import { LearningApiService } from '../education/data-access/learning-api.service';
import { TutorComponent } from '../ai/tutor.component';

type LessonWithModule = { moduleTitle: string; lesson: CourseLesson };

@Component({
  selector: 'app-study-page',
  imports: [FormsModule, RouterLink, SkeletonComponent, TutorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <a class="btn btn-secondary" routerLink="/app/meus-cursos">Voltar a meus cursos</a>
      </p>
    } @else if (course() && current()) {
      <p>
        <a class="btn btn-secondary" [routerLink]="['/cursos', course()?.slug]">
          {{ course()?.title }}
        </a>
      </p>
      <h1>{{ current()?.lesson.title }}</h1>
      <p class="meta">Módulo: {{ current()?.moduleTitle }}</p>

      @if (enrollmentError()) {
        <p class="notice notice-error" role="alert">{{ enrollmentError() }}</p>
      } @else if (!enrollment()) {
        <p>Você não está matriculado neste curso.</p>
        <p>
          <button type="button" class="btn btn-primary" [disabled]="enrolling()" (click)="enroll()">
            {{ enrolling() ? 'Matriculando…' : 'Matricular-se gratuitamente' }}
          </button>
        </p>
      } @else {
        <p class="meta">
          Progresso do curso: {{ enrollment()?.progressPercent }}%
          @if (progress()?.completed) {
            · Aula concluída
          }
        </p>
      }

      <section aria-labelledby="titulo-conteudo-aula">
        <h2 id="titulo-conteudo-aula">Conteúdo da aula</h2>
        @if (current()?.lesson.blocks.length === 0) {
          <p>Esta aula ainda não tem blocos de conteúdo.</p>
        }
        @for (block of current()?.lesson.blocks ?? []; track block.id) {
          <article class="block">
            @if (block.kind === 'CODE') {
              <pre><code>{{ block.content }}</code></pre>
            } @else if (block.kind === 'VIDEO' && isHttpUrl(block.content)) {
              <p>
                <a [href]="block.content" target="_blank" rel="noopener">
                  Assistir ao vídeo (abre em nova aba)
                </a>
              </p>
            } @else {
              <p>{{ block.content }}</p>
            }
          </article>
        }
      </section>

      @if (enrollment()) {
        <nav class="lesson-nav" aria-label="Navegação entre aulas">
          @if (previousLesson()) {
            <a
              class="btn btn-secondary"
              [routerLink]="['/app/estudar', course()?.slug, previousLesson()?.lesson.id]"
            >
              Aula anterior: {{ previousLesson()?.lesson.title }}
            </a>
          }
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="completing() || progress()?.completed === true"
            (click)="completeLesson()"
          >
            {{ completing() ? 'Salvando…' : 'Marcar aula como concluída' }}
          </button>
          @if (nextLesson()) {
            <a
              class="btn btn-secondary"
              [routerLink]="['/app/estudar', course()?.slug, nextLesson()?.lesson.id]"
            >
              Próxima aula: {{ nextLesson()?.lesson.title }}
            </a>
          }
        </nav>

        @defer (on idle) {
          <app-tutor [courseId]="course()!.id" [lessonId]="current()!.lesson.id" />
        } @placeholder {
          <section aria-labelledby="titulo-tutor-placeholder">
            <h2 id="titulo-tutor-placeholder">Tutor do curso</h2>
            <p>Carregando o tutor contextual desta aula…</p>
          </section>
        }

        <section aria-labelledby="titulo-favorito">
          <h2 id="titulo-favorito">Favorito</h2>
          @if (bookmarksError()) {
            <p class="notice notice-error" role="alert">{{ bookmarksError() }}</p>
          } @else {
            <p>
              <button
                type="button"
                class="btn btn-secondary"
                [disabled]="bookmarking()"
                (click)="toggleBookmark()"
              >
                {{ isBookmarked() ? 'Remover dos favoritos' : 'Favoritar esta aula' }}
              </button>
            </p>
          }
        </section>

        <section aria-labelledby="titulo-notas">
          <h2 id="titulo-notas">Minhas anotações</h2>
          @if (notesError()) {
            <p class="notice notice-error" role="alert">{{ notesError() }}</p>
          } @else {
            @if (notes().length === 0) {
              <p>Nenhuma anotação nesta aula.</p>
            } @else {
              <ul>
                @for (note of notes(); track note.id) {
                  <li>
                    @if (editingNoteId() === note.id) {
                      <textarea
                        class="field-textarea"
                        rows="3"
                        [(ngModel)]="editingNoteContent"
                        [ngModelOptions]="{ standalone: true }"
                        maxlength="5000"
                      ></textarea>
                      <button type="button" class="btn btn-primary" (click)="saveNote(note.id)">
                        Salvar
                      </button>
                      <button type="button" class="btn btn-secondary" (click)="cancelNoteEdit()">
                        Cancelar
                      </button>
                    } @else {
                      <p>{{ note.content }}</p>
                      <button type="button" class="btn btn-secondary" (click)="startNoteEdit(note)">
                        Editar
                      </button>
                      <button type="button" class="btn btn-danger" (click)="deleteNote(note.id)">
                        Excluir
                      </button>
                    }
                  </li>
                }
              </ul>
            }
            <form (submit)="onCreateNote($event)" novalidate>
              <label>
                Nova anotação (máximo 5000 caracteres)
                <textarea
                  class="field-textarea"
                  name="content"
                  rows="3"
                  [(ngModel)]="newNoteContent"
                  maxlength="5000"
                ></textarea>
              </label>
              <p>
                <button type="submit" class="btn btn-primary" [disabled]="creatingNote()">
                  {{ creatingNote() ? 'Salvando…' : 'Adicionar anotação' }}
                </button>
              </p>
            </form>
          }
        </section>
      }
    }
  `,
  styles: `
    section {
      margin-top: 2rem;
    }

    .meta {
      color: var(--color-text-muted);
    }

    .block pre {
      white-space: pre-wrap;
      word-break: break-word;
      background: var(--color-surface);
      padding: 0.75rem;
      border-radius: var(--radius-sm);
    }

    .lesson-nav {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 2rem;
    }

    form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      max-width: 40rem;
    }

    form label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-weight: 600;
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

    .btn + .btn {
      margin-left: 0.5rem;
    }
  `,
})
export class StudyPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly catalog = inject(CatalogApiService);
  private readonly learning = inject(LearningApiService);
  private readonly toast = inject(ToastService);

  readonly course = signal<CourseDetail | null>(null);
  readonly current = signal<LessonWithModule | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly enrollment = signal<Enrollment | null>(null);
  readonly enrollmentError = signal<string | null>(null);
  readonly enrolling = signal(false);
  readonly progress = signal<LessonProgress | null>(null);
  readonly completing = signal(false);
  readonly notes = signal<readonly Note[]>([]);
  readonly notesError = signal<string | null>(null);
  readonly creatingNote = signal(false);
  readonly editingNoteId = signal<string | null>(null);
  readonly isBookmarked = signal(false);
  readonly bookmarksError = signal<string | null>(null);
  readonly bookmarking = signal(false);

  newNoteContent = '';
  editingNoteContent = '';

  ngOnInit(): void {
    this.loadLesson();
  }

  isHttpUrl(value: string): boolean {
    return value.startsWith('http://') || value.startsWith('https://');
  }

  previousLesson(): LessonWithModule | null {
    return this.siblingLesson(-1);
  }

  nextLesson(): LessonWithModule | null {
    return this.siblingLesson(1);
  }

  async loadLesson(): Promise<void> {
    const slug = this.route.snapshot.paramMap.get('curso');
    const lessonId = this.route.snapshot.paramMap.get('aula');
    if (!slug || !lessonId) {
      this.error.set('Aula não encontrada.');
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const course = await firstValueFrom(this.catalog.getCourse(slug));
      const found = this.findLesson(course, lessonId);
      if (!found) {
        this.error.set('Aula não encontrada neste curso.');
        return;
      }
      this.course.set(course);
      this.current.set(found);
      await this.loadEnrollment(course.id);
      if (this.enrollment()) {
        await this.loadProgress(lessonId);
        await this.loadNotes(lessonId);
        await this.loadBookmarks(lessonId);
      }
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async enroll(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.enrolling.set(true);
    try {
      const enrollment = await firstValueFrom(this.learning.enroll(course.id));
      this.enrollment.set(enrollment);
      this.toast.success('Matrícula realizada. Bons estudos!');
      const lessonId = this.current()?.lesson.id;
      if (lessonId) {
        await this.loadProgress(lessonId);
        await this.loadNotes(lessonId);
        await this.loadBookmarks(lessonId);
      }
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.enrolling.set(false);
    }
  }

  async completeLesson(): Promise<void> {
    const lesson = this.current()?.lesson;
    if (!lesson) {
      return;
    }
    this.completing.set(true);
    try {
      const progress = await firstValueFrom(
        this.learning.updateProgress(lesson.id, { positionSeconds: 0, completed: true }),
      );
      this.progress.set(progress);
      const course = this.course();
      if (course) {
        await this.loadEnrollment(course.id);
      }
      this.toast.success(
        this.enrollment()?.status === 'COMPLETED'
          ? 'Curso concluído! Parabéns!'
          : 'Aula concluída.',
      );
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.completing.set(false);
    }
  }

  async toggleBookmark(): Promise<void> {
    const lesson = this.current()?.lesson;
    if (!lesson) {
      return;
    }
    this.bookmarking.set(true);
    try {
      if (this.isBookmarked()) {
        await firstValueFrom(this.learning.removeBookmark(lesson.id));
        this.isBookmarked.set(false);
      } else {
        await firstValueFrom(this.learning.addBookmark(lesson.id));
        this.isBookmarked.set(true);
      }
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.bookmarking.set(false);
    }
  }

  async onCreateNote(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const lesson = this.current()?.lesson;
    const content = this.newNoteContent.trim();
    if (!lesson || !content) {
      return;
    }
    if (content.length > 5000) {
      this.toast.error('A anotação tem no máximo 5000 caracteres.');
      return;
    }
    this.creatingNote.set(true);
    try {
      const note = await firstValueFrom(this.learning.createNote({ lessonId: lesson.id, content }));
      this.notes.update((items) => [...items, note]);
      this.newNoteContent = '';
      this.toast.success('Anotação salva.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.creatingNote.set(false);
    }
  }

  startNoteEdit(note: Note): void {
    this.editingNoteId.set(note.id);
    this.editingNoteContent = note.content;
  }

  cancelNoteEdit(): void {
    this.editingNoteId.set(null);
    this.editingNoteContent = '';
  }

  async saveNote(noteId: string): Promise<void> {
    const content = this.editingNoteContent.trim();
    if (!content || content.length > 5000) {
      this.toast.error('A anotação é obrigatória e tem no máximo 5000 caracteres.');
      return;
    }
    try {
      const updated = await firstValueFrom(this.learning.updateNote(noteId, { content }));
      this.notes.update((items) => items.map((item) => (item.id === noteId ? updated : item)));
      this.cancelNoteEdit();
      this.toast.success('Anotação atualizada.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async deleteNote(noteId: string): Promise<void> {
    try {
      await firstValueFrom(this.learning.deleteNote(noteId));
      this.notes.update((items) => items.filter((item) => item.id !== noteId));
      this.toast.success('Anotação excluída.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  private findLesson(course: CourseDetail, lessonId: string): LessonWithModule | null {
    for (const module of course.modules) {
      for (const lesson of module.lessons) {
        if (lesson.id === lessonId) {
          return { moduleTitle: module.title, lesson };
        }
      }
    }
    return null;
  }

  private orderedLessons(course: CourseDetail): LessonWithModule[] {
    const ordered: LessonWithModule[] = [];
    for (const module of [...course.modules].sort((a, b) => a.position - b.position)) {
      for (const lesson of [...module.lessons].sort((a, b) => a.position - b.position)) {
        ordered.push({ moduleTitle: module.title, lesson });
      }
    }
    return ordered;
  }

  private siblingLesson(delta: number): LessonWithModule | null {
    const course = this.course();
    const current = this.current();
    if (!course || !current) {
      return null;
    }
    const ordered = this.orderedLessons(course);
    const index = ordered.findIndex((item) => item.lesson.id === current.lesson.id);
    if (index < 0) {
      return null;
    }
    return ordered[index + delta] ?? null;
  }

  private async loadEnrollment(courseId: string): Promise<void> {
    this.enrollmentError.set(null);
    try {
      const enrollments = await firstValueFrom(this.learning.listMyEnrollments());
      this.enrollment.set(enrollments.find((item) => item.courseId === courseId) ?? null);
    } catch (error) {
      this.enrollmentError.set(problemMessage(error));
    }
  }

  private async loadProgress(lessonId: string): Promise<void> {
    try {
      this.progress.set(await firstValueFrom(this.learning.getProgress(lessonId)));
    } catch (error) {
      // Sem progresso registrado ainda, o backend responde 404: aula nova.
      if (!(error instanceof HttpErrorResponse && error.status === 404)) {
        this.toast.error(problemMessage(error));
      }
      this.progress.set(null);
    }
  }

  private async loadNotes(lessonId: string): Promise<void> {
    this.notesError.set(null);
    try {
      const notes = await firstValueFrom(this.learning.listMyNotes());
      this.notes.set(notes.filter((note) => note.lessonId === lessonId));
    } catch (error) {
      this.notesError.set(problemMessage(error));
    }
  }

  private async loadBookmarks(lessonId: string): Promise<void> {
    this.bookmarksError.set(null);
    try {
      const bookmarks = await firstValueFrom(this.learning.listBookmarks());
      this.isBookmarked.set(bookmarks.includes(lessonId));
    } catch (error) {
      this.bookmarksError.set(problemMessage(error));
    }
  }
}
