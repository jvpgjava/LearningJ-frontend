import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';
import { ThemeToggleComponent } from '../../shared/ui/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-public-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#conteudo-principal">Pular para o conteúdo principal</a>
    <header class="site-header">
      <div class="header-inner">
        <a class="brand" routerLink="/" aria-label="LearningJ — página inicial">LearningJ</a>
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
    <main id="conteudo-principal" class="content" tabindex="-1">
      <router-outlet />
    </main>
    <footer class="site-footer">
      <p>LearningJ — plataforma educacional aberta e gratuita. Fundação da interface (W01).</p>
    </footer>
  `,
  styles: `
    .site-header {
      border-bottom: 1px solid var(--color-border);
      background: var(--color-surface-raised);
    }

    .header-inner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 1rem;
      max-width: var(--max-content-width);
      min-height: var(--header-height);
      margin: 0 auto;
      padding: 0.5rem 1rem;
    }

    .brand {
      font-size: 1.25rem;
      font-weight: 800;
      color: var(--color-text);
      text-decoration: none;
    }

    nav {
      margin-left: auto;
    }

    nav ul {
      display: flex;
      gap: 0.25rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    nav a {
      display: block;
      padding: 0.5rem 0.75rem;
      border-radius: var(--radius-md);
      color: var(--color-text);
      text-decoration: none;
    }

    nav a:hover {
      background: var(--color-surface);
    }

    nav a.active {
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 4px;
    }

    .menu-button {
      display: none;
      margin-left: auto;
    }

    .content {
      max-width: var(--max-content-width);
      margin: 0 auto;
      padding: 2rem 1rem 3rem;
    }

    .site-footer {
      border-top: 1px solid var(--color-border);
      padding: 1.5rem 1rem;
      color: var(--color-text-muted);
      text-align: center;
    }

    @media (max-width: 640px) {
      .menu-button {
        display: inline-flex;
      }

      nav {
        display: none;
        flex-basis: 100%;
        margin-left: 0;
      }

      nav.nav-open {
        display: block;
      }

      nav ul {
        flex-direction: column;
      }
    }
  `,
})
export class PublicLayoutComponent {
  readonly session = inject(SessionService);
  readonly menuOpen = signal(false);

  logout(): void {
    void this.session.logout();
  }
}
