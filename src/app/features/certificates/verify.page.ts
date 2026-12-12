import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CertificateApiService } from '../education/data-access/certificate-api.service';
import type { VerificationResponse } from '../education/data-access/assessment.models';
import { formatDatePtBr } from '../../shared/format-date';

/**
 * Verificação pública de certificado (E08). Sem autenticação: qualquer
 * pessoa com o código consulta validade e estado. A resposta é mínima —
 * sem e-mail ou dados do aluno; o título do curso só aparece com o
 * opt-in de compartilhamento do dono.
 */
@Component({
  selector: 'app-verify-page',
  imports: [FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Verificar certificado</h1>

    <form (ngSubmit)="verify(typedCode())" aria-label="Verificação de certificado">
      <p>
        <label for="codigo">Código de verificação</label>
        <input
          id="codigo"
          name="codigo"
          class="field-input"
          type="text"
          maxlength="12"
          required
          placeholder="Ex.: ABC123DEF456"
          [(ngModel)]="codeInput"
        />
      </p>
      <p>
        <button type="submit" class="btn btn-primary" [disabled]="loading()">Verificar</button>
      </p>
    </form>

    @if (loading()) {
      <app-skeleton [lines]="3" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
    } @else if (result()) {
      <section aria-live="polite">
        @if (result()?.valid) {
          <p class="notice notice-ok" role="status">Certificado válido.</p>
          @if (result()?.courseTitle) {
            <p>
              Curso: <strong>{{ result()?.courseTitle }}</strong>
            </p>
          } @else {
            <p>O dono não compartilhou o título do curso publicamente.</p>
          }
          @if (result()?.issuedAt) {
            <p>Emitido em {{ formatDate(result()?.issuedAt) }}</p>
          }
        } @else if (result()?.status === 'REVOKED') {
          <p class="notice notice-error" role="alert">
            Este certificado foi revogado e não é mais válido.
          </p>
        } @else {
          <p class="notice notice-error" role="alert">
            Nenhum certificado encontrado com o código “{{ result()?.code }}”.
          </p>
        }
      </section>
    }
    <p><a routerLink="/">Voltar para a página inicial</a></p>
  `,
  styles: `
    form {
      padding: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }

    .notice {
      padding: 0.75rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
    }

    .notice-error {
      background: var(--color-danger-bg);
      color: var(--color-danger);
    }

    .notice-ok {
      background: var(--color-surface-raised);
      color: var(--color-text);
      border-color: var(--color-border);
    }
  `,
})
export class VerifyPageComponent implements OnInit {
  protected readonly formatDate = formatDatePtBr;
  private readonly api = inject(CertificateApiService);
  private readonly route = inject(ActivatedRoute);

  readonly result = signal<VerificationResponse | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  codeInput = '';

  ngOnInit(): void {
    const code = this.route.snapshot.paramMap.get('code');
    if (code !== null && code !== '') {
      this.codeInput = code;
      void this.verify(code);
    }
  }

  typedCode(): string {
    return this.codeInput.trim();
  }

  async verify(code: string): Promise<void> {
    if (code === '') {
      this.error.set('Informe o código de verificação.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.result.set(null);
    try {
      this.result.set(await firstValueFrom(this.api.verifyCertificate(code)));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }
}
