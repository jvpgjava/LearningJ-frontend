export interface Achievement {
  code: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface GamificationSummary {
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  currentStreakDays: number;
  longestStreakDays: number;
  lastActivityDate: string | null;
  timezone: string;
  leaderboardOptIn: boolean;
  shareAchievementsOptIn: boolean;
  achievements: readonly Achievement[];
}

export type GoalMetric =
  | 'XP'
  | 'COURSES_COMPLETED'
  | 'ARTICLES_PUBLISHED'
  | 'ACCEPTED_REPLIES'
  | 'STREAK_DAYS';

export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export interface StudyGoal {
  id: string;
  title: string;
  metric: GoalMetric;
  targetValue: number;
  progressValue: number;
  targetDate: string | null;
  status: GoalStatus;
  completed: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface GoalCreateRequest {
  title: string;
  metric: GoalMetric;
  targetValue: number;
  targetDate: string | null;
}

export interface GoalUpdateRequest {
  title: string | null;
  targetValue: number;
  targetDate: string | null;
}

export interface GamificationPreference {
  timezone: string;
  leaderboardOptIn: boolean;
  shareAchievementsOptIn: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  xp: number;
  level: number;
}

export const GOAL_METRICS: readonly GoalMetric[] = [
  'XP',
  'COURSES_COMPLETED',
  'ARTICLES_PUBLISHED',
  'ACCEPTED_REPLIES',
  'STREAK_DAYS',
];

export const GOAL_METRIC_LABELS: Readonly<Record<GoalMetric, string>> = {
  XP: 'XP ganho',
  COURSES_COMPLETED: 'Cursos concluídos',
  ARTICLES_PUBLISHED: 'Artigos publicados',
  ACCEPTED_REPLIES: 'Respostas aceitas',
  STREAK_DAYS: 'Dias de sequência',
};

export const GOAL_STATUS_LABELS: Readonly<Record<GoalStatus, string>> = {
  ACTIVE: 'Ativa',
  COMPLETED: 'Concluída',
  CANCELLED: 'Cancelada',
};
