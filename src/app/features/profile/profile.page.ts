import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import type {
  CreatorApplication,
  CreatorApplicationCreate,
  CreatorRole,
  Profile,
  ScopeType,
} from '../../core/auth/models';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { FormFieldComponent } from '../../shared/ui/form-field/form-field.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';

const ROLE_LABELS: Record<CreatorRole, string> = {
  TEACHER: 'Professor(a)',
  RESEARCHER: 'Pesquisador(a)',
  AUTHOR: 'Autor(a)',
};

const STATUS_LABELS: Record<CreatorApplication['status'], string> = {
  PENDING: 'Em análise',
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
  REVOKED: 'Revogado',
};

@Component({
  selector: 'app-profile-page',
  imports: [FormFieldComponent, FormsModule, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Meu perfil</h1>

    @if (loadingProfile()) {
      <app-skeleton [lines]="4" />
    } @else if (profileError()) {
      <p class="notice notice-error" role="alert">{{ profileError() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="loadProfile()">
          Tentar novamente
        </button>
      </p>
    } @else if (profile()) {
      <section aria-labelledby="titulo-dados">
        <h2 id="titulo-dados">Dados</h2>
        <dl>
          <dt>Nome de exibição</dt>
          <dd>{{ profile()?.displayName }}</dd>
          <dt>E-mail</dt>
          <dd>{{ profile()?.email }}</dd>
          <dt>Papéis</dt>
          <dd>{{ (profile()?.roles ?? []).join(', ') || 'Estudante' }}</dd>
        </dl>
      </section>

      <section aria-labelledby="titulo-editar">
        <h2 id="titulo-editar">Editar perfil</h2>
        <form (submit)="onSaveProfile($event)" novalidate>
          <app-form-field
            controlId="perfil-nome"
            label="Nome de exibição"
            [error]="nameError()"
            [required]="true"
          >
            <input
              id="perfil-nome"
              class="field-input"
              type="text"
              name="displayName"
              [(ngModel)]="displayName"
              [attr.aria-invalid]="nameError() ? true : null"
              autocomplete="name"
            />
          </app-form-field>
          <p>
            <button type="submit" class="btn btn-primary" [disabled]="savingProfile()">
              {{ savingProfile() ? 'Salvando…' : 'Salvar perfil' }}
            </button>
          </p>
        </form>
      </section>
    }

    <section aria-labelledby="titulo-permissoes">
      <h2 id="titulo-permissoes">Minhas permissões</h2>
      @if (loadingPermissions()) {
        <app-skeleton [lines]="2" />
      } @else if (permissionsError()) {
        <p class="notice notice-error" role="alert">{{ permissionsError() }}</p>
      } @else if (permissions().length === 0) {
        <p>
          Nenhuma permissão especial. Permissões são apenas informação de interface; a autorização
          real acontece no servidor a cada requisição.
        </p>
      } @else {
        <ul>
          @for (permission of permissions(); track permission) {
            <li>
              <code>{{ permission }}</code>
            </li>
          }
        </ul>
      }
    </section>

    <section aria-labelledby="titulo-pedidos">
      <h2 id="titulo-pedidos">Pedidos de professor, pesquisador ou autor</h2>
      @if (loadingApplications()) {
        <app-skeleton [lines]="3" />
      } @else if (applicationsError()) {
        <p class="notice notice-error" role="alert">{{ applicationsError() }}</p>
        <p>
          <button type="button" class="btn btn-secondary" (click)="loadApplications()">
            Tentar novamente
          </button>
        </p>
      } @else {
        @if (applications().length === 0) {
          <p>Você ainda não fez nenhum pedido.</p>
        } @else {
          <ul>
            @for (application of applications(); track application.id) {
              <li>
                {{ roleLabel(application.requestedRole) }} — {{ statusLabel(application.status) }}
                @if (application.scopeType !== 'GLOBAL') {
                  (escopo {{ application.scopeType }})
                }
              </li>
            }
          </ul>
        }
        <form (submit)="onCreateApplication($event)" novalidate>
          <app-form-field
            controlId="pedido-papel"
            label="Papel solicitado"
            [error]="applicationError()"
            [required]="true"
          >
            <select id="pedido-papel" class="field-select" name="role" [(ngModel)]="requestedRole">
              <option value="TEACHER">Professor(a)</option>
              <option value="RESEARCHER">Pesquisador(a)</option>
              <option value="AUTHOR">Autor(a)</option>
            </select>
          </app-form-field>
          <app-form-field
            controlId="pedido-justificativa"
            label="Justificativa"
            hint="Conte brevemente sua experiência e o que pretende criar na plataforma."
            [required]="true"
          >
            <textarea
              id="pedido-justificativa"
              class="field-textarea"
              name="justification"
              rows="4"
              [(ngModel)]="justification"
              [attr.aria-invalid]="applicationError() ? true : null"
              required
            ></textarea>
          </app-form-field>
          <app-form-field
            controlId="pedido-escopo"
            label="Escopo do pedido"
            hint="GLOBAL vale para toda a plataforma. Escolha outro escopo só quando o papel for para um curso ou organização específica."
            [required]="true"
          >
            <select
              id="pedido-escopo"
              class="field-select"
              name="scopeType"
              [(ngModel)]="scopeType"
            >
              <option value="GLOBAL">Global (toda a plataforma)</option>
              <option value="ORGANIZATION">Organização</option>
              <option value="COURSE">Curso</option>
              <option value="TEAM">Equipe</option>
            </select>
          </app-form-field>
          @if (scopeType !== 'GLOBAL') {
            <app-form-field
              controlId="pedido-escopo-id"
              label="ID do escopo"
              hint="ID da organização, do curso ou da equipe."
              [error]="applicationError()"
              [required]="true"
            >
              <input
                id="pedido-escopo-id"
                class="field-input"
                type="text"
                name="scopeId"
                [(ngModel)]="scopeId"
                [attr.aria-invalid]="applicationError() ? true : null"
                autocomplete="off"
              />
            </app-form-field>
          }
          <p>
            <button type="submit" class="btn btn-primary" [disabled]="creatingApplication()">
              {{ creatingApplication() ? 'Enviando…' : 'Enviar pedido' }}
            </button>
          </p>
        </form>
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
      max-width: 32rem;
    }

    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0.25rem 1rem;
      max-width: 32rem;
    }

    dt {
      font-weight: 600;
    }

    dd {
      margin: 0;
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
  `,
})
export class ProfilePageComponent implements OnInit {
  private readonly identity = inject(IdentityApiService);
  private readonly toast = inject(ToastService);

  readonly profile = signal<Profile | null>(null);
  readonly loadingProfile = signal(true);
  readonly profileError = signal<string | null>(null);
  readonly savingProfile = signal(false);
  readonly nameError = signal<string | undefined>(undefined);

  readonly permissions = signal<readonly string[]>([]);
  readonly loadingPermissions = signal(true);
  readonly permissionsError = signal<string | null>(null);

  readonly applications = signal<readonly CreatorApplication[]>([]);
  readonly loadingApplications = signal(true);
  readonly applicationsError = signal<string | null>(null);
  readonly creatingApplication = signal(false);
  readonly applicationError = signal<string | undefined>(undefined);

  displayName = '';
  requestedRole: CreatorRole = 'TEACHER';
  justification = '';
  scopeType: ScopeType = 'GLOBAL';
  scopeId = '';

  ngOnInit(): void {
    this.loadProfile();
    this.loadPermissions();
    this.loadApplications();
  }

  roleLabel(role: CreatorRole): string {
    return ROLE_LABELS[role];
  }

  statusLabel(status: CreatorApplication['status']): string {
    return STATUS_LABELS[status];
  }

  async loadProfile(): Promise<void> {
    this.loadingProfile.set(true);
    this.profileError.set(null);
    try {
      const profile = await firstValueFrom(this.identity.getMe());
      this.profile.set(profile);
      this.displayName = profile.displayName;
    } catch (error) {
      this.profileError.set(problemMessage(error));
    } finally {
      this.loadingProfile.set(false);
    }
  }

  async loadPermissions(): Promise<void> {
    this.loadingPermissions.set(true);
    this.permissionsError.set(null);
    try {
      this.permissions.set(await firstValueFrom(this.identity.getMyPermissions()));
    } catch (error) {
      this.permissionsError.set(problemMessage(error));
    } finally {
      this.loadingPermissions.set(false);
    }
  }

  async loadApplications(): Promise<void> {
    this.loadingApplications.set(true);
    this.applicationsError.set(null);
    try {
      this.applications.set(await firstValueFrom(this.identity.listMyApplications()));
    } catch (error) {
      this.applicationsError.set(problemMessage(error));
    } finally {
      this.loadingApplications.set(false);
    }
  }

  async onSaveProfile(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = this.displayName.trim();
    if (!name) {
      this.nameError.set('Informe seu nome de exibição.');
      return;
    }
    this.nameError.set(undefined);
    this.savingProfile.set(true);
    try {
      const updated = await firstValueFrom(this.identity.updateMe({ displayName: name }));
      this.profile.set(updated);
      this.toast.success('Perfil atualizado.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.savingProfile.set(false);
    }
  }

  async onCreateApplication(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const justification = this.justification.trim();
    if (!justification) {
      this.applicationError.set('Informe uma justificativa para o pedido.');
      return;
    }
    const scopeType = this.scopeType;
    const scopeId = this.scopeId.trim();
    if (scopeType !== 'GLOBAL' && !scopeId) {
      this.applicationError.set('Informe o ID do escopo.');
      return;
    }
    this.applicationError.set(undefined);
    this.creatingApplication.set(true);
    try {
      const created = await firstValueFrom(
        this.identity.createApplication({
          requestedRole: this.requestedRole,
          justification,
          scopeType,
          scopeId: scopeType === 'GLOBAL' ? null : scopeId,
        } satisfies CreatorApplicationCreate),
      );
      this.applications.update((items) => [created, ...items]);
      this.justification = '';
      this.scopeType = 'GLOBAL';
      this.scopeId = '';
      this.toast.success('Pedido enviado para análise.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.creatingApplication.set(false);
    }
  }
}
