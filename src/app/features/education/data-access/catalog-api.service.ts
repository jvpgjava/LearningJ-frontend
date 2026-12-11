import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  CatalogFilters,
  Category,
  CourseDetail,
  CourseSummary,
  PageResponse,
  Tag,
} from './education.models';

/**
 * Cliente tipado do catálogo público (E02). Rotas públicas: não exigem
 * sessão. Filtros e ordenação seguem o allowlist do backend
 * (sort=createdAt|title|workloadHours); só cursos PUBLISHED são devolvidos.
 */
@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly http = inject(HttpClient);

  listCourses(filters: CatalogFilters = {}): Observable<PageResponse<CourseSummary>> {
    let params = new HttpParams();
    if (filters.query) {
      params = params.set('query', filters.query);
    }
    if (filters.category) {
      params = params.set('category', filters.category);
    }
    if (filters.tag) {
      params = params.set('tag', filters.tag);
    }
    if (filters.level) {
      params = params.set('level', filters.level);
    }
    if (filters.sort) {
      params = params.set('sort', filters.sort);
    }
    if (filters.page !== undefined) {
      params = params.set('page', filters.page);
    }
    if (filters.size !== undefined) {
      params = params.set('size', filters.size);
    }
    return this.http.get<PageResponse<CourseSummary>>('/api/v1/courses', { params });
  }

  getCourse(slug: string): Observable<CourseDetail> {
    return this.http.get<CourseDetail>(`/api/v1/courses/${encodeURIComponent(slug)}`);
  }

  listCategories(): Observable<readonly Category[]> {
    return this.http.get<readonly Category[]>('/api/v1/categories');
  }

  listTags(): Observable<readonly Tag[]> {
    return this.http.get<readonly Tag[]>('/api/v1/tags');
  }
}
