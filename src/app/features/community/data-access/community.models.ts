/**
 * Contratos reais do community-service (F06, C02–C05), espelhados do
 * OpenAPI e dos DTOs Java. Perfil público nunca traz e-mail; denúncias
 * nunca trazem o denunciante. Imagens em post e mensagens privadas não
 * existem no backend.
 */
export type PostKind = 'TEXT' | 'CODE';
export type PostVisibility = 'PUBLIC' | 'FOLLOWERS' | 'PRIVATE';
export type ContentStatus = 'PUBLISHED' | 'HIDDEN' | 'REMOVED';
export type SharedType = 'COURSE' | 'CERTIFICATE';
export type ReactionType = 'LIKE' | 'INSIGHTFUL' | 'CELEBRATE' | 'SUPPORT';

export interface Post {
  id: string;
  authorId: string;
  authorDisplayName: string;
  content: string;
  kind: PostKind;
  codeLanguage: string | null;
  visibility: PostVisibility;
  status: ContentStatus;
  sharedType: SharedType | null;
  sharedReference: string | null;
  reactionCounts: Readonly<Record<string, number>>;
  myReactions: readonly ReactionType[];
  commentCount: number;
  savedByMe: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePostRequest {
  content: string;
  kind?: PostKind;
  codeLanguage?: string;
  visibility?: PostVisibility;
  sharedType?: SharedType;
  sharedReference?: string;
  shareOptIn?: boolean;
}

export interface UpdatePostRequest {
  content: string;
  kind?: PostKind;
  codeLanguage?: string;
  visibility?: PostVisibility;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorDisplayName: string;
  content: string;
  status: ContentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProfile {
  userId: string;
  displayName: string;
  bio: string | null;
  headline: string | null;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  followedByMe: boolean;
  blockedByMe: boolean;
  mutedByMe: boolean;
}

export interface ProfileRequest {
  displayName: string;
  bio?: string;
  headline?: string;
}

export interface Relationship {
  userId: string;
  following: boolean;
  blocked: boolean;
  muted: boolean;
}

export interface CursorPage<T> {
  items: readonly T[];
  nextCursor: string | null;
}

export type ArticleStatus =
  'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'SCHEDULED' | 'PUBLISHED' | 'HIDDEN' | 'REMOVED';

export type ArticleLicense =
  'CC-BY-4.0' | 'CC-BY-SA-4.0' | 'CC-BY-NC-4.0' | 'CC0-1.0' | 'ALL-RIGHTS-RESERVED';

export type CoauthorRole = 'COAUTHOR' | 'EDITOR';

export interface ArticleSeo {
  metaTitle: string;
  metaDescription: string;
  canonicalPath: string;
  ogType: string;
}

export interface Article {
  id: string;
  authorId: string;
  slug: string;
  title: string;
  summary: string | null;
  contentMarkdown: string;
  status: ArticleStatus;
  license: ArticleLicense;
  tags: readonly string[];
  doi: string | null;
  bibtex: string | null;
  version: number;
  coauthors: readonly { userId: string; role: CoauthorRole }[];
  scheduledAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  seo: ArticleSeo;
}

export interface ArticleRequest {
  title: string;
  summary?: string;
  contentMarkdown: string;
  slug?: string;
  license?: ArticleLicense;
  tags?: readonly string[];
  doi?: string;
  bibtex?: string;
}

export interface ArticleRevision {
  id: string;
  version: number;
  editorId: string;
  title: string;
  contentMarkdown: string;
  createdAt: string;
}

export type ReviewDecision = 'APPROVE' | 'REQUEST_CHANGES';

export interface EditorialReview {
  id: string;
  reviewerId: string;
  reviewKind: string;
  decision: ReviewDecision;
  note: string | null;
  createdAt: string;
}

export type GroupVisibility = 'PUBLIC' | 'PRIVATE';
export type MemberRole = 'OWNER' | 'MODERATOR' | 'MEMBER';

export interface StudyGroup {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  visibility: GroupVisibility;
  courseId: string | null;
  membersCount: number;
  myRole: MemberRole | null;
  createdAt: string;
}

export interface GroupRequest {
  name: string;
  description?: string;
  visibility?: GroupVisibility;
  courseId?: string;
}

export interface GroupMember {
  userId: string;
  role: MemberRole;
  joinedAt: string;
}

export type TopicStatus = 'OPEN' | 'CLOSED' | 'HIDDEN' | 'REMOVED';

export interface Topic {
  id: string;
  groupId: string;
  authorId: string;
  title: string;
  content: string;
  status: TopicStatus;
  acceptedReplyId: string | null;
  repliesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Reply {
  id: string;
  topicId: string;
  authorId: string;
  content: string;
  status: ContentStatus;
  createdAt: string;
  updatedAt: string;
}

export type ReportTargetType = 'POST' | 'COMMENT' | 'ARTICLE' | 'TOPIC' | 'REPLY' | 'COURSE';
export type ReportReason =
  'SPAM' | 'HARASSMENT' | 'HATE' | 'MISINFORMATION' | 'COPYRIGHT' | 'OTHER';
export type CaseStatus = 'OPEN' | 'ACTIONED' | 'DISMISSED';
export type ModerationActionType =
  'HIDE_CONTENT' | 'REMOVE_CONTENT' | 'RESTORE_CONTENT' | 'WARN_AUTHOR' | 'DISMISS_CASE';
export type AppealStatus = 'PENDING' | 'UPHELD' | 'OVERTURNED';

export interface ReportRequest {
  targetType: ReportTargetType;
  targetId?: string;
  targetReference?: string;
  reason: ReportReason;
  details?: string;
}

export interface MyReport {
  id: string;
  caseId: string;
  targetType: ReportTargetType;
  targetId: string | null;
  targetReference: string | null;
  reason: ReportReason;
  details: string | null;
  caseStatus: CaseStatus;
  createdAt: string;
}

export interface AnonymousReport {
  reason: ReportReason;
  details: string | null;
  createdAt: string;
}

export interface ModerationAction {
  id: string;
  moderatorId: string;
  action: ModerationActionType;
  reason: string;
  createdAt: string;
}

export interface Appeal {
  id: string;
  caseId: string;
  reason: string;
  status: AppealStatus;
  decisionReason: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface ModerationCase {
  id: string;
  targetType: ReportTargetType;
  targetId: string | null;
  targetReference: string | null;
  targetAuthorId: string | null;
  status: CaseStatus;
  reportsCount: number;
  reports: readonly AnonymousReport[];
  actions: readonly ModerationAction[];
  appeals: readonly Appeal[];
  createdAt: string;
  updatedAt: string;
}

export interface ActionAgainstMe {
  actionId: string;
  caseId: string;
  targetType: ReportTargetType;
  targetId: string | null;
  targetReference: string | null;
  action: ModerationActionType;
  reason: string;
  createdAt: string;
}

export const REACTION_LABELS: Readonly<Record<ReactionType, string>> = {
  LIKE: 'Curtir',
  INSIGHTFUL: 'Perspicaz',
  CELEBRATE: 'Celebrar',
  SUPPORT: 'Apoiar',
};

export const REPORT_REASON_LABELS: Readonly<Record<ReportReason, string>> = {
  SPAM: 'Spam',
  HARASSMENT: 'Assédio',
  HATE: 'Ódio',
  MISINFORMATION: 'Desinformação',
  COPYRIGHT: 'Direitos autorais',
  OTHER: 'Outro',
};

export const ARTICLE_STATUS_LABELS: Readonly<Record<ArticleStatus, string>> = {
  DRAFT: 'Rascunho',
  IN_REVIEW: 'Em revisão editorial',
  APPROVED: 'Aprovado (aguardando publicação)',
  SCHEDULED: 'Agendado',
  PUBLISHED: 'Publicado',
  HIDDEN: 'Oculto por moderação',
  REMOVED: 'Removido por moderação',
};

export const MODERATION_ACTION_LABELS: Readonly<Record<ModerationActionType, string>> = {
  HIDE_CONTENT: 'Ocultar conteúdo',
  REMOVE_CONTENT: 'Remover conteúdo',
  RESTORE_CONTENT: 'Restaurar conteúdo',
  WARN_AUTHOR: 'Advertir autor',
  DISMISS_CASE: 'Arquivar caso',
};

/** Mescla páginas por cursor sem repetir itens já exibidos. */
export function mergeById<T extends { id: string }>(
  current: readonly T[],
  incoming: readonly T[],
): T[] {
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !seen.has(item.id))];
}
