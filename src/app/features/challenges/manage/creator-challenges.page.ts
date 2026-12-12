import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { friendlyProblemMessage } from '../../../core/http/problem-details';
import { ToastService } from '../../../core/toast/toast.service';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { GENERATION_KIND_LABELS } from '../../ai/data-access/generation.models';
import { ChallengeApiService } from '../data-access/challenge-api.service';
import type {
  ChallengeContent,
  ChallengeDifficulty,
  ChallengeExample,
  ChallengeTestCase,
  ImportedDraft,
  ManageChallenge,
} from '../data-access/challenge.models';
import {
  CHALLENGE_DIFFICULTY_LABELS,
  MANAGE_CHALLENGE_STATUS_LABELS,
  VALIDATION_STATUS_LABELS,
} from '../data-access/challenge.models';
import { CodeEditorComponent } from '../arena/code-editor.component';
import { formatDateTimePtBr } from '../../../shared/format-date';

/**
 * Gestão de desafios (F05/E09, permissão challenge:manage). Aqui — e só
 * aqui — aparecem testes ocultos e solução de referência. Editar cria nova
 * versão e invalida a validação. Com a execução desativada (gate R04),
 * validar/publicar respondem 503 e a UI mostra isso sem fingir sucesso;
 * publicar sem validação aprovada é 409. Rascunhos importados da IA são
 * listados como DRAFT.
 */
@Component({
  selector: 'app-creator-challenges-page',
  imports: [FormsModule, RouterLink, SkeletonComponent, CodeEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Meus desafios</h1>
    <p><a routerLink="/creator">← Creator Studio</a></p>
    <p class="notice notice-warning" role="note">
      Enquanto o runner não for validado (gate R04), validar e publicar ficam indisponíveis no
      servidor (503). Você pode criar, editar e enviar para revisão normalmente.
    </p>

    @if (loading()) {
      <app-skeleton [lines]="4" />
    } @else if (listError()) {
      <p class="notice notice-error" role="alert">{{ listError() }}</p>
      <p>
        <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
      </p>
    } @else {
      <section aria-labelledby="lista-desafios">
        <h2 id="lista-desafios">Desafios que gerencio</h2>
        @if (challenges().length === 0) {
          <p>Nenhum desafio ainda. Crie o primeiro no formulário abaixo.</p>
        } @else {
          <ul>
            @for (challenge of challenges(); track challenge.id) {
              <li>
                <strong>{{ challenge.content.title }}</strong> — {{ statusLabel(challenge) }} ·
                versão {{ challenge.version }} · {{ validationLabel(challenge) }}
                @if (!challenge.executionEnabled) {
                  <span class="badge">execução desativada</span>
                }
                <button type="button" class="btn btn-secondary" (click)="edit(challenge)">
                  Editar
                </button>
                @if (challenge.status === 'DRAFT' || challenge.status === 'REJECTED') {
                  <button
                    type="button"
                    class="btn btn-secondary"
                    [disabled]="acting()"
                    (click)="submitForReview(challenge)"
                  >
                    Enviar para revisão
                  </button>
                }
                @if (challenge.status === 'IN_REVIEW') {
                  <button
                    type="button"
                    class="btn btn-secondary"
                    [disabled]="acting()"
                    (click)="review(challenge, true)"
                  >
                    Aprovar revisão
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger"
                    [disabled]="acting()"
                    (click)="review(challenge, false)"
                  >
                    Rejeitar revisão
                  </button>
                }
                <button
                  type="button"
                  class="btn btn-secondary"
                  [disabled]="acting()"
                  (click)="validate(challenge)"
                >
                  Validar no runner
                </button>
                <button
                  type="button"
                  class="btn btn-primary"
                  [disabled]="acting()"
                  (click)="publish(challenge)"
                >
                  Publicar
                </button>
              </li>
            }
          </ul>
        }
        @if (actionError()) {
          <p class="notice notice-error" role="alert">{{ actionError() }}</p>
        }
        @if (actionInfo()) {
          <p class="notice" role="status">{{ actionInfo() }}</p>
        }
      </section>

      <section aria-labelledby="rascunhos-ia">
        <h2 id="rascunhos-ia">Rascunhos importados da IA</h2>
        @if (draftsError()) {
          <p class="notice notice-error" role="alert">{{ draftsError() }}</p>
        } @else if (drafts().length === 0) {
          <p>Nenhum rascunho importado. Aprove e importe uma geração em Autoria com IA.</p>
        } @else {
          <ul>
            @for (draft of drafts(); track draft.id) {
              <li>
                <strong>{{ draftKindLabel(draft) }}</strong> — rascunho {{ draft.id }}
                @if (draft.challengeId) {
                  · desafio {{ draft.challengeId }}
                }
                @if (draftTitle(draft)) {
                  · {{ draftTitle(draft) }}
                }
              </li>
            }
          </ul>
        }
      </section>
    }

    <section aria-labelledby="form-desafio">
      <h2 id="form-desafio">{{ editingId() ? 'Editar desafio (nova versão)' : 'Novo desafio' }}</h2>
      <form (ngSubmit)="save()">
        <p>
          <label for="title">Título</label>
          <input
            id="title"
            class="field-input"
            name="title"
            maxlength="300"
            required
            [(ngModel)]="title"
          />
        </p>
        <p>
          <label for="difficulty">Dificuldade</label>
          <select id="difficulty" class="field-select" name="difficulty" [(ngModel)]="difficulty">
            <option value="EASY">Fácil</option>
            <option value="MEDIUM">Médio</option>
            <option value="HARD">Difícil</option>
          </select>
        </p>
        <p>
          <label for="tags">Tags (uma por linha, 1 a 10)</label>
          <textarea
            id="tags"
            class="field-textarea"
            name="tags"
            rows="3"
            required
            [(ngModel)]="tagsText"
          ></textarea>
        </p>
        <p>
          <label for="objectives">Objetivos (um por linha, 1 a 10)</label>
          <textarea
            id="objectives"
            class="field-textarea"
            name="objectives"
            rows="3"
            required
            [(ngModel)]="objectivesText"
          ></textarea>
        </p>
        <p>
          <label for="statement">Enunciado</label>
          <textarea
            id="statement"
            class="field-textarea"
            name="statement"
            rows="6"
            maxlength="20000"
            required
            [(ngModel)]="statement"
          ></textarea>
        </p>
        <p>
          <label for="constraints">Restrições (uma por linha, 1 a 20)</label>
          <textarea
            id="constraints"
            class="field-textarea"
            name="constraints"
            rows="3"
            required
            [(ngModel)]="constraintsText"
          ></textarea>
        </p>
        <p>
          <label for="input-contract">Contrato de entrada</label>
          <input
            id="input-contract"
            class="field-input"
            name="inputContract"
            required
            [(ngModel)]="inputContract"
          />
        </p>
        <p>
          <label for="output-contract">Contrato de saída</label>
          <input
            id="output-contract"
            class="field-input"
            name="outputContract"
            required
            [(ngModel)]="outputContract"
          />
        </p>
        <p>
          <label for="examples"
            >Exemplos em JSON (lista de {{ '{' }}"input","output","explanation"{{ '}' }})</label
          >
          <textarea
            id="examples"
            class="field-textarea mono"
            name="examples"
            rows="5"
            required
            [(ngModel)]="examplesText"
          ></textarea>
        </p>
        <app-code-editor
          [(code)]="starterCode"
          label="Código inicial (Java)"
          editorId="codigo-inicial"
        />
        <app-code-editor
          [(code)]="referenceCode"
          label="Solução de referência (Java) — visível só na gestão"
          editorId="solucao-referencia"
        />
        <p>
          <label for="public-tests"
            >Testes públicos em JSON (lista de {{ '{' }}"name","input","expectedOutput"{{
              '}'
            }})</label
          >
          <textarea
            id="public-tests"
            class="field-textarea mono"
            name="publicTests"
            rows="5"
            required
            [(ngModel)]="publicTestsText"
          ></textarea>
        </p>
        <p>
          <label for="hidden-tests">Testes ocultos em JSON — nunca exibidos ao aluno</label>
          <textarea
            id="hidden-tests"
            class="field-textarea mono"
            name="hiddenTests"
            rows="5"
            required
            [(ngModel)]="hiddenTestsText"
          ></textarea>
        </p>
        <p>
          <label for="expected-complexity">Complexidade esperada</label>
          <input
            id="expected-complexity"
            class="field-input"
            name="expectedComplexity"
            required
            [(ngModel)]="expectedComplexity"
          />
        </p>
        <p>
          <label for="hints">Dicas progressivas (uma por linha, 1 a 10)</label>
          <textarea
            id="hints"
            class="field-textarea"
            name="hints"
            rows="3"
            required
            [(ngModel)]="hintsText"
          ></textarea>
        </p>
        <p>
          <label for="rationale">Justificativa pedagógica</label>
          <textarea
            id="rationale"
            class="field-textarea"
            name="rationale"
            rows="3"
            required
            [(ngModel)]="rationale"
          ></textarea>
        </p>
        <p>
          <label for="time-limit">Tempo limite (ms, 100–10000)</label>
          <input
            id="time-limit"
            class="field-input"
            type="number"
            name="timeLimitMs"
            min="100"
            max="10000"
            [(ngModel)]="timeLimitMs"
          />
        </p>
        <p>
          <label for="memory-limit">Memória limite (MB, 16–1024)</label>
          <input
            id="memory-limit"
            class="field-input"
            type="number"
            name="memoryLimitMb"
            min="16"
            max="1024"
            [(ngModel)]="memoryLimitMb"
          />
        </p>
        <p>
          <label for="max-code">Código máximo (bytes, 1024–262144)</label>
          <input
            id="max-code"
            class="field-input"
            type="number"
            name="maxCodeBytes"
            min="1024"
            max="262144"
            [(ngModel)]="maxCodeBytes"
          />
        </p>
        @if (formError()) {
          <p class="notice notice-error" role="alert">{{ formError() }}</p>
        }
        <p>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ saving() ? 'Salvando…' : editingId() ? 'Salvar nova versão' : 'Criar rascunho' }}
          </button>
          @if (editingId()) {
            <button type="button" class="btn btn-secondary" (click)="resetForm()">
              Cancelar edição
            </button>
          }
        </p>
      </form>
    </section>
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
    .notice-warning {
      background: var(--color-warning-bg);
      color: var(--color-warning);
    }
    .badge {
      padding: 0.1rem 0.5rem;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      font-size: 0.85rem;
    }
    .mono {
      font-family: var(--font-mono);
    }
  `,
})
export class CreatorChallengesPageComponent implements OnInit {
  private readonly api = inject(ChallengeApiService);
  private readonly toast = inject(ToastService);

  readonly challenges = signal<readonly ManageChallenge[]>([]);
  readonly drafts = signal<readonly ImportedDraft[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly acting = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly listError = signal<string | null>(null);
  readonly draftsError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly actionInfo = signal<string | null>(null);
  readonly formError = signal<string | null>(null);

  title = '';
  difficulty: ChallengeDifficulty = 'EASY';
  tagsText = '';
  objectivesText = '';
  statement = '';
  constraintsText = '';
  inputContract = '';
  outputContract = '';
  examplesText = '[\n  { "input": "", "output": "" }\n]';
  readonly starterCode = signal('');
  readonly referenceCode = signal('');
  publicTestsText = '[\n  { "name": "exemplo", "input": "", "expectedOutput": "" }\n]';
  hiddenTestsText = '[\n  { "name": "oculto-1", "input": "", "expectedOutput": "" }\n]';
  expectedComplexity = 'O(n)';
  hintsText = '';
  rationale = '';
  timeLimitMs = 2000;
  memoryLimitMb = 256;
  maxCodeBytes = 65536;

  ngOnInit(): void {
    void this.load();
  }

  statusLabel(challenge: ManageChallenge): string {
    return MANAGE_CHALLENGE_STATUS_LABELS[challenge.status];
  }

  validationLabel(challenge: ManageChallenge): string {
    return VALIDATION_STATUS_LABELS[challenge.validationStatus];
  }

  difficultyLabel(difficulty: ChallengeDifficulty): string {
    return CHALLENGE_DIFFICULTY_LABELS[difficulty];
  }

  draftKindLabel(draft: ImportedDraft): string {
    return GENERATION_KIND_LABELS[draft.kind];
  }

  draftTitle(draft: ImportedDraft): string | null {
    const title = draft.content['title'];
    return typeof title === 'string' && title.trim() !== '' ? title : null;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.listError.set(null);
    this.draftsError.set(null);
    try {
      this.challenges.set(await firstValueFrom(this.api.listMyChallenges()));
    } catch (error) {
      this.listError.set(friendlyProblemMessage(error));
    }
    try {
      this.drafts.set(await firstValueFrom(this.api.listAiDrafts()));
    } catch (error) {
      this.draftsError.set(friendlyProblemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  edit(challenge: ManageChallenge): void {
    const content = challenge.content;
    this.editingId.set(challenge.id);
    this.title = content.title;
    this.difficulty = content.difficulty;
    this.tagsText = content.tags.join('\n');
    this.objectivesText = content.objectives.join('\n');
    this.statement = content.statement;
    this.constraintsText = content.constraints.join('\n');
    this.inputContract = content.inputContract;
    this.outputContract = content.outputContract;
    this.examplesText = JSON.stringify(content.examples, null, 2);
    this.starterCode.set(content.starterCode['JAVA'] ?? '');
    this.referenceCode.set(content.referenceSolution.code);
    this.publicTestsText = JSON.stringify(content.publicTests, null, 2);
    this.hiddenTestsText = JSON.stringify(content.hiddenTests, null, 2);
    this.expectedComplexity = content.expectedComplexity;
    this.hintsText = content.hints.join('\n');
    this.rationale = content.rationale;
    this.timeLimitMs = challenge.timeLimitMs ?? 2000;
    this.memoryLimitMb = challenge.memoryLimitMb ?? 256;
    this.maxCodeBytes = challenge.maxCodeBytes ?? 65536;
    this.formError.set(null);
  }

  resetForm(): void {
    this.editingId.set(null);
    this.title = '';
    this.tagsText = '';
    this.objectivesText = '';
    this.statement = '';
    this.constraintsText = '';
    this.inputContract = '';
    this.outputContract = '';
    this.starterCode.set('');
    this.referenceCode.set('');
    this.hintsText = '';
    this.rationale = '';
    this.formError.set(null);
  }

  async save(): Promise<void> {
    if (this.saving()) {
      return;
    }
    const content = this.buildContent();
    if (!content) {
      return;
    }
    this.saving.set(true);
    this.formError.set(null);
    const request = {
      content,
      timeLimitMs: this.timeLimitMs,
      memoryLimitMb: this.memoryLimitMb,
      maxCodeBytes: this.maxCodeBytes,
    };
    try {
      const editingId = this.editingId();
      if (editingId) {
        await firstValueFrom(this.api.updateChallenge(editingId, request));
        this.toast.success('Nova versão salva. A validação anterior foi invalidada.');
      } else {
        await firstValueFrom(this.api.createChallenge(request));
        this.toast.success('Desafio criado como rascunho.');
      }
      this.resetForm();
      await this.load();
    } catch (error) {
      this.formError.set(friendlyProblemMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  async submitForReview(challenge: ManageChallenge): Promise<void> {
    await this.act(
      () => firstValueFrom(this.api.submitForReview(challenge.id)),
      'Desafio enviado para revisão humana.',
    );
  }

  async review(challenge: ManageChallenge, approve: boolean): Promise<void> {
    await this.act(
      () => firstValueFrom(this.api.reviewChallenge(challenge.id, approve)),
      approve ? 'Desafio aprovado na revisão.' : 'Desafio rejeitado na revisão.',
    );
  }

  async validate(challenge: ManageChallenge): Promise<void> {
    if (this.acting()) {
      return;
    }
    this.acting.set(true);
    this.actionError.set(null);
    this.actionInfo.set(null);
    try {
      const result = await firstValueFrom(this.api.validateChallenge(challenge.id));
      this.actionInfo.set(
        `Validação enfileirada (job ${result.jobRef}, expira em ${formatDateTimePtBr(result.expiresAt)}).`,
      );
      await this.load();
    } catch (error) {
      this.actionError.set(friendlyProblemMessage(error));
    } finally {
      this.acting.set(false);
    }
  }

  async publish(challenge: ManageChallenge): Promise<void> {
    await this.act(
      () => firstValueFrom(this.api.publishChallenge(challenge.id)),
      'Desafio publicado.',
    );
  }

  private async act(run: () => Promise<ManageChallenge>, successMessage: string): Promise<void> {
    if (this.acting()) {
      return;
    }
    this.acting.set(true);
    this.actionError.set(null);
    this.actionInfo.set(null);
    try {
      await run();
      this.toast.success(successMessage);
      await this.load();
    } catch (error) {
      this.actionError.set(friendlyProblemMessage(error));
    } finally {
      this.acting.set(false);
    }
  }

  private buildContent(): ChallengeContent | null {
    const examples = parseJsonList<ChallengeExample>(this.examplesText);
    const publicTests = parseJsonList<ChallengeTestCase>(this.publicTestsText);
    const hiddenTests = parseJsonList<ChallengeTestCase>(this.hiddenTestsText);
    if (!examples || examples.length === 0) {
      this.formError.set('Exemplos precisam ser uma lista JSON não vazia de {input, output}.');
      return null;
    }
    if (!publicTests || publicTests.length === 0) {
      this.formError.set('Testes públicos precisam ser uma lista JSON não vazia.');
      return null;
    }
    if (!hiddenTests || hiddenTests.length === 0) {
      this.formError.set('Testes ocultos precisam ser uma lista JSON não vazia.');
      return null;
    }
    const tags = splitLines(this.tagsText);
    const objectives = splitLines(this.objectivesText);
    const constraints = splitLines(this.constraintsText);
    const hints = splitLines(this.hintsText);
    if (
      tags.length === 0 ||
      objectives.length === 0 ||
      constraints.length === 0 ||
      hints.length === 0
    ) {
      this.formError.set(
        'Tags, objetivos, restrições e dicas precisam de ao menos uma linha cada.',
      );
      return null;
    }
    if (!this.referenceCode().trim()) {
      this.formError.set('A solução de referência é obrigatória para validar o desafio.');
      return null;
    }
    return {
      title: this.title.trim(),
      difficulty: this.difficulty,
      tags,
      objectives,
      statement: this.statement.trim(),
      constraints,
      inputContract: this.inputContract.trim(),
      outputContract: this.outputContract.trim(),
      examples,
      starterCode: { JAVA: this.starterCode() },
      referenceSolution: { language: 'JAVA', code: this.referenceCode() },
      publicTests,
      hiddenTests,
      expectedComplexity: this.expectedComplexity.trim(),
      hints,
      rationale: this.rationale.trim(),
    };
  }
}

function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

function parseJsonList<T>(text: string): T[] | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}
