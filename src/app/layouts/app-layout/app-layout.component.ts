import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import {
  ADMIN_PANEL_PERMISSIONS,
  AI_GENERATE_PERMISSION,
  AI_MANAGE_PERMISSION,
  CHALLENGE_MANAGE_PERMISSION,
  CONTENT_MODERATE_PERMISSION,
} from '../../core/auth/models';
import { CREATOR_STUDIO_PERMISSIONS } from '../../core/auth/creator.guard';
import { SessionService } from '../../core/auth/session.service';
import { ThemeToggleComponent } from '../../shared/ui/theme-toggle/theme-toggle.component';

@Component({
  selector: 'app-app-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#conteudo-principal">Pular para o conteúdo principal</a>
    <div class="app-shell">
      <header class="app-header">
        <a class="brand" routerLink="/" aria-label="LearningJ — página inicial">LearningJ</a>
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
              <a routerLink="/app/certificados" routerLinkActive="active">Certificados</a>
            </li>
            <li>
              <a routerLink="/app/comunidade" routerLinkActive="active">Comunidade</a>
            </li>
            <li>
              <a routerLink="/app/grupos" routerLinkActive="active">Grupos</a>
            </li>
            <li>
              <a routerLink="/artigos" routerLinkActive="active">Artigos</a>
            </li>
            <li>
              <a routerLink="/creator/artigos" routerLinkActive="active">Meus artigos</a>
            </li>
            <li>
              <a routerLink="/app/perfil" routerLinkActive="active">Meu perfil</a>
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
              <button type="button" class="btn btn-ghost" (click)="logout()">Sair</button>
            </li>
          </ul>
        </nav>
        <app-theme-toggle />
      </header>
      <main id="conteudo-principal" class="content" tabindex="-1">
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    .app-shell {
      min-height: 100vh;
      background: var(--color-surface);
    }

    .app-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 1rem;
      padding: 0.5rem 1rem;
      border-bottom: 1px solid var(--color-border);
      background: var(--color-surface-raised);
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

    .content {
      max-width: var(--max-content-width);
      margin: 0 auto;
      padding: 2rem 1rem 3rem;
    }
  `,
})
export class AppLayoutComponent implements OnInit {
  readonly session = inject(SessionService);
  readonly identity = inject(IdentityApiService);
  readonly adminPermissions = ADMIN_PANEL_PERMISSIONS;
  readonly aiManagePermission = AI_MANAGE_PERMISSION;
  readonly aiGeneratePermission = AI_GENERATE_PERMISSION;
  readonly challengeManagePermission = CHALLENGE_MANAGE_PERMISSION;
  readonly contentModeratePermission = CONTENT_MODERATE_PERMISSION;
  readonly creatorPermissions = CREATOR_STUDIO_PERMISSIONS;

  ngOnInit(): void {
    if (this.session.isAuthenticated() && !this.identity.permissionsLoaded()) {
      void firstValueFrom(this.identity.getMyPermissions()).catch(() => undefined);
    }
  }

  logout(): void {
    void this.session.logout();
  }
}
