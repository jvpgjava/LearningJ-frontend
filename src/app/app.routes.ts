import { Routes } from '@angular/router';
import { AppLayoutComponent } from './layouts/app-layout/app-layout.component';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';
import {
  adminGuard,
  aiGenerateGuard,
  aiPolicyGuard,
  authGuard,
  challengeManageGuard,
  creatorGuard,
  moderationGuard,
  themeManageGuard,
} from './core/auth/auth.guard';
import { HomePageComponent } from './features/home/home.page';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      {
        path: '',
        component: HomePageComponent,
        title: 'LearningJ — Plataforma educacional aberta',
      },
      {
        path: 'componentes',
        loadComponent: () => import('./features/demo/demo.page').then((m) => m.DemoPageComponent),
        title: 'Componentes — LearningJ',
      },
      {
        path: 'entrar',
        loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPageComponent),
        title: 'Entrar — LearningJ',
      },
      {
        path: 'cursos',
        loadComponent: () =>
          import('./features/catalog/catalog.page').then((m) => m.CatalogPageComponent),
        title: 'Cursos — LearningJ',
      },
      {
        path: 'cursos/:slug',
        loadComponent: () =>
          import('./features/catalog/course-detail.page').then((m) => m.CourseDetailPageComponent),
        title: 'Curso — LearningJ',
      },
      {
        path: 'certificados/verificar',
        loadComponent: () =>
          import('./features/certificates/verify.page').then((m) => m.VerifyPageComponent),
        title: 'Verificar certificado — LearningJ',
      },
      {
        path: 'artigos',
        loadComponent: () =>
          import('./features/blog/articles.page').then((m) => m.ArticlesPageComponent),
        title: 'Artigos — LearningJ',
      },
      {
        path: 'artigos/:slug',
        loadComponent: () =>
          import('./features/blog/article.page').then((m) => m.ArticlePageComponent),
        title: 'Artigo — LearningJ',
      },
      {
        path: 'usuarios/:userId',
        loadComponent: () =>
          import('./features/community/public-profile.page').then(
            (m) => m.PublicProfilePageComponent,
          ),
        title: 'Perfil público — LearningJ',
      },
      {
        path: 'certificados/verificar/:code',
        loadComponent: () =>
          import('./features/certificates/verify.page').then((m) => m.VerifyPageComponent),
        title: 'Verificar certificado — LearningJ',
      },
    ],
  },
  {
    path: 'app',
    component: AppLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/app-home/app-home.page').then((m) => m.AppHomePageComponent),
        title: 'Área do aluno — LearningJ',
      },
      {
        path: 'perfil',
        loadComponent: () =>
          import('./features/profile/profile.page').then((m) => m.ProfilePageComponent),
        title: 'Meu perfil — LearningJ',
      },
      {
        path: 'meus-cursos',
        loadComponent: () =>
          import('./features/learning/my-courses.page').then((m) => m.MyCoursesPageComponent),
        title: 'Meus cursos — LearningJ',
      },
      {
        path: 'estudar/:curso/:aula',
        loadComponent: () =>
          import('./features/learning/study.page').then((m) => m.StudyPageComponent),
        title: 'Estudar — LearningJ',
      },
      {
        path: 'avaliacoes/:quizId',
        loadComponent: () =>
          import('./features/assessment/quiz.page').then((m) => m.QuizPageComponent),
        title: 'Avaliação — LearningJ',
      },
      {
        path: 'tentativas/:attemptId',
        canActivate: [creatorGuard],
        loadComponent: () =>
          import('./features/assessment/attempt.page').then((m) => m.AttemptPageComponent),
        title: 'Tentativa — LearningJ',
      },
      {
        path: 'certificados',
        loadComponent: () =>
          import('./features/certificates/certificates.page').then(
            (m) => m.CertificatesPageComponent,
          ),
        title: 'Meus certificados — LearningJ',
      },
      {
        path: 'desafios',
        loadComponent: () =>
          import('./features/challenges/arena/challenges.page').then(
            (m) => m.ChallengesPageComponent,
          ),
        title: 'Code Arena — LearningJ',
      },
      {
        path: 'desafios/:challengeId',
        loadComponent: () =>
          import('./features/challenges/arena/challenge-detail.page').then(
            (m) => m.ChallengeDetailPageComponent,
          ),
        title: 'Desafio — LearningJ',
      },
      {
        path: 'comunidade',
        loadComponent: () =>
          import('./features/community/feed.page').then((m) => m.FeedPageComponent),
        title: 'Comunidade — LearningJ',
      },
      {
        path: 'grupos',
        loadComponent: () =>
          import('./features/groups/groups.page').then((m) => m.GroupsPageComponent),
        title: 'Grupos de estudo — LearningJ',
      },
      {
        path: 'grupos/:groupId',
        loadComponent: () =>
          import('./features/groups/group-detail.page').then((m) => m.GroupDetailPageComponent),
        title: 'Grupo de estudo — LearningJ',
      },
      {
        path: 'topicos/:topicId',
        loadComponent: () =>
          import('./features/groups/topic.page').then((m) => m.TopicPageComponent),
        title: 'Tópico — LearningJ',
      },
      {
        path: 'moderacao',
        loadComponent: () =>
          import('./features/moderation/my-moderation.page').then(
            (m) => m.MyModerationPageComponent,
          ),
        title: 'Minhas denúncias e recursos — LearningJ',
      },
      {
        path: 'notificacoes',
        loadComponent: () =>
          import('./features/notifications/notifications.page').then(
            (m) => m.NotificationsPageComponent,
          ),
        title: 'Notificações — LearningJ',
      },
      {
        path: 'gamificacao',
        loadComponent: () =>
          import('./features/gamification/gamification.page').then(
            (m) => m.GamificationPageComponent,
          ),
        title: 'Progresso e conquistas — LearningJ',
      },
      {
        path: 'aparencia',
        loadComponent: () =>
          import('./features/appearance/appearance.page').then((m) => m.AppearancePageComponent),
        title: 'Aparência e preferências — LearningJ',
      },
      {
        path: 'tutor/:courseId',
        loadComponent: () => import('./features/ai/tutor.page').then((m) => m.TutorPageComponent),
        title: 'Tutor — LearningJ',
      },
    ],
  },
  {
    path: 'trilhas',
    component: AppLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/paths/paths.page').then((m) => m.PathsPageComponent),
        title: 'Trilhas — LearningJ',
      },
      {
        path: ':pathId',
        loadComponent: () =>
          import('./features/paths/path-detail.page').then((m) => m.PathDetailPageComponent),
        title: 'Trilha — LearningJ',
      },
    ],
  },
  {
    path: 'creator',
    component: AppLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/creator/creator-dashboard.page').then(
            (m) => m.CreatorDashboardPageComponent,
          ),
        canActivate: [creatorGuard],
        title: 'Creator Studio — LearningJ',
      },
      {
        path: 'cursos',
        loadComponent: () =>
          import('./features/creator/creator-courses.page').then(
            (m) => m.CreatorCoursesPageComponent,
          ),
        canActivate: [creatorGuard],
        title: 'Meus cursos — LearningJ',
      },
      {
        path: 'cursos/:id',
        canActivate: [creatorGuard],
        loadComponent: () =>
          import('./features/creator/course-editor.page').then((m) => m.CourseEditorPageComponent),
        title: 'Editar curso — LearningJ',
      },
      {
        path: 'cursos/:courseId/avaliacoes',
        canActivate: [creatorGuard],
        loadComponent: () =>
          import('./features/assessment/quiz-editor.page').then((m) => m.QuizEditorPageComponent),
        title: 'Avaliações do curso — LearningJ',
      },
      {
        path: 'quizzes/:quizId/tentativas',
        canActivate: [creatorGuard],
        loadComponent: () =>
          import('./features/assessment/quiz-attempts.page').then(
            (m) => m.QuizAttemptsPageComponent,
          ),
        title: 'Tentativas do quiz — LearningJ',
      },
      {
        path: 'tentativas/:attemptId',
        canActivate: [creatorGuard],
        loadComponent: () =>
          import('./features/assessment/grading.page').then((m) => m.GradingPageComponent),
        title: 'Correção da tentativa — LearningJ',
      },
      {
        path: 'trilhas',
        canActivate: [creatorGuard],
        loadComponent: () =>
          import('./features/paths/creator-paths.page').then((m) => m.CreatorPathsPageComponent),
        title: 'Minhas trilhas — LearningJ',
      },
      {
        path: 'artigos',
        loadComponent: () =>
          import('./features/blog/creator-articles.page').then(
            (m) => m.CreatorArticlesPageComponent,
          ),
        title: 'Meus artigos — LearningJ',
      },
      {
        path: 'ia',
        canActivate: [aiGenerateGuard],
        loadComponent: () =>
          import('./features/ai/authoring/ai-authoring.page').then(
            (m) => m.AiAuthoringPageComponent,
          ),
        title: 'Autoria com IA — LearningJ',
      },
      {
        path: 'desafios',
        canActivate: [challengeManageGuard],
        loadComponent: () =>
          import('./features/challenges/manage/creator-challenges.page').then(
            (m) => m.CreatorChallengesPageComponent,
          ),
        title: 'Meus desafios — LearningJ',
      },
    ],
  },
  {
    path: 'admin',
    component: AppLayoutComponent,
    children: [
      {
        path: 'acessos',
        loadComponent: () =>
          import('./features/admin/access-admin.page').then((m) => m.AccessAdminPageComponent),
        canActivate: [adminGuard],
        title: 'Painel de acessos — LearningJ',
      },
      {
        path: 'moderacao',
        loadComponent: () =>
          import('./features/moderation/moderation.page').then((m) => m.ModerationPageComponent),
        canActivate: [moderationGuard],
        title: 'Moderação de conteúdo — LearningJ',
      },
      {
        path: 'revisao-editorial',
        loadComponent: () =>
          import('./features/blog/review-queue.page').then((m) => m.ReviewQueuePageComponent),
        canActivate: [moderationGuard],
        title: 'Revisão editorial — LearningJ',
      },
      {
        path: 'ia',
        loadComponent: () =>
          import('./features/admin/ai-policies.page').then((m) => m.AiPoliciesPageComponent),
        canActivate: [aiPolicyGuard],
        title: 'Políticas de IA — LearningJ',
      },
      {
        path: 'temas',
        loadComponent: () =>
          import('./features/themes/admin/themes-admin.page').then(
            (m) => m.ThemesAdminPageComponent,
          ),
        canActivate: [themeManageGuard],
        title: 'Temas da plataforma — LearningJ',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
