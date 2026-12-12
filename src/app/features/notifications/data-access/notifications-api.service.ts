import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { tap, type Observable } from 'rxjs';
import type { NotificationPage, NotificationPreference } from './notification.models';

/** Estado compartilhado do badge de não lidas no header. */
@Injectable({ providedIn: 'root' })
export class NotificationStateService {
  readonly unreadCount = signal(0);

  setUnread(count: number): void {
    this.unreadCount.set(Math.max(0, Math.trunc(count) || 0));
  }
}

/** Cliente tipado de notificações (C06) via gateway same-origin. */
@Injectable({ providedIn: 'root' })
export class NotificationsApiService {
  private readonly http = inject(HttpClient);
  private readonly state = inject(NotificationStateService);

  list(unreadOnly: boolean, cursor?: string | null, limit = 20): Observable<NotificationPage> {
    let params = new HttpParams()
      .set('unreadOnly', String(unreadOnly))
      .set('limit', String(Math.min(50, Math.max(1, limit))));
    if (cursor) {
      params = params.set('cursor', cursor);
    }
    return this.http
      .get<NotificationPage>('/api/v1/me/notifications', { params })
      .pipe(tap((page) => this.state.setUnread(page.unreadCount)));
  }

  unreadCount(): Observable<{ unreadCount: number }> {
    return this.http
      .get<{ unreadCount: number }>('/api/v1/me/notifications/unread-count')
      .pipe(tap((body) => this.state.setUnread(body.unreadCount)));
  }

  markRead(id: string): Observable<void> {
    return this.http.post<void>(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`, null);
  }

  markAllRead(): Observable<{ markedRead: number }> {
    return this.http
      .post<{ markedRead: number }>('/api/v1/me/notifications/read-all', null)
      .pipe(tap(() => this.state.setUnread(0)));
  }

  preferences(): Observable<NotificationPreference> {
    return this.http.get<NotificationPreference>('/api/v1/me/notification-preferences');
  }

  updatePreferences(preference: NotificationPreference): Observable<NotificationPreference> {
    return this.http.put<NotificationPreference>(
      '/api/v1/me/notification-preferences',
      preference,
    );
  }
}
