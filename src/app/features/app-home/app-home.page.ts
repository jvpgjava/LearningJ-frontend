import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';

@Component({
  selector: 'app-app-home-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="welcome">
      <p class="eyebrow">Área do aluno</p>
      <h1>{{ greeting() }}</h1>
      <p class="lead">
        Acompanhe seus cursos, retome de onde parou e continue aprendendo — tudo gratuito.
      </p>
      <div class="actions">
        <a class="btn btn-primary" routerLink="/app/meus-cursos">Meus cursos</a>
        <a class="btn btn-secondary" routerLink="/cursos">Explorar o catálogo</a>
        <a class="btn btn-secondary" routerLink="/app/perfil">Meu perfil</a>
      </div>
    </section>

    <div class="section-head">
      <div>
        <h2>Continue aprendendo</h2>
        <p>Atalhos para tudo o que a plataforma oferece.</p>
      </div>
    </div>
    <ul class="shortcut-grid">
      <li>
        <a class="shortcut" routerLink="/app/meus-cursos">
          <strong>Meus cursos</strong>
          <span>Progresso, aulas e materiais dos cursos em que você está matriculado.</span>
        </a>
      </li>
      <li>
        <a class="shortcut" routerLink="/trilhas">
          <strong>Trilhas</strong>
          <span>Sequências guiadas de cursos até um projeto completo.</span>
        </a>
      </li>
      <li>
        <a class="shortcut" routerLink="/app/desafios">
          <strong>Code Arena</strong>
          <span>Desafios de programação com correção automática.</span>
        </a>
      </li>
      <li>
        <a class="shortcut" routerLink="/app/comunidade">
          <strong>Comunidade</strong>
          <span>Feed, grupos de estudo e pessoas aprendendo junto.</span>
        </a>
      </li>
      <li>
        <a class="shortcut" routerLink="/artigos">
          <strong>Artigos</strong>
          <span>Blog da comunidade: tutoriais, pesquisas e relatos.</span>
        </a>
      </li>
      <li>
        <a class="shortcut" routerLink="/app/certificados">
          <strong>Certificados</strong>
          <span>Seus certificados e códigos públicos de verificação.</span>
        </a>
      </li>
    </ul>
  `,
  styles: `
    .welcome {
      padding: clamp(1.75rem, 4vw, 2.75rem);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background:
        radial-gradient(30rem 16rem at 100% 0%, rgb(56 189 248 / 0.25), transparent 65%),
        var(--gradient-hero);
      box-shadow: var(--shadow-md);
    }
    .welcome h1 {
      margin-bottom: 0.6rem;
    }
    .welcome .lead {
      max-width: 38rem;
      margin: 0;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-top: 1.5rem;
    }
    .shortcut-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(17.5rem, 100%), 1fr));
      gap: 1rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .shortcut {
      display: block;
      height: 100%;
      padding: 1.35rem;
      border: 1px solid var(--color-border);
      border-top: 4px solid var(--color-primary);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      color: var(--color-text);
      text-decoration: none;
      transition:
        transform var(--motion-duration) var(--motion-easing),
        box-shadow var(--motion-duration) var(--motion-easing);
    }
    .shortcut:hover {
      transform: translateY(-3px);
      box-shadow: var(--shadow-lg);
    }
    .shortcut strong {
      display: block;
      margin-bottom: 0.4rem;
      font-size: 1.15rem;
    }
    .shortcut span {
      color: var(--color-text-muted);
      font-size: 0.94rem;
      line-height: 1.5;
    }
  `,
})
export class AppHomePageComponent {
  private readonly session = inject(SessionService);

  readonly greeting = computed(() => {
    const name = this.session.user()?.displayName?.split(/\s+/)[0];
    return name ? `Olá, ${name}!` : 'Área do aluno';
  });
}
