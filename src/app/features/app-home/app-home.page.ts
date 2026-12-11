import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Área do aluno</h1>
    <p>
      Esta é a fundação da área do aluno. Meus cursos, progresso e certificados serão construídos na
      fase W04, após autenticação (W02) e catálogo (W03).
    </p>
  `,
})
export class AppHomePageComponent {}
