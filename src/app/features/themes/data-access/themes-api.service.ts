import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  ActiveTheme,
  RemoteThemeTokens,
  ThemeCreateRequest,
  ThemeDocument,
  ThemeMode,
  ThemePreference,
  ThemePreview,
  ThemeSchedule,
  ThemeScheduleRequest,
  ThemeSummary,
  ThemeUpdateRequest,
  ThemeVersion,
  ThemeVersionRequest,
} from './theme.models';

const enc = encodeURIComponent;

/** Cliente tipado de temas (C08). Admin exige theme:manage; publish/rollback, theme:publish. */
@Injectable({ providedIn: 'root' })
export class ThemesApiService {
  private readonly http = inject(HttpClient);

  activeTheme(mode: ThemeMode): Observable<ActiveTheme> {
    const params = new HttpParams().set('mode', mode);
    return this.http.get<ActiveTheme>('/api/v1/themes/active', { params });
  }

  publishedThemes(): Observable<readonly ThemeSummary[]> {
    return this.http.get<readonly ThemeSummary[]>('/api/v1/themes');
  }

  myPreference(): Observable<ThemePreference> {
    return this.http.get<ThemePreference>('/api/v1/me/theme-preference');
  }

  updatePreference(preference: ThemePreference): Observable<ThemePreference> {
    return this.http.put<ThemePreference>('/api/v1/me/theme-preference', preference);
  }

  adminList(): Observable<readonly ThemeSummary[]> {
    return this.http.get<readonly ThemeSummary[]>('/api/v1/admin/themes');
  }

  adminCreate(request: ThemeCreateRequest): Observable<ThemeSummary> {
    return this.http.post<ThemeSummary>('/api/v1/admin/themes', request);
  }

  adminGet(id: string): Observable<ThemeSummary> {
    return this.http.get<ThemeSummary>(`/api/v1/admin/themes/${enc(id)}`);
  }

  adminUpdate(id: string, request: ThemeUpdateRequest): Observable<ThemeSummary> {
    return this.http.put<ThemeSummary>(`/api/v1/admin/themes/${enc(id)}`, request);
  }

  adminArchive(id: string): Observable<ThemeSummary> {
    return this.http.delete<ThemeSummary>(`/api/v1/admin/themes/${enc(id)}`);
  }

  adminVersions(id: string): Observable<readonly ThemeVersion[]> {
    return this.http.get<readonly ThemeVersion[]>(`/api/v1/admin/themes/${enc(id)}/versions`);
  }

  adminCreateVersion(id: string, request: ThemeVersionRequest): Observable<ThemeVersion> {
    return this.http.post<ThemeVersion>(`/api/v1/admin/themes/${enc(id)}/versions`, request);
  }

  adminPreview(
    tokensLight: RemoteThemeTokens | null,
    tokensDark: RemoteThemeTokens | null,
  ): Observable<ThemePreview> {
    return this.http.post<ThemePreview>('/api/v1/admin/themes/preview', {
      tokensLight,
      tokensDark,
    });
  }

  adminPublish(id: string, version?: number): Observable<ThemeSummary> {
    return this.http.post<ThemeSummary>(`/api/v1/admin/themes/${enc(id)}/publish`, {
      version: version ?? null,
    });
  }

  adminRollback(id: string, version: number): Observable<ThemeSummary> {
    return this.http.post<ThemeSummary>(`/api/v1/admin/themes/${enc(id)}/rollback`, { version });
  }

  adminSchedules(id: string): Observable<readonly ThemeSchedule[]> {
    return this.http.get<readonly ThemeSchedule[]>(`/api/v1/admin/themes/${enc(id)}/schedule`);
  }

  adminCreateSchedule(id: string, request: ThemeScheduleRequest): Observable<ThemeSchedule> {
    return this.http.post<ThemeSchedule>(`/api/v1/admin/themes/${enc(id)}/schedule`, request);
  }

  adminDeleteSchedule(id: string, scheduleId: string): Observable<void> {
    return this.http.delete<void>(
      `/api/v1/admin/themes/${enc(id)}/schedule/${enc(scheduleId)}`,
    );
  }

  adminExport(id: string): Observable<ThemeDocument> {
    return this.http.get<ThemeDocument>(`/api/v1/admin/themes/${enc(id)}/export`);
  }

  adminImport(document: ThemeDocument): Observable<ThemeSummary> {
    return this.http.post<ThemeSummary>('/api/v1/admin/themes/import', document);
  }
}
