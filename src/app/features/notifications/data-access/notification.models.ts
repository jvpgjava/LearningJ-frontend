export type NotificationCategory =
  | 'SYSTEM'
  | 'SOCIAL'
  | 'FORUM'
  | 'BLOG'
  | 'MODERATION'
  | 'LEARNING'
  | 'GAMIFICATION'
  | 'REMINDERS';

export type DigestFrequency = 'NONE' | 'DAILY' | 'WEEKLY';

export interface AppNotification {
  id: string;
  type: string;
  category: NotificationCategory;
  actorId: string | null;
  targetType: string | null;
  targetId: string | null;
  title: string;
  body: string;
  aggregateCount: number;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPage {
  items: readonly AppNotification[];
  nextCursor: string | null;
  unreadCount: number;
}

export interface NotificationCategoryPreference {
  category: NotificationCategory;
  inAppEnabled: boolean;
  emailEnabled: boolean;
}

export interface NotificationPreference {
  emailEnabled: boolean;
  digestFrequency: DigestFrequency;
  timezone: string;
  categories: readonly NotificationCategoryPreference[];
}

export const NOTIFICATION_CATEGORIES: readonly NotificationCategory[] = [
  'SYSTEM',
  'SOCIAL',
  'FORUM',
  'BLOG',
  'MODERATION',
  'LEARNING',
  'GAMIFICATION',
  'REMINDERS',
];

export const CATEGORY_LABELS: Readonly<Record<NotificationCategory, string>> = {
  SYSTEM: 'Sistema',
  SOCIAL: 'Social',
  FORUM: 'Fórum e grupos',
  BLOG: 'Blog',
  MODERATION: 'Moderação',
  LEARNING: 'Aprendizagem',
  GAMIFICATION: 'Gamificação',
  REMINDERS: 'Lembretes',
};

/** Categorias sempre ativas no app (servidor força; UI apenas reflete). */
export const FORCED_CATEGORIES: ReadonlySet<NotificationCategory> = new Set([
  'SYSTEM',
  'MODERATION',
]);
