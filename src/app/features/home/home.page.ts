import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero">
      <h1>Aprenda de graça, sem paywall</h1>
      <p>
        A LearningJ é uma plataforma educacional aberta: cursos, materiais, avaliações,
        certificados, trilhas de aprendizagem e desafios de programação — gratuitos para estudantes,
        professores, pesquisadores e autores.
      </p>
      <p>
        <a class="btn btn-primary" routerLink="/cursos">Explorar cursos</a>
        <a class="btn btn-primary" routerLink="/entrar">Entrar</a>
        <a class="btn btn-secondary" routerLink="/componentes">Ver os componentes da interface</a>
        <a class="btn btn-secondary" routerLink="/app">Área do aluno</a>
      </p>
    </section>
    <section aria-labelledby="o-que-vem">
      <h2 id="o-que-vem">O que está sendo construído</h2>
      <ul>
        <li>Cursos com materiais, progresso e certificados gratuitos.</li>
        <li>Avaliações, trilhas de aprendizagem e desafios de programação.</li>
        <li>Tutor de IA contextual, com fontes citadas e quotas justas.</li>
        <li>Comunidade, blog e fórum com moderação.</li>
      </ul>
      <p>
        Esta versão traz a fundação da interface, a autenticação via BFF, o catálogo público de
        cursos, o Creator Studio e a área de aprendizagem com progresso, anotações e favoritos.
      </p>
    </section>
  `,
  styles: `
    .hero {
      padding: 2rem 0;
    }

    .hero p {
      max-width: 42rem;
    }

    .hero .btn + .btn {
      margin-left: 0.5rem;
    }
  `,
})
export class HomePageComponent {}
