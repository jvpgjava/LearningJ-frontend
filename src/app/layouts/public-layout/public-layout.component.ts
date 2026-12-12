import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';
import { ThemeService } from '../../core/theme/theme.service';
import { ThemeToggleComponent } from '../../shared/ui/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-public-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#conteudo-principal">Pular para o conteúdo principal</a>
    <header class="site-header">
      <div class="header-inner">
        <a class="brand" routerLink="/" aria-label="LearningJ — página inicial"
          >Learning<span class="brand-accent">J</span></a
        >
        <button
          type="button"
          class="btn btn-ghost menu-button"
          (click)="menuOpen.update((open) => !open)"
          [attr.aria-expanded]="menuOpen()"
          aria-controls="navegacao-principal"
          aria-label="Abrir ou fechar o menu de navegação"
        >
          Menu
        </button>
        <nav
          id="navegacao-principal"
          aria-label="Navegação principal"
          [class.nav-open]="menuOpen()"
        >
          <ul>
            <li>
              <a
                routerLink="/"
                routerLinkActive="active"
                [routerLinkActiveOptions]="{ exact: true }"
              >
                Início
              </a>
            </li>
            <li>
              <a routerLink="/cursos" routerLinkActive="active">Cursos</a>
            </li>
            <li>
              <a routerLink="/trilhas" routerLinkActive="active">Trilhas</a>
            </li>
            <li>
              <a routerLink="/artigos" routerLinkActive="active">Artigos</a>
            </li>
            <li>
              <a routerLink="/certificados/verificar" routerLinkActive="active">
                Verificar certificado
              </a>
            </li>
            <li>
              <a routerLink="/componentes" routerLinkActive="active">Componentes</a>
            </li>
            <li>
              <a routerLink="/app" routerLinkActive="active">Área do aluno</a>
            </li>
            @if (session.isAuthenticated()) {
              <li>
                <a routerLink="/app/perfil" routerLinkActive="active">Meu perfil</a>
              </li>
              <li>
                <button type="button" class="btn btn-ghost" (click)="logout()">Sair</button>
              </li>
            } @else {
              <li>
                <a routerLink="/entrar" routerLinkActive="active">Entrar</a>
              </li>
            }
          </ul>
        </nav>
        <app-theme-toggle />
      </div>
    </header>
    @if (theme.seasonalBanner(); as banner) {
      <p class="seasonal-banner" role="status">
        Tema sazonal ativo: <strong>{{ banner.name }}</strong>
      </p>
    }
    <main id="conteudo-principal" class="content" tabindex="-1">
      <router-outlet />
    </main>
    <footer class="site-footer">
      <p>
        LearningJ — plataforma educacional aberta e gratuita: cursos, avaliações, tutor de IA,
        desafios e comunidade, sem paywall.
      </p>
    </footer>
  `,
  styles: `
    .site-header {
      position: sticky;
      top: 0;
      z-index: 50;
      border-bottom: 1px solid var(--color-border);
      background: var(--color-header);
      box-shadow: var(--shadow-md);
    }

    .header-inner {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 0.75rem;
      max-width: var(--max-content-width);
      min-height: var(--header-height);
      margin: 0 auto;
      padding: 0.5rem 1rem;
    }

    .brand {
      flex-shrink: 0;
      font-size: 1.35rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: var(--color-text);
      text-decoration: none;
    }

    .brand-accent {
      color: var(--color-primary);
    }

    nav {
      margin-left: auto;
    }

    nav ul {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 0.15rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    nav a {
      display: block;
      padding: 0.45rem 0.65rem;
      border-radius: var(--radius-pill);
      color: var(--color-text);
      font-weight: 550;
      text-decoration: none;
      white-space: nowrap;
    }

    nav a:hover {
      background: var(--color-surface-raised);
      color: var(--color-primary-hover);
    }

    nav a.active {
      background: var(--color-primary);
      color: var(--color-on-primary);
      font-weight: 700;
    }

    nav .btn-ghost {
      min-height: 2.5rem;
      padding: 0.45rem 0.65rem;
      white-space: nowrap;
    }

    .menu-button {
      display: none;
      margin-left: auto;
    }

    .seasonal-banner {
      margin: 0;
      padding: 0.45rem 1rem;
      border-bottom: 1px solid var(--color-border);
      background: var(--color-surface);
      color: var(--color-text-muted);
      text-align: center;
      font-size: 0.92rem;
    }

    .content {
      max-width: var(--max-content-width);
      min-height: 60vh;
      margin: 0 auto;
      padding: 2rem 1rem 3.5rem;
    }

    .site-footer {
      border-top: 1px solid var(--color-border);
      background: var(--color-header);
      padding: 1.75rem 1rem;
      color: var(--color-text-muted);
      text-align: center;
    }

    .site-footer p {
      max-width: 46rem;
      margin: 0 auto;
    }

    @media (max-width: 1080px) {
      .header-inner {
        flex-wrap: wrap;
      }

      .menu-button {
        display: inline-flex;
      }

      nav {
        display: none;
        flex-basis: 100%;
        order: 3;
        margin-left: 0;
      }

      nav.nav-open {
        display: block;
      }

      nav ul {
        flex-direction: column;
        align-items: stretch;
        padding-bottom: 0.5rem;
      }

      nav a {
        padding: 0.65rem 0.85rem;
      }
    }
  `,
})
export class PublicLayoutComponent {
  readonly session = inject(SessionService);
  readonly theme = inject(ThemeService);
  readonly menuOpen = signal(false);

  logout(): void {
    void this.session.logout();
  }
}
