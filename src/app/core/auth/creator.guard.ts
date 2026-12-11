import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import { SessionService } from '../../core/auth/session.service';
import { ToastService } from '../../core/toast/toast.service';

/**
 * Permissões reais do backend que liberam o Creator Studio (UX apenas; a
 * autorização real é do backend em cada requisição). Criar exige
 * `course:create` (GLOBAL); revisar exige `creator:review` (GLOBAL);
 * colaborar vale por concessão `course:edit`/`course:publish` com escopo
 * COURSE (entra na lista efetiva de permissões).
 */
export const CREATOR_STUDIO_PERMISSIONS: readonly string[] = [
  'course:create',
  'creator:review',
  'course:edit',
  'course:publish',
];

export const creatorGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const identity = inject(IdentityApiService);
  const router = inject(Router);
  const toast = inject(ToastService);
  await session.ensureLoaded();
  if (!session.isAuthenticated()) {
    return router.createUrlTree(['/entrar'], { queryParams: { returnUrl: state.url } });
  }
  if (!identity.permissionsLoaded()) {
    try {
      await firstValueFrom(identity.getMyPermissions());
    } catch {
      toast.error('Não foi possível verificar suas permissões. Tente novamente.');
      return router.createUrlTree(['/app']);
    }
  }
  if (identity.hasAnyPermission(...CREATOR_STUDIO_PERMISSIONS)) {
    return true;
  }
  toast.error(
    'Você ainda não pode criar cursos. Peça o papel de professor, pesquisador ou autor em seu perfil.',
  );
  return router.createUrlTree(['/app/perfil']);
};
