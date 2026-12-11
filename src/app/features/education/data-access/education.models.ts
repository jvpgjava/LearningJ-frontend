/**
 * Modelos do Education (F02), espelhados nos DTOs reais do education-service
 * (adapters/in/web/v1/dto). Nenhum campo foi assumido: nomes e tipos conferem
 * com os records Java e com a seção "Endpoints v1 implementados (F02)" do
 * README do serviço. Campos anuláveis no backend são `| null` aqui.
 */

export type CourseLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'ALL';

export type CourseStatus = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';

export type LessonKind = 'TEXT' | 'VIDEO' | 'CODE';

export type BlockKind = 'MARKDOWN' | 'CODE' | 'VIDEO' | 'TEXT';

export type MaterialStatus =
  'PENDING_UPLOAD' | 'QUARANTINED' | 'VALIDATED' | 'REJECTED' | 'REVOKED';

export type EnrollmentStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export type ReviewDecision = 'APPROVE' | 'REJECT';

export interface CourseSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  level: CourseLevel | null;
  workloadHours: number | null;
  coverUrl: string | null;
  ownerId: string;
  status: CourseStatus;
  version: number;
}

export interface CourseTag {
  id: string;
  slug: string;
  name: string;
}

export interface CourseBlock {
  id: string;
  kind: BlockKind;
  content: string;
  position: number;
}

export interface CourseLesson {
  id: string;
  title: string;
  position: number;
  kind: LessonKind;
  version: number;
  blocks: readonly CourseBlock[];
}

export interface CourseModule {
  id: string;
  title: string;
  position: number;
  version: number;
  lessons: readonly CourseLesson[];
}

export interface CourseDetail {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  level: CourseLevel | null;
  workloadHours: number | null;
  coverUrl: string | null;
  categorySlug: string | null;
  ownerId: string;
  status: CourseStatus;
  version: number;
  objectives: readonly string[];
  prerequisites: readonly string[];
  tags: readonly CourseTag[];
  modules: readonly CourseModule[];
  scheduledAt: string | null;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
}

export interface Tag {
  id: string;
  slug: string;
  name: string;
}

export interface PageResponse<T> {
  items: readonly T[];
  total: number;
  page: number;
  size: number;
}

export type CatalogSort = 'createdAt' | 'title' | 'workloadHours';

export interface CatalogFilters {
  query?: string;
  category?: string;
  tag?: string;
  level?: CourseLevel;
  sort?: CatalogSort;
  page?: number;
  size?: number;
}

export interface CreateCourseRequest {
  slug: string;
  title: string;
  description?: string;
  level?: CourseLevel;
  workloadHours?: number;
  coverUrl?: string;
  categorySlug?: string;
  tagSlugs?: string[];
  objectives?: string[];
  prerequisiteIds?: string[];
}

export interface UpdateCourseRequest {
  title: string;
  description?: string;
  level?: CourseLevel;
  workloadHours?: number;
  coverUrl?: string;
  categorySlug?: string;
  tagSlugs?: string[];
  objectives?: string[];
  prerequisiteIds?: string[];
  expectedVersion: number;
}

export interface ModuleResponse {
  id: string;
  courseId: string;
  title: string;
  position: number;
  version: number;
}

export interface LessonResponse {
  id: string;
  moduleId: string;
  title: string;
  position: number;
  kind: LessonKind;
  version: number;
}

export interface BlockResponse {
  id: string;
  lessonId: string;
  kind: BlockKind;
  content: string;
  position: number;
}

export interface Collaborator {
  courseId: string;
  userId: string;
  canEdit: boolean;
  canPublish: boolean;
}

export interface AddCollaboratorRequest {
  userId: string;
  canEdit?: boolean;
  canPublish?: boolean;
}

export interface UpdateCollaboratorRequest {
  canEdit?: boolean;
  canPublish?: boolean;
}

export interface ReviewRequest {
  decision: ReviewDecision;
  comment?: string;
}

export interface ReviewResponse {
  id: string;
  courseId: string;
  reviewerId: string;
  decision: ReviewDecision;
  comment: string | null;
  createdAt: string;
}

export interface ScheduleRequest {
  publishAt: string;
}

export interface RevisionResponse {
  id: string;
  courseId: string;
  version: number;
  title: string;
  description: string | null;
  level: CourseLevel | null;
  workloadHours: number | null;
  coverUrl: string | null;
  createdBy: string;
  createdAt: string;
}

export interface DashboardCourseSummary {
  id: string;
  slug: string;
  title: string;
  status: CourseStatus;
}

export interface DashboardResponse {
  draft: number;
  inReview: number;
  approved: number;
  published: number;
  archived: number;
  pendingReviews: number;
  totalEnrollments: number;
  totalCompletions: number;
  recentCourses: readonly DashboardCourseSummary[];
}

export interface MetricsResponse {
  courseId: string;
  enrollments: number;
  activeEnrollments: number;
  completions: number;
  averageProgressPercent: number;
  lessons: number;
  materialsValidated: number;
  materialsQuarantined: number;
}

export interface IndexStatusResponse {
  materialId: string;
  fileName: string;
  status: string;
  indexEligible: boolean;
  indexStatus: string;
}

export interface Material {
  id: string;
  courseId: string;
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  license: string | null;
  indexEligible: boolean;
  status: MaterialStatus;
  createdAt: string;
}

export interface UploadInitiated {
  materialId: string;
  storageKey: string;
  uploadUrl: string;
  expiresAt: string;
}

export interface DownloadResponse {
  downloadUrl: string;
  expiresAt: string;
}

export interface Enrollment {
  userId: string;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  status: EnrollmentStatus;
  enrolledAt: string;
  completedAt: string | null;
  progressPercent: number;
  lastLessonId: string | null;
}

export interface LessonProgress {
  userId: string;
  lessonId: string;
  courseId: string;
  positionSeconds: number;
  completed: boolean;
  updatedAt: string;
}

export interface Note {
  id: string;
  lessonId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

/** Allowlist de MIME do MaterialService do backend (E03). */
export const ALLOWED_UPLOAD_MIME_TYPES: readonly string[] = [
  'application/pdf',
  'video/mp4',
  'video/webm',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/zip',
  'text/plain',
  'text/markdown',
  'application/epub+zip',
];

/** Tamanho de upload do backend (E03): 1–512 MiB. */
export const MAX_UPLOAD_SIZE_BYTES = 512 * 1024 * 1024;
export const MIN_UPLOAD_SIZE_BYTES = 1;

export const LEVEL_LABELS: Record<CourseLevel, string> = {
  BEGINNER: 'Iniciante',
  INTERMEDIATE: 'Intermediário',
  ADVANCED: 'Avançado',
  ALL: 'Todos os níveis',
};

export const STATUS_LABELS: Record<CourseStatus, string> = {
  DRAFT: 'Rascunho',
  IN_REVIEW: 'Em revisão',
  APPROVED: 'Aprovado',
  PUBLISHED: 'Publicado',
  ARCHIVED: 'Arquivado',
};

export const LESSON_KIND_LABELS: Record<LessonKind, string> = {
  TEXT: 'Texto',
  VIDEO: 'Vídeo',
  CODE: 'Código',
};

export const BLOCK_KIND_LABELS: Record<BlockKind, string> = {
  MARKDOWN: 'Markdown',
  CODE: 'Código',
  VIDEO: 'Vídeo',
  TEXT: 'Texto',
};

export const MATERIAL_STATUS_LABELS: Record<MaterialStatus, string> = {
  PENDING_UPLOAD: 'Aguardando upload',
  QUARANTINED: 'Em quarentena',
  VALIDATED: 'Validado',
  REJECTED: 'Rejeitado',
  REVOKED: 'Revogado',
};

export const ENROLLMENT_STATUS_LABELS: Record<EnrollmentStatus, string> = {
  ACTIVE: 'Em andamento',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
};
