import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  CreatePathRequest,
  PathCourseResponse,
  PathProgressResponse,
  PathResponse,
  ProjectSubmissionResponse,
  SubmitProjectRequest,
} from './assessment.models';

/**
 * Cliente tipado de trilhas e projetos (E07). Trilhas publicadas são
 * listáveis por qualquer usuário autenticado; criar/editar/publicar e dar
 * feedback em projetos exigem ser o dono (autorização real do backend).
 * A URL de portfólio é só validada por formato no servidor; o servidor
 * nunca a busca e a UI nunca a carrega embutida (link externo com
 * `rel="noopener"`).
 */
@Injectable({ providedIn: 'root' })
export class PathApiService {
  private readonly http = inject(HttpClient);

  listPaths(): Observable<readonly PathResponse[]> {
    return this.http.get<readonly PathResponse[]>('/api/v1/paths');
  }

  getPath(pathId: string): Observable<PathResponse> {
    return this.http.get<PathResponse>(`/api/v1/paths/${encodeURIComponent(pathId)}`);
  }

  listPathCourses(pathId: string): Observable<readonly PathCourseResponse[]> {
    return this.http.get<readonly PathCourseResponse[]>(
      `/api/v1/paths/${encodeURIComponent(pathId)}/courses`,
    );
  }

  getPathProgress(pathId: string): Observable<PathProgressResponse> {
    return this.http.get<PathProgressResponse>(
      `/api/v1/paths/${encodeURIComponent(pathId)}/progress`,
    );
  }

  submitProject(
    pathId: string,
    request: SubmitProjectRequest,
  ): Observable<ProjectSubmissionResponse> {
    return this.http.post<ProjectSubmissionResponse>(
      `/api/v1/paths/${encodeURIComponent(pathId)}/projects`,
      request,
    );
  }

  createPath(request: CreatePathRequest): Observable<PathResponse> {
    return this.http.post<PathResponse>('/api/v1/creator/paths', request);
  }

  updatePath(pathId: string, request: CreatePathRequest): Observable<PathResponse> {
    return this.http.patch<PathResponse>(
      `/api/v1/creator/paths/${encodeURIComponent(pathId)}`,
      request,
    );
  }

  publishPath(pathId: string): Observable<PathResponse> {
    return this.http.post<PathResponse>(
      `/api/v1/creator/paths/${encodeURIComponent(pathId)}/publish`,
      null,
    );
  }

  addPathCourse(
    pathId: string,
    request: { courseId: string; prerequisiteCourseId?: string },
  ): Observable<PathCourseResponse> {
    return this.http.post<PathCourseResponse>(
      `/api/v1/creator/paths/${encodeURIComponent(pathId)}/courses`,
      request,
    );
  }

  removePathCourse(pathId: string, courseId: string): Observable<void> {
    return this.http.delete<void>(
      `/api/v1/creator/paths/${encodeURIComponent(pathId)}/courses/${encodeURIComponent(courseId)}`,
    );
  }

  listPathProjects(pathId: string): Observable<readonly ProjectSubmissionResponse[]> {
    return this.http.get<readonly ProjectSubmissionResponse[]>(
      `/api/v1/creator/paths/${encodeURIComponent(pathId)}/projects`,
    );
  }

  giveProjectFeedback(
    pathId: string,
    submissionId: string,
    request: { feedback: string },
  ): Observable<ProjectSubmissionResponse> {
    return this.http.post<ProjectSubmissionResponse>(
      `/api/v1/creator/paths/${encodeURIComponent(pathId)}/projects/${encodeURIComponent(submissionId)}/feedback`,
      request,
    );
  }
}
