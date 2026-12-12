import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandComponent } from './brand.component';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink, BrandComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="site-footer">
      <div class="footer-inner">
        <div class="brand-col">
          <app-brand />
          <p>
            Plataforma educacional aberta e gratuita: cursos, avaliações, tutor de IA, desafios e
            comunidade, sem paywall.
          </p>
          <p class="tagline">Conectando ideias, transformando vidas.</p>
        </div>
        <nav aria-label="Aprenda na LearningJ">
          <h2>Aprenda</h2>
          <ul>
            <li><a routerLink="/cursos">Cursos</a></li>
            <li><a routerLink="/trilhas">Trilhas de aprendizagem</a></li>
            <li><a routerLink="/artigos">Artigos</a></li>
            <li><a routerLink="/app/desafios">Code Arena</a></li>
          </ul>
        </nav>
        <nav aria-label="Plataforma LearningJ">
          <h2>Plataforma</h2>
          <ul>
            <li><a routerLink="/app">Área do aluno</a></li>
            <li><a routerLink="/app/comunidade">Comunidade</a></li>
            <li><a routerLink="/certificados/verificar">Verificar certificado</a></li>
            <li><a routerLink="/componentes">Componentes da interface</a></li>
          </ul>
        </nav>
        <nav aria-label="Sua conta na LearningJ">
          <h2>Sua conta</h2>
          <ul>
            <li><a routerLink="/entrar">Entrar</a></li>
            <li><a routerLink="/app/meus-cursos">Meus cursos</a></li>
            <li><a routerLink="/app/certificados">Meus certificados</a></li>
            <li><a routerLink="/app/perfil">Meu perfil</a></li>
          </ul>
        </nav>
      </div>
      <div class="footer-bottom">
        <p>© {{ year }} LearningJ — conhecimento aberto para estudantes, professores e autores.</p>
        <p>Todos os cursos são gratuitos. Sem paywall, sem pegadinha.</p>
      </div>
    </footer>
  `,
  styles: `
    .site-footer {
      border-top: 1px solid var(--color-border);
      background: var(--color-header);
      color: var(--color-text-muted);
    }
    .footer-inner {
      display: grid;
      grid-template-columns: minmax(16rem, 1.6fr) repeat(3, minmax(10rem, 1fr));
      gap: 2.5rem;
      max-width: var(--max-content-width);
      margin: 0 auto;
      padding: 3rem 1.5rem 2.25rem;
    }
    .brand-col p {
      max-width: 24rem;
      margin: 0.9rem 0 0;
      font-size: 0.94rem;
    }
    .tagline {
      color: var(--color-primary);
      font-weight: 700;
    }
    h2 {
      margin: 0.35rem 0 0.9rem;
      font-size: 0.82rem;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--color-text);
    }
    ul {
      display: grid;
      gap: 0.15rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    nav a {
      display: inline-flex;
      align-items: center;
      min-height: 2.25rem;
      color: var(--color-text-muted);
      font-size: 0.94rem;
      text-decoration: none;
    }
    nav a:hover {
      color: var(--color-primary-hover);
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
    .footer-bottom {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0.5rem 2rem;
      max-width: var(--max-content-width);
      margin: 0 auto;
      padding: 1.1rem 1.5rem 1.6rem;
      border-top: 1px solid var(--color-border);
      font-size: 0.86rem;
    }
    .footer-bottom p {
      margin: 0;
    }
    @media (max-width: 860px) {
      .footer-inner {
        grid-template-columns: 1fr 1fr;
        gap: 1.75rem;
        padding: 2.25rem 1rem 1.5rem;
      }
      .brand-col {
        grid-column: 1 / -1;
      }
      .footer-bottom {
        padding-inline: 1rem;
      }
    }
  `,
})
export class SiteFooterComponent {
  readonly year = new Date().getFullYear();
}
