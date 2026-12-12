import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CertificateApiService } from '../education/data-access/certificate-api.service';
import type { CertificateResponse } from '../education/data-access/assessment.models';
import { CERTIFICATE_STATUS_LABELS } from '../education/data-access/assessment.models';
import { formatDatePtBr } from '../../shared/format-date';

/**
 * Meus certificados (E08): lista, download do PDF gerado no servidor e
 * compartilhamento opt-in. O código de verificação só é mostrado ao dono;
 * sem opt-in, a verificação pública omite o título do curso.
 */
@Component({
  selector: 'app-certificates-page',
  imports: [RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Meus certificados</h1>
    <p><a routerLink="/app/meus-cursos">← Voltar para meus cursos</a></p>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else if (certificates().length === 0) {
      <p>Você ainda não tem certificados. Conclua um curso com aprovação para receber o seu.</p>
    } @else {
      <ul>
        @for (certificate of certificates(); track certificate.id) {
          <li>
            <strong>{{ certificate.courseTitle }}</strong>
            — {{ statusLabel(certificate.status) }} · emitido em
            {{ formatDate(certificate.issuedAt) }}
            <p>
              Código de verificação: <code>{{ certificate.code }}</code>
              <a [routerLink]="['/certificados/verificar', certificate.code]">
                Ver página pública
              </a>
            </p>
            <p>
              <button
                type="button"
                class="btn btn-secondary"
                [disabled]="downloadingId() === certificate.id"
                (click)="download(certificate)"
              >
                Baixar PDF
              </button>
              <button
                type="button"
                class="btn btn-secondary"
                [disabled]="sharingId() === certificate.id"
                (click)="toggleShared(certificate)"
              >
                {{ certificate.shared ? 'Desativar compartilhamento' : 'Ativar compartilhamento' }}
              </button>
            </p>
            @if (certificate.shared) {
              <p>Compartilhamento ativo: a verificação pública mostra o título do curso.</p>
            } @else {
              <p>
                Compartilhamento desativado: a verificação pública confirma a validade sem mostrar o
                título do curso.
              </p>
            }
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .notice {
      padding: 0.75rem 1rem;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
    }

    .notice-error {
      background: var(--color-danger-bg);
      color: var(--color-danger);
    }
  `,
})
export class CertificatesPageComponent implements OnInit {
  protected readonly formatDate = formatDatePtBr;
  private readonly api = inject(CertificateApiService);
  private readonly toast = inject(ToastService);

  readonly certificates = signal<readonly CertificateResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly downloadingId = signal<string | null>(null);
  readonly sharingId = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  statusLabel(status: CertificateResponse['status']): string {
    return CERTIFICATE_STATUS_LABELS[status];
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.certificates.set(await firstValueFrom(this.api.listMyCertificates()));
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async download(certificate: CertificateResponse): Promise<void> {
    this.downloadingId.set(certificate.id);
    try {
      const blob = await firstValueFrom(this.api.downloadCertificate(certificate.id));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `certificado-${certificate.courseSlug}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      this.toast.success('PDF do certificado baixado.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.downloadingId.set(null);
    }
  }

  async toggleShared(certificate: CertificateResponse): Promise<void> {
    this.sharingId.set(certificate.id);
    try {
      const updated = await firstValueFrom(this.api.setShared(certificate.id, !certificate.shared));
      this.certificates.update((certificates) =>
        certificates.map((c) => (c.id === updated.id ? updated : c)),
      );
      this.toast.success(
        updated.shared ? 'Compartilhamento ativado.' : 'Compartilhamento desativado.',
      );
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.sharingId.set(null);
    }
  }
}
