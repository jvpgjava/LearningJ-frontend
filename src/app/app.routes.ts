import { Routes } from '@angular/router';
import { AppLayoutComponent } from './layouts/app-layout/app-layout.component';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';
import { adminGuard, aiPolicyGuard, authGuard, creatorGuard } from './core/auth/auth.guard';
import { AccessAdminPageComponent } from './features/admin/access-admin.page';
import { AppHomePageComponent } from './features/app-home/app-home.page';
import { LoginPageComponent } from './features/auth/login.page';
import { CatalogPageComponent } from './features/catalog/catalog.page';
import { CourseDetailPageComponent } from './features/catalog/course-detail.page';
import { CreatorCoursesPageComponent } from './features/creator/creator-courses.page';
import { CreatorDashboardPageComponent } from './features/creator/creator-dashboard.page';
import { DemoPageComponent } from './features/demo/demo.page';
import { HomePageComponent } from './features/home/home.page';
import { MyCoursesPageComponent } from './features/learning/my-courses.page';
import { StudyPageComponent } from './features/learning/study.page';
import { ProfilePageComponent } from './features/profile/profile.page';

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
        component: DemoPageComponent,
        title: 'Componentes — LearningJ',
      },
      {
        path: 'entrar',
        component: LoginPageComponent,
        title: 'Entrar — LearningJ',
      },
      {
        path: 'cursos',
        component: CatalogPageComponent,
        title: 'Cursos — LearningJ',
      },
      {
        path: 'cursos/:slug',
        component: CourseDetailPageComponent,
        title: 'Curso — LearningJ',
      },
      {
        path: 'certificados/verificar',
        loadComponent: () =>
          import('./features/certificates/verify.page').then((m) => m.VerifyPageComponent),
        title: 'Verificar certificado — LearningJ',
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
        component: AppHomePageComponent,
        title: 'Área do aluno — LearningJ',
      },
      {
        path: 'perfil',
        component: ProfilePageComponent,
        title: 'Meu perfil — LearningJ',
      },
      {
        path: 'meus-cursos',
        component: MyCoursesPageComponent,
        title: 'Meus cursos — LearningJ',
      },
      {
        path: 'estudar/:curso/:aula',
        component: StudyPageComponent,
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
    canActivate: [creatorGuard],
    children: [
      {
        path: '',
        component: CreatorDashboardPageComponent,
        title: 'Creator Studio — LearningJ',
      },
      {
        path: 'cursos',
        component: CreatorCoursesPageComponent,
        title: 'Meus cursos — LearningJ',
      },
      {
        path: 'cursos/:id',
        loadComponent: () =>
          import('./features/creator/course-editor.page').then((m) => m.CourseEditorPageComponent),
        title: 'Editar curso — LearningJ',
      },
      {
        path: 'cursos/:courseId/avaliacoes',
        loadComponent: () =>
          import('./features/assessment/quiz-editor.page').then((m) => m.QuizEditorPageComponent),
        title: 'Avaliações do curso — LearningJ',
      },
      {
        path: 'quizzes/:quizId/tentativas',
        loadComponent: () =>
          import('./features/assessment/quiz-attempts.page').then(
            (m) => m.QuizAttemptsPageComponent,
          ),
        title: 'Tentativas do quiz — LearningJ',
      },
      {
        path: 'tentativas/:attemptId',
        loadComponent: () =>
          import('./features/assessment/grading.page').then((m) => m.GradingPageComponent),
        title: 'Correção da tentativa — LearningJ',
      },
      {
        path: 'trilhas',
        loadComponent: () =>
          import('./features/paths/creator-paths.page').then((m) => m.CreatorPathsPageComponent),
        title: 'Minhas trilhas — LearningJ',
      },
    ],
  },
  {
    path: 'admin',
    component: AppLayoutComponent,
    children: [
      {
        path: 'acessos',
        component: AccessAdminPageComponent,
        canActivate: [adminGuard],
        title: 'Painel de acessos — LearningJ',
      },
      {
        path: 'ia',
        loadComponent: () =>
          import('./features/admin/ai-policies.page').then((m) => m.AiPoliciesPageComponent),
        canActivate: [aiPolicyGuard],
        title: 'Políticas de IA — LearningJ',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
