import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  ActionAgainstMe,
  Appeal,
  AppealStatus,
  Article,
  ArticleRequest,
  ArticleRevision,
  CaseStatus,
  CoauthorRole,
  CreatePostRequest,
  CursorPage,
  EditorialReview,
  GroupMember,
  GroupRequest,
  ModerationActionType,
  ModerationCase,
  MyReport,
  Post,
  PostComment,
  ProfileRequest,
  PublicProfile,
  ReactionType,
  Relationship,
  Reply,
  ReportRequest,
  ReviewDecision,
  StudyGroup,
  Topic,
  UpdatePostRequest,
} from './community.models';

function pageParams(cursor?: string | null, limit = 20): HttpParams {
  let params = new HttpParams().set('limit', String(limit));
  if (cursor) {
    params = params.set('cursor', cursor);
  }
  return params;
}

const enc = encodeURIComponent;

/**
 * Cliente tipado do community-service (F06) via gateway same-origin.
 * Públicos sem auth: GET /articles, /articles/{slug}, /users/{id}/profile.
 * O restante exige sessão BFF; autorização real é do backend (401/403).
 */
@Injectable({ providedIn: 'root' })
export class CommunityApiService {
  private readonly http = inject(HttpClient);

  feed(cursor?: string | null): Observable<CursorPage<Post>> {
    return this.http.get<CursorPage<Post>>('/api/v1/feed', { params: pageParams(cursor) });
  }

  createPost(request: CreatePostRequest): Observable<Post> {
    return this.http.post<Post>('/api/v1/posts', request);
  }

  getPost(postId: string): Observable<Post> {
    return this.http.get<Post>(`/api/v1/posts/${enc(postId)}`);
  }

  updatePost(postId: string, request: UpdatePostRequest): Observable<Post> {
    return this.http.patch<Post>(`/api/v1/posts/${enc(postId)}`, request);
  }

  deletePost(postId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/posts/${enc(postId)}`);
  }

  listComments(postId: string, cursor?: string | null): Observable<CursorPage<PostComment>> {
    return this.http.get<CursorPage<PostComment>>(`/api/v1/posts/${enc(postId)}/comments`, {
      params: pageParams(cursor),
    });
  }

  addComment(postId: string, content: string): Observable<PostComment> {
    return this.http.post<PostComment>(`/api/v1/posts/${enc(postId)}/comments`, { content });
  }

  updateComment(postId: string, commentId: string, content: string): Observable<PostComment> {
    return this.http.patch<PostComment>(`/api/v1/posts/${enc(postId)}/comments/${enc(commentId)}`, {
      content,
    });
  }

  deleteComment(postId: string, commentId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/posts/${enc(postId)}/comments/${enc(commentId)}`);
  }

  react(postId: string, type: ReactionType): Observable<Post> {
    return this.http.put<Post>(`/api/v1/posts/${enc(postId)}/reactions/${type}`, null);
  }

  removeReaction(postId: string, type: ReactionType): Observable<Post> {
    return this.http.delete<Post>(`/api/v1/posts/${enc(postId)}/reactions/${type}`);
  }

  savePost(postId: string): Observable<Post> {
    return this.http.put<Post>(`/api/v1/posts/${enc(postId)}/save`, null);
  }

  unsavePost(postId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/posts/${enc(postId)}/save`);
  }

  savedPosts(cursor?: string | null): Observable<CursorPage<Post>> {
    return this.http.get<CursorPage<Post>>('/api/v1/me/saved-posts', {
      params: pageParams(cursor),
    });
  }

  updateMyProfile(request: ProfileRequest): Observable<PublicProfile> {
    return this.http.put<PublicProfile>('/api/v1/me/profile', request);
  }

  publicProfile(userId: string): Observable<PublicProfile> {
    return this.http.get<PublicProfile>(`/api/v1/users/${enc(userId)}/profile`);
  }

  userPosts(userId: string, cursor?: string | null): Observable<CursorPage<Post>> {
    return this.http.get<CursorPage<Post>>(`/api/v1/users/${enc(userId)}/posts`, {
      params: pageParams(cursor),
    });
  }

  follow(userId: string): Observable<Relationship> {
    return this.http.put<Relationship>(`/api/v1/users/${enc(userId)}/follow`, null);
  }

  unfollow(userId: string): Observable<Relationship> {
    return this.http.delete<Relationship>(`/api/v1/users/${enc(userId)}/follow`);
  }

  block(userId: string): Observable<Relationship> {
    return this.http.put<Relationship>(`/api/v1/users/${enc(userId)}/block`, null);
  }

  unblock(userId: string): Observable<Relationship> {
    return this.http.delete<Relationship>(`/api/v1/users/${enc(userId)}/block`);
  }

  mute(userId: string): Observable<Relationship> {
    return this.http.put<Relationship>(`/api/v1/users/${enc(userId)}/mute`, null);
  }

  unmute(userId: string): Observable<Relationship> {
    return this.http.delete<Relationship>(`/api/v1/users/${enc(userId)}/mute`);
  }

  listArticles(tag?: string, cursor?: string | null): Observable<CursorPage<Article>> {
    let params = pageParams(cursor);
    if (tag) {
      params = params.set('tag', tag);
    }
    return this.http.get<CursorPage<Article>>('/api/v1/articles', { params });
  }

  articleBySlug(slug: string): Observable<Article> {
    return this.http.get<Article>(`/api/v1/articles/${enc(slug)}`);
  }

  createArticle(request: ArticleRequest): Observable<Article> {
    return this.http.post<Article>('/api/v1/creator/articles', request);
  }

  myArticles(): Observable<readonly Article[]> {
    return this.http.get<readonly Article[]>('/api/v1/creator/articles');
  }

  reviewQueue(): Observable<readonly Article[]> {
    return this.http.get<readonly Article[]>('/api/v1/creator/articles/review-queue');
  }

  creatorArticle(articleId: string): Observable<Article> {
    return this.http.get<Article>(`/api/v1/creator/articles/${enc(articleId)}`);
  }

  updateArticle(articleId: string, request: ArticleRequest): Observable<Article> {
    return this.http.patch<Article>(`/api/v1/creator/articles/${enc(articleId)}`, request);
  }

  deleteArticle(articleId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/creator/articles/${enc(articleId)}`);
  }

  addCoauthor(articleId: string, userId: string, role: CoauthorRole): Observable<Article> {
    return this.http.post<Article>(`/api/v1/creator/articles/${enc(articleId)}/coauthors`, {
      userId,
      role,
    });
  }

  removeCoauthor(articleId: string, userId: string): Observable<Article> {
    return this.http.delete<Article>(
      `/api/v1/creator/articles/${enc(articleId)}/coauthors/${enc(userId)}`,
    );
  }

  submitReview(articleId: string): Observable<Article> {
    return this.http.post<Article>(`/api/v1/creator/articles/${enc(articleId)}/submit-review`, {});
  }

  reviewArticle(articleId: string, decision: ReviewDecision, note?: string): Observable<Article> {
    return this.http.post<Article>(`/api/v1/creator/articles/${enc(articleId)}/review`, {
      decision,
      note: note || undefined,
    });
  }

  publishArticle(articleId: string, scheduledAt?: string | null): Observable<Article> {
    return this.http.post<Article>(`/api/v1/creator/articles/${enc(articleId)}/publish`, {
      scheduledAt: scheduledAt ?? null,
    });
  }

  articleRevisions(articleId: string): Observable<readonly ArticleRevision[]> {
    return this.http.get<readonly ArticleRevision[]>(
      `/api/v1/creator/articles/${enc(articleId)}/revisions`,
    );
  }

  articleReviews(articleId: string): Observable<readonly EditorialReview[]> {
    return this.http.get<readonly EditorialReview[]>(
      `/api/v1/creator/articles/${enc(articleId)}/reviews`,
    );
  }

  createGroup(request: GroupRequest): Observable<StudyGroup> {
    return this.http.post<StudyGroup>('/api/v1/groups', request);
  }

  listGroups(): Observable<readonly StudyGroup[]> {
    return this.http.get<readonly StudyGroup[]>('/api/v1/groups');
  }

  searchGroups(query: string): Observable<readonly StudyGroup[]> {
    return this.http.get<readonly StudyGroup[]>('/api/v1/groups/search', {
      params: new HttpParams().set('q', query),
    });
  }

  getGroup(groupId: string): Observable<StudyGroup> {
    return this.http.get<StudyGroup>(`/api/v1/groups/${enc(groupId)}`);
  }

  updateGroup(groupId: string, request: GroupRequest): Observable<StudyGroup> {
    return this.http.patch<StudyGroup>(`/api/v1/groups/${enc(groupId)}`, request);
  }

  joinGroup(groupId: string): Observable<StudyGroup> {
    return this.http.put<StudyGroup>(`/api/v1/groups/${enc(groupId)}/membership`, null);
  }

  leaveGroup(groupId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/groups/${enc(groupId)}/membership`);
  }

  groupMembers(groupId: string): Observable<readonly GroupMember[]> {
    return this.http.get<readonly GroupMember[]>(`/api/v1/groups/${enc(groupId)}/members`);
  }

  createTopic(groupId: string, title: string, content: string): Observable<Topic> {
    return this.http.post<Topic>(`/api/v1/groups/${enc(groupId)}/topics`, { title, content });
  }

  groupTopics(groupId: string, cursor?: string | null): Observable<CursorPage<Topic>> {
    return this.http.get<CursorPage<Topic>>(`/api/v1/groups/${enc(groupId)}/topics`, {
      params: pageParams(cursor),
    });
  }

  searchTopics(query: string): Observable<readonly Topic[]> {
    return this.http.get<readonly Topic[]>('/api/v1/topics/search', {
      params: new HttpParams().set('q', query),
    });
  }

  getTopic(topicId: string): Observable<Topic> {
    return this.http.get<Topic>(`/api/v1/topics/${enc(topicId)}`);
  }

  updateTopic(topicId: string, title: string, content: string): Observable<Topic> {
    return this.http.patch<Topic>(`/api/v1/topics/${enc(topicId)}`, { title, content });
  }

  deleteTopic(topicId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/topics/${enc(topicId)}`);
  }

  closeTopic(topicId: string): Observable<Topic> {
    return this.http.post<Topic>(`/api/v1/topics/${enc(topicId)}/close`, {});
  }

  setAcceptedReply(topicId: string, replyId: string | null): Observable<Topic> {
    return this.http.put<Topic>(`/api/v1/topics/${enc(topicId)}/accepted-reply`, { replyId });
  }

  createReply(topicId: string, content: string): Observable<Reply> {
    return this.http.post<Reply>(`/api/v1/topics/${enc(topicId)}/replies`, { content });
  }

  listReplies(topicId: string, cursor?: string | null): Observable<CursorPage<Reply>> {
    return this.http.get<CursorPage<Reply>>(`/api/v1/topics/${enc(topicId)}/replies`, {
      params: pageParams(cursor),
    });
  }

  updateReply(topicId: string, replyId: string, content: string): Observable<Reply> {
    return this.http.patch<Reply>(`/api/v1/topics/${enc(topicId)}/replies/${enc(replyId)}`, {
      content,
    });
  }

  deleteReply(topicId: string, replyId: string): Observable<void> {
    return this.http.delete<void>(`/api/v1/topics/${enc(topicId)}/replies/${enc(replyId)}`);
  }

  report(request: ReportRequest): Observable<MyReport> {
    return this.http.post<MyReport>('/api/v1/reports', request);
  }

  myReports(): Observable<readonly MyReport[]> {
    return this.http.get<readonly MyReport[]>('/api/v1/me/reports');
  }

  actionsAgainstMe(): Observable<readonly ActionAgainstMe[]> {
    return this.http.get<readonly ActionAgainstMe[]>('/api/v1/me/moderation/actions');
  }

  appeal(caseId: string, reason: string): Observable<Appeal> {
    return this.http.post<Appeal>('/api/v1/me/moderation/appeals', { caseId, reason });
  }

  moderationCases(status?: CaseStatus): Observable<readonly ModerationCase[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<readonly ModerationCase[]>('/api/v1/admin/moderation/cases', { params });
  }

  moderationCase(caseId: string): Observable<ModerationCase> {
    return this.http.get<ModerationCase>(`/api/v1/admin/moderation/cases/${enc(caseId)}`);
  }

  moderationAction(
    caseId: string,
    action: ModerationActionType,
    reason: string,
  ): Observable<ModerationCase> {
    return this.http.post<ModerationCase>(`/api/v1/admin/moderation/cases/${enc(caseId)}/actions`, {
      action,
      reason,
    });
  }

  pendingAppeals(): Observable<readonly Appeal[]> {
    return this.http.get<readonly Appeal[]>('/api/v1/admin/moderation/appeals');
  }

  decideAppeal(
    appealId: string,
    decision: Exclude<AppealStatus, 'PENDING'>,
    decisionReason?: string,
  ): Observable<Appeal> {
    return this.http.post<Appeal>(`/api/v1/admin/moderation/appeals/${enc(appealId)}/decision`, {
      decision,
      decisionReason: decisionReason || undefined,
    });
  }
}
