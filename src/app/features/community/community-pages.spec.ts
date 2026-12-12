import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ArticlePageComponent } from '../blog/article.page';
import { CreatorArticlesPageComponent } from '../blog/creator-articles.page';
import { ReviewQueuePageComponent } from '../blog/review-queue.page';
import { GroupDetailPageComponent } from '../groups/group-detail.page';
import { ModerationPageComponent } from '../moderation/moderation.page';
import { FeedPageComponent } from './feed.page';
import type { Article, Post } from './data-access/community.models';

const POST: Post = {
  id: 'post-1',
  authorId: 'user-2',
  authorDisplayName: 'Maria',
  content: 'Olá <script>alert(1)</script>',
  kind: 'TEXT',
  codeLanguage: null,
  visibility: 'PUBLIC',
  status: 'PUBLISHED',
  sharedType: null,
  sharedReference: null,
  reactionCounts: { LIKE: 2 },
  myReactions: [],
  commentCount: 0,
  savedByMe: false,
  createdAt: '2026-12-12T10:00:00Z',
  updatedAt: '2026-12-12T10:00:00Z',
};

const ARTICLE: Article = {
  id: 'article-1',
  authorId: 'user-2',
  slug: 'redes-neurais',
  title: 'Redes neurais',
  summary: 'Introdução',
  contentMarkdown: '## Intro\n\nTexto com $x^2$ e <img src=x onerror=alert(1)>',
  status: 'PUBLISHED',
  license: 'CC-BY-4.0',
  tags: ['ia'],
  doi: null,
  bibtex: null,
  version: 1,
  coauthors: [],
  scheduledAt: null,
  publishedAt: '2026-12-12T10:00:00Z',
  createdAt: '2026-12-12T09:00:00Z',
  updatedAt: '2026-12-12T10:00:00Z',
  seo: {
    metaTitle: 'Redes neurais',
    metaDescription: 'Introdução',
    canonicalPath: '/articles/redes-neurais',
    ogType: 'article',
  },
};

async function tick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function providers(params: Record<string, string> = {}) {
  return [
    provideHttpClient(),
    provideHttpClientTesting(),
    provideRouter([]),
    {
      provide: ActivatedRoute,
      useValue: {
        snapshot: { paramMap: convertToParamMap(params), queryParamMap: convertToParamMap({}) },
      },
    },
  ];
}

describe('FeedPageComponent', () => {
  it('carrega feed por cursor sem repetir e neutraliza XSS do post', async () => {
    await TestBed.configureTestingModule({
      imports: [FeedPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FeedPageComponent);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/feed')
      .flush({ items: [POST], nextCursor: 'cursor-2' });
    await tick();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('script')).toBeNull();
    expect(element.textContent).toContain('Maria');
    expect(element.textContent).toContain('Curtir (2)');

    const loadMore = fixture.componentInstance.load(false);
    const request = http.expectOne((req) => req.url === '/api/v1/feed');
    expect(request.request.params.get('cursor')).toBe('cursor-2');
    request.flush({
      items: [POST, { ...POST, id: 'post-2', content: 'segundo' }],
      nextCursor: null,
    });
    await loadMore;
    expect(fixture.componentInstance.posts().map((post) => post.id)).toEqual(['post-1', 'post-2']);
    http.verify();
  });

  it('exibe 429 com mensagem honesta', async () => {
    await TestBed.configureTestingModule({
      imports: [FeedPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(FeedPageComponent);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/feed')
      .flush(
        { status: 429, code: 'rate_limited' },
        { status: 429, statusText: 'Too Many Requests' },
      );
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Muitas tentativas');
    http.verify();
  });
});

describe('ArticlePageComponent', () => {
  it('aplica SEO do DTO e renderiza Markdown/LaTeX sem XSS', async () => {
    await TestBed.configureTestingModule({
      imports: [ArticlePageComponent],
      providers: providers({ slug: 'redes-neurais' }),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ArticlePageComponent);
    fixture.detectChanges();
    http.expectOne('/bff/session').flush({ authenticated: false, user: null, expiresAt: null });
    await tick();
    http.expectOne('/api/v1/articles/redes-neurais').flush(ARTICLE);
    await tick();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(TestBed.inject(Title).getTitle()).toBe('Redes neurais — LearningJ');
    expect(element.querySelector('img')).toBeNull();
    expect(element.textContent).toContain('x^2');
    http.verify();
  });
});

describe('GroupDetailPageComponent', () => {
  it('grupo privado 404 é tratado sem vazar existência', async () => {
    await TestBed.configureTestingModule({
      imports: [GroupDetailPageComponent],
      providers: providers({ groupId: 'g1' }),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(GroupDetailPageComponent);
    fixture.detectChanges();
    http
      .expectOne('/api/v1/groups/g1')
      .flush({ title: 'Not Found', status: 404 }, { status: 404, statusText: 'Not Found' });
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Grupo não encontrado');
    http.verify();
  });
});

describe('CreatorArticlesPageComponent e ReviewQueuePageComponent', () => {
  it('cria rascunho e envia para revisão', async () => {
    await TestBed.configureTestingModule({
      imports: [CreatorArticlesPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CreatorArticlesPageComponent);
    fixture.detectChanges();
    http.expectOne('/api/v1/creator/articles').flush([]);
    await tick();
    const component = fixture.componentInstance;
    component.title = 'Novo';
    component.contentMarkdown = 'Texto';
    const saving = component.save();
    const create = http.expectOne('/api/v1/creator/articles');
    expect(create.request.method).toBe('POST');
    expect(create.request.body.title).toBe('Novo');
    create.flush({ ...ARTICLE, id: 'a9', status: 'DRAFT' });
    await saving;
    const submitting = component.submitReview(component.articles()[0] as Article);
    http
      .expectOne('/api/v1/creator/articles/a9/submit-review')
      .flush({ ...ARTICLE, id: 'a9', status: 'IN_REVIEW' });
    await submitting;
    expect(component.articles()[0]?.status).toBe('IN_REVIEW');
    http.verify();
  });

  it('fila de revisão aprova com nota', async () => {
    await TestBed.configureTestingModule({
      imports: [ReviewQueuePageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ReviewQueuePageComponent);
    fixture.detectChanges();
    http
      .expectOne('/api/v1/creator/articles/review-queue')
      .flush([{ ...ARTICLE, status: 'IN_REVIEW' }]);
    await tick();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Redes neurais');
    const reviewing = fixture.componentInstance.review(
      fixture.componentInstance.articles()[0] as Article,
      'APPROVE',
    );
    const request = http.expectOne('/api/v1/creator/articles/article-1/review');
    expect(request.request.body.decision).toBe('APPROVE');
    request.flush({ ...ARTICLE, status: 'APPROVED' });
    await reviewing;
    expect(fixture.componentInstance.articles()).toEqual([]);
    http.verify();
  });
});

describe('ModerationPageComponent', () => {
  it('lista casos anonimizados e aplica ação com motivo', async () => {
    await TestBed.configureTestingModule({
      imports: [ModerationPageComponent],
      providers: providers(),
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ModerationPageComponent);
    fixture.detectChanges();
    const moderationCase = {
      id: 'case-1',
      targetType: 'POST',
      targetId: 'post-1',
      targetReference: null,
      targetAuthorId: 'user-2',
      status: 'OPEN',
      reportsCount: 1,
      reports: [{ reason: 'SPAM', details: 'link repetido', createdAt: '2026-12-12T10:00:00Z' }],
      actions: [],
      appeals: [],
      createdAt: '2026-12-12T10:00:00Z',
      updatedAt: '2026-12-12T10:00:00Z',
    };
    http.expectOne((req) => req.url === '/api/v1/admin/moderation/cases').flush([moderationCase]);
    http.expectOne('/api/v1/admin/moderation/appeals').flush([]);
    await tick();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const opening = component.openCase(component.cases()[0] as never);
    http.expectOne('/api/v1/admin/moderation/cases/case-1').flush(moderationCase);
    await opening;
    component.reason = 'spam confirmado';
    const acting = component.act();
    const request = http.expectOne('/api/v1/admin/moderation/cases/case-1/actions');
    expect(request.request.body).toEqual({ action: 'HIDE_CONTENT', reason: 'spam confirmado' });
    request.flush({ ...moderationCase, status: 'ACTIONED' });
    await acting;
    expect(component.selected()?.status).toBe('ACTIONED');
    http.verify();
  });
});
