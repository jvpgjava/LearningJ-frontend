import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CsrfService } from '../../core/auth/csrf.service';
import { TutorComponent } from './tutor.component';

const CONVERSATION = {
  id: 'conv-1',
  courseId: 'course-1',
  lessonId: 'les-1',
  title: null,
  status: 'ACTIVE',
  createdAt: '2026-12-11T00:00:00Z',
  updatedAt: '2026-12-11T00:00:00Z',
};

const USAGE = {
  periodStart: '2026-12-11T00:00:00Z',
  periodEnd: '2026-12-12T00:00:00Z',
  requestsUsed: 1,
  requestBudget: 50,
  tokensUsed: 10,
  tokenBudget: 10000,
  estimatedCostMicros: 0,
  provider: 'offline-extractive',
  model: 'none',
  fallback: true,
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('TutorComponent', () => {
  let http: HttpTestingController;

  async function setup() {
    await TestBed.configureTestingModule({
      imports: [TutorComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(CsrfService).token.set('csrf-123');
    const fixture = TestBed.createComponent(TutorComponent);
    fixture.componentRef.setInput('courseId', 'course-1');
    fixture.componentRef.setInput('lessonId', 'les-1');
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  async function flushLoad(messages: unknown[] = [], nextCursor: string | null = null) {
    http.expectOne('/api/v1/ai/conversations?limit=50').flush([CONVERSATION]);
    http.expectOne('/api/v1/ai/me/usage').flush(USAGE);
    await tick();
    http
      .expectOne('/api/v1/ai/conversations/conv-1/messages?limit=20')
      .flush({ messages, nextCursor });
    await tick();
  }

  it('carrega conversa da aula, histórico com fontes e quota rotulada', async () => {
    const fixture = await setup();
    await flushLoad([
      {
        id: 'm-1',
        role: 'USER',
        content: 'O que é fotossíntese?',
        status: 'COMPLETED',
        provider: null,
        model: null,
        citations: [],
        createdAt: '2026-12-11T00:00:00Z',
      },
      {
        id: 'm-2',
        role: 'ASSISTANT',
        content: 'É a conversão de luz em energia.',
        status: 'COMPLETED',
        provider: 'offline-extractive',
        model: 'none',
        citations: [
          {
            citationId: 'cit-1',
            materialId: 'mat-12345678',
            revision: 2,
            locator: 'seção: Luz',
            revoked: true,
          },
        ],
        createdAt: '2026-12-11T00:01:00Z',
      },
    ]);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Tutor do curso');
    expect(text).toContain('1/50 requisições');
    expect(text).toContain('modo extrativo offline');
    expect(text).toContain('É a conversão de luz em energia.');
    expect(text).toContain('seção: Luz');
    expect(text).toContain('fonte revogada');
    expect(text).toContain('extrativo offline — sem modelo de IA');
  });

  it('envia pergunta com streaming e recarrega histórico e uso', async () => {
    const fixture = await setup();
    await flushLoad();
    const encoder = new TextEncoder();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(
                  encoder.encode(
                    'event: metadata\ndata: {"conversationId":"conv-1","userMessageId":"m-1","provider":"offline-extractive","model":"none","fallback":true,"sourceCount":0,"replayed":false}\n\n' +
                      'event: delta\ndata: {"text":"Sem fonte nos materiais."}\n\n' +
                      'event: done\ndata: {"assistantMessageId":"m-2","status":"COMPLETED","promptTokens":1,"completionTokens":2,"estimatedCostMicros":0}\n\n',
                  ),
                );
                controller.close();
              },
            }),
            { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
          ),
      ),
    );
    const component = fixture.componentInstance;
    component.draft = 'Explique o tema';
    component.selectedAction.set('EXPLAIN');
    const sending = component.onSend(new SubmitEvent('submit'));
    await tick();
    await tick();
    http
      .expectOne('/api/v1/ai/conversations/conv-1/messages?limit=20')
      .flush({ messages: [], nextCursor: null });
    await tick();
    http.expectOne('/api/v1/ai/me/usage').flush(USAGE);
    await sending;
    expect(component.streaming()).toBe(false);
    expect(component.streamStatus()).toBe('Resposta concluída.');
    expect(component.draft).toBe('');
  });

  it('429 pré-stream mostra quota excedida sem apagar o rascunho', async () => {
    const fixture = await setup();
    await flushLoad();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ status: 429, code: 'quota_exceeded' }), {
            status: 429,
            headers: { 'Content-Type': 'application/problem+json' },
          }),
      ),
    );
    const component = fixture.componentInstance;
    component.draft = 'Pergunta';
    await component.onSend(new SubmitEvent('submit'));
    expect(component.sendError()).toContain('Limite diário de IA excedido');
    expect(component.streaming()).toBe(false);
  });

  it('parar aborta o stream e marca interrupção', async () => {
    const fixture = await setup();
    await flushLoad();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      ),
    );
    const component = fixture.componentInstance;
    component.draft = 'Pergunta longa';
    const sending = component.onSend(new SubmitEvent('submit'));
    await tick();
    await tick();
    expect(component.streaming()).toBe(true);
    component.stop();
    await tick();
    http
      .expectOne('/api/v1/ai/conversations/conv-1/messages?limit=20')
      .flush({ messages: [], nextCursor: null });
    await tick();
    http.expectOne('/api/v1/ai/me/usage').flush(USAGE);
    await sending;
    expect(component.streamStatus()).toBe('Resposta interrompida por você.');
  });

  it('erro ao carregar conversas mostra indisponibilidade com retry', async () => {
    const fixture = await setup();
    http
      .expectOne('/api/v1/ai/conversations?limit=50')
      .flush(
        { title: 'Indisponível', status: 503, detail: 'Tutor indisponível.' },
        { status: 503, statusText: 'Service Unavailable' },
      );
    http.expectOne('/api/v1/ai/me/usage').flush(USAGE);
    await tick();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Tutor indisponível.');
    expect(text).toContain('Tentar novamente');
  });

  it('carrega mensagens anteriores pelo cursor e apaga a conversa', async () => {
    const fixture = await setup();
    await flushLoad([], 'cursor-1');
    const component = fixture.componentInstance;
    const loading = component.loadOlder();
    http.expectOne('/api/v1/ai/conversations/conv-1/messages?limit=20&cursor=cursor-1').flush({
      messages: [
        {
          id: 'm-0',
          role: 'USER',
          content: 'Pergunta antiga',
          status: 'COMPLETED',
          provider: null,
          model: null,
          citations: [],
          createdAt: '2026-12-10T00:00:00Z',
        },
      ],
      nextCursor: null,
    });
    await loading;
    expect(component.messages()).toHaveLength(1);
    expect(component.nextCursor()).toBeNull();

    const deleting = component.deleteConversation();
    const request = http.expectOne('/api/v1/ai/conversations/conv-1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    await deleting;
    expect(component.conversation()).toBeNull();
    expect(component.messages()).toHaveLength(0);
  });

  it('nova conversa é criada no primeiro envio e erro do stream é exibido', async () => {
    const fixture = await setup();
    http.expectOne('/api/v1/ai/conversations?limit=50').flush([]);
    http.expectOne('/api/v1/ai/me/usage').flush(USAGE);
    await tick();
    const component = fixture.componentInstance;
    expect(component.conversation()).toBeNull();
    const encoder = new TextEncoder();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(
                  encoder.encode(
                    'event: error\ndata: {"code":"unavailable","message":"Serviço indisponível"}\n\n',
                  ),
                );
                controller.close();
              },
            }),
            { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
          ),
      ),
    );
    component.draft = 'Primeira pergunta';
    const sending = component.onSend(new SubmitEvent('submit'));
    await tick();
    const create = http.expectOne('/api/v1/ai/conversations');
    expect(create.request.body).toEqual({ courseId: 'course-1', lessonId: 'les-1', title: null });
    create.flush(CONVERSATION, { status: 201, statusText: 'Created' });
    await tick();
    await tick();
    http
      .expectOne('/api/v1/ai/conversations/conv-1/messages?limit=20')
      .flush({ messages: [], nextCursor: null });
    await tick();
    http.expectOne('/api/v1/ai/me/usage').flush(USAGE);
    await sending;
    expect(component.sendError()).toBe('Serviço indisponível');
    expect(component.conversation()?.id).toBe('conv-1');
  });

  it('alternar para nova conversa limpa o histórico e voltar recarrega', async () => {
    const fixture = await setup();
    await flushLoad();
    const component = fixture.componentInstance;
    await component.selectConversation('');
    expect(component.conversation()).toBeNull();
    const selecting = component.selectConversation('conv-1');
    http
      .expectOne('/api/v1/ai/conversations/conv-1/messages?limit=20')
      .flush({ messages: [], nextCursor: null });
    await selecting;
    expect(component.conversation()?.id).toBe('conv-1');
    expect(component.actionLabel('SUMMARIZE')).toBe('Resumir');
    expect(component.shortId('mat-12345678')).toBe('mat-1234');
    expect(
      component.conversationLabel({ ...CONVERSATION, status: 'ACTIVE' as const, title: 'Dúvidas' }),
    ).toContain('Dúvidas');
  });
});
