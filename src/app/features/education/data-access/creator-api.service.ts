import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  AddCollaboratorRequest,
  BlockResponse,
  Collaborator,
  CourseDetail,
  CourseSummary,
  CreateCourseRequest,
  DashboardResponse,
  IndexStatusResponse,
  LessonResponse,
  MetricsResponse,
  ModuleResponse,
  ReviewRequest,
  ReviewResponse,
  RevisionResponse,
  ScheduleRequest,
  UpdateCollaboratorRequest,
  UpdateCourseRequest,
} from './education.models';

/**
 * Cliente tipado da autoria e do Creator Studio (E02/E05). Todas as rotas
 * exigem sessão BFF; o interceptor adiciona withCredentials e CSRF. A
 * autorização real é do backend: criar exige `course:create` (GLOBAL),
 * revisar exige `creator:review` (GLOBAL), editar/publicar valem para o dono
 * ou colaborador com canEdit/canPublish (ou concessão course:edit /
 * course:publish com escopo COURSE).
 *
 * Atenção: GET /api/v1/creator/dashboard e GET /api/v1/creator/review-queue
 * existem no education-service mas não têm rota no gateway (verificado em
 * api-gateway/src/main/resources/application.yml em 11/12/2026); até o
 * gateway roteá-las, respondem 404 e a UI exibe indisponibilidade.
 */
@Injectable({ providedIn: 'root' })
export class CreatorApiService {
  private readonly http = inject(HttpClient);

  listMyCourses(): Observable<readonly CourseSummary[]> {
    return this.http.get<readonly CourseSummary[]>('/api/v1/creator/courses');
  }

  createCourse(request: CreateCourseRequest): Observable<CourseSummary> {
    return this.http.post<CourseSummary>('/api/v1/creator/courses', request);
  }

  getCourse(id: string): Observable<CourseDetail> {
    return this.http.get<CourseDetail>(`/api/v1/creator/courses/${encodeURIComponent(id)}`);
  }

  updateCourse(id: string, request: UpdateCourseRequest): Observable<CourseSummary> {
    return this.http.patch<CourseSummary>(
      `/api/v1/creator/courses/${encodeURIComponent(id)}`,
      request,
    );
  }

  createModule(
    courseId: string,
    request: { title: string; position?: number },
  ): Observable<ModuleResponse> {
    return this.http.post<ModuleResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/modules`,
      request,
    );
  }

  updateModule(
    courseId: string,
    moduleId: string,
    request: { title: string; position: number; expectedVersion: number },
  ): Observable<ModuleResponse> {
    return this.http.patch<ModuleResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}`,
      request,
    );
  }

  deleteModule(courseId: string, moduleId: string): Observable<void> {
    return this.http.delete<void>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}`,
    );
  }

  createLesson(
    courseId: string,
    moduleId: string,
    request: { title: string; position?: number; kind?: string },
  ): Observable<LessonResponse> {
    return this.http.post<LessonResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/lessons`,
      request,
    );
  }

  updateLesson(
    courseId: string,
    moduleId: string,
    lessonId: string,
    request: { title: string; position: number; kind: string; expectedVersion: number },
  ): Observable<LessonResponse> {
    return this.http.patch<LessonResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/lessons/${encodeURIComponent(lessonId)}`,
      request,
    );
  }

  deleteLesson(courseId: string, moduleId: string, lessonId: string): Observable<void> {
    return this.http.delete<void>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/lessons/${encodeURIComponent(lessonId)}`,
    );
  }

  createBlock(
    courseId: string,
    moduleId: string,
    lessonId: string,
    request: { kind: string; content: string; position?: number },
  ): Observable<BlockResponse> {
    return this.http.post<BlockResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/lessons/${encodeURIComponent(lessonId)}/blocks`,
      request,
    );
  }

  updateBlock(
    courseId: string,
    moduleId: string,
    lessonId: string,
    blockId: string,
    request: { kind: string; content: string; position: number },
  ): Observable<BlockResponse> {
    return this.http.patch<BlockResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/lessons/${encodeURIComponent(lessonId)}/blocks/${encodeURIComponent(blockId)}`,
      request,
    );
  }

  deleteBlock(
    courseId: string,
    moduleId: string,
    lessonId: string,
    blockId: string,
  ): Observable<void> {
    return this.http.delete<void>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/lessons/${encodeURIComponent(lessonId)}/blocks/${encodeURIComponent(blockId)}`,
    );
  }

  listCollaborators(courseId: string): Observable<readonly Collaborator[]> {
    return this.http.get<readonly Collaborator[]>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/collaborators`,
    );
  }

  addCollaborator(courseId: string, request: AddCollaboratorRequest): Observable<Collaborator> {
    return this.http.post<Collaborator>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/collaborators`,
      request,
    );
  }

  updateCollaborator(
    courseId: string,
    userId: string,
    request: UpdateCollaboratorRequest,
  ): Observable<Collaborator> {
    return this.http.patch<Collaborator>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/collaborators/${encodeURIComponent(userId)}`,
      request,
    );
  }

  removeCollaborator(courseId: string, userId: string): Observable<void> {
    return this.http.delete<void>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/collaborators/${encodeURIComponent(userId)}`,
    );
  }

  submitReview(courseId: string): Observable<CourseSummary> {
    return this.http.post<CourseSummary>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/submit-review`,
      null,
    );
  }

  reviewCourse(courseId: string, request: ReviewRequest): Observable<ReviewResponse> {
    return this.http.post<ReviewResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/review`,
      request,
    );
  }

  publishCourse(courseId: string): Observable<CourseSummary> {
    return this.http.post<CourseSummary>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/publish`,
      null,
    );
  }

  archiveCourse(courseId: string): Observable<CourseSummary> {
    return this.http.post<CourseSummary>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/archive`,
      null,
    );
  }

  scheduleCourse(courseId: string, request: ScheduleRequest): Observable<CourseSummary> {
    return this.http.post<CourseSummary>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/schedule`,
      request,
    );
  }

  listRevisions(courseId: string): Observable<readonly RevisionResponse[]> {
    return this.http.get<readonly RevisionResponse[]>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/revisions`,
    );
  }

  restoreRevision(courseId: string, version: number): Observable<CourseSummary> {
    return this.http.post<CourseSummary>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/revisions/${version}/restore`,
      null,
    );
  }

  listReviewQueue(): Observable<readonly CourseSummary[]> {
    return this.http.get<readonly CourseSummary[]>('/api/v1/creator/review-queue');
  }

  getDashboard(): Observable<DashboardResponse> {
    return this.http.get<DashboardResponse>('/api/v1/creator/dashboard');
  }

  getPreview(courseId: string): Observable<CourseDetail> {
    return this.http.get<CourseDetail>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/preview`,
    );
  }

  getMetrics(courseId: string): Observable<MetricsResponse> {
    return this.http.get<MetricsResponse>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/metrics`,
    );
  }

  getIndexStatus(courseId: string): Observable<readonly IndexStatusResponse[]> {
    return this.http.get<readonly IndexStatusResponse[]>(
      `/api/v1/creator/courses/${encodeURIComponent(courseId)}/index-status`,
    );
  }
}
