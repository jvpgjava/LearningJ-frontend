import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero">
      <p class="eyebrow">Plataforma educacional aberta</p>
      <h1>Aprenda de graça, sem paywall</h1>
      <p class="lead">
        A LearningJ é uma plataforma educacional aberta: cursos, materiais, avaliações,
        certificados, trilhas de aprendizagem e desafios de programação — gratuitos para estudantes,
        professores, pesquisadores e autores.
      </p>
      <div class="actions">
        <a class="btn btn-primary" routerLink="/cursos">Explorar cursos</a>
        <a class="btn btn-secondary" routerLink="/entrar">Entrar</a>
        <a class="btn btn-secondary" routerLink="/app">Área do aluno</a>
        <a class="btn btn-ghost" routerLink="/componentes">Ver os componentes da interface</a>
      </div>
    </section>
    <section aria-labelledby="o-que-tem">
      <h2 id="o-que-tem">O que já está no ar</h2>
      <ul class="card-grid features">
        <li class="card">
          <h3>Cursos e certificados</h3>
          <p>Cursos com materiais, progresso, anotações, favoritos e certificados gratuitos.</p>
        </li>
        <li class="card">
          <h3>Avaliações e trilhas</h3>
          <p>Quizzes com correção, trilhas de aprendizagem, projetos e desafios de programação.</p>
        </li>
        <li class="card">
          <h3>Tutor de IA</h3>
          <p>Tutor contextual com fontes citadas e quotas justas, ao lado do conteúdo do curso.</p>
        </li>
        <li class="card">
          <h3>Comunidade e blog</h3>
          <p>Feed social, artigos, grupos de estudo e fóruns com moderação e recursos.</p>
        </li>
      </ul>
      <p class="current">
        A versão atual reúne catálogo público de cursos, Creator Studio, área de aprendizagem,
        avaliações e certificados, tutor de IA, Code Arena e a comunidade com blog e grupos — tudo
        aberto e gratuito.
      </p>
    </section>
  `,
  styles: `
    .hero {
      padding: clamp(1.75rem, 5vw, 3.5rem);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--gradient-hero);
      box-shadow: var(--shadow-lg);
    }

    .eyebrow {
      margin: 0 0 var(--space-3);
      color: var(--color-primary);
      font-size: 0.85rem;
      font-weight: 800;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }

    .hero h1 {
      max-width: 18ch;
      font-size: clamp(2.2rem, 6vw, 3.6rem);
    }

    .lead {
      max-width: 44rem;
      color: var(--color-text-muted);
      font-size: 1.13rem;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-top: var(--space-5);
    }

    .actions .btn {
      min-height: 3rem;
      padding-inline: 1.35rem;
      font-size: 1.02rem;
    }

    .features {
      margin-bottom: var(--space-5);
    }

    .features h3 {
      margin-top: 0;
      color: var(--color-primary);
    }

    .features p {
      margin: 0;
      color: var(--color-text-muted);
    }

    .current {
      max-width: 52rem;
      color: var(--color-text-muted);
    }
  `,
})
export class HomePageComponent {}
