import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';

@Component({
  selector: 'app-login-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="login-layout">
      <div class="login-panel" aria-hidden="true">
        <p class="eyebrow">LearningJ</p>
        <p class="panel-title">Aprenda de graça, sem paywall</p>
        <ul>
          <li>Cursos completos e gratuitos</li>
          <li>Certificado ao concluir</li>
          <li>Tutor de IA e comunidade</li>
        </ul>
      </div>
      <div class="card login-card">
        <h1>Entrar na LearningJ</h1>
        <p>
          O acesso é feito pelo provedor de identidade da plataforma. Você será redirecionado para
          entrar com sua conta e voltará para cá já autenticado. Nenhuma senha é digitada ou
          guardada nesta página.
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
      </div>
    </section>
  `,
  styles: `
    .login-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
      gap: 1.5rem;
      max-width: 62rem;
      margin: clamp(1rem, 6vh, 3.5rem) auto;
      align-items: stretch;
    }
    .login-panel {
      padding: clamp(1.75rem, 4vw, 2.75rem);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background:
        radial-gradient(24rem 14rem at 0% 0%, rgb(56 189 248 / 0.3), transparent 65%),
        var(--gradient-hero);
      box-shadow: var(--shadow-lg);
    }
    .panel-title {
      margin: 0 0 1.5rem;
      font-size: clamp(1.9rem, 3.5vw, 2.6rem);
      font-weight: 800;
      line-height: 1.12;
      letter-spacing: -0.02em;
    }
    .login-panel ul {
      display: grid;
      gap: 0.7rem;
      margin: 0;
      padding: 0;
      list-style: none;
      color: var(--color-text-muted);
      font-weight: 600;
    }
    .login-panel li::before {
      content: '✓ ';
      color: var(--color-primary);
      font-weight: 800;
    }
    .login-card {
      padding: clamp(1.5rem, 4vw, 2.5rem);
    }
    .login-card p {
      color: var(--color-text-muted);
    }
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
      margin: 0;
      font-size: 0.94rem;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin: var(--space-5) 0 var(--space-4);
    }
    .actions .btn-primary {
      min-height: 3.1rem;
      padding-inline: 1.6rem;
    }
    @media (max-width: 760px) {
      .login-layout {
        grid-template-columns: 1fr;
      }
      .login-panel {
        padding: 1.5rem;
      }
      .panel-title {
        margin-bottom: 0.75rem;
      }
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
