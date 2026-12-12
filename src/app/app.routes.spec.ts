import type { Route } from '@angular/router';
import { routes } from './app.routes';

/** Todas as rotas com `loadComponent` (lazy loading por feature, W05). */
function lazyRoutes(list: readonly Route[]): Route[] {
  const found: Route[] = [];
  for (const route of list) {
    if (route.loadComponent !== undefined) {
      found.push(route);
    }
    if (route.children !== undefined) {
      found.push(...lazyRoutes(route.children));
    }
  }
  return found;
}

describe('app.routes (lazy loading W05/W10)', () => {
  it('todas as páginas exceto layouts são lazy-loaded e resolvem o componente certo', async () => {
    const lazy = lazyRoutes(routes);
    expect(lazy.length).toBe(45);
    const resolved = await Promise.all(
      lazy.map(async (route) => {
        const component = (await route.loadComponent!()) as unknown as { name: string };
        // O build de teste prefixa as classes com `_`.
        return component.name.replace(/^_/, '');
      }),
    );
    expect(resolved).toEqual(
      expect.arrayContaining([
        'QuizPageComponent',
        'AttemptPageComponent',
        'CertificatesPageComponent',
        'VerifyPageComponent',
        'PathsPageComponent',
        'PathDetailPageComponent',
        'QuizEditorPageComponent',
        'QuizAttemptsPageComponent',
        'GradingPageComponent',
        'CreatorPathsPageComponent',
        'TutorPageComponent',
        'AiPoliciesPageComponent',
        'CourseEditorPageComponent',
        'AiAuthoringPageComponent',
        'ChallengesPageComponent',
        'ChallengeDetailPageComponent',
        'CreatorChallengesPageComponent',
        'NotificationsPageComponent',
        'GamificationPageComponent',
        'AppearancePageComponent',
        'ThemesAdminPageComponent',
        'HomePageComponent',
        'DemoPageComponent',
        'LoginPageComponent',
        'CatalogPageComponent',
        'CourseDetailPageComponent',
        'AppHomePageComponent',
        'ProfilePageComponent',
        'MyCoursesPageComponent',
        'StudyPageComponent',
        'CreatorDashboardPageComponent',
        'CreatorCoursesPageComponent',
        'AccessAdminPageComponent',
      ]),
    );
  });

  it('verificação pública de certificado não exige autenticação', () => {
    const publicRoute = routes
      .find((route) => route.path === '')
      ?.children?.find((child) => child.path === 'certificados/verificar/:code');
    expect(publicRoute).toBeDefined();
    expect(publicRoute?.canActivate).toBeUndefined();
  });

  it('trilhas e avaliações do aluno exigem autenticação', () => {
    const trilhas = routes.find((route) => route.path === 'trilhas');
    expect(trilhas?.canActivate?.length).toBe(1);
    const app = routes.find((route) => route.path === 'app');
    expect(app?.canActivate?.length).toBe(1);
    expect(app?.children?.some((child) => child.path === 'avaliacoes/:quizId')).toBe(true);
    expect(app?.children?.some((child) => child.path === 'tentativas/:attemptId')).toBe(true);
  });
});
