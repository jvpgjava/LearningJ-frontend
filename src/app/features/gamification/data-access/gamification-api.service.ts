import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  GamificationPreference,
  GamificationSummary,
  GoalCreateRequest,
  GoalUpdateRequest,
  LeaderboardEntry,
  StudyGoal,
} from './gamification.models';

const enc = encodeURIComponent;

/** Cliente tipado de gamificação (C07); ranking e medalhas de terceiros só com opt-in. */
@Injectable({ providedIn: 'root' })
export class GamificationApiService {
  private readonly http = inject(HttpClient);

  summary(): Observable<GamificationSummary> {
    return this.http.get<GamificationSummary>('/api/v1/me/gamification');
  }

  myAchievements(): Observable<GamificationSummary> {
    return this.http.get<GamificationSummary>('/api/v1/me/achievements');
  }

  userAchievements(userId: string): Observable<GamificationSummary> {
    return this.http.get<GamificationSummary>(`/api/v1/users/${enc(userId)}/achievements`);
  }

  leaderboard(limit = 20): Observable<readonly LeaderboardEntry[]> {
    const params = new HttpParams().set('limit', String(Math.min(100, Math.max(1, limit))));
    return this.http.get<readonly LeaderboardEntry[]>('/api/v1/leaderboard', { params });
  }

  goals(): Observable<readonly StudyGoal[]> {
    return this.http.get<readonly StudyGoal[]>('/api/v1/me/goals');
  }

  createGoal(request: GoalCreateRequest): Observable<StudyGoal> {
    return this.http.post<StudyGoal>('/api/v1/me/goals', request);
  }

  updateGoal(id: string, request: GoalUpdateRequest): Observable<StudyGoal> {
    return this.http.put<StudyGoal>(`/api/v1/me/goals/${enc(id)}`, request);
  }

  cancelGoal(id: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/me/goals/${enc(id)}`);
  }

  preferences(): Observable<GamificationPreference> {
    return this.http.get<GamificationPreference>('/api/v1/me/gamification/preferences');
  }

  updatePreferences(preference: GamificationPreference): Observable<GamificationPreference> {
    return this.http.put<GamificationPreference>('/api/v1/me/gamification/preferences', preference);
  }
}
