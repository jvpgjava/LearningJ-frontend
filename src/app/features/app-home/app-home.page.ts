import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-app-home-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Área do aluno</h1>
    <p>Acompanhe seus cursos, retome de onde parou e continue aprendendo — tudo gratuito.</p>
    <div class="actions">
      <a class="btn btn-primary" routerLink="/app/meus-cursos">Meus cursos</a>
      <a class="btn btn-secondary" routerLink="/cursos">Explorar o catálogo</a>
      <a class="btn btn-secondary" routerLink="/app/perfil">Meu perfil</a>
    </div>
  `,
  styles: `
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-top: var(--space-5);
    }
  `,
})
export class AppHomePageComponent {}
