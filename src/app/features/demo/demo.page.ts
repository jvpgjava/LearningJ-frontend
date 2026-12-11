import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/toast/toast.service';
import { DialogComponent } from '../../shared/ui/dialog/dialog.component';
import { FormFieldComponent } from '../../shared/ui/form-field/form-field.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { TableComponent, type TableColumn } from '../../shared/ui/table/table.component';

interface DemoCourse {
  nome: string;
  area: string;
  duracaoHoras: number;
}

const DEMO_COLUMNS: readonly TableColumn<DemoCourse>[] = [
  { key: 'nome', label: 'Curso', sortable: true },
  { key: 'area', label: 'Área', sortable: true },
  { key: 'duracaoHoras', label: 'Duração (h)', sortable: true },
];

const DEMO_ROWS: readonly DemoCourse[] = [
  { nome: 'Introdução à programação', area: 'Computação', duracaoHoras: 20 },
  { nome: 'Álgebra linear', area: 'Matemática', duracaoHoras: 32 },
  { nome: 'Biologia celular', area: 'Ciências', duracaoHoras: 18 },
];

@Component({
  selector: 'app-demo-page',
  imports: [DialogComponent, FormFieldComponent, FormsModule, SkeletonComponent, TableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Componentes da interface</h1>
    <p>
      Demonstração dos componentes base da fundação (W01). Os dados da tabela são apenas exemplos
      visuais; não há backend nesta fase.
    </p>

    <section aria-labelledby="titulo-formulario">
      <h2 id="titulo-formulario">Formulário</h2>
      <form (submit)="onSubmit($event)" novalidate>
        <app-form-field
          controlId="nome-demo"
          label="Seu nome"
          hint="Como devemos chamar você."
          [error]="nameError()"
          [required]="true"
        >
          <input
            id="nome-demo"
            class="field-input"
            type="text"
            name="nome"
            [(ngModel)]="name"
            [attr.aria-invalid]="nameError() ? true : null"
            [attr.aria-describedby]="nameError() ? 'nome-demo-error' : 'nome-demo-hint'"
            autocomplete="name"
          />
        </app-form-field>
        <p>
          <button type="submit" class="btn btn-primary">Enviar</button>
        </p>
      </form>
    </section>

    <section aria-labelledby="titulo-dialogo">
      <h2 id="titulo-dialogo">Diálogo e notificações</h2>
      <p>
        <button type="button" class="btn btn-secondary" (click)="dialog().open()">
          Abrir diálogo
        </button>
        <button
          type="button"
          class="btn btn-secondary"
          (click)="toastService.success('Exemplo de notificação de sucesso.')"
        >
          Mostrar toast
        </button>
      </p>
      <app-dialog #dialogRef title="Diálogo de exemplo">
        <p>
          Este diálogo usa o elemento nativo <code>&lt;dialog&gt;</code>: fecha com Escape, com o
          botão ou clicando fora.
        </p>
        <p>
          <button type="button" class="btn btn-primary" (click)="dialog().close()">Entendi</button>
        </p>
      </app-dialog>
    </section>

    <section aria-labelledby="titulo-tabela">
      <h2 id="titulo-tabela">Tabela</h2>
      <app-table [rows]="rows" [columns]="columns" caption="Cursos de exemplo" />
    </section>

    <section aria-labelledby="titulo-carregamento">
      <h2 id="titulo-carregamento">Carregamento</h2>
      <p>
        <button type="button" class="btn btn-secondary" (click)="loading.update((v) => !v)">
          {{ loading() ? 'Mostrar conteúdo' : 'Mostrar skeleton' }}
        </button>
      </p>
      @if (loading()) {
        <app-skeleton [lines]="3" />
      } @else {
        <p>Conteúdo carregado.</p>
      }
    </section>
  `,
  styles: `
    section {
      margin-top: 2rem;
    }

    form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      max-width: 28rem;
    }

    .btn + .btn {
      margin-left: 0.5rem;
    }
  `,
})
export class DemoPageComponent {
  readonly toastService = inject(ToastService);
  readonly dialog = viewChild.required<DialogComponent>('dialogRef');

  readonly columns = DEMO_COLUMNS;
  readonly rows = DEMO_ROWS;
  readonly loading = signal(false);
  readonly nameError = signal<string | undefined>(undefined);
  name = '';

  onSubmit(event: SubmitEvent): void {
    event.preventDefault();
    if (!this.name.trim()) {
      this.nameError.set('Informe seu nome para continuar.');
      return;
    }
    this.nameError.set(undefined);
    this.toastService.success(`Obrigado, ${this.name.trim()}!`);
  }
}
