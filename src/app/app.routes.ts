import { Routes } from '@angular/router';
import { AppLayoutComponent } from './layouts/app-layout/app-layout.component';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';
import { adminGuard, authGuard, creatorGuard } from './core/auth/auth.guard';
import { AccessAdminPageComponent } from './features/admin/access-admin.page';
import { AppHomePageComponent } from './features/app-home/app-home.page';
import { LoginPageComponent } from './features/auth/login.page';
import { CatalogPageComponent } from './features/catalog/catalog.page';
import { CourseDetailPageComponent } from './features/catalog/course-detail.page';
import { CourseEditorPageComponent } from './features/creator/course-editor.page';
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
        component: CourseEditorPageComponent,
        title: 'Editar curso — LearningJ',
      },
    ],
  },
  {
    path: 'admin',
    component: AppLayoutComponent,
    canActivate: [adminGuard],
    children: [
      {
        path: 'acessos',
        component: AccessAdminPageComponent,
        title: 'Painel de acessos — LearningJ',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
