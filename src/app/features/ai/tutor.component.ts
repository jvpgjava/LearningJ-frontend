import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { problemMessage } from '../../core/http/problem-details';
import { ToastService } from '../../core/toast/toast.service';
import { AiApiService, AiHttpError } from './data-access/ai-api.service';
import {
  AI_ACTION_LABELS,
  MAX_MESSAGE_LENGTH,
  type AiAction,
  type AiCitation,
  type AiConversation,
  type AiMessage,
  type AiStreamMetadata,
  type AiUsage,
} from './data-access/ai.models';

interface StreamingReply {
  text: string;
  citations: readonly AiCitation[];
  metadata: AiStreamMetadata | null;
}

/**
 * Tutor contextual do curso/aula (W06): conversas próprias, histórico com
 * cursor, streaming SSE com botão parar, fontes citadas e quota do dia.
 * Conteúdo do modelo é texto puro interpolado — nunca HTML. O fallback
 * extrativo offline é rotulado como tal, nunca como modelo real.
 */
@Component({
  selector: 'app-tutor',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="titulo-tutor">
      <h2 id="titulo-tutor">Tutor do curso</h2>
      <p class="meta">
        Pergunte sobre o conteúdo deste curso. As respostas citam os materiais indexados; sem
        evidência nos materiais, o tutor diz que não encontrou fonte.
      </p>

      @if (usage(); as usage) {
        <p class="meta" role="status">
          Uso de IA hoje: {{ usage.requestsUsed }}/{{ usage.requestBudget }} requisições ·
          {{ usage.tokensUsed }}/{{ usage.tokenBudget }} tokens
          @if (usage.fallback) {
            · modo extrativo offline (sem modelo de IA configurado)
          }
        </p>
      }

      @if (loading()) {
        <p role="status">Carregando conversas…</p>
      } @else if (loadError()) {
        <p class="notice notice-error" role="alert">{{ loadError() }}</p>
        <p>
          <button type="button" class="btn btn-secondary" (click)="load()">Tentar novamente</button>
        </p>
      } @else {
        <div class="row">
          <label>
            Conversa
            <select
              class="field-input"
              [ngModel]="conversation()?.id ?? ''"
              (ngModelChange)="selectConversation($event)"
              [disabled]="streaming()"
            >
              <option value="">Nova conversa</option>
              @for (item of conversations(); track item.id) {
                <option [value]="item.id">{{ conversationLabel(item) }}</option>
              }
            </select>
          </label>
          @if (conversation()) {
            <button
              type="button"
              class="btn btn-danger"
              [disabled]="streaming() || deleting()"
              (click)="deleteConversation()"
            >
              {{ deleting() ? 'Apagando…' : 'Apagar conversa' }}
            </button>
          }
        </div>

        @if (nextCursor()) {
          <p>
            <button
              type="button"
              class="btn btn-secondary"
              [disabled]="loadingOlder()"
              (click)="loadOlder()"
            >
              {{ loadingOlder() ? 'Carregando…' : 'Carregar mensagens anteriores' }}
            </button>
          </p>
        }

        @if (messages().length === 0 && !streamingReply()) {
          <p>Nenhuma mensagem ainda. Faça a primeira pergunta abaixo.</p>
        }

        <ol class="messages" aria-label="Histórico da conversa">
          @for (message of messages(); track message.id) {
            <li [class]="'message message-' + message.role.toLowerCase()">
              <p class="message-role">
                {{ message.role === 'USER' ? 'Você' : 'Tutor' }}
                @if (message.status === 'INCOMPLETE') {
                  <span class="badge">resposta interrompida</span>
                } @else if (message.status === 'FAILED') {
                  <span class="badge">falhou</span>
                }
                @if (message.provider === 'offline-extractive') {
                  <span class="badge">extrativo offline — sem modelo de IA</span>
                }
              </p>
              <p class="message-content">{{ message.content }}</p>
              @if (message.citations.length > 0) {
                <div class="citations">
                  <p class="meta">Fontes:</p>
                  <ul>
                    @for (citation of message.citations; track citation.citationId) {
                      <li>
                        {{ citation.locator }} · material {{ shortId(citation.materialId) }} ·
                        revisão {{ citation.revision }}
                        @if (citation.revoked) {
                          <span class="badge">fonte revogada</span>
                        }
                      </li>
                    }
                  </ul>
                </div>
              }
            </li>
          }
          @if (streamingReply(); as reply) {
            <li class="message message-assistant">
              <p class="message-role">
                Tutor
                @if (reply.metadata?.fallback) {
                  <span class="badge">extrativo offline — sem modelo de IA</span>
                }
                @if (reply.metadata?.replayed) {
                  <span class="badge">resposta repetida (idempotência)</span>
                }
              </p>
              <p class="message-content">{{ reply.text || '…' }}</p>
              @if (reply.metadata && reply.metadata.sourceCount === 0) {
                <p class="meta">Nenhuma fonte encontrada nos materiais do curso.</p>
              }
              @if (reply.citations.length > 0) {
                <div class="citations">
                  <p class="meta">Fontes:</p>
                  <ul>
                    @for (citation of reply.citations; track citation.citationId) {
                      <li>
                        {{ citation.locator }} · material {{ shortId(citation.materialId) }} ·
                        revisão {{ citation.revision }}
                        @if (citation.revoked) {
                          <span class="badge">fonte revogada</span>
                        }
                      </li>
                    }
                  </ul>
                </div>
              }
            </li>
          }
        </ol>

        <p class="meta" role="status" aria-live="polite">{{ streamStatus() }}</p>
        @if (sendError()) {
          <p class="notice notice-error" role="alert">{{ sendError() }}</p>
        }

        <form (submit)="onSend($event)" novalidate>
          <div class="row" role="group" aria-label="Tipo de ajuda">
            @for (action of actions; track action) {
              <button
                type="button"
                class="btn"
                [class.btn-primary]="selectedAction() === action"
                [class.btn-secondary]="selectedAction() !== action"
                [attr.aria-pressed]="selectedAction() === action"
                [disabled]="streaming()"
                (click)="selectedAction.set(action)"
              >
                {{ actionLabel(action) }}
              </button>
            }
          </div>
          <label>
            Sua pergunta (máximo {{ maxLength }} caracteres)
            <textarea
              class="field-textarea"
              name="content"
              rows="3"
              [(ngModel)]="draft"
              [maxlength]="maxLength"
              [disabled]="streaming()"
              placeholder="Ex.: explique este conceito com base nos materiais do curso"
            ></textarea>
          </label>
          <p class="meta">{{ draft.length }}/{{ maxLength }}</p>
          <div class="row">
            @if (streaming()) {
              <button type="button" class="btn btn-danger" (click)="stop()">Parar resposta</button>
            } @else {
              <button type="submit" class="btn btn-primary" [disabled]="!draft.trim()">
                Enviar ao tutor
              </button>
            }
          </div>
        </form>
      }
    </section>
  `,
  styles: `
    section {
      margin-top: 2rem;
    }

    .meta {
      color: var(--color-text-muted);
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: end;
      margin: 0.75rem 0;
    }

    .messages {
      list-style: none;
      margin: 1rem 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .message {
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: 0.75rem 1rem;
      background: var(--color-surface-raised);
    }

    .message-user {
      align-self: flex-end;
      max-width: 85%;
    }

    .message-assistant {
      align-self: flex-start;
      max-width: 92%;
    }

    .message-role {
      font-weight: 700;
      margin: 0 0 0.25rem;
    }

    .message-content {
      white-space: pre-wrap;
      word-break: break-word;
      margin: 0;
    }

    .badge {
      font-weight: 600;
      font-size: 0.8em;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      padding: 0.1rem 0.4rem;
      margin-left: 0.4rem;
    }

    .citations ul {
      margin: 0.25rem 0 0;
      padding-left: 1.25rem;
    }

    form {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      max-width: 44rem;
    }

    form label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-weight: 600;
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
export class TutorComponent implements OnInit {
  private readonly ai = inject(AiApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly courseId = input.required<string>();
  readonly lessonId = input<string | null>(null);

  readonly actions: readonly AiAction[] = ['ASK', 'EXPLAIN', 'SUMMARIZE', 'EXAMPLE'];
  readonly maxLength = MAX_MESSAGE_LENGTH;

  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly conversations = signal<readonly AiConversation[]>([]);
  readonly conversation = signal<AiConversation | null>(null);
  readonly messages = signal<readonly AiMessage[]>([]);
  readonly nextCursor = signal<string | null>(null);
  readonly loadingOlder = signal(false);
  readonly usage = signal<AiUsage | null>(null);
  readonly streaming = signal(false);
  readonly streamingReply = signal<StreamingReply | null>(null);
  readonly streamStatus = signal('');
  readonly sendError = signal<string | null>(null);
  readonly selectedAction = signal<AiAction>('ASK');
  readonly deleting = signal(false);

  draft = '';
  private abortController: AbortController | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.abortController?.abort());
  }

  ngOnInit(): void {
    void this.load();
  }

  actionLabel(action: AiAction): string {
    return AI_ACTION_LABELS[action];
  }

  shortId(id: string): string {
    return id.slice(0, 8);
  }

  conversationLabel(item: AiConversation): string {
    const title = item.title?.trim() ? item.title : 'Conversa sem título';
    const scope = item.lessonId ? 'nesta aula' : 'neste curso';
    return `${title} (${scope})`;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const [conversations] = await Promise.all([
        firstValueFrom(this.ai.listConversations()),
        this.loadUsage(),
      ]);
      const own = conversations.filter((item) => item.courseId === this.courseId());
      this.conversations.set(own);
      const current = own.find((item) => item.lessonId === this.lessonId()) ?? own[0] ?? null;
      this.conversation.set(current);
      if (current) {
        await this.loadHistory(current.id);
      } else {
        this.messages.set([]);
        this.nextCursor.set(null);
      }
    } catch (error) {
      this.loadError.set(problemMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  async selectConversation(conversationId: string): Promise<void> {
    this.sendError.set(null);
    if (!conversationId) {
      this.conversation.set(null);
      this.messages.set([]);
      this.nextCursor.set(null);
      return;
    }
    const found = this.conversations().find((item) => item.id === conversationId) ?? null;
    this.conversation.set(found);
    if (found) {
      try {
        await this.loadHistory(found.id);
      } catch (error) {
        this.sendError.set(problemMessage(error));
      }
    }
  }

  async loadOlder(): Promise<void> {
    const conversation = this.conversation();
    const cursor = this.nextCursor();
    if (!conversation || !cursor || this.loadingOlder()) {
      return;
    }
    this.loadingOlder.set(true);
    try {
      const page = await firstValueFrom(
        this.ai.listMessages(conversation.id, { limit: 20, cursor }),
      );
      this.messages.update((items) => [...page.messages, ...items]);
      this.nextCursor.set(page.nextCursor);
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.loadingOlder.set(false);
    }
  }

  async deleteConversation(): Promise<void> {
    const conversation = this.conversation();
    if (!conversation || this.deleting()) {
      return;
    }
    this.deleting.set(true);
    try {
      await firstValueFrom(this.ai.deleteConversation(conversation.id));
      this.conversations.update((items) => items.filter((item) => item.id !== conversation.id));
      this.conversation.set(null);
      this.messages.set([]);
      this.nextCursor.set(null);
      this.toast.success('Conversa apagada.');
    } catch (error) {
      this.toast.error(problemMessage(error));
    } finally {
      this.deleting.set(false);
    }
  }

  async onSend(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const content = this.draft.trim();
    if (!content || this.streaming()) {
      return;
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      this.sendError.set(`A pergunta tem no máximo ${MAX_MESSAGE_LENGTH} caracteres.`);
      return;
    }
    this.sendError.set(null);
    this.streaming.set(true);
    this.streamStatus.set('Enviando pergunta ao tutor…');
    this.streamingReply.set({ text: '', citations: [], metadata: null });
    const controller = new AbortController();
    this.abortController = controller;
    let streamError: string | null = null;
    try {
      const conversation = await this.ensureConversation();
      this.messages.update((items) => [
        ...items,
        {
          id: `local-${Date.now()}`,
          role: 'USER',
          content,
          status: 'COMPLETED',
          provider: null,
          model: null,
          citations: [],
          createdAt: new Date().toISOString(),
        },
      ]);
      this.draft = '';
      await this.ai.streamMessage(
        conversation.id,
        {
          content,
          action: this.selectedAction(),
          idempotencyKey: this.newIdempotencyKey(),
        },
        {
          onMetadata: (metadata) => {
            this.streamingReply.update((reply) =>
              reply ? { ...reply, metadata } : { text: '', citations: [], metadata },
            );
            this.streamStatus.set(
              metadata.fallback
                ? 'Recebendo resposta extrativa offline (sem modelo de IA)…'
                : 'Recebendo resposta do tutor…',
            );
          },
          onDelta: (text) => {
            this.streamingReply.update((reply) =>
              reply ? { ...reply, text: reply.text + text } : reply,
            );
          },
          onCitation: (citation) => {
            this.streamingReply.update((reply) =>
              reply ? { ...reply, citations: [...reply.citations, citation] } : reply,
            );
          },
          onDone: () => {
            this.streamStatus.set('Resposta concluída.');
          },
          onError: (error) => {
            streamError = error.message;
          },
        },
        controller.signal,
      );
      if (streamError) {
        this.sendError.set(streamError);
        this.streamStatus.set('A resposta foi interrompida por um erro.');
      }
      await this.refreshAfterSend(conversation.id);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        this.streamStatus.set('Resposta interrompida por você.');
        const conversation = this.conversation();
        if (conversation) {
          await this.refreshAfterSend(conversation.id);
        }
      } else if (error instanceof AiHttpError) {
        this.sendError.set(error.message);
        this.streamStatus.set('');
      } else {
        this.sendError.set(problemMessage(error));
        this.streamStatus.set('');
      }
    } finally {
      this.streaming.set(false);
      this.streamingReply.set(null);
      this.abortController = null;
    }
  }

  stop(): void {
    this.abortController?.abort();
  }

  private async ensureConversation(): Promise<AiConversation> {
    const current = this.conversation();
    if (current) {
      return current;
    }
    const created = await firstValueFrom(
      this.ai.createConversation({ courseId: this.courseId(), lessonId: this.lessonId() }),
    );
    this.conversations.update((items) => [created, ...items]);
    this.conversation.set(created);
    return created;
  }

  private async loadHistory(conversationId: string): Promise<void> {
    const page = await firstValueFrom(this.ai.listMessages(conversationId, { limit: 20 }));
    this.messages.set(page.messages);
    this.nextCursor.set(page.nextCursor);
  }

  private async refreshAfterSend(conversationId: string): Promise<void> {
    try {
      await this.loadHistory(conversationId);
    } catch {
      // O stream já mostrou a resposta; o histórico recarrega na próxima abertura.
    }
    await this.loadUsage();
  }

  private async loadUsage(): Promise<void> {
    try {
      this.usage.set(await firstValueFrom(this.ai.getUsage()));
    } catch {
      this.usage.set(null);
    }
  }

  private newIdempotencyKey(): string {
    const cryptoRef = globalThis.crypto;
    if (cryptoRef && typeof cryptoRef.randomUUID === 'function') {
      return cryptoRef.randomUUID();
    }
    return `tutor-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}
