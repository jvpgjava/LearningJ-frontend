import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { debounceTime, filter, firstValueFrom, Subject, switchMap, tap } from 'rxjs';
import { IdentityApiService } from '../../core/auth/identity-api.service';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { FormFieldComponent } from '../../shared/ui/form-field/form-field.component';
import { SkeletonComponent } from '../../shared/ui/skeleton/skeleton.component';
import { CreatorApiService } from '../education/data-access/creator-api.service';
import type {
  BlockKind,
  Collaborator,
  CourseDetail,
  CourseLevel,
  IndexStatusResponse,
  LessonKind,
  Material,
  MetricsResponse,
  RevisionResponse,
} from '../education/data-access/education.models';
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  BLOCK_KIND_LABELS,
  LESSON_KIND_LABELS,
  MATERIAL_STATUS_LABELS,
  MAX_UPLOAD_SIZE_BYTES,
  MIN_UPLOAD_SIZE_BYTES,
  STATUS_LABELS,
} from '../education/data-access/education.models';
import { MaterialApiService } from '../education/data-access/material-api.service';
import {
  INDEX_STATE_LABELS,
  isIndexingInProgress,
  type MaterialIndexStatus,
} from '../ai/data-access/ai.models';
import { KnowledgeApiService } from '../ai/data-access/knowledge-api.service';
import { formatDateTimePtBr } from '../../shared/format-date';

type SaveState = 'idle' | 'saving' | 'saved' | 'conflict' | 'error';

const AUTOSAVE_DELAY_MS = 1200;

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

@Component({
  selector: 'app-course-editor-page',
  imports: [FormFieldComponent, FormsModule, RouterLink, SkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <app-skeleton [lines]="6" />
    } @else if (error()) {
      <p class="notice notice-error" role="alert">{{ error() }}</p>
      <p>
        <a class="btn btn-secondary" routerLink="/creator/cursos">Voltar a meus cursos</a>
      </p>
    } @else if (course()) {
      <p>
        <a class="btn btn-secondary" routerLink="/creator/cursos">Voltar a meus cursos</a>
        <a class="btn btn-primary" [routerLink]="['/creator/cursos', course()?.id, 'avaliacoes']">
          Avaliações (questões e quizzes)
        </a>
      </p>
      <h1>Editar curso: {{ course()?.title }}</h1>
      <p>
        Status: <strong>{{ statusLabel(course()!.status) }}</strong> · Versão
        {{ course()?.version }}
        @if (course()?.scheduledAt) {
          · Publicação agendada para {{ formatDateTime(course()?.scheduledAt) }}
        }
      </p>

      <section aria-labelledby="titulo-dados">
        <h2 id="titulo-dados">Dados do curso</h2>
        @if (!isEditable()) {
          <p>
            Este curso não pode mais ser editado neste estado. Restaure uma revisão para voltar ao
            rascunho, quando aplicável.
          </p>
        }
        <form novalidate>
          <app-form-field controlId="editor-titulo" label="Título" [required]="true">
            <input
              id="editor-titulo"
              class="field-input"
              type="text"
              name="title"
              [(ngModel)]="title"
              (ngModelChange)="queueAutosave()"
              [disabled]="!isEditable()"
              maxlength="200"
            />
          </app-form-field>
          <app-form-field controlId="editor-descricao" label="Descrição">
            <textarea
              id="editor-descricao"
              class="field-textarea"
              name="description"
              rows="3"
              [(ngModel)]="description"
              (ngModelChange)="queueAutosave()"
              [disabled]="!isEditable()"
              maxlength="2000"
            ></textarea>
          </app-form-field>
          <app-form-field controlId="editor-nivel" label="Nível">
            <select
              id="editor-nivel"
              class="field-select"
              name="level"
              [(ngModel)]="level"
              (ngModelChange)="queueAutosave()"
              [disabled]="!isEditable()"
            >
              <option value="">Sem nível definido</option>
              <option value="BEGINNER">Iniciante</option>
              <option value="INTERMEDIATE">Intermediário</option>
              <option value="ADVANCED">Avançado</option>
              <option value="ALL">Todos os níveis</option>
            </select>
          </app-form-field>
          <app-form-field controlId="editor-carga" label="Carga horária (horas)">
            <input
              id="editor-carga"
              class="field-input"
              type="number"
              name="workloadHours"
              [(ngModel)]="workloadHours"
              (ngModelChange)="queueAutosave()"
              [disabled]="!isEditable()"
              min="1"
              max="10000"
              inputmode="numeric"
            />
          </app-form-field>
          <app-form-field controlId="editor-capa" label="URL da capa">
            <input
              id="editor-capa"
              class="field-input"
              type="url"
              name="coverUrl"
              [(ngModel)]="coverUrl"
              (ngModelChange)="queueAutosave()"
              [disabled]="!isEditable()"
              maxlength="500"
              autocomplete="off"
            />
          </app-form-field>
          <app-form-field controlId="editor-objetivos" label="Objetivos (um por linha)">
            <textarea
              id="editor-objetivos"
              class="field-textarea"
              name="objectives"
              rows="3"
              [(ngModel)]="objectivesText"
              (ngModelChange)="queueAutosave()"
              [disabled]="!isEditable()"
            ></textarea>
          </app-form-field>
          <app-form-field controlId="editor-tags" label="Tags (slugs separados por vírgula)">
            <input
              id="editor-tags"
              class="field-input"
              type="text"
              name="tagSlugs"
              [(ngModel)]="tagSlugsText"
              (ngModelChange)="queueAutosave()"
              [disabled]="!isEditable()"
              autocomplete="off"
            />
          </app-form-field>
        </form>
        <p role="status">
          @if (saveState() === 'saving') {
            Salvando…
          } @else if (saveState() === 'saved') {
            Alterações salvas.
          } @else if (saveState() === 'conflict') {
            Outra edição foi salva antes da sua. Recarregue para ver a versão atual.
            <button type="button" class="btn btn-secondary" (click)="loadCourse()">
              Recarregar
            </button>
          } @else if (saveState() === 'error') {
            Falha ao salvar. Suas alterações não foram perdidas; tente novamente.
            <button type="button" class="btn btn-secondary" (click)="saveCourseFields()">
              Tentar salvar
            </button>
          }
        </p>
      </section>

      <section aria-labelledby="titulo-estrutura">
        <h2 id="titulo-estrutura">Módulos, aulas e blocos</h2>
        @if (!isEditable()) {
          <p>A estrutura só pode ser alterada em rascunho ou em revisão.</p>
        }
        <ol>
          @for (module of course()?.modules ?? []; track module.id) {
            <li class="module">
              <div class="row">
                <input
                  class="field-input"
                  type="text"
                  [value]="module.title"
                  [disabled]="!isEditable()"
                  (change)="renameModule(module.id, $event)"
                  [attr.aria-label]="'Título do módulo ' + module.title"
                  maxlength="200"
                />
                <button
                  type="button"
                  class="btn btn-secondary"
                  [disabled]="!isEditable() || module.position === 0"
                  (click)="moveModule(module, -1)"
                >
                  Subir
                </button>
                <button
                  type="button"
                  class="btn btn-secondary"
                  [disabled]="!isEditable()"
                  (click)="moveModule(module, 1)"
                >
                  Descer
                </button>
                <button
                  type="button"
                  class="btn btn-danger"
                  [disabled]="!isEditable()"
                  (click)="deleteModule(module.id)"
                >
                  Excluir módulo
                </button>
              </div>
              <ol>
                @for (lesson of module.lessons; track lesson.id) {
                  <li class="lesson">
                    <div class="row">
                      <input
                        class="field-input"
                        type="text"
                        [value]="lesson.title"
                        [disabled]="!isEditable()"
                        (change)="renameLesson(module.id, lesson, $event)"
                        [attr.aria-label]="'Título da aula ' + lesson.title"
                        maxlength="200"
                      />
                      <select
                        class="field-select"
                        [value]="lesson.kind"
                        [disabled]="!isEditable()"
                        (change)="changeLessonKind(module.id, lesson, $event)"
                        [attr.aria-label]="'Tipo da aula ' + lesson.title"
                      >
                        <option value="TEXT">Texto</option>
                        <option value="VIDEO">Vídeo</option>
                        <option value="CODE">Código</option>
                      </select>
                      <button
                        type="button"
                        class="btn btn-secondary"
                        [disabled]="!isEditable() || lesson.position === 0"
                        (click)="moveLesson(module.id, lesson, -1)"
                      >
                        Subir
                      </button>
                      <button
                        type="button"
                        class="btn btn-secondary"
                        [disabled]="!isEditable()"
                        (click)="moveLesson(module.id, lesson, 1)"
                      >
                        Descer
                      </button>
                      <button
                        type="button"
                        class="btn btn-danger"
                        [disabled]="!isEditable()"
                        (click)="deleteLesson(module.id, lesson.id)"
                      >
                        Excluir aula
                      </button>
                    </div>
                    <ul>
                      @for (block of lesson.blocks; track block.id) {
                        <li class="block">
                          <span>{{ blockKindLabel(block.kind) }}: </span>
                          @if (editingBlockId() === block.id) {
                            <textarea
                              class="field-textarea"
                              rows="3"
                              [(ngModel)]="editingBlockContent"
                              [ngModelOptions]="{ standalone: true }"
                              maxlength="20000"
                            ></textarea>
                            <button
                              type="button"
                              class="btn btn-primary"
                              (click)="saveBlock(module.id, lesson.id, block)"
                            >
                              Salvar bloco
                            </button>
                            <button
                              type="button"
                              class="btn btn-secondary"
                              (click)="cancelBlockEdit()"
                            >
                              Cancelar
                            </button>
                          } @else {
                            <pre>{{ block.content }}</pre>
                            <button
                              type="button"
                              class="btn btn-secondary"
                              [disabled]="!isEditable()"
                              (click)="startBlockEdit(block)"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              class="btn btn-secondary"
                              [disabled]="!isEditable() || block.position === 0"
                              (click)="moveBlock(module.id, lesson.id, block, -1)"
                            >
                              Subir
                            </button>
                            <button
                              type="button"
                              class="btn btn-secondary"
                              [disabled]="!isEditable()"
                              (click)="moveBlock(module.id, lesson.id, block, 1)"
                            >
                              Descer
                            </button>
                            <button
                              type="button"
                              class="btn btn-danger"
                              [disabled]="!isEditable()"
                              (click)="deleteBlock(module.id, lesson.id, block.id)"
                            >
                              Excluir
                            </button>
                          }
                        </li>
                      }
                    </ul>
                    @if (isEditable()) {
                      <form (submit)="onCreateBlock($event, module.id, lesson.id)" novalidate>
                        <div class="row">
                          <select
                            class="field-select"
                            name="kind"
                            [(ngModel)]="newBlockKind[lesson.id]"
                            aria-label="Tipo do novo bloco"
                          >
                            <option value="MARKDOWN">Markdown</option>
                            <option value="TEXT">Texto</option>
                            <option value="CODE">Código</option>
                            <option value="VIDEO">Vídeo</option>
                          </select>
                          <input
                            class="field-input"
                            type="text"
                            name="content"
                            [(ngModel)]="newBlockContent[lesson.id]"
                            placeholder="Conteúdo do bloco"
                            maxlength="20000"
                            aria-label="Conteúdo do novo bloco"
                          />
                          <button type="submit" class="btn btn-secondary">Adicionar bloco</button>
                        </div>
                      </form>
                    }
                  </li>
                }
              </ol>
              @if (isEditable()) {
                <form (submit)="onCreateLesson($event, module.id)" novalidate>
                  <div class="row">
                    <input
                      class="field-input"
                      type="text"
                      name="title"
                      [(ngModel)]="newLessonTitle[module.id]"
                      placeholder="Título da nova aula"
                      maxlength="200"
                      aria-label="Título da nova aula"
                    />
                    <select
                      class="field-select"
                      name="kind"
                      [(ngModel)]="newLessonKind[module.id]"
                      aria-label="Tipo da nova aula"
                    >
                      <option value="TEXT">Texto</option>
                      <option value="VIDEO">Vídeo</option>
                      <option value="CODE">Código</option>
                    </select>
                    <button type="submit" class="btn btn-secondary">Adicionar aula</button>
                  </div>
                </form>
              }
            </li>
          }
        </ol>
        @if (isEditable()) {
          <form (submit)="onCreateModule($event)" novalidate>
            <div class="row">
              <input
                class="field-input"
                type="text"
                name="title"
                [(ngModel)]="newModuleTitle"
                placeholder="Título do novo módulo"
                maxlength="200"
                aria-label="Título do novo módulo"
              />
              <button type="submit" class="btn btn-secondary">Adicionar módulo</button>
            </div>
          </form>
        }
      </section>

      <section aria-labelledby="titulo-fluxo">
        <h2 id="titulo-fluxo">Fluxo de publicação</h2>
        @if (course()?.status === 'DRAFT') {
          <p>
            <button type="button" class="btn btn-primary" (click)="submitReview()">
              Enviar para revisão
            </button>
          </p>
        }
        @if (course()?.status === 'IN_REVIEW' && canReview()) {
          <form (submit)="onReview($event)" novalidate>
            <app-form-field
              controlId="revisao-parecer"
              label="Parecer (obrigatório para rejeitar)"
              [error]="reviewError()"
            >
              <textarea
                id="revisao-parecer"
                class="field-textarea"
                name="comment"
                rows="3"
                [(ngModel)]="reviewComment"
                maxlength="2000"
              ></textarea>
            </app-form-field>
            <p>
              <button
                type="button"
                class="btn btn-primary"
                [disabled]="reviewing()"
                (click)="approveCourse()"
              >
                {{ reviewing() ? 'Enviando…' : 'Aprovar' }}
              </button>
              <button
                type="button"
                class="btn btn-danger"
                [disabled]="reviewing()"
                (click)="rejectCourse()"
              >
                {{ reviewing() ? 'Enviando…' : 'Rejeitar' }}
              </button>
            </p>
          </form>
        }
        @if (course()?.status === 'APPROVED') {
          <p>
            <button type="button" class="btn btn-primary" (click)="publishCourse()">
              Publicar agora
            </button>
          </p>
          <form (submit)="onSchedule($event)" novalidate>
            <app-form-field
              controlId="agendar-data"
              label="Agendar publicação (data e hora, UTC)"
              [error]="scheduleError()"
            >
              <input
                id="agendar-data"
                class="field-input"
                type="datetime-local"
                name="publishAt"
                [(ngModel)]="scheduleAt"
                [attr.aria-invalid]="scheduleError() ? true : null"
              />
            </app-form-field>
            <p>
              <button type="submit" class="btn btn-secondary">Agendar publicação</button>
            </p>
          </form>
        }
        @if (course()?.status === 'PUBLISHED') {
          <p>
            <button type="button" class="btn btn-danger" (click)="archiveCourse()">
              Arquivar curso
            </button>
          </p>
        }
      </section>

      <section aria-labelledby="titulo-colaboradores">
        <h2 id="titulo-colaboradores">Colaboradores</h2>
        @if (collaboratorsError()) {
          <p class="notice notice-error" role="alert">{{ collaboratorsError() }}</p>
        } @else if (collaborators().length === 0) {
          <p>Nenhum colaborador. Só o dono do curso pode adicionar colaboradores.</p>
        } @else {
          <ul>
            @for (collaborator of collaborators(); track collaborator.userId) {
              <li>
                {{ collaborator.userId }} — edita: {{ collaborator.canEdit ? 'sim' : 'não' }} ·
                publica:
                {{ collaborator.canPublish ? 'sim' : 'não' }}
                <button
                  type="button"
                  class="btn btn-secondary"
                  (click)="toggleCollaborator(collaborator, 'canEdit')"
                >
                  {{ collaborator.canEdit ? 'Retirar edição' : 'Permitir edição' }}
                </button>
                <button
                  type="button"
                  class="btn btn-secondary"
                  (click)="toggleCollaborator(collaborator, 'canPublish')"
                >
                  {{ collaborator.canPublish ? 'Retirar publicação' : 'Permitir publicação' }}
                </button>
                <button
                  type="button"
                  class="btn btn-danger"
                  (click)="removeCollaborator(collaborator.userId)"
                >
                  Remover
                </button>
              </li>
            }
          </ul>
        }
        <form (submit)="onAddCollaborator($event)" novalidate>
          <div class="row">
            <input
              class="field-input"
              type="text"
              name="userId"
              [(ngModel)]="newCollaboratorId"
              placeholder="ID do usuário (UUID)"
              aria-label="ID do usuário colaborador"
            />
            <label>
              <input type="checkbox" name="canEdit" [(ngModel)]="newCollaboratorCanEdit" />
              Pode editar
            </label>
            <label>
              <input type="checkbox" name="canPublish" [(ngModel)]="newCollaboratorCanPublish" />
              Pode publicar
            </label>
            <button type="submit" class="btn btn-secondary">Adicionar colaborador</button>
          </div>
        </form>
      </section>

      <section aria-labelledby="titulo-materiais">
        <h2 id="titulo-materiais">Materiais</h2>
        <form (submit)="onUpload($event)" novalidate>
          <div class="row">
            <input
              class="field-input"
              type="file"
              name="file"
              (change)="onFileSelected($event)"
              aria-label="Arquivo do material"
            />
            <input
              class="field-input"
              type="text"
              name="license"
              [(ngModel)]="uploadLicense"
              placeholder="Licença (opcional)"
              maxlength="200"
              aria-label="Licença do material"
            />
            <label>
              <input type="checkbox" name="indexEligible" [(ngModel)]="uploadIndexEligible" />
              Elegível para indexação
            </label>
            <button type="submit" class="btn btn-primary" [disabled]="uploading()">
              {{ uploading() ? 'Enviando…' : 'Enviar material' }}
            </button>
          </div>
        </form>
        @if (uploadError()) {
          <p class="notice notice-error" role="alert">{{ uploadError() }}</p>
        }
        @if (uploadProgress() !== null) {
          <p role="status">Enviando arquivo… {{ uploadProgress() }}%</p>
          <progress [value]="uploadProgress()" max="100">{{ uploadProgress() }}%</progress>
        }
        @if (materialsError()) {
          <p class="notice notice-error" role="alert">{{ materialsError() }}</p>
        } @else if (materials().length === 0) {
          <p>Nenhum material enviado.</p>
        } @else {
          <ul>
            @for (material of materials(); track material.id) {
              <li>
                {{ material.fileName }} ({{ formatSize(material.sizeBytes) }}) —
                {{ materialStatusLabel(material.status) }}
                @if (material.license) {
                  · licença: {{ material.license }}
                }
                @if (material.status === 'VALIDATED') {
                  <button
                    type="button"
                    class="btn btn-secondary"
                    (click)="downloadMaterial(material.id)"
                  >
                    Baixar
                  </button>
                }
                @if (material.status === 'VALIDATED' || material.status === 'QUARANTINED') {
                  <button
                    type="button"
                    class="btn btn-danger"
                    (click)="revokeMaterial(material.id)"
                  >
                    Revogar
                  </button>
                }
                @if (knowledgeStatus()[material.id]; as status) {
                  <span class="meta">
                    · indexação: {{ indexStateLabel(status.state) }}
                    @if (status.revision !== null) {
                      (revisão {{ status.revision }}, {{ status.chunkCount }} trechos)
                    }
                    @if (status.failureCode) {
                      · falha: {{ status.failureCode }}
                    }
                  </span>
                } @else if (knowledgeError()[material.id]) {
                  <span class="meta">· indexação indisponível</span>
                }
                @if (material.status === 'VALIDATED' && material.indexEligible) {
                  <button
                    type="button"
                    class="btn btn-secondary"
                    [disabled]="reindexingId() === material.id"
                    (click)="reindexMaterial(material.id)"
                  >
                    {{ reindexingId() === material.id ? 'Reindexando…' : 'Reindexar' }}
                  </button>
                }
              </li>
            }
          </ul>
        }
        <p>
          <button
            type="button"
            class="btn btn-secondary"
            [disabled]="refreshingIndex()"
            (click)="refreshKnowledgeStatus()"
          >
            {{ refreshingIndex() ? 'Atualizando…' : 'Atualizar status de indexação' }}
          </button>
        </p>
        @if (indexStatusError()) {
          <p class="notice notice-error" role="alert">{{ indexStatusError() }}</p>
        } @else if (indexStatus().length > 0) {
          <h3>Status de indexação</h3>
          <ul>
            @for (item of indexStatus(); track item.materialId) {
              <li>{{ item.fileName }} — {{ item.indexStatus }}</li>
            }
          </ul>
        }
      </section>

      <section aria-labelledby="titulo-metricas">
        <h2 id="titulo-metricas">Métricas</h2>
        @if (metricsError()) {
          <p class="notice notice-error" role="alert">{{ metricsError() }}</p>
        } @else if (metrics()) {
          <dl>
            <dt>Matrículas</dt>
            <dd>{{ metrics()?.enrollments }}</dd>
            <dt>Matrículas ativas</dt>
            <dd>{{ metrics()?.activeEnrollments }}</dd>
            <dt>Conclusões</dt>
            <dd>{{ metrics()?.completions }}</dd>
            <dt>Progresso médio</dt>
            <dd>{{ metrics()?.averageProgressPercent }}%</dd>
            <dt>Aulas</dt>
            <dd>{{ metrics()?.lessons }}</dd>
            <dt>Materiais validados</dt>
            <dd>{{ metrics()?.materialsValidated }}</dd>
            <dt>Materiais em quarentena</dt>
            <dd>{{ metrics()?.materialsQuarantined }}</dd>
          </dl>
        }
      </section>

      <section aria-labelledby="titulo-revisoes">
        <h2 id="titulo-revisoes">Histórico de revisões</h2>
        @if (revisionsError()) {
          <p class="notice notice-error" role="alert">{{ revisionsError() }}</p>
        } @else if (revisions().length === 0) {
          <p>Nenhuma revisão registrada.</p>
        } @else {
          <ul>
            @for (revision of revisions(); track revision.id) {
              <li>
                Versão {{ revision.version }} — {{ revision.title }} ({{
                  formatDateTime(revision.createdAt)
                }})
                <button
                  type="button"
                  class="btn btn-secondary"
                  (click)="restoreRevision(revision.version)"
                >
                  Restaurar como rascunho
                </button>
              </li>
            }
          </ul>
        }
      </section>

      <section aria-labelledby="titulo-previa">
        <h2 id="titulo-previa">Prévia privada</h2>
        <p>
          <button type="button" class="btn btn-secondary" (click)="togglePreview()">
            {{ preview() ? 'Ocultar prévia' : 'Ver prévia do curso' }}
          </button>
        </p>
        @if (previewError()) {
          <p class="notice notice-error" role="alert">{{ previewError() }}</p>
        } @else if (preview()) {
          <article class="preview">
            <p><strong>Prévia privada — conteúdo ainda não publicado.</strong></p>
            <h3>{{ preview()?.title }}</h3>
            @if (preview()?.description) {
              <p>{{ preview()?.description }}</p>
            }
            <ol>
              @for (module of preview()?.modules ?? []; track module.id) {
                <li>
                  <strong>{{ module.title }}</strong>
                  <ol>
                    @for (lesson of module.lessons; track lesson.id) {
                      <li>{{ lesson.title }} ({{ lessonKindLabel(lesson.kind) }})</li>
                    }
                  </ol>
                </li>
              }
            </ol>
          </article>
        }
      </section>
    }
  `,
  styles: `
    section {
      margin-top: 2rem;
    }

    form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      max-width: 40rem;
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }

    .row .field-input {
      flex: 1 1 12rem;
    }

    .module,
    .lesson {
      margin-top: 1rem;
    }

    .block pre {
      white-space: pre-wrap;
      word-break: break-word;
      background: var(--color-surface);
      padding: 0.5rem;
      border-radius: var(--radius-sm);
    }

    .preview {
      padding: 1rem;
      border: 1px dashed var(--color-border-strong);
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

    .btn + .btn {
      margin-left: 0.5rem;
    }
  `,
})
export class CourseEditorPageComponent implements OnInit {
  protected readonly formatDateTime = formatDateTimePtBr;
  private readonly route = inject(ActivatedRoute);
  private readonly creator = inject(CreatorApiService);
  private readonly materialsApi = inject(MaterialApiService);
  private readonly knowledge = inject(KnowledgeApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly identity = inject(IdentityApiService);
  private readonly toast = inject(ToastService);
  private readonly document = inject(DOCUMENT);

  private readonly autosaveRequest = new Subject<void>();

  readonly course = signal<CourseDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly saveState = signal<SaveState>('idle');

  readonly collaborators = signal<readonly Collaborator[]>([]);
  readonly collaboratorsError = signal<string | null>(null);
  readonly materials = signal<readonly Material[]>([]);
  readonly materialsError = signal<string | null>(null);
  readonly metrics = signal<MetricsResponse | null>(null);
  readonly metricsError = signal<string | null>(null);
  readonly indexStatus = signal<readonly IndexStatusResponse[]>([]);
  readonly indexStatusError = signal<string | null>(null);
  readonly knowledgeStatus = signal<Readonly<Record<string, MaterialIndexStatus>>>({});
  readonly knowledgeError = signal<Readonly<Record<string, string>>>({});
  readonly reindexingId = signal<string | null>(null);
  readonly refreshingIndex = signal(false);
  private destroyed = false;
  readonly revisions = signal<readonly RevisionResponse[]>([]);
  readonly revisionsError = signal<string | null>(null);
  readonly preview = signal<CourseDetail | null>(null);
  readonly previewError = signal<string | null>(null);

  readonly reviewError = signal<string | undefined>(undefined);
  readonly reviewing = signal(false);
  readonly scheduleError = signal<string | undefined>(undefined);
  readonly uploadError = signal<string | null>(null);
  readonly uploadProgress = signal<number | null>(null);
  readonly uploading = signal(false);
  readonly editingBlockId = signal<string | null>(null);

  title = '';
  description = '';
  level = '';
  workloadHours: number | null = null;
  coverUrl = '';
  objectivesText = '';
  tagSlugsText = '';

  newModuleTitle = '';
  newLessonTitle: Record<string, string> = {};
  newLessonKind: Record<string, LessonKind> = {};
  newBlockKind: Record<string, BlockKind> = {};
  newBlockContent: Record<string, string> = {};
  editingBlockContent = '';

  reviewComment = '';
  scheduleAt = '';

  newCollaboratorId = '';
  newCollaboratorCanEdit = true;
  newCollaboratorCanPublish = false;

  uploadLicense = '';
  uploadIndexEligible = false;
  private selectedFile: File | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
    });
    this.autosaveRequest
      .pipe(
        debounceTime(AUTOSAVE_DELAY_MS),
        switchMap(() => this.saveCourseFields()),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  ngOnInit(): void {
    this.loadCourse();
  }

  statusLabel(status: CourseDetail['status']): string {
    return STATUS_LABELS[status];
  }

  lessonKindLabel(kind: string): string {
    return LESSON_KIND_LABELS[kind as LessonKind] ?? kind;
  }

  blockKindLabel(kind: string): string {
    return BLOCK_KIND_LABELS[kind as BlockKind] ?? kind;
  }

  materialStatusLabel(status: Material['status']): string {
    return MATERIAL_STATUS_LABELS[status];
  }

  formatSize(bytes: number): string {
    return formatBytes(bytes);
  }

  isEditable(): boolean {
    const status = this.course()?.status;
    return status === 'DRAFT' || status === 'IN_REVIEW';
  }

  canReview(): boolean {
    return this.identity.hasPermission('creator:review');
  }

  queueAutosave(): void {
    if (!this.isEditable()) {
      return;
    }
    this.autosaveRequest.next();
  }

  async loadCourse(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Curso não encontrado.');
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      const course = await firstValueFrom(this.creator.getCourse(id));
      this.applyCourse(course);
      void this.loadCollaborators();
      void this.loadMaterials();
      void this.loadMetrics();
      void this.loadIndexStatus();
      void this.loadRevisions();
    } catch (error) {
      this.error.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  /** Salva os campos do curso com versão otimista; devolve o novo estado. */
  async saveCourseFields(): Promise<void> {
    const course = this.course();
    if (!course || !this.isEditable()) {
      return;
    }
    const title = this.title.trim();
    if (!title || title.length > 200) {
      this.saveState.set('error');
      this.toast.error('O título é obrigatório e tem no máximo 200 caracteres.');
      return;
    }
    if (this.description.length > 2000) {
      this.saveState.set('error');
      this.toast.error('A descrição tem no máximo 2000 caracteres.');
      return;
    }
    const workloadHours = this.workloadHours;
    if (workloadHours !== null && (workloadHours < 1 || workloadHours > 10000)) {
      this.saveState.set('error');
      this.toast.error('A carga horária deve estar entre 1 e 10000 horas.');
      return;
    }
    this.saveState.set('saving');
    try {
      const updated = await firstValueFrom(
        this.creator.updateCourse(course.id, {
          title,
          description: this.description.trim() || undefined,
          level: (this.level || undefined) as CourseLevel | undefined,
          workloadHours: workloadHours ?? undefined,
          coverUrl: this.coverUrl.trim() || undefined,
          tagSlugs: this.parseList(this.tagSlugsText),
          objectives: this.parseLines(this.objectivesText),
          // O backend substitui categoria e pré-requisitos a cada PATCH: sem
          // estes campos, o autosave apagaria a categoria e os pré-requisitos
          // do curso. O editor não tem campos para eles, então repassa os
          // valores carregados do curso.
          categorySlug: course.categorySlug ?? undefined,
          prerequisiteIds: [...(course.prerequisites ?? [])],
          expectedVersion: course.version,
        }),
      );
      this.course.update((current) =>
        current ? { ...current, title: updated.title, version: updated.version } : current,
      );
      this.saveState.set('saved');
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        this.saveState.set('conflict');
      } else {
        this.saveState.set('error');
      }
      this.toast.error(problemMessage(error));
    }
  }

  async onCreateModule(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const course = this.course();
    const title = this.newModuleTitle.trim();
    if (!course || !title) {
      return;
    }
    try {
      await firstValueFrom(this.creator.createModule(course.id, { title }));
      this.newModuleTitle = '';
      this.toast.success('Módulo criado.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async renameModule(moduleId: string, event: Event): Promise<void> {
    const course = this.course();
    const input = event.target as HTMLInputElement;
    const title = input.value.trim();
    const module = course?.modules.find((item) => item.id === moduleId);
    if (!course || !module || !title || title === module.title) {
      if (module) {
        input.value = module.title;
      }
      return;
    }
    try {
      await firstValueFrom(
        this.creator.updateModule(course.id, moduleId, {
          title,
          position: module.position,
          expectedVersion: module.version,
        }),
      );
      await this.loadCourse();
    } catch (error) {
      input.value = module.title;
      this.toast.error(problemMessage(error));
    }
  }

  async moveModule(module: CourseDetail['modules'][number], delta: number): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    const position = module.position + delta;
    if (position < 0) {
      return;
    }
    try {
      await firstValueFrom(
        this.creator.updateModule(course.id, module.id, {
          title: module.title,
          position,
          expectedVersion: module.version,
        }),
      );
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async deleteModule(moduleId: string): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    try {
      await firstValueFrom(this.creator.deleteModule(course.id, moduleId));
      this.toast.success('Módulo excluído.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async onCreateLesson(event: SubmitEvent, moduleId: string): Promise<void> {
    event.preventDefault();
    const course = this.course();
    const title = (this.newLessonTitle[moduleId] ?? '').trim();
    if (!course || !title) {
      return;
    }
    try {
      await firstValueFrom(
        this.creator.createLesson(course.id, moduleId, {
          title,
          kind: this.newLessonKind[moduleId] ?? 'TEXT',
        }),
      );
      this.newLessonTitle[moduleId] = '';
      this.toast.success('Aula criada.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async renameLesson(
    moduleId: string,
    lesson: CourseDetail['modules'][number]['lessons'][number],
    event: Event,
  ): Promise<void> {
    const course = this.course();
    const input = event.target as HTMLInputElement;
    const title = input.value.trim();
    if (!course || !title || title === lesson.title) {
      input.value = lesson.title;
      return;
    }
    try {
      await firstValueFrom(
        this.creator.updateLesson(course.id, moduleId, lesson.id, {
          title,
          position: lesson.position,
          kind: lesson.kind,
          expectedVersion: lesson.version,
        }),
      );
      await this.loadCourse();
    } catch (error) {
      input.value = lesson.title;
      this.toast.error(problemMessage(error));
    }
  }

  async changeLessonKind(
    moduleId: string,
    lesson: CourseDetail['modules'][number]['lessons'][number],
    event: Event,
  ): Promise<void> {
    const course = this.course();
    const select = event.target as HTMLSelectElement;
    const kind = select.value as LessonKind;
    if (!course || kind === lesson.kind) {
      return;
    }
    try {
      await firstValueFrom(
        this.creator.updateLesson(course.id, moduleId, lesson.id, {
          title: lesson.title,
          position: lesson.position,
          kind,
          expectedVersion: lesson.version,
        }),
      );
      await this.loadCourse();
    } catch (error) {
      select.value = lesson.kind;
      this.toast.error(problemMessage(error));
    }
  }

  async moveLesson(
    moduleId: string,
    lesson: CourseDetail['modules'][number]['lessons'][number],
    delta: number,
  ): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    const position = lesson.position + delta;
    if (position < 0) {
      return;
    }
    try {
      await firstValueFrom(
        this.creator.updateLesson(course.id, moduleId, lesson.id, {
          title: lesson.title,
          position,
          kind: lesson.kind,
          expectedVersion: lesson.version,
        }),
      );
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async deleteLesson(moduleId: string, lessonId: string): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    try {
      await firstValueFrom(this.creator.deleteLesson(course.id, moduleId, lessonId));
      this.toast.success('Aula excluída.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async onCreateBlock(event: SubmitEvent, moduleId: string, lessonId: string): Promise<void> {
    event.preventDefault();
    const course = this.course();
    const content = (this.newBlockContent[lessonId] ?? '').trim();
    if (!course || !content) {
      return;
    }
    try {
      await firstValueFrom(
        this.creator.createBlock(course.id, moduleId, lessonId, {
          kind: this.newBlockKind[lessonId] ?? 'MARKDOWN',
          content,
        }),
      );
      this.newBlockContent[lessonId] = '';
      this.toast.success('Bloco criado.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  startBlockEdit(
    block: CourseDetail['modules'][number]['lessons'][number]['blocks'][number],
  ): void {
    this.editingBlockId.set(block.id);
    this.editingBlockContent = block.content;
  }

  cancelBlockEdit(): void {
    this.editingBlockId.set(null);
    this.editingBlockContent = '';
  }

  async saveBlock(
    moduleId: string,
    lessonId: string,
    block: CourseDetail['modules'][number]['lessons'][number]['blocks'][number],
  ): Promise<void> {
    const course = this.course();
    const content = this.editingBlockContent.trim();
    if (!course || !content) {
      return;
    }
    try {
      await firstValueFrom(
        this.creator.updateBlock(course.id, moduleId, lessonId, block.id, {
          kind: block.kind,
          content,
          position: block.position,
        }),
      );
      this.cancelBlockEdit();
      this.toast.success('Bloco atualizado.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async moveBlock(
    moduleId: string,
    lessonId: string,
    block: CourseDetail['modules'][number]['lessons'][number]['blocks'][number],
    delta: number,
  ): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    const position = block.position + delta;
    if (position < 0) {
      return;
    }
    try {
      await firstValueFrom(
        this.creator.updateBlock(course.id, moduleId, lessonId, block.id, {
          kind: block.kind,
          content: block.content,
          position,
        }),
      );
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async deleteBlock(moduleId: string, lessonId: string, blockId: string): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    try {
      await firstValueFrom(this.creator.deleteBlock(course.id, moduleId, lessonId, blockId));
      this.toast.success('Bloco excluído.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async submitReview(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    try {
      const updated = await firstValueFrom(this.creator.submitReview(course.id));
      this.applySummary(updated);
      this.toast.success('Curso enviado para revisão.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async onReview(event: SubmitEvent): Promise<void> {
    event.preventDefault();
  }

  async approveCourse(): Promise<void> {
    await this.reviewCourse('APPROVE');
  }

  async rejectCourse(): Promise<void> {
    this.reviewError.set(undefined);
    if (!this.reviewComment.trim()) {
      this.reviewError.set('A rejeição exige um parecer.');
      return;
    }
    await this.reviewCourse('REJECT');
  }

  private async reviewCourse(decision: 'APPROVE' | 'REJECT'): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.reviewing.set(true);
    try {
      await firstValueFrom(
        this.creator.reviewCourse(course.id, {
          decision,
          comment: this.reviewComment.trim() || undefined,
        }),
      );
      this.reviewComment = '';
      this.toast.success(decision === 'APPROVE' ? 'Curso aprovado.' : 'Curso rejeitado.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.reviewing.set(false);
    }
  }

  async publishCourse(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    try {
      const updated = await firstValueFrom(this.creator.publishCourse(course.id));
      this.applySummary(updated);
      this.toast.success('Curso publicado.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async archiveCourse(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    try {
      const updated = await firstValueFrom(this.creator.archiveCourse(course.id));
      this.applySummary(updated);
      this.toast.success('Curso arquivado.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async onSchedule(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const course = this.course();
    this.scheduleError.set(undefined);
    if (!course) {
      return;
    }
    if (!this.scheduleAt) {
      this.scheduleError.set('Informe a data e a hora da publicação.');
      return;
    }
    const publishAt = new Date(this.scheduleAt);
    if (Number.isNaN(publishAt.getTime()) || publishAt.getTime() <= Date.now()) {
      this.scheduleError.set('A data de publicação precisa ser futura.');
      return;
    }
    try {
      const updated = await firstValueFrom(
        this.creator.scheduleCourse(course.id, { publishAt: publishAt.toISOString() }),
      );
      this.applySummary(updated);
      this.toast.success('Publicação agendada.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async onAddCollaborator(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const course = this.course();
    const userId = this.newCollaboratorId.trim();
    if (!course || !userId) {
      return;
    }
    try {
      const added = await firstValueFrom(
        this.creator.addCollaborator(course.id, {
          userId,
          canEdit: this.newCollaboratorCanEdit,
          canPublish: this.newCollaboratorCanPublish,
        }),
      );
      this.collaborators.update((items) => [...items, added]);
      this.newCollaboratorId = '';
      this.toast.success('Colaborador adicionado.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async toggleCollaborator(
    collaborator: Collaborator,
    field: 'canEdit' | 'canPublish',
  ): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    try {
      const updated = await firstValueFrom(
        this.creator.updateCollaborator(course.id, collaborator.userId, {
          [field]: !collaborator[field],
        }),
      );
      this.collaborators.update((items) =>
        items.map((item) => (item.userId === updated.userId ? updated : item)),
      );
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async removeCollaborator(userId: string): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    try {
      await firstValueFrom(this.creator.removeCollaborator(course.id, userId));
      this.collaborators.update((items) => items.filter((item) => item.userId !== userId));
      this.toast.success('Colaborador removido.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] ?? null;
    this.uploadError.set(null);
  }

  async onUpload(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const course = this.course();
    const file = this.selectedFile;
    this.uploadError.set(null);
    if (!course || !file) {
      this.uploadError.set('Escolha um arquivo para enviar.');
      return;
    }
    if (!ALLOWED_UPLOAD_MIME_TYPES.includes(file.type)) {
      this.uploadError.set(`Tipo de arquivo não permitido: ${file.type || 'desconhecido'}.`);
      return;
    }
    if (file.size < MIN_UPLOAD_SIZE_BYTES || file.size > MAX_UPLOAD_SIZE_BYTES) {
      this.uploadError.set('O arquivo precisa ter entre 1 byte e 512 MiB.');
      return;
    }
    this.uploading.set(true);
    this.uploadProgress.set(0);
    try {
      await firstValueFrom(
        this.materialsApi
          .uploadMaterial(course.id, file, {
            license: this.uploadLicense.trim() || undefined,
            indexEligible: this.uploadIndexEligible,
          })
          .pipe(
            tap((event) => {
              if (event.kind === 'uploading') {
                this.uploadProgress.set(event.percent);
              }
            }),
            filter((event) => event.kind === 'done'),
          ),
      );
      this.toast.success('Material enviado e em quarentena até a validação.');
      this.selectedFile = null;
      this.uploadLicense = '';
      await this.loadMaterials();
      await this.loadIndexStatus();
    } catch (error) {
      this.uploadError.set(problemMessage(error));
    } finally {
      this.uploading.set(false);
      this.uploadProgress.set(null);
    }
  }

  async revokeMaterial(materialId: string): Promise<void> {
    try {
      await firstValueFrom(this.materialsApi.revokeMaterial(materialId));
      this.toast.success('Material revogado.');
      await this.loadMaterials();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async downloadMaterial(materialId: string): Promise<void> {
    try {
      const response = await firstValueFrom(this.materialsApi.requestDownload(materialId));
      this.document.defaultView?.open(response.downloadUrl, '_blank', 'noopener');
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  indexStateLabel(state: MaterialIndexStatus['state']): string {
    return INDEX_STATE_LABELS[state] ?? state;
  }

  async refreshKnowledgeStatus(): Promise<void> {
    this.refreshingIndex.set(true);
    try {
      await this.loadKnowledgeStatus();
      await this.loadIndexStatus();
    } finally {
      this.refreshingIndex.set(false);
    }
  }

  async reindexMaterial(materialId: string): Promise<void> {
    if (this.reindexingId()) {
      return;
    }
    this.reindexingId.set(materialId);
    try {
      const job = await firstValueFrom(this.knowledge.reindex(materialId));
      this.toast.success(
        `Reindexação aceita (revisão ${job.revision}). Acompanhe o status do material.`,
      );
      await this.pollKnowledgeStatus(materialId);
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 429) {
        this.toast.error(
          'Quota de reindexação excedida (3 por hora por material). Tente mais tarde.',
        );
      } else if (error instanceof HttpErrorResponse && error.status === 404) {
        this.toast.error('Material não elegível para indexação ou sem permissão de edição.');
      } else {
        this.toast.error(problemMessage(error));
      }
    } finally {
      this.reindexingId.set(null);
    }
  }

  /** Polling limitado (10 × 3s) até estado final; nunca loop infinito. */
  private async pollKnowledgeStatus(materialId: string): Promise<void> {
    for (let attempt = 0; attempt < 10 && !this.destroyed; attempt++) {
      await this.loadKnowledgeStatusFor(materialId);
      const status = this.knowledgeStatus()[materialId];
      if (!status || !isIndexingInProgress(status.state)) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }

  private async loadKnowledgeStatus(): Promise<void> {
    await Promise.all(this.materials().map((material) => this.loadKnowledgeStatusFor(material.id)));
  }

  private async loadKnowledgeStatusFor(materialId: string): Promise<void> {
    try {
      const status = await firstValueFrom(this.knowledge.getIndexStatus(materialId));
      this.knowledgeStatus.update((items) => ({ ...items, [materialId]: status }));
      this.knowledgeError.update((items) => {
        const next = { ...items };
        delete next[materialId];
        return next;
      });
    } catch (error) {
      this.knowledgeError.update((items) => ({
        ...items,
        [materialId]: problemMessage(error),
      }));
    }
  }

  async restoreRevision(version: number): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    try {
      const updated = await firstValueFrom(this.creator.restoreRevision(course.id, version));
      this.applySummary(updated);
      this.toast.success('Revisão restaurada como rascunho.');
      await this.loadCourse();
    } catch (error) {
      this.toast.error(problemMessage(error));
    }
  }

  async togglePreview(): Promise<void> {
    if (this.preview()) {
      this.preview.set(null);
      return;
    }
    const course = this.course();
    if (!course) {
      return;
    }
    this.previewError.set(null);
    try {
      this.preview.set(await firstValueFrom(this.creator.getPreview(course.id)));
    } catch (error) {
      this.previewError.set(problemMessage(error));
    }
  }

  private async loadCollaborators(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.collaboratorsError.set(null);
    try {
      this.collaborators.set(await firstValueFrom(this.creator.listCollaborators(course.id)));
    } catch (error) {
      this.collaboratorsError.set(problemMessage(error));
    }
  }

  private async loadMaterials(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.materialsError.set(null);
    try {
      this.materials.set(await firstValueFrom(this.materialsApi.listCourseMaterials(course.id)));
      void this.loadKnowledgeStatus();
    } catch (error) {
      this.materialsError.set(problemMessage(error));
    }
  }

  private async loadMetrics(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.metricsError.set(null);
    try {
      this.metrics.set(await firstValueFrom(this.creator.getMetrics(course.id)));
    } catch (error) {
      this.metricsError.set(problemMessage(error));
    }
  }

  private async loadIndexStatus(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.indexStatusError.set(null);
    try {
      this.indexStatus.set(await firstValueFrom(this.creator.getIndexStatus(course.id)));
    } catch (error) {
      this.indexStatusError.set(problemMessage(error));
    }
  }

  private async loadRevisions(): Promise<void> {
    const course = this.course();
    if (!course) {
      return;
    }
    this.revisionsError.set(null);
    try {
      this.revisions.set(await firstValueFrom(this.creator.listRevisions(course.id)));
    } catch (error) {
      this.revisionsError.set(problemMessage(error));
    }
  }

  private applyCourse(course: CourseDetail): void {
    this.course.set(course);
    this.title = course.title;
    this.description = course.description ?? '';
    this.level = course.level ?? '';
    this.workloadHours = course.workloadHours;
    this.coverUrl = course.coverUrl ?? '';
    this.objectivesText = (course.objectives ?? []).join('\n');
    this.tagSlugsText = (course.tags ?? []).map((tag) => tag.slug).join(', ');
    this.saveState.set('idle');
  }

  private applySummary(updated: { status: CourseDetail['status']; version: number }): void {
    this.course.update((current) =>
      current ? { ...current, status: updated.status, version: updated.version } : current,
    );
  }

  private parseLines(text: string): string[] {
    return text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  private parseList(text: string): string[] {
    return text
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }
}
