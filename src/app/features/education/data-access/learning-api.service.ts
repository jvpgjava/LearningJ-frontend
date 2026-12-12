import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { ValidatedMaterial } from './assessment.models';
import type { Enrollment, LessonProgress, Note } from './education.models';

/**
 * Cliente tipado de matrícula e aprendizagem (E04). Matrícula só vale para
 * curso PUBLISHED (409 caso contrário); matrícula ativa existente é devolvida
 * sem duplicar. Progresso é idempotente (PUT); concluir a última aula marca
 * o curso concluído no backend. Notas têm no máximo 5000 caracteres e são
 * só do dono. Favoritos são UUIDs de aulas. Materiais do aluno (E08/F03)
 * listam só os VALIDATED do curso.
 */
@Injectable({ providedIn: 'root' })
export class LearningApiService {
  private readonly http = inject(HttpClient);

  enroll(courseId: string): Observable<Enrollment> {
    return this.http.post<Enrollment>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/enrollments`,
      null,
    );
  }

  cancelEnrollment(courseId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/courses/${encodeURIComponent(courseId)}/enrollments`);
  }

  listMyEnrollments(): Observable<readonly Enrollment[]> {
    return this.http.get<readonly Enrollment[]>('/api/v1/me/enrollments');
  }

  updateProgress(
    lessonId: string,
    request: { positionSeconds: number; completed?: boolean },
  ): Observable<LessonProgress> {
    return this.http.put<LessonProgress>(
      `/api/v1/lessons/${encodeURIComponent(lessonId)}/progress`,
      request,
    );
  }

  getProgress(lessonId: string): Observable<LessonProgress> {
    return this.http.get<LessonProgress>(
      `/api/v1/lessons/${encodeURIComponent(lessonId)}/progress`,
    );
  }

  createNote(request: { lessonId: string; content: string }): Observable<Note> {
    return this.http.post<Note>('/api/v1/me/notes', request);
  }

  listMyNotes(): Observable<readonly Note[]> {
    return this.http.get<readonly Note[]>('/api/v1/me/notes');
  }

  updateNote(noteId: string, request: { content: string }): Observable<Note> {
    return this.http.patch<Note>(`/api/v1/me/notes/${encodeURIComponent(noteId)}`, request);
  }

  deleteNote(noteId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/me/notes/${encodeURIComponent(noteId)}`);
  }

  addBookmark(lessonId: string): Observable<void> {
    return this.http.post<void>('/api/v1/me/bookmarks', { lessonId });
  }

  removeBookmark(lessonId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/me/bookmarks/${encodeURIComponent(lessonId)}`);
  }

  listBookmarks(): Observable<readonly string[]> {
    return this.http.get<readonly string[]>('/api/v1/me/bookmarks');
  }

  /** Materiais validados do curso para o aluno (F03); em quarentena nunca aparecem. */
  listCourseMaterials(courseId: string): Observable<readonly ValidatedMaterial[]> {
    return this.http.get<readonly ValidatedMaterial[]>(
      `/api/v1/courses/${encodeURIComponent(courseId)}/materials`,
    );
  }
}
