import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import type { CreatorApplication, Organization, Role } from '../../core/auth/models';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { FormFieldComponent } from '../../shared/ui/form-field/form-field.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';

const STATUS_LABELS: Record<CreatorApplication['status'], string> = {
  PENDING: 'Pendente',
  APPROVED: 'Aprovado',
  REJECTED: 'Rejeitado',
  REVOKED: 'Revogado',
};

@Component({
  selector: 'app-access-admin-page',
  imports: [FormFieldComponent, FormsModule, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Painel de acessos</h1>
    <p>
      Gestão de papéis, concessões, organizações e pedidos de criador. Toda ação é auditada e
      autorizada no servidor; esta tela apenas exibe o que o backend permite.
    </p>

    <section aria-labelledby="titulo-papeis">
      <h2 id="titulo-papeis">Papéis</h2>
      @if (loadingRoles()) {
        <app-skeleton [lines]="3" />
      } @else if (rolesError()) {
        <p class="notice notice-error" role="alert">{{ rolesError() }}</p>
        <p>
          <button type="button" class="btn btn-secondary" (click)="loadRoles()">
            Tentar novamente
          </button>
        </p>
      } @else {
        @if (roles().length === 0) {
          <p>Nenhum papel cadastrado.</p>
        } @else {
          <ul>
            @for (role of roles(); track role.id) {
              <li>
                <strong>{{ role.name }}</strong>
                @if (role.description) {
                  — {{ role.description }}
                }
              </li>
            }
          </ul>
        }
        <form (submit)="onCreateRole($event)" novalidate>
          <app-form-field
            controlId="papel-nome"
            label="Nome do papel"
            hint="Ex.: TEACHER, COURSE_REVIEWER."
            [error]="roleError()"
            [required]="true"
          >
            <input
              id="papel-nome"
              class="field-input"
              type="text"
              name="roleName"
              [(ngModel)]="roleName"
              [attr.aria-invalid]="roleError() ? true : null"
            />
          </app-form-field>
          <app-form-field controlId="papel-descricao" label="Descrição" hint="Opcional.">
            <input
              id="papel-descricao"
              class="field-input"
              type="text"
              name="roleDescription"
              [(ngModel)]="roleDescription"
            />
          </app-form-field>
          <p>
            <button type="submit" class="btn btn-primary" [disabled]="creatingRole()">
              {{ creatingRole() ? 'Criando…' : 'Criar papel' }}
            </button>
          </p>
        </form>
      }
    </section>

    <section aria-labelledby="titulo-concessoes">
      <h2 id="titulo-concessoes">Concessões (grants)</h2>
      <p>
        A concessão atribui um papel a um usuário dentro de um escopo. A revogação é imediata no
        servidor. O backend ainda não expõe listagem de concessões; a revogação usa o ID da
        concessão, informado pela resposta de criação ou pela auditoria.
      </p>
      <form (submit)="onCreateGrant($event)" novalidate>
        <app-form-field
          controlId="grant-usuario"
          label="ID do usuário"
          [error]="grantError()"
          [required]="true"
        >
          <input
            id="grant-usuario"
            class="field-input"
            type="text"
            name="subjectId"
            [(ngModel)]="grantSubjectId"
            [attr.aria-invalid]="grantError() ? true : null"
            autocomplete="off"
          />
        </app-form-field>
        <app-form-field controlId="grant-papel" label="ID do papel" [required]="true">
          <input
            id="grant-papel"
            class="field-input"
            type="text"
            name="roleId"
            [(ngModel)]="grantRoleId"
            autocomplete="off"
          />
        </app-form-field>
        <app-form-field
          controlId="grant-escopo"
          label="Tipo de escopo"
          hint="Ex.: GLOBAL, ORGANIZATION, COURSE."
          [required]="true"
        >
          <input
            id="grant-escopo"
            class="field-input"
            type="text"
            name="scopeType"
            [(ngModel)]="grantScopeType"
            autocomplete="off"
          />
        </app-form-field>
        <app-form-field
          controlId="grant-escopo-id"
          label="ID do escopo"
          hint="Opcional para escopo global."
        >
          <input
            id="grant-escopo-id"
            class="field-input"
            type="text"
            name="scopeId"
            [(ngModel)]="grantScopeId"
            autocomplete="off"
          />
        </app-form-field>
        <p>
          <button type="submit" class="btn btn-primary" [disabled]="creatingGrant()">
            {{ creatingGrant() ? 'Concedendo…' : 'Conceder acesso' }}
          </button>
        </p>
      </form>
      @if (createdGrantId()) {
        <p class="notice notice-success" role="status">
          Concessão criada. ID: <code>{{ createdGrantId() }}</code> — guarde-o para revogar.
        </p>
      }
      <form (submit)="onRevokeGrant($event)" novalidate>
        <app-form-field
          controlId="revogar-grant"
          label="Revogar concessão por ID"
          [error]="revokeError()"
          [required]="true"
        >
          <input
            id="revogar-grant"
            class="field-input"
            type="text"
            name="revokeGrantId"
            [(ngModel)]="revokeGrantId"
            [attr.aria-invalid]="revokeError() ? true : null"
            autocomplete="off"
          />
        </app-form-field>
        <p>
          <button type="submit" class="btn btn-danger" [disabled]="revokingGrant()">
            {{ revokingGrant() ? 'Revogando…' : 'Revogar concessão' }}
          </button>
        </p>
      </form>
    </section>

    <section aria-labelledby="titulo-organizacoes">
      <h2 id="titulo-organizacoes">Organizações</h2>
      @if (loadingOrganizations()) {
        <app-skeleton [lines]="3" />
      } @else if (organizationsError()) {
        <p class="notice notice-error" role="alert">{{ organizationsError() }}</p>
        <p>
          <button type="button" class="btn btn-secondary" (click)="loadOrganizations()">
            Tentar novamente
          </button>
        </p>
      } @else {
        @if (organizations().length === 0) {
          <p>Nenhuma organização cadastrada.</p>
        } @else {
          <ul>
            @for (organization of organizations(); track organization.id) {
              <li>{{ organization.name }}</li>
            }
          </ul>
        }
        <form (submit)="onCreateOrganization($event)" novalidate>
          <app-form-field
            controlId="org-nome"
            label="Nome da organização"
            [error]="organizationError()"
            [required]="true"
          >
            <input
              id="org-nome"
              class="field-input"
              type="text"
              name="organizationName"
              [(ngModel)]="organizationName"
              [attr.aria-invalid]="organizationError() ? true : null"
            />
          </app-form-field>
          <p>
            <button type="submit" class="btn btn-primary" [disabled]="creatingOrganization()">
              {{ creatingOrganization() ? 'Criando…' : 'Criar organização' }}
            </button>
          </p>
        </form>
      }
    </section>

    <section aria-labelledby="titulo-pedidos">
      <h2 id="titulo-pedidos">Pedidos de criador em análise</h2>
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
        @if (pendingApplications().length === 0) {
          <p>Nenhum pedido pendente.</p>
        } @else {
          <ul class="application-list">
            @for (application of pendingApplications(); track application.id) {
              <li>
                <p>
                  <strong>{{ application.role }}</strong> — {{ application.justification }}
                </p>
                <p class="muted">
                  Pedido {{ application.id }} · {{ statusLabel(application.status) }}
                </p>
                <p>
                  <button
                    type="button"
                    class="btn btn-primary"
                    [disabled]="decidingId() === application.id"
                    (click)="decide(application.id, true)"
                  >
                    Aprovar
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger"
                    [disabled]="decidingId() === application.id"
                    (click)="decide(application.id, false)"
                  >
                    Rejeitar
                  </button>
                </p>
              </li>
            }
          </ul>
        }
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

    .muted {
      color: var(--color-text-muted);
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

    .notice-success {
      background: var(--color-success-bg);
      color: var(--color-success);
    }

    .application-list {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      padding: 0;
      list-style: none;
    }

    .application-list li {
      padding: 1rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }

    .application-list .btn + .btn {
      margin-left: 0.5rem;
    }
  `,
})
export class AccessAdminPageComponent implements OnInit {
  private readonly identity = inject(IdentityApiService);
  private readonly toast = inject(ToastService);

  readonly roles = signal<readonly Role[]>([]);
  readonly loadingRoles = signal(true);
  readonly rolesError = signal<string | null>(null);
  readonly creatingRole = signal(false);
  readonly roleError = signal<string | undefined>(undefined);

  readonly createdGrantId = signal<string | null>(null);
  readonly creatingGrant = signal(false);
  readonly grantError = signal<string | undefined>(undefined);
  readonly revokingGrant = signal(false);
  readonly revokeError = signal<string | undefined>(undefined);

  readonly organizations = signal<readonly Organization[]>([]);
  readonly loadingOrganizations = signal(true);
  readonly organizationsError = signal<string | null>(null);
  readonly creatingOrganization = signal(false);
  readonly organizationError = signal<string | undefined>(undefined);

  readonly applications = signal<readonly CreatorApplication[]>([]);
  readonly loadingApplications = signal(true);
  readonly applicationsError = signal<string | null>(null);
  readonly decidingId = signal<string | null>(null);

  roleName = '';
  roleDescription = '';
  grantSubjectId = '';
  grantRoleId = '';
  grantScopeType = 'GLOBAL';
  grantScopeId = '';
  revokeGrantId = '';
  organizationName = '';

  ngOnInit(): void {
    this.loadRoles();
    this.loadOrganizations();
    this.loadApplications();
  }

  pendingApplications(): readonly CreatorApplication[] {
    return this.applications().filter((item) => item.status === 'PENDING');
  }

  statusLabel(status: CreatorApplication['status']): string {
    return STATUS_LABELS[status];
  }

  async loadRoles(): Promise<void> {
    this.loadingRoles.set(true);
    this.rolesError.set(null);
    try {
      this.roles.set(await firstValueFrom(this.identity.listRoles()));
    } catch (error) {
      this.rolesError.set(problemMessage(error));
    } finally {
      this.loadingRoles.set(false);
    }
  }

  async loadOrganizations(): Promise<void> {
    this.loadingOrganizations.set(true);
    this.organizationsError.set(null);
    try {
      this.organizations.set(await firstValueFrom(this.identity.listOrganizations()));
    } catch (error) {
      this.organizationsError.set(problemMessage(error));
    } finally {
      this.loadingOrganizations.set(false);
    }
  }

  async loadApplications(): Promise<void> {
    this.loadingApplications.set(true);
    this.applicationsError.set(null);
    try {
      this.applications.set(await firstValueFrom(this.identity.listApplicationsForReview()));
    } catch (error) {
      this.applicationsError.set(problemMessage(error));
    } finally {
      this.loadingApplications.set(false);
    }
  }

  async onCreateRole(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = this.roleName.trim();
    if (!name) {
      this.roleError.set('Informe o nome do papel.');
      return;
    }
    this.roleError.set(undefined);
    this.creatingRole.set(true);
    try {
      const created = await firstValueFrom(
        this.identity.createRole({ name, description: this.roleDescription.trim() || null }),
      );
      this.roles.update((items) => [...items, created]);
      this.roleName = '';
      this.roleDescription = '';
      this.toast.success('Papel criado.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.creatingRole.set(false);
    }
  }

  async onCreateGrant(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const subjectId = this.grantSubjectId.trim();
    const roleId = this.grantRoleId.trim();
    const scopeType = this.grantScopeType.trim();
    if (!subjectId || !roleId || !scopeType) {
      this.grantError.set('Informe usuário, papel e tipo de escopo.');
      return;
    }
    this.grantError.set(undefined);
    this.creatingGrant.set(true);
    try {
      const created = await firstValueFrom(
        this.identity.createGrant({
          subjectId,
          roleId,
          scopeType,
          scopeId: this.grantScopeId.trim() || null,
          expiresAt: null,
        }),
      );
      this.createdGrantId.set(created.id);
      this.toast.success('Concessão criada.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.creatingGrant.set(false);
    }
  }

  async onRevokeGrant(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const id = this.revokeGrantId.trim();
    if (!id) {
      this.revokeError.set('Informe o ID da concessão.');
      return;
    }
    this.revokeError.set(undefined);
    this.revokingGrant.set(true);
    try {
      await firstValueFrom(this.identity.revokeGrant(id));
      if (this.createdGrantId() === id) {
        this.createdGrantId.set(null);
      }
      this.revokeGrantId = '';
      this.toast.success('Concessão revogada.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.revokingGrant.set(false);
    }
  }

  async onCreateOrganization(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = this.organizationName.trim();
    if (!name) {
      this.organizationError.set('Informe o nome da organização.');
      return;
    }
    this.organizationError.set(undefined);
    this.creatingOrganization.set(true);
    try {
      const created = await firstValueFrom(this.identity.createOrganization({ name }));
      this.organizations.update((items) => [...items, created]);
      this.organizationName = '';
      this.toast.success('Organização criada.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.creatingOrganization.set(false);
    }
  }

  async decide(id: string, approved: boolean): Promise<void> {
    this.decidingId.set(id);
    try {
      const decided = await firstValueFrom(
        this.identity.decideApplication(id, {
          approved,
          reason: approved ? 'Aprovado pela revisão.' : 'Rejeitado pela revisão.',
        }),
      );
      this.applications.update((items) => items.map((item) => (item.id === id ? decided : item)));
      this.toast.success(approved ? 'Pedido aprovado.' : 'Pedido rejeitado.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.decidingId.set(null);
    }
  }
}
