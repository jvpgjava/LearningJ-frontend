import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

/**
 * Editor de código acessível (W07). Decisão registrada: Monaco não entrou
 * nesta fase — a dependência é pesada (workers + vários MB), não está nas
 * dependências instaladas e arriscaria o budget de build; em vez de fingir
 * Monaco, usamos um textarea monoespaçado com Tab inserindo espaços,
 * rótulo/descrição para leitores de tela e contador de bytes. A interface
 * (model `code`) permite trocar pelo Monaco lazy-loaded depois sem mudar
 * as páginas. O código nunca é executado no cliente.
 */
@Component({
  selector: 'app-code-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label [for]="editorId()">{{ label() }}</label>
    <textarea
      [id]="editorId()"
      class="code-editor"
      rows="16"
      spellcheck="false"
      autocomplete="off"
      autocapitalize="off"
      [attr.aria-describedby]="editorId() + '-ajuda'"
      [disabled]="disabled()"
      [value]="code()"
      (input)="onInput($event)"
      (keydown)="onKeydown($event)"
    ></textarea>
    <p [id]="editorId() + '-ajuda'" class="editor-help">
      Editor de texto simples: Tab insere dois espaços. {{ byteCount() }} bytes
      @if (maxCodeBytes()) {
        de no máximo {{ maxCodeBytes() }}
      }
      . O código só é executado no runner isolado do servidor, nunca no seu navegador.
    </p>
  `,
  styles: `
    .code-editor {
      width: 100%;
      padding: 0.75rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-surface-raised);
      color: var(--color-text);
      font-family: var(--font-mono);
      font-size: 0.95rem;
      line-height: 1.5;
      tab-size: 2;
      resize: vertical;
    }
    .editor-help {
      color: var(--color-text-muted);
      font-size: 0.9rem;
    }
  `,
})
export class CodeEditorComponent {
  readonly code = model<string>('');
  readonly label = input<string>('Seu código');
  readonly editorId = input<string>('editor-codigo');
  readonly disabled = input<boolean>(false);
  readonly maxCodeBytes = input<number | null>(null);

  byteCount(): number {
    return new TextEncoder().encode(this.code()).length;
  }

  onInput(event: Event): void {
    this.code.set((event.target as HTMLTextAreaElement).value);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || event.shiftKey) {
      return;
    }
    event.preventDefault();
    const textarea = event.target as HTMLTextAreaElement;
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? start;
    const next = `${textarea.value.slice(0, start)}  ${textarea.value.slice(end)}`;
    this.code.set(next);
    textarea.value = next;
    textarea.selectionStart = start + 2;
    textarea.selectionEnd = start + 2;
  }
}
