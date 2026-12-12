import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CsrfService } from '../../../core/auth/csrf.service';
import { AiApiService, AiHttpError } from './ai-api.service';

const CONVERSATION = {
  id: 'conv-1',
  courseId: 'course-1',
  lessonId: 'les-1',
  title: null,
  status: 'ACTIVE',
  createdAt: '2026-12-11T00:00:00Z',
  updatedAt: '2026-12-11T00:00:00Z',
};

function sseResponse(chunks: readonly string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('AiApiService', () => {
  let service: AiApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AiApiService);
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(CsrfService).token.set('csrf-123');
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  it('cria, lista, consulta e apaga conversas com os payloads reais', async () => {
    const created = firstValueFrom(
      service.createConversation({ courseId: 'course-1', lessonId: 'les-1' }),
    );
    const createRequest = http.expectOne('/api/v1/ai/conversations');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual({
      courseId: 'course-1',
      lessonId: 'les-1',
      title: null,
    });
    createRequest.flush(CONVERSATION, { status: 201, statusText: 'Created' });
    await expect(created).resolves.toEqual(CONVERSATION);

    const list = firstValueFrom(service.listConversations(50));
    http.expectOne('/api/v1/ai/conversations?limit=50').flush([CONVERSATION]);
    await expect(list).resolves.toEqual([CONVERSATION]);

    const fetched = firstValueFrom(service.getConversation('conv-1'));
    http.expectOne('/api/v1/ai/conversations/conv-1').flush(CONVERSATION);
    await expect(fetched).resolves.toEqual(CONVERSATION);

    const deleted = firstValueFrom(service.deleteConversation('conv-1'));
    const deleteRequest = http.expectOne('/api/v1/ai/conversations/conv-1');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null, { status: 204, statusText: 'No Content' });
    await expect(deleted).resolves.toBeNull();
  });

  it('histórico paginado por cursor opaco', async () => {
    const first = firstValueFrom(service.listMessages('conv-1'));
    http
      .expectOne('/api/v1/ai/conversations/conv-1/messages?limit=20')
      .flush({ messages: [], nextCursor: 'cursor-1' });
    await expect(first).resolves.toEqual({ messages: [], nextCursor: 'cursor-1' });

    const older = firstValueFrom(service.listMessages('conv-1', { cursor: 'cursor-1' }));
    http
      .expectOne('/api/v1/ai/conversations/conv-1/messages?limit=20&cursor=cursor-1')
      .flush({ messages: [], nextCursor: null });
    await expect(older).resolves.toEqual({ messages: [], nextCursor: null });
  });

  it('uso e políticas de IA (ai:manage)', async () => {
    const usage = firstValueFrom(service.getUsage());
    http.expectOne('/api/v1/ai/me/usage').flush({
      periodStart: '2026-12-11T00:00:00Z',
      periodEnd: '2026-12-12T00:00:00Z',
      requestsUsed: 3,
      requestBudget: 50,
      tokensUsed: 100,
      tokenBudget: 10000,
      estimatedCostMicros: 0,
      provider: 'offline-extractive',
      model: 'none',
      fallback: true,
    });
    await expect(usage).resolves.toMatchObject({ fallback: true, requestsUsed: 3 });

    const policy = firstValueFrom(service.getPolicy());
    http.expectOne('/api/v1/admin/ai/policies').flush({
      dailyTokenBudget: 10000,
      dailyRequestBudget: 50,
      maxConcurrentPerUser: 2,
      maxOutputTokens: 1024,
      updatedAt: null,
      updatedBy: null,
    });
    await expect(policy).resolves.toMatchObject({ dailyRequestBudget: 50 });

    const updated = firstValueFrom(
      service.updatePolicy({
        dailyTokenBudget: 20000,
        dailyRequestBudget: 80,
        maxConcurrentPerUser: 3,
        maxOutputTokens: 2048,
      }),
    );
    const patch = http.expectOne('/api/v1/admin/ai/policies');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({
      dailyTokenBudget: 20000,
      dailyRequestBudget: 80,
      maxConcurrentPerUser: 3,
      maxOutputTokens: 2048,
    });
    patch.flush({
      dailyTokenBudget: 20000,
      dailyRequestBudget: 80,
      maxConcurrentPerUser: 3,
      maxOutputTokens: 2048,
      updatedAt: '2026-12-11T01:00:00Z',
      updatedBy: 'admin-1',
    });
    await expect(updated).resolves.toMatchObject({ dailyTokenBudget: 20000 });
  });

  it('stream SSE via fetch com CSRF, credentials e eventos na ordem', async () => {
    const fetchMock = vi.fn(async () =>
      sseResponse([
        'event: metadata\ndata: {"conversationId":"conv-1","userMessageId":"m-1","provider":"offline-extractive","model":"none","fallback":true,"sourceCount":1,"replayed":false}\n\n',
        'event: delta\ndata: {"text":"Foto"}\n\nevent: delta\ndata: {"text":"ssíntese"}\n\n',
        'event: citation\ndata: {"citationId":"cit-1","materialId":"mat-1","revision":2,"locator":"seção: Luz","revoked":false}\n\n',
        'event: done\ndata: {"assistantMessageId":"m-2","status":"COMPLETED","promptTokens":10,"completionTokens":5,"estimatedCostMicros":0}\n\n',
      ]),
    );
    vi.stubGlobal('fetch', fetchMock);

    const seen: string[] = [];
    await service.streamMessage(
      'conv-1',
      { content: 'O que é fotossíntese?', action: 'EXPLAIN', idempotencyKey: 'key-1' },
      {
        onMetadata: (metadata) => seen.push(`metadata:${metadata.fallback}`),
        onDelta: (text) => seen.push(`delta:${text}`),
        onCitation: (citation) => seen.push(`citation:${citation.locator}`),
        onDone: (done) => seen.push(`done:${done.status}`),
      },
      new AbortController().signal,
    );

    expect(seen).toEqual([
      'metadata:true',
      'delta:Foto',
      'delta:ssíntese',
      'citation:seção: Luz',
      'done:COMPLETED',
    ]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/v1/ai/conversations/conv-1/messages');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('same-origin');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      'X-CSRF-Token': 'csrf-123',
    });
    expect(JSON.parse(init.body as string)).toEqual({
      content: 'O que é fotossíntese?',
      action: 'EXPLAIN',
      idempotencyKey: 'key-1',
    });
  });

  it('evento error no meio do stream chega ao handler', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        sseResponse([
          'event: delta\ndata: {"text":"parcial"}\n\n',
          'event: error\ndata: {"code":"unavailable","message":"Serviço indisponível"}\n\n',
        ]),
      ),
    );
    const errors: string[] = [];
    await service.streamMessage(
      'conv-1',
      { content: 'oi' },
      { onError: (error) => errors.push(error.code) },
      new AbortController().signal,
    );
    expect(errors).toEqual(['unavailable']);
  });

  it('429 quota_exceeded pré-stream vira AiHttpError com code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ title: 'Quota', status: 429, code: 'quota_exceeded' }), {
            status: 429,
            headers: { 'Content-Type': 'application/problem+json' },
          }),
      ),
    );
    const failure = service.streamMessage(
      'conv-1',
      { content: 'oi' },
      {},
      new AbortController().signal,
    );
    await expect(failure).rejects.toBeInstanceOf(AiHttpError);
    await expect(failure).rejects.toMatchObject({ status: 429, code: 'quota_exceeded' });
  });

  it('abortar o signal cancela o fetch (botão parar)', async () => {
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
    const controller = new AbortController();
    const pending = service.streamMessage('conv-1', { content: 'oi' }, {}, controller.signal);
    await Promise.resolve();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });
});
