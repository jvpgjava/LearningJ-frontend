import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';

@Component({
  selector: 'app-login-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card login-card">
      <h1>Entrar na LearningJ</h1>
      <p>
        O acesso é feito pelo provedor de identidade da plataforma. Você será redirecionado para
        entrar com sua conta e voltará para cá já autenticado. Nenhuma senha é digitada ou guardada
        nesta página.
      </p>
      @if (session.backendAvailable() === false) {
        <p class="notice notice-warning" role="alert">
          O serviço de autenticação não respondeu. Você pode tentar entrar mesmo assim, mas o
          redirecionamento pode falhar enquanto o serviço estiver indisponível.
        </p>
      }
      <div class="actions">
        <button type="button" class="btn btn-primary" (click)="login()">
          Entrar com a conta LearningJ
        </button>
        <a class="btn btn-secondary" routerLink="/">Voltar para o início</a>
      </div>
      <p class="hint">
        Ainda não tem conta? O cadastro é feito no mesmo fluxo de login do provedor de identidade.
      </p>
    </section>
  `,
  styles: `
    .notice {
      padding: 0.75rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
    }

    .notice-warning {
      background: var(--color-warning-bg);
      color: var(--color-warning);
    }

    .hint {
      color: var(--color-text-muted);
    }

    .login-card {
      max-width: 42rem;
      margin: clamp(1rem, 6vh, 3rem) auto;
      padding: clamp(1.5rem, 4vw, 2.5rem);
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin: var(--space-5) 0 var(--space-4);
    }
  `,
})
export class LoginPageComponent implements OnInit {
  readonly session = inject(SessionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private returnUrl = '/app';

  ngOnInit(): void {
    void this.session.ensureLoaded().then(() => {
      if (this.session.isAuthenticated()) {
        void this.router.navigateByUrl(this.returnUrl);
      }
    });
    const requested = this.route.snapshot.queryParamMap.get('returnUrl');
    if (requested && requested.startsWith('/') && !requested.startsWith('//')) {
      this.returnUrl = requested;
    }
  }

  login(): void {
    this.session.login(this.returnUrl);
  }
}
