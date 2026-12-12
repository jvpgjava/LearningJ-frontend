import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import {
  ADMIN_PANEL_PERMISSIONS,
  AI_GENERATE_PERMISSION,
  AI_MANAGE_PERMISSION,
  CHALLENGE_MANAGE_PERMISSION,
  CONTENT_MODERATE_PERMISSION,
  THEME_MANAGE_PERMISSION,
} from '../../core/auth/models';
import { CREATOR_STUDIO_PERMISSIONS } from '../../core/auth/creator.guard';
import { SessionService } from '../../core/auth/session.service';
import { ThemeService } from '../../core/theme/theme.service';
import {
  NotificationStateService,
  NotificationsApiService,
} from '../../features/notifications/data-access/notifications-api.service';
import { BrandComponent } from '../../shared/ui/site-chrome/brand.component';
import { SiteFooterComponent } from '../../shared/ui/site-chrome/site-footer.component';
import { ThemeToggleComponent } from '../../shared/ui/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-app-layout',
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
    <div class="app-shell">
      <header class="app-header">
        <div class="header-inner">
          <app-brand />
          <nav aria-label="Navegação da área do aluno">
            <ul>
              <li>
                <a
                  routerLink="/app"
                  routerLinkActive="active"
                  [routerLinkActiveOptions]="{ exact: true }"
                >
                  Área do aluno
                </a>
              </li>
              <li>
                <a routerLink="/app/meus-cursos" routerLinkActive="active">Meus cursos</a>
              </li>
              <li>
                <a routerLink="/trilhas" routerLinkActive="active">Trilhas</a>
              </li>
              <li>
                <a routerLink="/app/desafios" routerLinkActive="active">Code Arena</a>
              </li>
              <li>
                <a routerLink="/app/comunidade" routerLinkActive="active">Comunidade</a>
              </li>
              <li>
                <a routerLink="/artigos" routerLinkActive="active">Artigos</a>
              </li>
            </ul>
          </nav>
          <form class="search-pill header-search" role="search" (submit)="search($event)">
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
            <label class="visually-hidden" for="busca-app">Buscar cursos</label>
            <input
              id="busca-app"
              name="query"
              type="search"
              placeholder="Buscar cursos"
              autocomplete="off"
            />
          </form>
          <a
            class="notifications-link"
            routerLink="/app/notificacoes"
            routerLinkActive="active"
            [attr.aria-label]="
              notificationState.unreadCount() > 0
                ? 'Notificações, ' + notificationState.unreadCount() + ' não lidas'
                : 'Notificações'
            "
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path
                d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9Z"
                stroke-linejoin="round"
              />
              <path d="M10 20a2.2 2.2 0 0 0 4 0" stroke-linecap="round" />
            </svg>
            @if (notificationState.unreadCount() > 0) {
              <span class="unread-badge" aria-hidden="true">
                {{ notificationState.unreadCount() > 99 ? '99+' : notificationState.unreadCount() }}
              </span>
            }
          </a>
          <div class="more-menu" (keydown.escape)="moreOpen.set(false)">
            <button
              type="button"
              class="btn btn-secondary more-button"
              (click)="moreOpen.update((open) => !open)"
              [attr.aria-expanded]="moreOpen()"
              aria-controls="menu-mais"
              aria-haspopup="true"
            >
              Mais <span aria-hidden="true">▾</span>
            </button>
            <div id="menu-mais" class="more-panel" [hidden]="!moreOpen()">
              <ul (click)="moreOpen.set(false)">
                <li>
                  <a routerLink="/app/certificados" routerLinkActive="active">Certificados</a>
                </li>
                <li>
                  <a routerLink="/app/grupos" routerLinkActive="active">Grupos</a>
                </li>
                <li>
                  <a routerLink="/creator/artigos" routerLinkActive="active">Meus artigos</a>
                </li>
                <li>
                  <a routerLink="/app/perfil" routerLinkActive="active">Meu perfil</a>
                </li>
                <li>
                  <a routerLink="/app/notificacoes" routerLinkActive="active">Notificações</a>
                </li>
                <li>
                  <a routerLink="/app/gamificacao" routerLinkActive="active">
                    Progresso e conquistas
                  </a>
                </li>
                <li>
                  <a routerLink="/app/aparencia" routerLinkActive="active">
                    Aparência e preferências
                  </a>
                </li>
                @if (identity.hasAnyPermission(...creatorPermissions)) {
                  <li>
                    <a routerLink="/creator" routerLinkActive="active">Creator Studio</a>
                  </li>
                }
                @if (identity.hasPermission(aiGeneratePermission)) {
                  <li>
                    <a routerLink="/creator/ia" routerLinkActive="active">Autoria com IA</a>
                  </li>
                }
                @if (identity.hasPermission(challengeManagePermission)) {
                  <li>
                    <a routerLink="/creator/desafios" routerLinkActive="active">Meus desafios</a>
                  </li>
                }
                @if (identity.hasAnyPermission(...adminPermissions)) {
                  <li>
                    <a routerLink="/admin/acessos" routerLinkActive="active">Acessos</a>
                  </li>
                }
                @if (identity.hasPermission(contentModeratePermission)) {
                  <li>
                    <a routerLink="/admin/moderacao" routerLinkActive="active">Moderação</a>
                  </li>
                  <li>
                    <a routerLink="/admin/revisao-editorial" routerLinkActive="active">
                      Revisão editorial
                    </a>
                  </li>
                }
                @if (identity.hasPermission(themeManagePermission)) {
                  <li>
                    <a routerLink="/admin/temas" routerLinkActive="active">Temas</a>
                  </li>
                }
                @if (identity.hasPermission(aiManagePermission)) {
                  <li>
                    <a routerLink="/admin/ia" routerLinkActive="active">Políticas de IA</a>
                  </li>
                }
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
                  <button type="button" class="btn btn-ghost logout" (click)="logout()">
                    Sair
                  </button>
                </li>
              </ul>
            </div>
          </div>
          <a
            class="avatar"
            routerLink="/app/perfil"
            [attr.aria-label]="'Meu perfil, ' + displayName()"
          >
            {{ initials() }}
          </a>
          <app-theme-toggle />
        </div>
      </header>
      @if (theme.seasonalBanner(); as banner) {
        <p class="seasonal-banner" role="status">
          Tema sazonal ativo: <strong>{{ banner.name }}</strong> —
          <a routerLink="/app/aparencia">gerenciar em Aparência</a>
        </p>
      }
      <main id="conteudo-principal" class="content" tabindex="-1">
        <router-outlet />
      </main>
      <app-site-footer />
    </div>
  `,
  styles: `
    .app-shell {
      min-height: 100vh;
      background: var(--color-bg);
    }

    .app-header {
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
      padding: 0.45rem 1.5rem;
    }

    .header-search {
      max-width: 17rem;
    }

    .avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: 2.75rem;
      height: 2.75rem;
      border-radius: 50%;
      background: var(--gradient-brand);
      color: var(--color-on-primary);
      font-weight: 800;
      text-decoration: none;
    }

    .notifications-link svg {
      width: 1.25rem;
      height: 1.25rem;
    }

    nav {
      margin-left: auto;
      min-width: 0;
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

    nav a,
    .more-panel a {
      display: block;
      padding: 0.45rem 0.65rem;
      border-radius: var(--radius-pill);
      color: var(--color-text);
      font-weight: 550;
      text-decoration: none;
      white-space: nowrap;
    }

    nav a:hover,
    .more-panel a:hover {
      background: var(--color-surface-raised);
      color: var(--color-primary-hover);
    }

    nav a.active {
      color: var(--color-primary);
      font-weight: 700;
      box-shadow: inset 0 -3px 0 var(--color-primary);
      border-radius: 0;
    }

    .more-panel a.active {
      background: var(--color-surface-hover);
      color: var(--color-primary-hover);
      font-weight: 700;
    }

    .notifications-link {
      position: relative;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.75rem;
      height: 2.75rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-pill);
      background: var(--color-surface-raised);
      color: var(--color-text);
      text-decoration: none;
      font-size: 1.05rem;
    }

    .notifications-link:hover,
    .notifications-link.active {
      border-color: var(--color-primary);
      color: var(--color-primary-hover);
    }

    .unread-badge {
      position: absolute;
      top: -0.35rem;
      right: -0.35rem;
      min-width: 1.25rem;
      padding: 0.05rem 0.3rem;
      border-radius: var(--radius-pill);
      background: var(--color-primary);
      color: var(--color-on-primary);
      font-size: 0.72rem;
      font-weight: 800;
      line-height: 1.3;
      text-align: center;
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

    .more-menu {
      position: relative;
      flex-shrink: 0;
    }

    .more-button {
      min-height: 2.5rem;
      padding: 0.45rem 0.85rem;
    }

    .more-panel {
      position: absolute;
      top: calc(100% + 0.5rem);
      right: 0;
      z-index: 60;
      min-width: 15rem;
      padding: 0.5rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface-raised);
      box-shadow: var(--shadow-lg);
    }

    .more-panel ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .more-panel a {
      border-radius: var(--radius-md);
      padding: 0.6rem 0.85rem;
    }

    .more-panel .logout {
      width: 100%;
      justify-content: flex-start;
      min-height: 2.5rem;
      padding: 0.6rem 0.85rem;
    }

    .content {
      max-width: var(--max-content-width);
      min-height: 60vh;
      margin: 0 auto;
      padding: 2rem 1.5rem 4rem;
    }

    @media (max-width: 1240px) {
      .header-search {
        display: none;
      }
    }

    @media (max-width: 1080px) {
      .header-inner {
        flex-wrap: wrap;
      }

      nav {
        order: 4;
        flex-basis: 100%;
        margin-left: 0;
        overflow-x: auto;
        padding-bottom: 0.25rem;
      }

      .notifications-link {
        position: relative;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 2.5rem;
        height: 2.5rem;
        border: 1px solid var(--color-border-strong);
        border-radius: var(--radius-pill);
        background: var(--color-surface-raised);
        color: var(--color-text);
        text-decoration: none;
        font-size: 1.05rem;
      }

      .notifications-link:hover,
      .notifications-link.active {
        border-color: var(--color-primary);
        color: var(--color-primary-hover);
      }

      .unread-badge {
        position: absolute;
        top: -0.35rem;
        right: -0.35rem;
        min-width: 1.25rem;
        padding: 0.05rem 0.3rem;
        border-radius: var(--radius-pill);
        background: var(--color-primary);
        color: var(--color-on-primary);
        font-size: 0.72rem;
        font-weight: 800;
        line-height: 1.3;
        text-align: center;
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

      .more-menu {
        margin-left: auto;
      }

      .content {
        padding: 1.5rem 1rem 3rem;
      }

      .header-inner {
        padding-inline: 1rem;
      }
    }
  `,
})
export class AppLayoutComponent implements OnInit {
  readonly session = inject(SessionService);
  readonly identity = inject(IdentityApiService);
  readonly moreOpen = signal(false);
  readonly adminPermissions = ADMIN_PANEL_PERMISSIONS;
  readonly aiManagePermission = AI_MANAGE_PERMISSION;
  readonly aiGeneratePermission = AI_GENERATE_PERMISSION;
  readonly challengeManagePermission = CHALLENGE_MANAGE_PERMISSION;
  readonly contentModeratePermission = CONTENT_MODERATE_PERMISSION;
  readonly creatorPermissions = CREATOR_STUDIO_PERMISSIONS;
  readonly themeManagePermission = THEME_MANAGE_PERMISSION;
  readonly theme = inject(ThemeService);
  readonly notificationState = inject(NotificationStateService);
  private readonly notificationsApi = inject(NotificationsApiService);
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
    const query =
      new FormData(event.target as HTMLFormElement).get('query')?.toString().trim() ?? '';
    void this.router.navigate(['/cursos'], { queryParams: query ? { query } : {} });
  }

  ngOnInit(): void {
    if (this.session.isAuthenticated()) {
      if (!this.identity.permissionsLoaded()) {
        void firstValueFrom(this.identity.getMyPermissions()).catch(() => undefined);
      }
      void firstValueFrom(this.notificationsApi.unreadCount()).catch(() => undefined);
    }
  }

  logout(): void {
    this.moreOpen.set(false);
    void this.session.logout();
  }
}
