import { Routes } from '@angular/router';
import { AppLayoutComponent } from './layouts/app-layout/app-layout.component';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';
import { AppHomePageComponent } from './features/app-home/app-home.page';
import { DemoPageComponent } from './features/demo/demo.page';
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
        component: DemoPageComponent,
        title: 'Componentes — LearningJ',
      },
    ],
  },
  {
    path: 'app',
    component: AppLayoutComponent,
    children: [
      {
        path: '',
        component: AppHomePageComponent,
        title: 'Área do aluno — LearningJ',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
