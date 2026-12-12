import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';
import { ThemeService } from '../../core/theme/theme.service';
import { BrandComponent } from '../../shared/ui/site-chrome/brand.component';
import { SiteFooterComponent } from '../../shared/ui/site-chrome/site-footer.component';
import { ThemeToggleComponent } from '../../shared/ui/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-public-layout',
  imports: [
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    BrandComponent,
    SiteFooterComponent,
    ThemeToggleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#conteudo-principal">Pular para o conteúdo principal</a>
    <header class="site-header">
      <div class="header-inner">
        <app-brand />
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
              <a routerLink="/cursos" routerLinkActive="active">Cursos</a>
            </li>
            <li>
              <a routerLink="/trilhas" routerLinkActive="active">Trilhas</a>
            </li>
            <li>
              <a routerLink="/artigos" routerLinkActive="active">Artigos</a>
            </li>
            <li class="only-menu">
              <a routerLink="/certificados/verificar" routerLinkActive="active">
                Verificar certificado
              </a>
            </li>
            <li class="only-menu">
              <a routerLink="/app" routerLinkActive="active">Área do aluno</a>
            </li>
          </ul>
          <form class="search-pill" role="search" (submit)="search($event)">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.8-3.8" stroke-linecap="round" />
            </svg>
            <label class="visually-hidden" for="busca-cabecalho">Buscar cursos</label>
            <input
              id="busca-cabecalho"
              name="query"
              type="search"
              placeholder="O que você quer aprender?"
              autocomplete="off"
            />
          </form>
        </nav>
        <div class="header-actions">
          <app-theme-toggle />
          @if (session.isAuthenticated()) {
            <a class="btn btn-primary area-link" routerLink="/app">Área do aluno</a>
            <a
              class="avatar"
              routerLink="/app/perfil"
              [attr.aria-label]="'Meu perfil, ' + displayName()"
            >
              {{ initials() }}
            </a>
            <button type="button" class="btn btn-ghost" (click)="logout()">Sair</button>
          } @else {
            <a class="btn btn-ghost login-link" routerLink="/entrar" routerLinkActive="active">
              Entrar
            </a>
            <a class="btn btn-primary" routerLink="/entrar">Começar grátis</a>
          }
        </div>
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
    <app-site-footer />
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
      align-items: center;
      gap: 1rem;
      max-width: var(--max-content-width);
      min-height: var(--header-height);
      margin: 0 auto;
      padding: 0.45rem 1.5rem;
    }
    nav {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex: 1 1 auto;
      min-width: 0;
    }
    nav ul {
      display: flex;
      align-items: center;
      gap: 0.1rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    nav a {
      display: inline-flex;
      align-items: center;
      min-height: 2.75rem;
      padding: 0.45rem 0.7rem;
      border-radius: var(--radius-pill);
      color: var(--color-text);
      font-weight: 600;
      text-decoration: none;
      white-space: nowrap;
    }
    nav a:hover {
      background: var(--color-surface-raised);
      color: var(--color-primary-hover);
    }
    nav a.active {
      color: var(--color-primary);
      box-shadow: inset 0 -3px 0 var(--color-primary);
      border-radius: 0;
    }
    .only-menu {
      display: none;
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      flex-shrink: 0;
    }
    .header-actions .btn {
      min-height: 2.75rem;
      white-space: nowrap;
    }
    .avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.75rem;
      height: 2.75rem;
      border-radius: 50%;
      background: var(--gradient-brand);
      color: var(--color-on-primary);
      font-weight: 800;
      text-decoration: none;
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
      padding: 2rem 1.5rem 4rem;
    }
    @media (max-width: 1120px) {
      .area-link {
        display: none;
      }
    }
    @media (max-width: 900px) {
      .header-inner {
        flex-wrap: wrap;
        padding-inline: 1rem;
      }
      .menu-button {
        display: inline-flex;
      }
      .header-actions {
        order: 2;
      }
      nav {
        display: none;
        order: 3;
        flex-basis: 100%;
        flex-direction: column;
        align-items: stretch;
        gap: 0.5rem;
        padding-bottom: 0.75rem;
      }
      nav.nav-open {
        display: flex;
      }
      nav ul {
        flex-direction: column;
        align-items: stretch;
      }
      .only-menu {
        display: block;
      }
      .content {
        padding: 1.5rem 1rem 3rem;
      }
    }
    @media (max-width: 560px) {
      .login-link {
        display: none;
      }
    }
  `,
})
export class PublicLayoutComponent {
  readonly session = inject(SessionService);
  readonly theme = inject(ThemeService);
  readonly menuOpen = signal(false);
  private readonly router = inject(Router);

  readonly displayName = computed(() => this.session.user()?.displayName ?? 'aluno');
  readonly initials = computed(() =>
    this.displayName()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join(''),
  );

  search(event: SubmitEvent): void {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const query = new FormData(form).get('query')?.toString().trim() ?? '';
    this.menuOpen.set(false);
    void this.router.navigate(['/cursos'], { queryParams: query ? { query } : {} });
  }

  logout(): void {
    void this.session.logout();
  }
}
