import { Routes } from '@angular/router';
import { AppLayoutComponent } from './layouts/app-layout/app-layout.component';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';
import { adminGuard, authGuard } from './core/auth/auth.guard';
import { AccessAdminPageComponent } from './features/admin/access-admin.page';
import { AppHomePageComponent } from './features/app-home/app-home.page';
import { LoginPageComponent } from './features/auth/login.page';
import { DemoPageComponent } from './features/demo/demo.page';
import { HomePageComponent } from './features/home/home.page';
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
