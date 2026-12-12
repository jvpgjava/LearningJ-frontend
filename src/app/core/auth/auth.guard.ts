import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from './identity-api.service';
import { ADMIN_PANEL_PERMISSIONS, AI_MANAGE_PERMISSION } from './models';
import { SessionService } from './session.service';
import { ToastService } from '../toast/toast.service';

export { creatorGuard } from './creator.guard';

/**
 * Guards de UX apenas: nunca substituem a autorização do backend, que nega
 * 401/403 em cada requisição sem permissão.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  await session.ensureLoaded();
  if (session.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/entrar'], { queryParams: { returnUrl: state.url } });
};

export const adminGuard: CanActivateFn = async () => {
  const session = inject(SessionService);
  const identity = inject(IdentityApiService);
  const router = inject(Router);
  const toast = inject(ToastService);
  await session.ensureLoaded();
  if (!session.isAuthenticated()) {
    return router.createUrlTree(['/entrar'], { queryParams: { returnUrl: '/admin/acessos' } });
  }
  if (!identity.permissionsLoaded()) {
    try {
      await firstValueFrom(identity.getMyPermissions());
    } catch {
      toast.error('Não foi possível verificar suas permissões. Tente novamente.');
      return router.createUrlTree(['/app']);
    }
  }
  if (identity.hasAnyPermission(...ADMIN_PANEL_PERMISSIONS)) {
    return true;
  }
  toast.error('Você não tem permissão para acessar o painel de acessos.');
  return router.createUrlTree(['/app']);
};

export const aiPolicyGuard: CanActivateFn = async () => {
  const session = inject(SessionService);
  const identity = inject(IdentityApiService);
  const router = inject(Router);
  const toast = inject(ToastService);
  await session.ensureLoaded();
  if (!session.isAuthenticated()) {
    return router.createUrlTree(['/entrar'], { queryParams: { returnUrl: '/admin/ia' } });
  }
  if (!identity.permissionsLoaded()) {
    try {
      await firstValueFrom(identity.getMyPermissions());
    } catch {
      toast.error('Não foi possível verificar suas permissões. Tente novamente.');
      return router.createUrlTree(['/app']);
    }
  }
  if (identity.hasPermission(AI_MANAGE_PERMISSION)) {
    return true;
  }
  toast.error('Você não tem permissão para gerenciar políticas de IA.');
  return router.createUrlTree(['/app']);
};
